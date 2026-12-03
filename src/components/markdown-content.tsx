"use client";

import { useEffect, useMemo, useRef } from "react";
import { Marked } from "marked";
import { hljs } from "@/lib/highlight";
import { isRunnableSnippet, resolveLanguage } from "@/lib/language";
import { colabCardHtml, parseColabDirective } from "@/lib/colab";

/**
 * Obsidian-style markdown renderer for Learn lessons.
 * - ```lang fences → highlight.js highlighted <pre data-language="…">
 * - per-code-block "Run" button (delegated click → onRunCode(code))
 * - inline code, lists, bold etc. styled via .lesson-content CSS
 */

// marked is sync + single-threaded; hand the renderer the current block list
let renderCtx: { blocks: string[] } | null = null;

const COLAB_LINE = /^\s*:::\s*colab\b/i;

/**
 * `:::colab <notebook> [name]` on its own line becomes the hand-off card.
 * Colab refuses to be framed, so this is a link, not an iframe (see
 * src/lib/colab.ts). An unusable target drops the line instead of printing it.
 * The blank lines around the card keep marked reading it as an HTML block.
 */
function expandDirectives(md: string): string {
  if (!md.includes(":::colab")) return md;
  const out: string[] = [];
  for (const line of md.split("\n")) {
    if (!COLAB_LINE.test(line)) {
      out.push(line);
      continue;
    }
    const link = parseColabDirective(line);
    if (!link) continue;
    out.push("", colabCardHtml(link), "");
  }
  return out.join("\n");
}

function renderMarkdown(md: string): { html: string; blocks: string[] } {
  const blocks: string[] = [];
  const instance = new Marked({ gfm: true });
  instance.use({
    renderer: {
      code(src: string, lang?: string | null) {
        const info = (lang ?? "").trim().split(/\s+/).filter(Boolean);
        const language = info[0] || "text";
        // ```js no-run is an explicit opt-out for a single block.
        const noRun = info
          .slice(1)
          .some((flag) => /^(?:no-?run|norun|static)$/i.test(flag));
        const idx = blocks.length;
        blocks.push(src);
        let body: string;
        if (language !== "text" && hljs.getLanguage(language)) {
          try {
            body = hljs.highlight(src, { language, ignoreIllegals: true }).value;
          } catch {
            body = escapeHtml(src);
          }
        } else {
          body = escapeHtml(src);
        }
        // Only add a Run button when the fence maps to a runtime the playground
        // can execute *and* the snippet itself is actually runnable.
        const runLanguage = noRun ? null : resolveLanguage(language);
        const canRun = !!runLanguage && isRunnableSnippet(language, src);
        const preAttr = canRun
          ? ` data-md-block="${idx}" data-run-language="${runLanguage}" data-language="${escapeHtml(language)}"`
          : ` data-language="${escapeHtml(language)}"`;
        return `<pre${preAttr}><code class="hljs">${body}</code></pre>`;
      },
      codespan(text: string) {
        return `<code class="md-codespan">${text}</code>`;
      },
    },
  });
  renderCtx = { blocks };
  let html: string;
  try {
    html = instance.parse(expandDirectives(md)) as string;
  } finally {
    renderCtx = null;
  }
  return { html, blocks };
}

function escapeHtml(s: string): string {
  return s
    .replace(/&/g, "&")
    .replace(/</g, "<")
    .replace(/>/g, ">");
}

export function MarkdownContent({
  md,
  className,
  onRunCode,
}: {
  md: string;
  className?: string;
  /** Called when the user clicks a code block's Run button */
  onRunCode?: (code: string, language?: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const { html, blocks } = useMemo(() => renderMarkdown(md), [md]);
  const onRunRef = useRef(onRunCode);
  onRunRef.current = onRunCode;

  // Inject a Run button into every fenced block + one delegated click listener
  useEffect(() => {
    const el = containerRef.current;
    if (!el || !onRunCode) return;
    const btns: HTMLButtonElement[] = [];
    el.querySelectorAll<HTMLPreElement>("pre[data-md-block]").forEach((pre) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "md-run-btn";
      btn.setAttribute("aria-label", "Run this code in the Playground");
      btn.textContent = "▶ Run";
      pre.appendChild(btn);
      btns.push(btn);
    });
    const onClick = (e: MouseEvent) => {
      const target = e.target as HTMLElement;
      const btn = target.closest?.(".md-run-btn");
      if (!btn) return;
      const pre = btn.closest("pre[data-md-block]");
      const idx = Number(pre?.getAttribute("data-md-block") ?? -1);
      const language = pre?.getAttribute("data-run-language") ?? undefined;
      if (idx >= 0 && blocks[idx] !== undefined) onRunRef.current?.(blocks[idx], language);
    };
    el.addEventListener("click", onClick);
    return () => {
      el.removeEventListener("click", onClick);
      btns.forEach((b) => b.remove());
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [html, blocks]);

  return (
    <div
      ref={containerRef}
      className={className}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
}