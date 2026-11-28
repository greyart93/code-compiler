/**
 * Bridge between page-level "ask the AI" boxes (the lesson's AI section) and
 * the floating tutor mounted in the root layout.
 *
 * A DOM event keeps the two decoupled: no provider, no shared store, and the
 * widget stays the only place that owns conversations, saving and history.
 */

export const ASK_AI_EVENT = "codevit:ask-ai";

export type AskAiDetail = { question: string };

/** Ask the tutor something on the reader's behalf. */
export function askAi(question: string) {
  const clean = question.trim();
  if (!clean || typeof window === "undefined") return;
  window.dispatchEvent(
    new CustomEvent<AskAiDetail>(ASK_AI_EVENT, { detail: { question: clean } })
  );
}
