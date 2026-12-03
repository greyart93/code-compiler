/**
 * The room's chat thread.
 *
 * Both tabs save the thread, and a tab that missed signals (offline, backgrounded,
 * long-poll dropped) has a *shorter* view than the room. Writing a snapshot
 * wholesale let that stale view shrink the saved conversation, so the server
 * merges by message identity instead: a line that is already stored stays,
 * whatever the writer's view looks like.
 *
 * Identity is (fromId, at, text). Chat lines arrive over the signal stream
 * without an id of their own, and two lines from one person at the same
 * millisecond with the same text are the same line.
 */

export type StoredChat = { fromId: string; name: string; text: string; at: number };

/** keep the thread bounded the same way the UI does */
export const CHAT_LIMIT = 200;
/** the snapshot has to survive the row's payload comfortably */
export const CHAT_MAX_BYTES = 180_000;

export function chatKey(message: Pick<StoredChat, "fromId" | "at" | "text">): string {
  return `${message.fromId}\u0000${message.at}\u0000${message.text}`;
}

/** drop anything that is not a chat line, and coerce the rest */
export function normalizeChat(input: unknown): StoredChat[] {
  if (!Array.isArray(input)) return [];
  const out: StoredChat[] = [];
  for (const raw of input) {
    if (!raw || typeof raw !== "object") continue;
    const m = raw as Record<string, unknown>;
    if (typeof m.text !== "string") continue;
    const at = typeof m.at === "number" && Number.isFinite(m.at) ? m.at : 0;
    out.push({
      fromId: typeof m.fromId === "string" ? m.fromId : "",
      name: typeof m.name === "string" ? m.name : "",
      text: m.text,
      at,
    });
  }
  return out;
}

/**
 * Union two threads. `existing` keeps its order; lines the sender has but the
 * room does not are appended. The result is ordered by `at`, ties keeping the
 * order they were first seen in, then trimmed to the newest `CHAT_LIMIT`.
 */
export function mergeChat(existing: unknown, incoming: unknown): StoredChat[] {
  const seen = new Map<string, StoredChat & { seq: number }>();
  const add = (list: StoredChat[]) => {
    for (const message of list) {
      const key = chatKey(message);
      if (seen.has(key)) continue;
      seen.set(key, { ...message, seq: seen.size });
    }
  };
  add(normalizeChat(existing));
  add(normalizeChat(incoming));

  const merged = [...seen.values()].sort((a, b) => a.at - b.at || a.seq - b.seq);
  const kept = merged.slice(-CHAT_LIMIT);
  return kept.map(({ fromId, name, text, at }) => ({ fromId, name, text, at }));
}

/**
 * Serialize the thread for the snapshot row. Truncating the JSON string would
 * corrupt it, so the oldest lines are dropped until the payload fits.
 */
export function encodeChat(thread: StoredChat[], maxBytes = CHAT_MAX_BYTES): string {
  let trimmed = thread.slice(-CHAT_LIMIT);
  let encoded = JSON.stringify(trimmed);
  while (encoded.length > maxBytes && trimmed.length > 1) {
    trimmed = trimmed.slice(1);
    encoded = JSON.stringify(trimmed);
  }
  return encoded;
}
