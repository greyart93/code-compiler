import { NextResponse } from "next/server";
import { aiConfigured, chat, type ChatContentPart, type ChatMessage } from "@/lib/ai";

/**
 * POST /api/tutor — the CodeVit AI tutor behind the floating chat widget.
 *
 * Body: {
 *   messages: { role: "user" | "assistant"; content?: string; images?: string[] }[];
 *   page?: string;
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
const MAX_IMAGES_PER_MESSAGE = 2;
const MAX_IMAGE_CHARS = 4_000_000; // ~3 MB of base64

type IncomingMessage = { role?: string; content?: string; images?: unknown };

type Body = {
  messages?: IncomingMessage[];
  page?: string;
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
  const messages: ChatMessage[] = incoming
    .filter(
      (m): m is IncomingMessage & { role: "user" | "assistant" } =>
        (m.role === "user" || m.role === "assistant") &&
        ((typeof m.content === "string" && m.content.trim().length > 0) ||
          (Array.isArray(m.images) && m.images.length > 0))
    )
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

  try {
    const { text } = await chat(
      [
        {
          role: "system",
          content: page
            ? `${SYSTEM_PROMPT}\n\nThe learner is currently on ${page} of CodeVit.`
            : SYSTEM_PROMPT,
        },
        ...messages,
      ],
      { temperature: 0.4, maxTokens: 550 }
    );

    return NextResponse.json({ reply: text.trim() });
  } catch (error) {
    const message = error instanceof Error ? error.message : "AI request failed";
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
