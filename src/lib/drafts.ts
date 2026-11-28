/**
 * Unsent-work rescue for the editors.
 *
 * The footer of the essay editor promised "autosaved to your account when you
 * publish" while nothing was saved at all — a closed tab lost the post. These
 * helpers keep the draft in this browser only; publishing clears it.
 */
export type StoredDraft<T> = { savedAt: number; data: T };

function storage(): Storage | null {
  try {
    return typeof window === "undefined" ? null : window.localStorage;
  } catch {
    // private mode / blocked storage: drafts are a convenience, not a promise
    return null;
  }
}

export function readDraft<T>(key: string): StoredDraft<T> | null {
  const store = storage();
  if (!store) return null;
  try {
    const raw = store.getItem(key);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as StoredDraft<T>;
    if (!parsed || typeof parsed.savedAt !== "number" || !parsed.data) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeDraft<T>(key: string, data: T) {
  const store = storage();
  if (!store) return;
  try {
    store.setItem(key, JSON.stringify({ savedAt: Date.now(), data } satisfies StoredDraft<T>));
  } catch {
    // quota exceeded — drop the draft rather than break the editor
  }
}

export function clearDraft(key: string) {
  const store = storage();
  if (!store) return;
  try {
    store.removeItem(key);
  } catch {
    /* nothing to do */
  }
}

/** "2 minutes ago" without pulling in a date library. */
export function draftAge(savedAt: number): string {
  const seconds = Math.max(1, Math.round((Date.now() - savedAt) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} minute${minutes === 1 ? "" : "s"} ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} hour${hours === 1 ? "" : "s"} ago`;
  const days = Math.round(hours / 24);
  return `${days} day${days === 1 ? "" : "s"} ago`;
}
