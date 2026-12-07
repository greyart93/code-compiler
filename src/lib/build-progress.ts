// Per-step ticks for /build recipes. Like course progress these live only in
// this browser: a recipe is a thing you do once, and there is no reason to
// write a row per checkbox.
export const buildProgressKey = (slug: string) => `codevit-build-${slug}`;

export function readBuildProgress(slug: string): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(buildProgressKey(slug));
    return raw ? (JSON.parse(raw) as Record<string, boolean>) : {};
  } catch {
    return {};
  }
}

export function saveBuildStep(slug: string, stepId: string, done: boolean) {
  const map = { ...readBuildProgress(slug), [stepId]: done };
  try {
    localStorage.setItem(buildProgressKey(slug), JSON.stringify(map));
  } catch {
    /* private mode / quota — the tick still works for this visit */
  }
  return map;
}

export function resetBuildProgress(slug: string) {
  try {
    localStorage.removeItem(buildProgressKey(slug));
  } catch {}
  return {};
}
