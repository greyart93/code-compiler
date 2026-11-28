"use client";

import { useState } from "react";
import { Check, Copy, Play } from "lucide-react";
import type { GuideCode } from "@/lib/guide-types";
import { isRunnableSnippet, languageLabel } from "@/lib/language";

/**
 * The runnable sample that follows a guide section's prose. It is deliberately
 * the same code the playground accepts: a language key plus source, so "open in
 * playground" hands over exactly what the reader was looking at.
 */
export function GuideCodePanel({ code }: { code: GuideCode }) {
  const [copied, setCopied] = useState(false);
  const runnable = isRunnableSnippet(code.language, code.source);
  const playgroundHref = runnable
    ? `/playground?lang=${encodeURIComponent(code.language)}&code=${encodeURIComponent(code.source)}`
    : null;

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(code.source);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1600);
    } catch {
      setCopied(false);
    }
  };

  return (
    <figure className="mt-6 overflow-hidden rounded-2xl border border-border bg-card">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3.5 py-2">
        <span className="mono-label !text-[9.5px]">{languageLabel(code.language)}</span>
        <div className="flex items-center gap-1.5">
          <button
            type="button"
            onClick={copy}
            className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11.5px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            {copied ? <Check className="size-3" /> : <Copy className="size-3" />}
            {copied ? "Copied" : "Copy"}
          </button>
          {playgroundHref && (
            <a
              href={playgroundHref}
              className="inline-flex items-center gap-1.5 rounded-md px-2 py-1 text-[11.5px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <Play className="size-3" /> Open in playground
            </a>
          )}
        </div>
      </div>
      <pre className="max-w-full overflow-x-auto px-3.5 py-3 text-[12.5px] leading-relaxed">
        <code className="font-mono">{code.source}</code>
      </pre>
    </figure>
  );
}
