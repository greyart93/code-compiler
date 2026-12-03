// The path a learner picked for a /learn track: nothing (the CodeVit syllabus)
// or the slug of a guide offered as a version of that course. Kept beside
// course progress in this browser, so the course page can show the choice as
// the current path and aim its Continue button at it.
//
// Only the slug is stored; the guide's title, author and section count come
// from /api/guides, so a renamed or re-authored guide never goes stale here.

export const courseVersionKey = (slug: string) => `codevit-course-version-${slug}`;

export function readCourseVersion(slug: string): string | null {
  try {
    const raw = localStorage.getItem(courseVersionKey(slug));
    return raw && raw.trim() ? raw : null;
  } catch {
    return null;
  }
}

/** `null` means "go back to the CodeVit syllabus". */
export function saveCourseVersion(slug: string, version: string | null) {
  try {
    if (version) localStorage.setItem(courseVersionKey(slug), version);
    else localStorage.removeItem(courseVersionKey(slug));
  } catch {
    // private mode / blocked storage: the default syllabus still works
  }
}
