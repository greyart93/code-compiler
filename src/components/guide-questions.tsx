"use client";

import { LessonExercise } from "@/components/lesson-exercise";
import type { GuideQuestion } from "@/lib/guide-types";

/**
 * The practice under a guide section. It is the lesson's own exercise card —
 * same MCQ, same graded challenge, same runner — because a guide question is
 * an `Exercise`. Read → run → answer stays the order the reader is used to.
 *
 * Guides keep no progress state, so nothing is marked solved; the card still
 * shows whether each attempt was right.
 */
export function GuideQuestions({ questions }: { questions: GuideQuestion[] }) {
  if (questions.length === 0) return null;

  return (
    <section className="mt-7">
      <p className="mono-label !text-[9.5px]">
        Practice · {questions.length} question{questions.length === 1 ? "" : "s"}
      </p>
      {questions.map((question, index) => (
        <LessonExercise
          key={index}
          exercise={question}
          // a guide challenge names its runtime; an MCQ does not run anything
          language={question.type === "challenge" ? question.language ?? "javascript" : "javascript"}
        />
      ))}
    </section>
  );
}
