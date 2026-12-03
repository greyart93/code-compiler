import type { RoomQuestion } from "@/lib/use-live-room";

/**
 * Ready-made room scripts. Writing a 45-minute interview from an empty builder
 * every time is the reason rooms look improvised; a template is a starting
 * point the host edits, never a locked script.
 */
export type LiveTemplate = {
  id: string;
  label: string;
  blurb: string;
  language: string;
  /** everything between the intro and the closer */
  questions: RoomQuestion[];
};

export const LIVE_TEMPLATES: LiveTemplate[] = [
  {
    id: "frontend-mid",
    label: "Frontend · mid",
    blurb: "JavaScript fundamentals, then one UI-thinking coding task.",
    language: "javascript",
    questions: [
      { kind: "theory", q: "Explain the JavaScript event loop. What blocks it?", minutes: 8 },
      { kind: "theory", q: "When would you reach for useMemo or useCallback — and when is it wasted?", minutes: 8 },
      { kind: "theory", q: "How do you debug a component that re-renders too often?", minutes: 6 },
      {
        kind: "code",
        q: "Write a debounce(fn, ms) that keeps `this`, supports leading edges, and can be cancelled.",
        minutes: 15,
        language: "javascript",
      },
    ],
  },
  {
    id: "backend-api",
    label: "Backend · API design",
    blurb: "Data modelling and failure modes, then an idempotency exercise.",
    language: "python",
    questions: [
      { kind: "theory", q: "Walk me through designing a rate limiter for an HTTP API.", minutes: 8 },
      { kind: "theory", q: "What breaks first when a table hits 50 million rows?", minutes: 8 },
      { kind: "theory", q: "How do you make a payment endpoint idempotent?", minutes: 7 },
      {
        kind: "code",
        q: "Given a list of (start, end) meeting times, return the minimum number of rooms needed.",
        minutes: 15,
        language: "python",
      },
    ],
  },
  {
    id: "system-design",
    label: "System design",
    blurb: "Whiteboard-led: requirements, data model, scale, trade-offs.",
    language: "javascript",
    questions: [
      { kind: "theory", q: "Design a URL shortener. Start with the data model on the board.", minutes: 20 },
      { kind: "theory", q: "How do you serve a feed for 10 million users without a fan-out storm?", minutes: 12 },
      { kind: "open", q: "Which part of that design would you cut first if the deadline moved up a month?", minutes: 8 },
    ],
  },
  {
    id: "junior-screening",
    label: "Junior · screening",
    blurb: "Short, warm, and mostly fundamentals plus one small task.",
    language: "javascript",
    questions: [
      { kind: "theory", q: "What is the difference between let, const and var?", minutes: 5 },
      { kind: "theory", q: "What does a Promise do that a callback cannot?", minutes: 5 },
      { kind: "theory", q: "How would you find a bug that only happens in production?", minutes: 6 },
      {
        kind: "code",
        q: "Reverse the words in a sentence, keeping single spaces.",
        minutes: 10,
        language: "javascript",
      },
    ],
  },
];

export function templateById(id: string): LiveTemplate | undefined {
  return LIVE_TEMPLATES.find((t) => t.id === id);
}
