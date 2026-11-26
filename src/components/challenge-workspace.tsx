"use client";

import dynamic from "next/dynamic";
import { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { ArrowLeft, CheckCircle2, Loader2, Play, RotateCcw, XCircle } from "lucide-react";
import { aceModeFor } from "@/lib/language";
import { CHALLENGE_LANGUAGES } from "@/lib/challenge-languages";
import { runChallengeTests, type ChallengeResult, type ChallengeTest } from "@/lib/challenge-runner";
import { ExerciseMarkdown } from "@/components/exercise-markdown";

const AceEditor = dynamic(() => import("@/app/_editor/(AceEditor)/page"), { ssr: false });

/**
 * Full-screen, LeetCode-style workspace for a lesson challenge:
 *   left  → problem statement and example test cases
 *   right → the editor, with the run output and test results underneath
 *
 * The inline challenge card stays for quick reading; this is the comfortable
 * place to actually write and iterate on a solution.
 */
export function ChallengeWorkspace({
  problem,
  tests,
  lang,
  pickable,
  onLangChange,
  code,
  onCode,
  onReset,
  onClose,
  onSolved,
}: {
  problem: string;
  tests: ChallengeTest[];
  lang: string;
  /** the challenge can be solved in several languages */
  pickable: boolean;
  onLangChange: (language: string) => void;
  code: string;
  onCode: (value: string) => void;
  onReset: () => void;
  onClose: () => void;
  onSolved: () => void;
}) {
  const [results, setResults] = useState<ChallengeResult[] | null>(null);
  const [running, setRunning] = useState(false);

  const title = problem.match(/\*\*([^*]+)\*\*/)?.[1] ?? "Coding challenge";
  const passed = results?.filter((r) => r.pass).length ?? 0;

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", onKey);
      document.body.style.overflow = previous;
    };
  }, [onClose]);

  const run = async () => {
    if (running) return;
    setRunning(true);
    setResults(null);
    const out = await runChallengeTests(code, lang, tests);
    setResults(out);
    if (out.every((r) => r.pass)) onSolved();
    setRunning(false);
  };

  if (typeof document === "undefined") return null;

  return createPortal(
    <div
      className="fixed inset-0 z-[90] flex flex-col bg-background"
      role="dialog"
      aria-modal="true"
      aria-label={`${title} — full screen editor`}
    >
      <header className="flex h-14 shrink-0 items-center gap-3 border-b border-border px-3 sm:px-4">
        <button
          type="button"
          onClick={onClose}
          aria-label="Close the full screen editor"
          className="grid size-9 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <ArrowLeft className="size-4" />
        </button>
        <div className="min-w-0">
          <p className="truncate text-[13.5px] font-semibold leading-tight">{title}</p>
          <p className="hidden text-[11px] text-muted-foreground sm:block">
            Full screen editor · Esc to close
          </p>
        </div>

        <div className="ml-auto flex items-center gap-2">
          {pickable && (
            <div className="hidden items-center gap-1 sm:flex">
              {CHALLENGE_LANGUAGES.map((l) => (
                <button
                  key={l.value}
                  type="button"
                  onClick={() => {
                    if (l.value === lang) return;
                    onLangChange(l.value);
                    setResults(null);
                  }}
                  aria-pressed={l.value === lang}
                  className={`rounded-full border px-2.5 py-1 font-mono text-[11px] transition-colors ${
                    l.value === lang
                      ? "border-primary bg-primary text-primary-foreground"
                      : "border-border text-muted-foreground hover:border-primary/50 hover:text-foreground"
                  }`}
                >
                  {l.label}
                </button>
              ))}
            </div>
          )}
          <button
            type="button"
            onClick={() => void run()}
            disabled={running}
            className="inline-flex h-8 items-center gap-1.5 rounded-full bg-[var(--ink)] px-3.5 text-[12.5px] font-medium text-[var(--paper)] disabled:opacity-60"
          >
            {running ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}
            {running ? "Running…" : "Run tests"}
          </button>
        </div>
      </header>

      <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:grid lg:grid-cols-[minmax(0,400px)_minmax(0,1fr)] lg:overflow-hidden">
        {/* problem statement + examples */}
        <aside className="shrink-0 border-b border-border p-4 sm:p-5 lg:min-h-0 lg:overflow-y-auto lg:border-b-0 lg:border-r">
          <p className="mono-label !text-[9px]">Problem</p>
          <ExerciseMarkdown
            text={problem}
            className="mt-2 whitespace-pre-line text-[13.5px] leading-relaxed"
          />

          <p className="mono-label mt-6 !text-[9px]">Examples</p>
          <div className="mt-2 grid gap-2">
            {tests.map((t, i) => (
              <div key={i} className="rounded-xl border border-border p-3">
                <p className="text-[11.5px] font-medium text-muted-foreground">
                  {t.label ?? `case ${i + 1}`}
                </p>
                <div className="mt-2 grid gap-1.5 font-mono text-[11.5px]">
                  <p className="text-muted-foreground">
                    <span className="mr-2 text-[9px] uppercase tracking-wide">Input</span>
                    <span className="whitespace-pre-wrap text-foreground">{t.input || "(none)"}</span>
                  </p>
                  <p className="text-muted-foreground">
                    <span className="mr-2 text-[9px] uppercase tracking-wide">Output</span>
                    <span className="whitespace-pre-wrap text-foreground">{t.expected}</span>
                  </p>
                </div>
              </div>
            ))}
          </div>
        </aside>

        {/* editor + result panel */}
        <section className="flex min-h-[60dvh] min-w-0 flex-col lg:min-h-0">
          <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-border px-3">
            <div className="flex items-center gap-1 sm:hidden">
              {pickable &&
                CHALLENGE_LANGUAGES.map((l) => (
                  <button
                    key={l.value}
                    type="button"
                    onClick={() => {
                      if (l.value === lang) return;
                      onLangChange(l.value);
                      setResults(null);
                    }}
                    aria-pressed={l.value === lang}
                    className={`rounded-full border px-2 py-0.5 font-mono text-[10.5px] ${
                      l.value === lang
                        ? "border-primary bg-primary text-primary-foreground"
                        : "border-border text-muted-foreground"
                    }`}
                  >
                    {l.short}
                  </button>
                ))}
            </div>
            <span className="hidden font-mono text-[11px] text-muted-foreground sm:block">
              {CHALLENGE_LANGUAGES.find((l) => l.value === lang)?.label ?? lang}
            </span>
            <button
              type="button"
              onClick={() => {
                onReset();
                setResults(null);
              }}
              className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11.5px] text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              <RotateCcw className="size-3" /> Reset
            </button>
          </div>

          <div className="min-h-[42dvh] flex-1 lg:min-h-0">
            <AceEditor
              language={aceModeFor(lang)}
              theme="monokai"
              defaultCode=""
              scode={code}
              onValueChange={onCode}
              onRun={() => void run()}
              height="100%"
              fontSize={13}
            />
          </div>

          <div className="flex h-[34dvh] shrink-0 flex-col border-t border-border lg:h-[38%]">
            <div className="flex h-9 shrink-0 items-center justify-between gap-2 px-3">
              <p className="mono-label !text-[9px]">Test results</p>
              {results && (
                <span
                  className={`rounded-full px-2 py-0.5 text-[10.5px] font-medium tabular-nums ${
                    passed === results.length
                      ? "bg-green-500/15 text-green-600 dark:text-green-400"
                      : "bg-red-500/15 text-red-500"
                  }`}
                >
                  {passed} / {results.length} passed
                </span>
              )}
            </div>

            <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto px-3 pb-3">
              {!results && !running && (
                <p className="font-mono text-[11.5px] text-muted-foreground">
                  Run tests to see the output here.
                </p>
              )}
              {running && (
                <p className="flex items-center gap-2 font-mono text-[11.5px] text-muted-foreground">
                  <Loader2 className="size-3.5 animate-spin" /> Running your code…
                </p>
              )}
              {results?.map((r, i) => (
                <div
                  key={i}
                  className={`rounded-lg border p-2.5 font-mono text-[11.5px] ${
                    r.pass
                      ? "border-green-500/30 bg-green-500/[0.06]"
                      : "border-red-500/30 bg-red-500/[0.06]"
                  }`}
                >
                  <p className="flex items-center gap-1.5 font-sans text-[12px] font-medium">
                    {r.pass ? (
                      <CheckCircle2 className="size-3.5 text-green-500" />
                    ) : (
                      <XCircle className="size-3.5 text-red-500" />
                    )}
                    {r.label || `case ${i + 1}`}
                  </p>
                  {!r.pass && (
                    <div className="mt-1.5 grid gap-1">
                      <p className="text-muted-foreground">
                        expected: <span className="text-foreground">{r.expected}</span>
                      </p>
                      <p className="text-muted-foreground">
                        got:{" "}
                        <span className="whitespace-pre-wrap text-red-500">
                          {r.actual.trim() || "(no output)"}
                        </span>
                      </p>
                    </div>
                  )}
                </div>
              ))}
              {results && results.every((r) => r.pass) && (
                <p className="flex items-center gap-1.5 font-sans text-[12.5px] font-medium text-green-600 dark:text-green-400">
                  <CheckCircle2 className="size-4" /> All tests passed — nice!
                </p>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>,
    document.body
  );
}
