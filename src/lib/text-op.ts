/**
 * Minimal text splices for the shared code buffer.
 *
 * Both people type into the same buffer. Sending the whole text on every
 * keystroke meant whoever pushed last won and the other person's characters
 * vanished, so an edit travels as one splice — "delete `remove` chars at
 * `index`, then insert this" — which the other side applies to *its* text.
 */

export type TextSplice = {
  /** offset in the text the sender started from */
  index: number;
  /** how many characters were removed there */
  remove: number;
  /** what was typed in their place */
  insert: string;
};

/** the one splice that turns `before` into `after` (null when they are equal) */
export function diffSplice(before: string, after: string): TextSplice | null {
  if (before === after) return null;

  const max = Math.min(before.length, after.length);
  let start = 0;
  while (start < max && before[start] === after[start]) start++;

  let end = 0;
  while (
    end < max - start &&
    before[before.length - 1 - end] === after[after.length - 1 - end]
  ) {
    end++;
  }

  return {
    index: start,
    remove: before.length - start - end,
    insert: after.slice(start, after.length - end),
  };
}

/** apply a splice to a text; out-of-range values are clamped, never thrown */
export function applySplice(text: string, splice: TextSplice): string {
  const index = Math.max(0, Math.min(text.length, Math.floor(splice.index)));
  const remove = Math.max(0, Math.min(text.length - index, Math.floor(splice.remove)));
  return text.slice(0, index) + splice.insert + text.slice(index + remove);
}

/** validate a splice that arrived from the room before it touches the buffer */
export function isTextSplice(value: unknown): value is TextSplice {
  if (!value || typeof value !== "object") return false;
  const s = value as Partial<TextSplice>;
  return (
    typeof s.index === "number" &&
    Number.isFinite(s.index) &&
    typeof s.remove === "number" &&
    Number.isFinite(s.remove) &&
    typeof s.insert === "string"
  );
}
