"use client";

import { useEffect, useRef, useState } from "react";
import { usePathname } from "next/navigation";
import { ArrowUp, Bot, ImagePlus, Loader2, RotateCcw, Sparkles, X } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * Floating AI tutor ("ask about your doubts").
 *
 * Talks to /api/tutor, which reuses the app's OpenAI-compatible adapter
 * (src/lib/ai.ts). The widget is mounted once in the root layout so every
 * page can open it, and the current path is sent along so the tutor knows
 * which lesson the learner is reading.
 *
 * Images (screenshots of code, errors, output) can be attached, pasted in or
 * dropped on the box. They are downscaled in the browser first so a phone
 * screenshot does not turn into a multi-megabyte request.
 */

type Msg = { role: "user" | "assistant"; content: string; images?: string[] };

const SUGGESTIONS = [
  "Explain recursion with a small example",
  "Why is my loop printing the wrong value?",
  "What is the difference between a stack and a queue?",
  "Help me read this error message",
];

const MAX_IMAGES = 2;
const MAX_DIMENSION = 1200;

/** Downscale an image file to a data URL that is small enough to send. */
async function fileToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  // screenshots of code stay crisp as PNG; fall back to JPEG only when huge
  const png = canvas.toDataURL("image/png");
  return png.length > 1_800_000 ? canvas.toDataURL("image/jpeg", 0.82) : png;
}

// ─── tiny markdown: fenced code, **bold**, `inline code` ────────────────────

