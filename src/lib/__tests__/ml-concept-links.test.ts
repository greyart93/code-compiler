// The ML courses promise that every glossary term is one click from a lesson of
// its own, and that every in-course link works. Both are easy to break by
// renaming a lesson, so they are checked here instead of by hand.
//
// This replaces the throwaway audit script: it loads the real course loaders
// (the same ones the lesson pages use), so a dead link fails `pnpm test`.
import { describe, expect, it } from "vitest";
import { COURSES, type LessonData, type SectionMeta } from "@/data/courses";
import { conceptLessonIds } from "@/data/ml-concepts";

/** The ML track — the courses that end in a concept glossary. */
const ML_SLUGS = [
  "numpy",
  "pandas",
  "matplotlib",
  "scikit-learn",
  "pytorch",
  "tensorflow",
  "xgboost",
  "transformers",
] as const;

/** Every concept lesson, as `/learn/<course>/<id>` (built by ml-concepts.ts). */
const CONCEPT_HREFS = new Set(conceptLessonIds());

type LoadedCourse = { sections: SectionMeta[]; lessons: Record<string, LessonData> };

const loads = new Map<string, Promise<LoadedCourse | null>>();

/** Load a course through the catalog, once per slug. */
function course(slug: string): Promise<LoadedCourse | null> {
  const cached = loads.get(slug);
  if (cached) return cached;
  const meta = COURSES.find((c) => c.slug === slug);
  const load = meta ? meta.load() : Promise.resolve(null);
  loads.set(slug, load);
  return load;
}

const GLOSSARY_BULLET = /^- \*\*\[([^\]]+)\]\(\/learn\/([a-z0-9_-]+)\/([a-z0-9_-]+)\)\*\*/i;

describe("ML concept links", () => {
  it("loads every ML course", async () => {
    for (const slug of ML_SLUGS) {
      const loaded = await course(slug);
      expect(loaded, `course "${slug}" is missing from the catalog`).not.toBeNull();
      expect(Object.keys(loaded!.lessons).length).toBeGreaterThan(0);
      expect(loaded!.sections.length).toBeGreaterThan(0);
    }
  });

  it("points every glossary bullet at a concept lesson", async () => {
    let bullets = 0;
    let glossaries = 0;

    for (const slug of ML_SLUGS) {
      const loaded = await course(slug);
      const sections = loaded!.sections.filter((s) => s.id.endsWith("-glossary"));
      for (const section of sections) {
        glossaries++;
        for (const id of section.lessonIds) {
          const md = loaded!.lessons[id]?.md ?? "";
          for (const line of md.split("\n")) {
            if (!line.startsWith("- ")) continue;
            bullets++;
            const match = line.match(GLOSSARY_BULLET);
            expect(
              match,
              `${slug}/${id}: glossary bullet is not a link to a lesson: ${line.slice(0, 120)}`
            ).not.toBeNull();

            const [, , toSlug, toId] = match!;
            expect(
              CONCEPT_HREFS.has(`/learn/${toSlug}/${toId}`),
              `${slug}/${id}: "${match![1]}" links to ${toId}, which is not a concept lesson`
            ).toBe(true);

            const target = await course(toSlug);
            expect(
              target?.lessons[toId],
              `${slug}/${id}: "${match![1]}" links to a lesson that does not exist: ${toSlug}/${toId}`
            ).toBeDefined();
          }
        }
      }
    }

    expect(glossaries).toBeGreaterThan(0);
    expect(bullets).toBeGreaterThan(100);
  });

  it("keeps every section id unique within its course", async () => {
    for (const slug of ML_SLUGS) {
      const loaded = await course(slug);
      const ids = loaded!.sections.map((s) => s.id);
      const seen = new Set<string>();
      const duplicates = ids.filter((id) => (seen.has(id) ? true : (seen.add(id), false)));
      // The course page uses section ids as React keys and as the open/closed
      // state, so a repeat like "sklearn-start" renders two children with one key.
      expect(duplicates, `${slug} has duplicate section ids: ${duplicates.join(", ")}`).toEqual(
        []
      );
      expect(ids.length).toBeGreaterThan(0);
    }
  });

  it("resolves every /learn/<course>/<id> link", async () => {
    let links = 0;

    for (const slug of ML_SLUGS) {
      const loaded = await course(slug);
      for (const lesson of Object.values(loaded!.lessons)) {
        for (const match of lesson.md.matchAll(/\/learn\/([a-z0-9_-]+)\/([a-z0-9_-]+)/gi)) {
          links++;
          const [, toSlug, toId] = match;
          const target = await course(toSlug);
          expect(
            target,
            `${slug}/${lesson.id} links to a course that does not exist: ${toSlug}`
          ).not.toBeNull();
          expect(
            target!.lessons[toId],
            `${slug}/${lesson.id} links to a lesson that does not exist: ${toSlug}/${toId}`
          ).toBeDefined();
        }
      }
    }

    expect(links).toBeGreaterThan(300);
  });
});
