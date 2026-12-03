import { describe, expect, it } from "vitest";
import { chatKey, encodeChat, mergeChat, normalizeChat, CHAT_LIMIT, type StoredChat } from "@/lib/live-chat";

const line = (at: number, text: string, fromId = "u_host"): StoredChat => ({
  fromId,
  name: "Interviewer",
  text,
  at,
});

describe("chat thread merge", () => {
  it("keeps stored lines when a stale tab writes a shorter thread", () => {
    const stored = [line(1, "hello"), line(2, "use a queue"), line(3, "ok")];
    const staleTabView = [line(1, "hello")];

    const merged = mergeChat(stored, staleTabView);

    expect(merged.map((m) => m.text)).toEqual(["hello", "use a queue", "ok"]);
  });

  it("unions two tabs that saved at the same time", () => {
    const hostView = [line(1, "start"), line(2, "host question", "u_host")];
    const candidateView = [line(1, "start"), line(3, "candidate answer", "u_cand")];

    const merged = mergeChat(hostView, candidateView);

    expect(merged.map((m) => m.text)).toEqual(["start", "host question", "candidate answer"]);
  });

  it("is idempotent, so repeated saves cannot duplicate lines", () => {
    const thread = [line(1, "a"), line(2, "b")];
    const once = mergeChat([], thread);
    const twice = mergeChat(once, thread);
    expect(twice).toEqual(once);
  });

  it("dedupes by identity, not by object reference", () => {
    const merged = mergeChat([line(1, "same")], [{ ...line(1, "same"), name: "renamed" }]);
    expect(merged).toHaveLength(1);
    expect(merged[0].name).toBe("Interviewer");
  });

  it("treats the same text at a different time as two lines", () => {
    const merged = mergeChat([line(1, "yes")], [line(5, "yes")]);
    expect(merged).toHaveLength(2);
  });

  it("orders the union by time, then by arrival", () => {
    const merged = mergeChat([line(30, "late")], [line(10, "early"), line(20, "middle")]);
    expect(merged.map((m) => m.text)).toEqual(["early", "middle", "late"]);
  });

  it("keeps the newest lines when the thread is longer than the limit", () => {
    const many = Array.from({ length: CHAT_LIMIT + 25 }, (_, i) => line(i + 1, `m${i + 1}`));
    const merged = mergeChat([], many);
    expect(merged).toHaveLength(CHAT_LIMIT);
    expect(merged[0].text).toBe("m26");
    expect(merged.at(-1)?.text).toBe(`m${CHAT_LIMIT + 25}`);
  });

  it("ignores entries that are not chat lines", () => {
    const merged = mergeChat([line(1, "kept")], [null, 42, { text: 7 }, { text: "kept-no-time" }]);
    // a line without a timestamp sorts to the front of the thread, it is not dropped
    expect(merged.map((m) => m.text)).toEqual(["kept-no-time", "kept"]);
    expect(merged[0].at).toBe(0);
  });

  it("round-trips through the stored payload shape", () => {
    const thread = [line(1, "a"), line(2, "b", "u_cand")];
    const encoded = encodeChat(thread);
    expect(normalizeChat(JSON.parse(encoded))).toEqual(thread);
    expect(chatKey(thread[1])).toBe("u_cand\u00002\u0000b");
  });

  it("drops the oldest lines instead of truncating the JSON", () => {
    const thread = Array.from({ length: 40 }, (_, i) => line(i + 1, "x".repeat(200)));
    const encoded = encodeChat(thread, 2000);

    expect(encoded.length).toBeLessThanOrEqual(2000);
    const parsed = JSON.parse(encoded) as StoredChat[];
    expect(parsed.length).toBeLessThan(thread.length);
    expect(parsed.at(-1)?.text).toHaveLength(200);
  });
});