function Inline({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*|`[^`\n]+`)/g).map((chunk, i) => {
        if (chunk.startsWith("**") && chunk.endsWith("**")) {
          return <strong key={i}>{chunk.slice(2, -2)}</strong>;
        }
        if (chunk.startsWith("`") && chunk.endsWith("`")) {
          return (
            <code key={i} className="rounded bg-background/70 px-1 py-0.5 font-mono text-[12px]">
              {chunk.slice(1, -1)}
            </code>
          );
        }
        return <span key={i}>{chunk}</span>;
      })}
    </>
  );
}

function Rich({ text }: { text: string }) {
  const parts = text.split("```");
  return (
    <>
      {parts.map((part, i) => {
        if (i % 2 === 1) {
          const body = part.replace(/^[a-zA-Z0-9+#.-]*\n/, "").replace(/\n$/, "");
          return (
            <pre
              key={i}
              className="my-2 overflow-x-auto rounded-lg bg-[#1c1f26] px-3 py-2 font-mono text-[12px] leading-relaxed text-[#adbac7]"
            >
              <code>{body}</code>
            </pre>
          );
        }
        return (
          <p key={i} className="whitespace-pre-wrap">
            <Inline text={part} />
          </p>
        );
      })}
    </>
  );
}

// ─── widget ─────────────────────────────────────────────────────────────────

export function AiTutor() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<"setup" | "generic" | null>(null);
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, busy, error, open]);

  const addFiles = async (files: FileList | File[]) => {
    const picked = Array.from(files)
      .filter((f) => f.type.startsWith("image/"))
      .slice(0, Math.max(0, MAX_IMAGES - images.length));
    if (!picked.length) return;
    try {
      const urls = await Promise.all(picked.map(fileToDataUrl));
      setImages((prev) => [...prev, ...urls].slice(0, MAX_IMAGES));
    } catch {
      setError("generic");
    }
  };

  const send = async (text: string, attach: string[] = images) => {
    const question = text.trim();
    if ((!question && !attach.length) || busy) return;

    const next: Msg[] = [
      ...messages,
      { role: "user", content: question, ...(attach.length ? { images: attach } : {}) },
    ];
    setMessages(next);
    setInput("");
    setImages([]);
    setBusy(true);
    setError(null);

    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ messages: next, page: pathname }),
      });

      if (res.status === 503) {
        setError("setup");
        return;
      }
      if (!res.ok) {
        setError("generic");
        return;
      }

      const data = (await res.json()) as { reply?: string };
      if (!data.reply) {
        setError("generic");
        return;
      }
      setMessages([...next, { role: "assistant", content: data.reply }]);
    } catch {
      setError("generic");
    } finally {
      setBusy(false);
    }
  };

  const canSend = (input.trim().length > 0 || images.length > 0) && !busy;

  return (
    <>
      {open && (
        <div
          className="fixed inset-x-3 bottom-3 z-[75] flex max-h-[calc(100dvh-6rem)] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-[0_24px_60px_rgba(10,10,11,0.18)] sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-[390px]"
          role="dialog"
          aria-label="AI tutor"
        >
          <div className="flex items-center gap-2 border-b border-border px-4 py-3">
            <span className="grid size-7 place-items-center rounded-full bg-primary/12 text-primary">
              <Bot className="size-4" />
            </span>
            <div className="min-w-0 flex-1">
              <p className="text-[13px] font-semibold leading-tight">AI tutor</p>
              <p className="truncate text-[11px] text-muted-foreground">
                Ask anything — or send a screenshot
              </p>
            </div>
            {messages.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  setMessages([]);
                  setImages([]);
                  setError(null);
                  inputRef.current?.focus();
                }}
                aria-label="Start a new chat"
                className="grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <RotateCcw className="size-3.5" />
              </button>
            )}
            <button
              type="button"
              onClick={() => setOpen(false)}
              aria-label="Close the AI tutor"
              className="grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <X className="size-4" />
            </button>
          </div>

          <div ref={listRef} className="min-h-0 flex-1 space-y-3 overflow-y-auto px-4 py-4">
            {messages.length === 0 && !error && (
              <div className="space-y-3">
                <p className="text-[13px] leading-relaxed text-muted-foreground">
                  Hi — I can explain a concept, point at the bug in your code, or read a screenshot of
                  an error. What are you working on?
                </p>
                <div className="grid gap-1.5">
                  {SUGGESTIONS.map((s) => (
                    <button
                      key={s}
                      type="button"
                      onClick={() => void send(s, [])}
                      className="flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-left text-[12.5px] transition-colors hover:border-primary/40 hover:bg-primary/[0.04]"
                    >
                      <Sparkles className="size-3.5 shrink-0 text-primary" />
                      {s}
                    </button>
                  ))}
                </div>
              </div>
            )}

            {messages.map((m, i) => (
              <div
                key={i}
                className={cn(
                  "max-w-[92%] rounded-2xl px-3 py-2 text-[13px] leading-relaxed",
                  m.role === "user"
                    ? "ml-auto bg-[var(--ink)] text-[var(--paper)]"
                    : "bg-muted/60 text-foreground"
                )}
              >
                {m.images?.length ? (
                  <div className="mb-1.5 flex flex-wrap gap-1.5">
                    {m.images.map((src, j) => (
                      <a key={j} href={src} target="_blank" rel="noreferrer">
                        {/* eslint-disable-next-line @next/next/no-img-element */}
                        <img
                          src={src}
                          alt={`Attached screenshot ${j + 1}`}
                          className="max-h-40 rounded-lg border border-white/20 object-cover"
                        />
                      </a>
                    ))}
                  </div>
                ) : null}
                {m.role === "user" ? (
                  m.content ? (
                    <p className="whitespace-pre-wrap">{m.content}</p>
                  ) : null
                ) : (
                  <Rich text={m.content} />
                )}
              </div>
            ))}

            {busy && (
              <div className="flex items-center gap-2 rounded-2xl bg-muted/60 px-3 py-2 text-[13px] text-muted-foreground">
                <Loader2 className="size-3.5 animate-spin" /> Thinking…
              </div>
            )}

            {error === "setup" && (
              <div className="rounded-xl border border-dashed border-border p-3 text-[12.5px] leading-relaxed text-muted-foreground">
                <p className="font-medium text-foreground">The tutor isn&apos;t connected yet.</p>
                <p className="mt-1">
                  Add a free Groq key to <code className="font-mono text-[11.5px]">.env.local</code> as{" "}
                  <code className="font-mono text-[11.5px]">OPENAI_API_KEY</code> (from
                  console.groq.com), then restart the dev server. Everything else in CodeVit keeps working
                  without it.
                </p>
              </div>
            )}

            {error === "generic" && (
              <div className="rounded-xl border border-red-500/30 bg-red-500/[0.06] p-3 text-[12.5px] leading-relaxed">
                <p className="font-medium text-red-500">That didn&apos;t go through.</p>
                <p className="mt-1 text-muted-foreground">
                  Check your connection and try again — if you attached an image, try a smaller crop.
                </p>
              </div>
            )}
          </div>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              void send(input);
            }}
            className="border-t border-border p-3"
          >
            {images.length > 0 && (
              <div className="mb-2 flex flex-wrap gap-1.5">
                {images.map((src, i) => (
                  <div key={i} className="relative">
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={src}
                      alt={`Attachment ${i + 1}`}
                      className="size-14 rounded-lg border border-border object-cover"
                    />
                    <button
                      type="button"
                      onClick={() => setImages((prev) => prev.filter((_, j) => j !== i))}
                      aria-label={`Remove image ${i + 1}`}
                      className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full border border-border bg-card text-muted-foreground shadow-sm hover:text-foreground"
                    >
                      <X className="size-3" />
                    </button>
                  </div>
                ))}
              </div>
            )}

            <div className="flex items-end gap-1.5 rounded-xl border border-border bg-background px-2 py-1.5 focus-within:border-primary/50">
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                multiple
                className="hidden"
                onChange={(e) => {
                  if (e.target.files) void addFiles(e.target.files);
                  e.target.value = "";
                }}
              />
              <button
                type="button"
                onClick={() => fileRef.current?.click()}
                disabled={images.length >= MAX_IMAGES}
                aria-label="Attach an image"
                title="Attach a screenshot"
                className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40"
              >
                <ImagePlus className="size-[18px]" />
              </button>
              <textarea
                ref={inputRef}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onPaste={(e) => {
                  const files = Array.from(e.clipboardData.files);
                  if (files.length) {
                    e.preventDefault();
                    void addFiles(files);
                  }
                }}
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey) {
                    e.preventDefault();
                    if (canSend) void send(input);
                  }
                }}
                rows={1}
                placeholder={images.length ? "Add a note (optional)…" : "Ask a question or paste a screenshot…"}
                className="max-h-32 min-h-[26px] flex-1 resize-none bg-transparent py-1 text-[13px] leading-relaxed outline-none placeholder:text-muted-foreground"
              />
              <button
                type="submit"
                disabled={!canSend}
                aria-label="Send"
                className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--ink)] text-[var(--paper)] transition-opacity disabled:opacity-40"
              >
                <ArrowUp className="size-4" />
              </button>
            </div>
            <p className="mt-1.5 text-center text-[10.5px] text-muted-foreground">
              AI answers can be wrong — verify anything critical.
            </p>
          </form>
        </div>
      )}

      <button
        type="button"
        onClick={() => setOpen((o) => !o)}
        aria-label={open ? "Close the AI tutor" : "Ask the AI tutor"}
        aria-expanded={open}
        className={cn(
          "fixed bottom-4 right-4 z-[74] inline-flex h-11 items-center gap-2 rounded-full bg-[var(--ink)] px-3.5 text-[var(--paper)] shadow-[0_12px_30px_rgba(10,10,11,0.24)] transition-transform hover:-translate-y-0.5 sm:bottom-6 sm:right-6",
          open && "hidden"
        )}
      >
        <Bot className="size-[18px]" />
        <span className="hidden text-[13px] font-medium sm:inline">Ask AI</span>
      </button>
    </>
  );
}
