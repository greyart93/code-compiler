import { describe, expect, it } from "vitest";
import { applySplice, diffSplice, isTextSplice } from "@/lib/text-op";

describe("diffSplice", () => {
  it("describes a single insertion at the caret", () => {
    expect(diffSplice("abc", "abXc")).toEqual({ index: 2, remove: 0, insert: "X" });
  });

  it("describes a deletion", () => {
    expect(diffSplice("abcdef", "abef")).toEqual({ index: 2, remove: 2, insert: "" });
  });

  it("describes a replacement", () => {
    expect(diffSplice("hello world", "hello there")).toEqual({ index: 6, remove: 5, insert: "there" });
  });

  it("returns null when nothing changed", () => {
    expect(diffSplice("same", "same")).toBeNull();
  });

  it("handles typing at the start and the end", () => {
    expect(diffSplice("bc", "abc")).toEqual({ index: 0, remove: 0, insert: "a" });
    expect(diffSplice("ab", "abc")).toEqual({ index: 2, remove: 0, insert: "c" });
  });

  it("round-trips every edit", () => {
    const cases: [string, string][] = [
      ["", "x"],
      ["x", ""],
      ["let a = 1;", "let a = 12;"],
      ["const sum = (a, b) => a + b;", "const sum = (a, b) => a - b;"],
      ["line\nline", "line\n\nline"],
    ];
    for (const [before, after] of cases) {
      const splice = diffSplice(before, after);
      expect(splice).not.toBeNull();
      expect(applySplice(before, splice!)).toBe(after);
    }
  });
});

describe("applySplice", () => {
  it("applies a peer's splice to different text without exploding", () => {
    // two people typed at once: the offsets are theirs, ours may have moved
    expect(applySplice("abc", { index: 1, remove: 0, insert: "Z" })).toBe("aZbc");
    expect(applySplice("a", { index: 50, remove: 3, insert: "!" })).toBe("a!");
    expect(applySplice("abc", { index: -4, remove: -1, insert: "Q" })).toBe("Qabc");
  });

  it("is a no-op for an empty splice", () => {
    expect(applySplice("keep me", { index: 3, remove: 0, insert: "" })).toBe("keep me");
  });
});

describe("isTextSplice", () => {
  it("accepts a well-formed splice", () => {
    expect(isTextSplice({ index: 0, remove: 0, insert: "x" })).toBe(true);
  });

  it("rejects payloads from an older or broken client", () => {
    expect(isTextSplice(null)).toBe(false);
    expect(isTextSplice({ index: "1", remove: 0, insert: "x" })).toBe(false);
    expect(isTextSplice({ index: 0, remove: Number.NaN, insert: "x" })).toBe(false);
    expect(isTextSplice({ index: 0, remove: 0 })).toBe(false);
  });
});
