"use client";

import { useState } from "react";
import { CheckCircle2, HelpCircle, Loader2, Play, Swords, XCircle } from "lucide-react";
import type { GuideChallenge, GuideQuestion } from "@/lib/guide-types";
import { languageLabel } from "@/lib/language";
import { runChallengeTests, type ChallengeResult } from "@/lib/challenge-runner";

/**
 * The practice under a guide section, in the same order a lesson uses: read,
 * run, then answer. MCQs are graded in the browser; a challenge runs its tests
 * through the same runner the lesson challenges use, so a reader can check real
 * code without leaving the guide.
 */
export function GuideQuestions({ questions }: { questions: GuideQuestion[] }) {
  if (questions.length === 0) return null;

  return (
    <section className="mt-7 grid gap-4">
      <p className="mono-label !text-[9.5px]">
        Practice · {questions.length} question{questions.length === 1 ? "" : "s"}
      </p>
      {questions.map((question, index) =>
        question.type === "mcq" ? (
          <McqCard key={index} question={question} index={index} />
        ) : (
          <ChallengeCard key={index} challenge={question} index={index} />
        )
      )}
    </section>
  );
}

function McqCard({
  question,
  index,
}: {
  question: Extract<GuideQuestion, { type: "mcq" }>;
  index: number;
}) {
  const [picked, setPicked] = useState<number | null>(null);
  const answered = picked !== null;
  const correct = picked === question.answer;

  return (
    <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex items-start gap-2.5">
        <HelpCircle className="mt-0.5 size-4 shrink-0 text-primary" />
        <p className="text-[14px] font-medium leading-snug">
          <span className="mono-label mr-2 !text-[9px]">Q{index + 1}</span>
          {question.prompt}
        </p>
      </div>

      <div className="mt-3.5 grid gap-1.5" role="group" aria-label={`Question ${index + 1}`}>
        {question.options.map((option, optionIndex) => {
          const isPicked = picked === optionIndex;
          const isAnswer = optionIndex === question.answer;
          const tone = !answered
            ? "border-border hover:border-primary/50 hover:bg-muted/40"
            : isAnswer
              ? "border-green-500/60 bg-green-500/[0.08]"
              : isPicked
                ? "border-red-500/60 bg-red-500/[0.08]"
                : "border-border opacity-70";
          return (
            <button
              key={optionIndex}
              type="button"
              onClick={() => setPicked(optionIndex)}
              aria-pressed={isPicked}
              className={`flex items-start gap-2.5 rounded-xl border px-3 py-2 text-left text-[13.5px] leading-snug transition-colors ${tone}`}
            >
              <span className="mono-label mt-0.5 shrink-0 !text-[9px]">
                {String.fromCharCode(65 + optionIndex)}
              </span>
              <span className="min-w-0 flex-1">{option}</span>
              {answered && isAnswer && <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-green-500" />}
              {answered && isPicked && !isAnswer && (
                <XCircle className="mt-0.5 size-3.5 shrink-0 text-red-500" />
              )}
            </button>
          );
        })}
      </div>

      {answered && (
        <div className="mt-3 text-[12.5px] leading-relaxed">
          <p className={correct ? "font-medium text-green-500" : "font-medium text-red-500"}>
            {correct ? "Correct." : "Not quite — the highlighted option is the answer."}
          </p>
          {question.explanation && (
            <p className="mt-1 text-muted-foreground">{question.explanation}</p>
          )}
        </div>
      )}
    </div>
  );
}

function ChallengeCard({
  challenge,
  index,
}: {
  challenge: GuideChallenge;
  index: number;
}) {
  const [code, setCode] = useState(challenge.starterCode);
  const [running, setRunning] = useState(false);
  const [results, setResults] = useState<ChallengeResult[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  const passed = results?.every((result) => result.pass) ?? false;

  const run = async () => {
    setRunning(true);
    setError(null);
    try {
      setResults(await runChallengeTests(code, challenge.language, challenge.tests));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "The run failed");
    } finally {
      setRunning(false);
    }
  };

  return (
    <div className="rounded-2xl border border-border bg-card p-4 sm:p-5">
      <div className="flex items-start gap-2.5">
        <Swords className="mt-0.5 size-4 shrink-0 text-primary" />
        <div className="min-w-0">
          <p className="text-[14px] font-medium leading-snug">
            <span className="mono-label mr-2 !text-[9px]">Q{index + 1}</span>
            {challenge.prompt}
          </p>
          <p className="mono-label mt-1.5 !text-[8.5px]">
            {languageLabel(challenge.language)} · {challenge.tests.length} test
            {challenge.tests.length === 1 ? "" : "s"}
          </p>
        </div>
      </div>

      <div className="mt-3.5 overflow-x-auto rounded-xl border border-border bg-background">
        <table className="w-full min-w-[380px] border-collapse text-left text-[12px]">
          <thead>
            <tr className="border-b border-border text-muted-foreground">
              <th className="px-3 py-1.5 font-medium">Input</th>
              <th className="px-3 py-1.5 font-medium">Expected output</th>
            </tr>
          </thead>
          <tbody>
            {challenge.tests.map((test, testIndex) => (
              <tr key={testIndex} className="border-b border-border/60 last:border-0">
                <td className="max-w-[220px] truncate px-3 py-1.5 font-mono text-[11.5px]">
                  {test.input ? test.input.replace(/\n/g, " ⏎ ") : "—"}
                </td>
                <td className="max-w-[220px] truncate px-3 py-1.5 font-mono text-[11.5px]">
                  {test.expected.replace(/\n/g, " ⏎ ")}
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <label className="mt-3 grid gap-1.5">
        <span className="mono-label !text-[9px]">Your code</span>
        <textarea
          value={code}
          onChange={(event) => setCode(event.target.value)}
          spellCheck={false}
          rows={Math.min(14, Math.max(4, code.split("\n").length + 1))}
          className="w-full resize-y rounded-xl border border-border bg-background px-3 py-2 font-mono text-[12.5px] leading-relaxed outline-none transition-colors focus:border-primary/60"
        />
      </label>

      <div className="mt-2.5 flex flex-wrap items-center gap-2">
        <button
          type="button"
          onClick={() => void run()}
          disabled={running || !code.trim()}
          className="btn btn-ink !h-8 !px-3 !text-[12px]"
        >
          {running ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}
          {running ? "Running tests…" : "Run tests"}
        </button>
        <a
          href={`/playground?lang=${encodeURIComponent(challenge.language)}&code=${encodeURIComponent(code)}`}
          className="btn btn-outline !h-8 !px-3 !text-[12px]"
        >
          Open in playground
        </a>
        <button
          type="button"
          onClick={() => {
            setCode(challenge.starterCode);
            setResults(null);
            setError(null);
          }}
          className="text-[12px] font-medium text-muted-foreground underline-offset-2 hover:underline"
        >
          Reset
        </button>
      </div>

      {challenge.hint && !passed && (
        <p className="mt-2 text-[12px] text-muted-foreground">Hint: {challenge.hint}</p>
      )}
      {error && <p className="mt-2 text-[12px] text-red-500">{error}</p>}

      {results && (
        <div className="mt-3 grid gap-1.5">
          {results.map((result, resultIndex) => (
            <div
              key={resultIndex}
              className="flex items-start gap-2 rounded-lg border border-border px-2.5 py-1.5 text-[12px]"
            >
              {result.pass ? (
                <CheckCircle2 className="mt-0.5 size-3.5 shrink-0 text-green-500" />
              ) : (
                <XCircle className="mt-0.5 size-3.5 shrink-0 text-red-500" />
              )}
              <span className="min-w-0 flex-1">
                <span className="font-medium">Test {resultIndex + 1}</span>
                {result.label ? <span className="text-muted-foreground"> · {result.label}</span> : null}
                {!result.pass && (
                  <span className="mt-0.5 block break-words font-mono text-[11px] text-muted-foreground">
                    expected {JSON.stringify(result.expected)} · got {JSON.stringify(result.actual)}
                  </span>
                )}
              </span>
            </div>
          ))}
          <p className={`text-[12.5px] font-medium ${passed ? "text-green-500" : "text-red-500"}`}>
            {passed ? "All tests pass." : "Some tests fail — fix the code and run again."}
          </p>
        </div>
      )}
    </div>
  );
}
