import { NextResponse } from "next/server";
import {
  AiError,
  aiConfigured,
  chat,
  type AiFailureKind,
  type ChatContentPart,
  type ChatMessage,
} from "@/lib/ai";
import { getSessionClaims } from "@/lib/auth";
import { saveTutorTurn } from "@/lib/tutor-chat";

/**
 * POST /api/tutor — the CodeVit AI tutor behind the floating chat widget.
 *
 * Body: {
 *   messages: { role: "user" | "assistant"; content?: string; images?: string[] }[];
 *   page?: string;
 *   context?: string;   // visible text of the page the learner is reading
 *   chatId?: string;    // the saved thread this turn belongs to
 * }
 *
 * Images are data URLs (the widget downscales them in the browser first). A turn
 * with an image is sent as OpenAI-style content parts, and `src/lib/ai.ts`
 * switches to a multimodal model for that request.
 *
 * Reuses the same OpenAI-compatible adapter the rest of the app uses
 * (Groq by default, free tier). With no key configured the widget shows a
 * setup note instead of pretending to answer.
 */

const SYSTEM_PROMPT = [
  "You are CodeVit's AI tutor: a patient, practical programming teacher inside a learning site.",
  "Answer the learner's doubts about code, computer science and the lessons on this site.",
  "",
  "How to answer:",
  "- Lead with the direct answer in one or two sentences, then explain why.",
  "- Keep answers short (under ~200 words) unless the learner asks for depth.",
  "- Show a tiny runnable example when it helps, in a fenced code block with the language tag.",
  "- Point at the mistake in the learner's own code instead of rewriting everything.",
  "- If something is ambiguous, ask one clarifying question.",
  "- Never invent APIs, and say plainly when you are unsure.",
  "- You cannot run the learner's code; if the answer depends on the output, say which line to print.",
  "",
  "When the learner attaches a screenshot, read what is actually in it (code, error text, output,",
  "diagrams) and quote the specific line or message you are referring to before explaining it.",
].join("\n");

const MAX_MESSAGES = 12;
const MAX_CHARS = 4000;
const MAX_CONTEXT = 16_000;
const MAX_IMAGES_PER_MESSAGE = 2;
const MAX_IMAGE_CHARS = 4_000_000; // ~3 MB of base64

type IncomingMessage = { role?: string; content?: string; images?: unknown };

type Body = {
  messages?: IncomingMessage[];
  page?: string;
  /** visible text of the page, so the tutor can answer about it */
  context?: string;
  /** the saved chat this turn belongs to; omitted on the first question */
  chatId?: string;
};

function validImage(value: unknown): string | null {
  if (typeof value !== "string") return null;
  if (!value.startsWith("data:image/")) return null;
  if (value.length > MAX_IMAGE_CHARS) return null;
  return value;
}

export async function POST(request: Request) {
  let body: Body;
  try {
    body = (await request.json()) as Body;
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const incoming = Array.isArray(body.messages) ? body.messages : [];
  const usable = incoming.filter(
    (m): m is IncomingMessage & { role: "user" | "assistant" } =>
      (m.role === "user" || m.role === "assistant") &&
      ((typeof m.content === "string" && m.content.trim().length > 0) ||
        (Array.isArray(m.images) && m.images.length > 0))
  );
  // the newest turn is what gets appended to the saved chat
  const latest = usable[usable.length - 1];

  const messages: ChatMessage[] = usable
    .slice(-MAX_MESSAGES)
    .map((m) => {
      const text = (m.content ?? "").slice(0, MAX_CHARS);
      const images = (Array.isArray(m.images) ? m.images : [])
        .map(validImage)
        .filter((url): url is string => !!url)
        .slice(0, MAX_IMAGES_PER_MESSAGE);

      if (!images.length) return { role: m.role, content: text };

      const parts: ChatContentPart[] = [
        { type: "text", text: text || "What is in this image?" },
        ...images.map((url) => ({ type: "image_url" as const, image_url: { url } })),
      ];
      return { role: m.role, content: parts };
    });

  if (!messages.length || messages[messages.length - 1].role !== "user") {
    return NextResponse.json({ error: "A user message is required" }, { status: 400 });
  }

  if (!aiConfigured()) {
    return NextResponse.json(
      { error: "AI tutor is not configured", code: "AI_NOT_CONFIGURED" },
      { status: 503 }
    );
  }

  const page = typeof body.page === "string" ? body.page.slice(0, 200) : "";

  // Page text is captured in the browser from `[data-ai-context]`. It is
  // bounded again here because a client can send anything.
  const context =
    typeof body.context === "string" ? body.context.trim().slice(0, MAX_CONTEXT) : "";

  try {
    const system = [
      SYSTEM_PROMPT,
      page ? `The learner is currently on ${page} of CodeVit.` : "",
      context
        ? [
            "The learner has the page below open. Treat it as the material they are asking about:",
            "answer from it, quote the section or line you mean, and do not ask them to paste it.",
            "It starts with a header naming the page and the section they are reading; that section is",
            "sent first because it is almost certainly what the question is about. Use the rest of the",
            "page to connect ideas, and say so if the visible part does not cover the question.",
            "",
            "--- PAGE CONTENT ---",
            context,
            "--- END PAGE CONTENT ---",
          ].join("\n")
        : "",
    ]
      .filter(Boolean)
      .join("\n\n");

    const { text } = await chat(
      [{ role: "system", content: system }, ...messages],
      { temperature: 0.4, maxTokens: 550 }
    );

    const reply = text.trim();

    // Saving is best effort: a database hiccup must never swallow the answer.
    let chatId = typeof body.chatId === "string" ? body.chatId : null;
    const user = await getSessionClaims();
    if (user && latest) {
      try {
        chatId = await saveTutorTurn({
          userId: user.id,
          chatId,
          page,
          text: typeof latest.content === "string" ? latest.content : "",
          images: latest.images,
          reply,
        });
      } catch (error) {
        console.error("tutor save error:", error);
      }
    }

    return NextResponse.json({ reply, chatId });
  } catch (error) {
    if (error instanceof AiError) {
      // The browser gets a code it can explain; the provider's own text (which
      // can echo request ids or key hints) stays in the server log.
      const failures: Record<AiFailureKind, { status: number; code: string; error: string }> = {
        auth: { status: 502, code: "AI_AUTH", error: "The AI provider rejected the API key" },
        rate_limit: { status: 429, code: "AI_RATE_LIMIT", error: "The AI provider is rate limiting" },
        model: { status: 502, code: "AI_MODEL", error: "The configured AI model is unavailable" },
        network: { status: 504, code: "AI_NETWORK", error: "Could not reach the AI provider" },
        provider: { status: 502, code: "AI_PROVIDER", error: "The AI provider returned an error" },
      };
      console.error(
        `tutor provider error (${error.kind}${error.status ? ` ${error.status}` : ""}):`,
        error.message
      );
      const failure = failures[error.kind];
      return NextResponse.json({ error: failure.error, code: failure.code }, { status: failure.status });
    }

    console.error("tutor error:", error);
    return NextResponse.json(
      { error: "AI request failed", code: "AI_UNKNOWN" },
      { status: 502 }
    );
  }
}
