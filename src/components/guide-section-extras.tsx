"use client";

import { Code2, HelpCircle, ListChecks, Plus, Swords, Trash2, Video } from "lucide-react";
import { LANGUAGES } from "@/lib/language";
import { GUIDE_LIMITS, parseEmbed, type GuideCode, type GuideQuestion } from "@/lib/guide-types";

const INPUT =
  "w-full rounded-lg border border-border bg-background px-2.5 py-1.5 text-[12.5px] outline-none transition-colors placeholder:text-muted-foreground focus:border-primary/60";
const SELECT =
  "rounded-lg border border-border bg-background px-2 py-1.5 text-[12px] outline-none transition-colors focus:border-primary/60";

/** Only the playground's own keys are offered, so saved code always runs. */
const RUNNABLE_LANGUAGES = LANGUAGES.filter((language) => language.value !== "web");

export function GuideSectionExtras({
  code,
  videoUrl,
  questions,
  onCodeChange,
  onVideoChange,
  onQuestionsChange,
}: {
  code: GuideCode | null;
  videoUrl: string | null;
  questions: GuideQuestion[];
  onCodeChange: (code: GuideCode | null) => void;
  onVideoChange: (url: string | null) => void;
  onQuestionsChange: (questions: GuideQuestion[]) => void;
}) {
  const patchQuestion = (index: number, next: GuideQuestion) =>
    onQuestionsChange(questions.map((question, i) => (i === index ? next : question)));

  const removeQuestion = (index: number) =>
    onQuestionsChange(questions.filter((_, i) => i !== index));

  const addMcq = () =>
    onQuestionsChange([
      ...questions,
      { type: "mcq", prompt: "", options: ["", ""], answer: 0 },
    ]);

  const addChallenge = () =>
    onQuestionsChange([
      ...questions,
      {
        type: "challenge",
        problem: "",
        language: "javascript",
        starterCode: "",
        tests: [{ input: "", expected: "", label: "" }],
      },
    ]);

  const atLimit = questions.length >= GUIDE_LIMITS.questions;

  return (
    <div className="mt-3 grid gap-3 rounded-xl border border-dashed border-border p-3">
      {/* ── code sample ─────────────────────────────────────────────── */}
      {code ? (
        <div className="grid gap-2">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <span className="mono-label flex items-center gap-1.5 !text-[9px]">
              <Code2 className="size-3" /> Code sample
            </span>
            <div className="flex items-center gap-2">
              <select
                value={code.language}
                onChange={(event) => onCodeChange({ ...code, language: event.target.value })}
                aria-label="Code sample language"
                className={SELECT}
              >
                {RUNNABLE_LANGUAGES.map((language) => (
                  <option key={language.value} value={language.value}>
                    {language.label}
                  </option>
                ))}
              </select>
              <button
                type="button"
                onClick={() => onCodeChange(null)}
                aria-label="Remove code sample"
                className="grid size-7 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 className="size-3.5" />
              </button>
            </div>
          </div>
          <textarea
            value={code.source}
            onChange={(event) => onCodeChange({ ...code, source: event.target.value })}
            spellCheck={false}
            rows={6}
            placeholder="// the sample the reader can run"
            aria-label="Code sample source"
            className={`${INPUT} resize-y font-mono text-[12px]`}
          />
        </div>
      ) : (
        <button
          type="button"
          onClick={() => onCodeChange({ language: "javascript", source: "" })}
          className="inline-flex w-fit items-center gap-1.5 text-[12px] font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <Plus className="size-3.5" /> Add a runnable code sample
        </button>
      )}

      {/* ── questions ───────────────────────────────────────────────── */}
      {/* video */}
      <div className="grid gap-1.5">
        <span className="mono-label flex items-center gap-1.5 !text-[9px]">
          <Video className="size-3" /> Video (optional)
        </span>
        <input
          value={videoUrl ?? ""}
          onChange={(event) => onVideoChange(event.target.value)}
          placeholder="https://www.youtube.com/watch?v=… or a Vimeo link"
          aria-label="Section video URL"
          className={INPUT}
        />
        {videoUrl ? (
          <span
            className={
              parseEmbed(videoUrl) ? "text-[11px] text-muted-foreground" : "text-[11px] text-red-500"
            }
          >
            {parseEmbed(videoUrl)
              ? "Embeds above this section's prose."
              : "That is not a YouTube or Vimeo link — it will not be saved."}
          </span>
        ) : null}
      </div>

      <div className="grid gap-2.5">
        <span className="mono-label flex items-center gap-1.5 !text-[9px]">
          <ListChecks className="size-3" /> Questions
        </span>

        {questions.map((question, index) => (
          <div key={index} className="grid gap-2 rounded-xl border border-border bg-card/60 p-2.5">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="mono-label flex items-center gap-1.5 !text-[8.5px]">
                {question.type === "mcq" ? <HelpCircle className="size-3" /> : <Swords className="size-3" />}
                {question.type === "mcq" ? "MCQ" : "Coding challenge"}
              </span>
              <button
                type="button"
                onClick={() => removeQuestion(index)}
                aria-label={`Remove question ${index + 1}`}
                className="grid size-6 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
              >
                <Trash2 className="size-3" />
              </button>
            </div>

            {/* mcq has a `prompt`; a challenge has `problem`, the same field a
                lesson challenge uses (this is one shared `Exercise` now). */}
            <input
              value={question.type === "mcq" ? question.prompt : question.problem}
              onChange={(event) =>
                patchQuestion(
                  index,
                  question.type === "mcq"
                    ? { ...question, prompt: event.target.value }
                    : { ...question, problem: event.target.value }
                )
              }
              maxLength={GUIDE_LIMITS.questionPrompt}
              placeholder={
                question.type === "mcq" ? "What does this snippet print?" : "Write a function that…"
              }
              aria-label={`Question ${index + 1} prompt`}
              className={INPUT}
            />

            {question.type === "mcq" ? (
              <div className="grid gap-1.5">
                {question.options.map((option, optionIndex) => (
                  <div key={optionIndex} className="flex items-center gap-1.5">
                    <input
                      type="radio"
                      name={`answer-${index}`}
                      checked={question.answer === optionIndex}
                      onChange={() => patchQuestion(index, { ...question, answer: optionIndex })}
                      aria-label={`Option ${optionIndex + 1} is correct`}
                      className="size-3.5 accent-[var(--primary)]"
                    />
                    <input
                      value={option}
                      onChange={(event) =>
                        patchQuestion(index, {
                          ...question,
                          options: question.options.map((value, i) =>
                            i === optionIndex ? event.target.value : value
                          ),
                        })
                      }
                      placeholder={`Option ${String.fromCharCode(65 + optionIndex)}`}
                      aria-label={`Option ${optionIndex + 1}`}
                      className={`${INPUT} flex-1`}
                    />
                    <button
                      type="button"
                      onClick={() =>
                        patchQuestion(index, {
                          ...question,
                          options: question.options.filter((_, i) => i !== optionIndex),
                          answer: Math.min(
                            question.answer,
                            Math.max(0, question.options.length - 2)
                          ),
                        })
                      }
                      disabled={question.options.length <= 2}
                      aria-label={`Remove option ${optionIndex + 1}`}
                      className="grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-30"
                    >
                      <Trash2 className="size-3" />
                    </button>
                  </div>
                ))}
                {question.options.length < GUIDE_LIMITS.questionOptions && (
                  <button
                    type="button"
                    onClick={() =>
                      patchQuestion(index, { ...question, options: [...question.options, ""] })
                    }
                    className="inline-flex w-fit items-center gap-1 text-[11.5px] font-medium text-muted-foreground transition-colors hover:text-foreground"
                  >
                    <Plus className="size-3" /> Add option
                  </button>
                )}
                <input
                  value={question.explanation ?? ""}
                  onChange={(event) =>
                    patchQuestion(index, { ...question, explanation: event.target.value })
                  }
                  placeholder="Why that answer is right (shown after answering)"
                  aria-label={`Question ${index + 1} explanation`}
                  className={INPUT}
                />
              </div>
            ) : (
              <div className="grid gap-1.5">
                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={question.language}
                    onChange={(event) =>
                      patchQuestion(index, { ...question, language: event.target.value })
                    }
                    aria-label={`Question ${index + 1} language`}
                    className={SELECT}
                  >
                    {RUNNABLE_LANGUAGES.map((language) => (
                      <option key={language.value} value={language.value}>
                        {language.label}
                      </option>
                    ))}
                  </select>
                  <input
                    value={question.hint ?? ""}
                    onChange={(event) =>
                      patchQuestion(index, { ...question, hint: event.target.value })
                    }
                    placeholder="Optional hint"
                    aria-label={`Question ${index + 1} hint`}
                    className={`${INPUT} min-w-[140px] flex-1`}
                  />
                </div>
                <textarea
                  value={question.starterCode}
                  onChange={(event) =>
                    patchQuestion(index, { ...question, starterCode: event.target.value })
                  }
                  spellCheck={false}
                  rows={4}
                  placeholder="Starter code the reader edits"
                  aria-label={`Question ${index + 1} starter code`}
                  className={`${INPUT} resize-y font-mono text-[12px]`}
                />

                <div className="grid gap-1.5">
                  <span className="mono-label !text-[8px]">Test cases</span>
                  {question.tests.map((test, testIndex) => (
                    <div key={testIndex} className="grid gap-1.5 sm:grid-cols-3">
                      <input
                        value={test.input ?? ""}
                        onChange={(event) =>
                          patchQuestion(index, {
                            ...question,
                            tests: question.tests.map((value, i) =>
                              i === testIndex ? { ...value, input: event.target.value } : value
                            ),
                          })
                        }
                        placeholder="stdin"
                        aria-label={`Test ${testIndex + 1} input`}
                        className={`${INPUT} font-mono text-[11.5px]`}
                      />
                      <input
                        value={test.expected}
                        onChange={(event) =>
                          patchQuestion(index, {
                            ...question,
                            tests: question.tests.map((value, i) =>
                              i === testIndex ? { ...value, expected: event.target.value } : value
                            ),
                          })
                        }
                        placeholder="expected stdout"
                        aria-label={`Test ${testIndex + 1} expected output`}
                        className={`${INPUT} font-mono text-[11.5px]`}
                      />
                      <div className="flex items-center gap-1.5">
                        <input
                          value={test.label ?? ""}
                          onChange={(event) =>
                            patchQuestion(index, {
                              ...question,
                              tests: question.tests.map((value, i) =>
                                i === testIndex ? { ...value, label: event.target.value } : value
                              ),
                            })
                          }
                          placeholder="label (optional)"
                          aria-label={`Test ${testIndex + 1} label`}
                          className={INPUT}
                        />
                        <button
                          type="button"
                          onClick={() =>
                            patchQuestion(index, {
                              ...question,
                              tests: question.tests.filter((_, i) => i !== testIndex),
                            })
                          }
                          disabled={question.tests.length <= 1}
                          aria-label={`Remove test ${testIndex + 1}`}
                          className="grid size-6 shrink-0 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive disabled:opacity-30"
                        >
                          <Trash2 className="size-3" />
                        </button>
                      </div>
                    </div>
                  ))}
                  {question.tests.length < GUIDE_LIMITS.questionTests && (
                    <button
                      type="button"
                      onClick={() =>
                        patchQuestion(index, {
                          ...question,
                          tests: [...question.tests, { input: "", expected: "", label: "" }],
                        })
                      }
                      className="inline-flex w-fit items-center gap-1 text-[11.5px] font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <Plus className="size-3" /> Add test
                    </button>
                  )}
                </div>
              </div>
            )}
          </div>
        ))}

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={addMcq}
            disabled={atLimit}
            className="btn btn-outline !h-7 !px-2.5 !text-[11.5px]"
          >
            <HelpCircle className="size-3" /> Add MCQ
          </button>
          <button
            type="button"
            onClick={addChallenge}
            disabled={atLimit}
            className="btn btn-outline !h-7 !px-2.5 !text-[11.5px]"
          >
            <Swords className="size-3" /> Add coding challenge
          </button>
          {atLimit && (
            <span className="text-[11px] text-muted-foreground">
              {GUIDE_LIMITS.questions} per section is the cap
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
