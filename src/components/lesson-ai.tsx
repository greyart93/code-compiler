"use client";

import { useState } from "react";
import { ArrowUp, Sparkles } from "lucide-react";
import { askAi } from "@/lib/ask-ai";

const PROMPTS = [
  "Explain this lesson simply",
  "Why does this approach work?",
  "Give me a practice problem",
];

/**
 * The lesson's "AI brain": a doubt box under the notes that hands the question
 * to the tutor. The tutor reads the page text from `[data-ai-context]`, so the
 * learner never has to paste the lesson or re-explain where they are.
 */
export function LessonAi({ topic = "lesson" }: { topic?: string }) {
  const [question, setQuestion] = useState("");

  const ask = (text: string) => {
    const clean = text.trim();
    if (!clean) return;
    askAi(clean);
    setQuestion("");
  };

  return (
    <section className="mt-6 rounded-lg border bg-background/40">
      <div className="border-b px-4 py-3">
        <p className="flex flex-wrap items-center gap-2 text-sm font-medium">
          <Sparkles className="size-4 text-primary" /> Ask the AI about this {topic}
          <span className="ml-auto rounded-full border border-border px-2 py-0.5 text-[10px] text-muted-foreground">
            this page is in context
          </span>
        </p>
        <p className="mt-1 text-xs text-muted-foreground">
          It already sees this {topic}, so ask about anything on the page — no pasting.
        </p>
      </div>

      <div className="px-4 py-3">
        <form
          onSubmit={(e) => {
            e.preventDefault();
            ask(question);
          }}
          className="flex items-center gap-2"
        >
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="Where are you stuck?"
            aria-label="Ask about this lesson"
            className="h-9 min-w-0 flex-1 rounded-lg border border-border bg-card px-3 text-sm outline-none placeholder:text-muted-foreground focus:border-primary/50"
          />
          <button
            type="submit"
            disabled={!question.trim()}
            aria-label="Ask the AI tutor"
            className="grid size-9 shrink-0 place-items-center rounded-full bg-[var(--ink)] text-[var(--paper)] transition-opacity disabled:opacity-40"
          >
            <ArrowUp className="size-4" />
          </button>
        </form>

        <div className="mt-2.5 flex flex-wrap gap-1.5">
          {PROMPTS.map((prompt) => (
            <button
              key={prompt}
              type="button"
              onClick={() => ask(prompt)}
              className="rounded-full border border-border px-2.5 py-1 text-[11.5px] text-muted-foreground transition-colors hover:border-primary/40 hover:bg-primary/[0.04] hover:text-foreground"
            >
              {prompt}
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}
