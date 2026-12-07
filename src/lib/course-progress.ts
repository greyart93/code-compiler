// Course progress lives in localStorage (key: codevit-progress-<slug>) and is
// mirrored to the DB (CourseProgress table) whenever a course reaches 100%,
// so the profile page can show completed courses publicly.

export const progressKey = (slug: string) => `codevit-progress-${slug}`;

/**
 * Lessons that used to live inside the `java` track and now have their own
 * tracks. Per-lesson progress never reached the server (only the 100 % row
 * did), so the only copy of an existing learner's ticks is this browser's
 * `codevit-progress-java` map — it is carried across the first time the new
 * track is read.
 */
export const JAVA_SPLIT_LESSONS: Record<string, string[]> = {
  "spring-boot": ["jv-34", "jv-35", "jv-36", "jv-37", "jv-38", "jv-39", "jv-40", "jv-41"],
  hibernate: ["jv-42", "jv-43", "jv-44", "jv-45", "jv-46", "jv-47"],
};

function adoptFromJava(slug: string) {
  const ids = JAVA_SPLIT_LESSONS[slug];
  if (!ids) return;
  try {
    // Already used (or already migrated): never overwrite a real map.
    if (localStorage.getItem(progressKey(slug))) return;
    const java = readProgress("java");
    const carried: Record<string, boolean> = {};
    for (const id of ids) if (java[id]) carried[id] = true;
    // Nothing ticked yet: write nothing, so a later tick still carries over.
    if (Object.keys(carried).length > 0) {
      localStorage.setItem(progressKey(slug), JSON.stringify(carried));
    }
  } catch {
    /* private mode / quota — progress just starts empty */
  }
}

export function readProgress(slug: string): Record<string, boolean> {
  adoptFromJava(slug);
  try {
    const raw = localStorage.getItem(progressKey(slug));
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export function isCourseComplete(map: Record<string, boolean>, allIds: string[]): boolean {
  return allIds.length > 0 && allIds.every((id) => map[id]);
}

/**
 * Set one lesson's done-state, persist to localStorage and sync the server:
 * 100% → POST /api/progress (record completion), below → DELETE (remove it).
 * Returns the updated map so callers can setState with it.
 */
export function saveLessonProgress(
  slug: string,
  lessonId: string,
  done: boolean,
  allIds: string[]
): Record<string, boolean> {
  const map = { ...readProgress(slug), [lessonId]: done };
  try {
    localStorage.setItem(progressKey(slug), JSON.stringify(map));
  } catch {}
  syncServer(slug, map, allIds);
  return map;
}

// Sync requests must land in order: toggling lessons fast fires several DELETEs
// before the final POST. Queue them per slug so the last state always wins.
const syncQueue = new Map<string, Promise<unknown>>();
const lastDesired = new Map<string, boolean>();

function syncServer(slug: string, map: Record<string, boolean>, allIds: string[]) {
  const complete = isCourseComplete(map, allIds);
  if (lastDesired.get(slug) === complete) return; // already synced this state
  lastDesired.set(slug, complete);

  const prev = syncQueue.get(slug) ?? Promise.resolve();
  const next = prev
    .catch(() => {})
    .then(() =>
      complete
        ? fetch("/api/progress", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ slug }),
          })
        : fetch(`/api/progress?slug=${encodeURIComponent(slug)}`, { method: "DELETE" })
    )
    .catch(() => {});
  syncQueue.set(slug, next);
}
