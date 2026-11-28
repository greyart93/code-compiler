import "server-only";

/**
 * AI adapter for IRIS.
 *
 * Uses any OpenAI-compatible /chat/completions endpoint.
 *
 * Default provider: Groq (https://console.groq.com) — free tier, no card,
 * and it does not train on or retain inference data by default.
 *   OPENAI_API_KEY   → your Groq API key (starts with "gsk_...");
 *                      GROQ_API_KEY is accepted as an alias
 *   OPENAI_BASE_URL  (default https://api.groq.com/openai/v1)
 *   OPENAI_MODEL     (default openai/gpt-oss-120b — was llama-3.3-70b-versatile,
 *                     which Groq retired; check the Groq models page for current IDs)
 *
 * Other OpenAI-compatible providers work too — just point OPENAI_BASE_URL
 * elsewhere, e.g. Gemini: https://generativelanguage.googleapis.com/v1beta/openai/
 * or OpenAI: https://api.openai.com/v1
 *
 * With no key configured, every call falls back to a deterministic local
 * "simulated" reply so interviews still work end-to-end (clearly labelled).
 */

export type ChatContentPart =
  | { type: "text"; text: string }
  | { type: "image_url"; image_url: { url: string } };

export type ChatMessage = {
  role: "system" | "user" | "assistant";
  /** plain text, or OpenAI-style parts when the turn carries an image */
  content: string | ChatContentPart[];
};

export type AiFailureKind = "auth" | "rate_limit" | "model" | "provider" | "network";

/**
 * A provider failure with a kind the UI can explain (bad key, rate limit,
 * retired model, network) instead of a raw HTTP dump. The message stays
 * server-side: routes log it and send a friendly code to the browser.
 */
export class AiError extends Error {
  kind: AiFailureKind;
  status?: number;

  constructor(kind: AiFailureKind, message: string, status?: number) {
    super(message);
    this.name = "AiError";
    this.kind = kind;
    this.status = status;
  }
}

function failureKind(status: number, detail: string): AiFailureKind {
  if (status === 401 || status === 403) return "auth";
  if (status === 429) return "rate_limit";
  if (isMissingModel(status, detail)) return "model";
  return "provider";
}

const BASE_URL = (process.env.OPENAI_BASE_URL ?? "https://api.groq.com/openai/v1").replace(/\/$/, "");
const MODEL = process.env.OPENAI_MODEL ?? "openai/gpt-oss-120b";

/**
 * Models to try when a turn contains an image.
 *
 * Groq's default chat model is text-only, so image turns need a multimodal
 * model. Its vision lineup changes often (the Llama 4 and Qwen 3.6 vision IDs
 * have both been retired), so this is an ordered fallback list: the first model
 * that exists for the key wins. Set OPENAI_VISION_MODEL to pin one.
 */
function visionCandidates(explicit?: string): string[] {
  const preferred = [
    explicit,
    process.env.OPENAI_VISION_MODEL,
    ...(BASE_URL.includes("groq")
      ? [
          "qwen/qwen3.8-27b",
          "meta-models/muse-spark-open",
          "meta-llama/llama-4-maverick-17b-128e-instruct",
        ]
      : [MODEL]),
  ].filter((m): m is string => typeof m === "string" && m.length > 0);
  return [...new Set(preferred)];
}

function carriesImage(messages: ChatMessage[]): boolean {
  return messages.some(
    (m) => Array.isArray(m.content) && m.content.some((part) => part.type === "image_url")
  );
}

/** provider said the model does not exist for this key — try the next candidate */
function isMissingModel(status: number, detail: string): boolean {
  return (
    status === 404 &&
    /model_not_found|does not exist|do not have access|no access/i.test(detail)
  );
}

export function aiConfigured(): boolean {
  return !!(process.env.OPENAI_API_KEY ?? process.env.GROQ_API_KEY);
}

export async function chat(
  messages: ChatMessage[],
  opts: { temperature?: number; maxTokens?: number; model?: string } = {}
): Promise<{ text: string; simulated: boolean }> {
  const key = process.env.OPENAI_API_KEY ?? process.env.GROQ_API_KEY;
  if (!key) {
    return { text: fallbackReply(messages), simulated: true };
  }

  const models = carriesImage(messages) ? visionCandidates(opts.model) : [opts.model ?? MODEL];
  let res: Response | null = null;
  let failure = "";

  for (const [index, model] of models.entries()) {
    let response: Response;
    try {
      response = await fetch(`${BASE_URL}/chat/completions`, {
        method: "POST",
        headers: { Authorization: `Bearer ${key}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model,
          messages,
          temperature: opts.temperature ?? 0.7,
          max_tokens: opts.maxTokens ?? 500,
        }),
      });
    } catch (error) {
      throw new AiError(
        "network",
        error instanceof Error ? error.message : "AI provider unreachable"
      );
    }
    res = response;

    if (response.ok) break;

    failure = await response.text().catch(() => "");
    const last = index === models.length - 1;
    if (last || !isMissingModel(response.status, failure)) {
      throw new AiError(
        failureKind(response.status, failure),
        `AI provider error ${response.status}: ${failure.slice(0, 200)}`,
        response.status
      );
    }
  }

  if (!res) {
    throw new AiError("provider", `AI provider error: ${failure.slice(0, 200)}`);
  }

  if (!res.ok) {
    throw new AiError(
      failureKind(res.status, failure),
      `AI provider error: ${failure.slice(0, 200)}`,
      res.status
    );
  }

  const data = await res.json();
  const message = data.choices?.[0]?.message ?? {};
  // reasoning models may return their chain of thought separately
  const text = message.content ?? message.reasoning ?? "";
  return { text, simulated: false };
}

/** JSON-only completion (used for answer evaluation). Throws on malformed JSON after retries. */
export async function chatJSON<T>(
  messages: ChatMessage[],
  opts: { temperature?: number } = {}
): Promise<T> {
  const out = await chat(messages, { temperature: opts.temperature ?? 0.2, maxTokens: 400 });
  if (out.simulated) throw new Error("AI_NOT_CONFIGURED");
  // tolerate ```json fences
  const m = out.text.match(/\{[\s\S]*\}/);
  if (!m) throw new Error("AI_BAD_JSON");
  return JSON.parse(m[0]) as T;
}

/** Deterministic scripted reply when no provider key is set — keeps interviews usable. */
function textOf(content: ChatMessage["content"]): string {
  return typeof content === "string"
    ? content
    : content
        .filter((part): part is { type: "text"; text: string } => part.type === "text")
        .map((part) => part.text)
        .join(" ");
}

function fallbackReply(messages: ChatMessage[]): string {
  const lastMessage = [...messages].reverse().find((m) => m.role === "user");
  const last = lastMessage ? textOf(lastMessage.content) : "";
  return `— IRIS runs in offline mode (no OPENAI_API_KEY configured), so I can't generate live speech or evaluate answers with a real model. Here's how I'd proceed: your last message was "${last.slice(0, 120)}". Once a Groq key is set, I ask interview questions, listen through your microphone, transcribe with the browser's speech API, and score each answer with feedback.`;
}
