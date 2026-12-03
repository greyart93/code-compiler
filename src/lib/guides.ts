import "server-only";
import { prisma } from "@/lib/db";
import { BUILT_IN_GUIDES } from "@/content/guides";
import {
  guideMinutes,
  guideSlug,
  type GuideCode,
  type GuideDetail,
  type GuideQuestion,
  type GuideSection,
  type GuideSummary,
} from "@/lib/guide-types";
import type { GuidePayload } from "@/lib/guide-payload";

// The parser lives in a module with no database or "server-only" import so it
// can be unit tested (src/lib/__tests__/guide-payload.test.ts). It is
// re-exported here because the API routes already come through this module.
export { parseGuidePayload } from "@/lib/guide-payload";
export type { GuidePayload, GuideSectionPayload } from "@/lib/guide-payload";

const BUILT_IN_BY_SLUG = new Map(BUILT_IN_GUIDES.map((guide) => [guide.slug, guide]));

export function isBuiltInGuide(slug: string) {
  return BUILT_IN_BY_SLUG.has(slug);
}

/** Content guides have no author and no database row, so their timestamps are
 *  deliberately absent from the UI rather than faked. */
function builtInDetail(slug: string): GuideDetail | null {
  const guide = BUILT_IN_BY_SLUG.get(slug);
  if (!guide) return null;
  return {
    slug: guide.slug,
    title: guide.title,
    topic: guide.topic,
    summary: guide.summary,
    courseSlug: guide.courseSlug ?? null,
    sectionCount: guide.sections.length,
    minutes: guideMinutes(guide.sections),
    builtIn: true,
    updatedAt: "",
    author: null,
    sections: guide.sections.map((section, index) => ({
      id: `${guide.slug}-${index + 1}`,
      title: section.title,
      body: section.body,
      code: section.code ?? null,
      videoUrl: section.videoUrl ?? null,
      questions: section.questions ?? [],
    })),
  };
}

type RowSection = {
  id: string;
  title: string;
  body: string;
  position: number;
  /** `{ language, source }` written by parseGuidePayload */
  code: unknown;
  videoUrl: string | null;
  exercises: unknown;
};

type RowWithUser = {
  slug: string;
  title: string;
  topic: string;
  summary: string | null;
  courseSlug: string | null;
  updatedAt: Date;
  user: { username: string; name: string | null };
  sections: RowSection[];
};

/** Reading is deliberately forgiving: a row written by an older client (or by
 *  hand) may hold a partial value, and one bad entry must not blank a guide. */
function storedCode(value: unknown): GuideCode | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const row = value as Record<string, unknown>;
  const source = typeof row.source === "string" ? row.source : "";
  if (!source.trim()) return null;
  return {
    language: typeof row.language === "string" && row.language ? row.language : "javascript",
    source,
  };
}

/** Questions are `Exercise`s, so a stored row of any lesson shape survives —
 *  the reader already renders every kind. */
function storedQuestions(value: unknown): GuideQuestion[] {
  if (!Array.isArray(value)) return [];
  return value.filter((entry): entry is GuideQuestion => {
    if (!entry || typeof entry !== "object") return false;
    const row = entry as Record<string, unknown>;
    if (row.type === "mcq") {
      return (
        typeof row.prompt === "string" &&
        row.prompt.trim() !== "" &&
        Array.isArray(row.options) &&
        row.options.length >= 2 &&
        typeof row.answer === "number"
      );
    }
    return (
      row.type === "challenge" &&
      typeof row.problem === "string" &&
      row.problem.trim() !== "" &&
      Array.isArray(row.tests) &&
      row.tests.length > 0
    );
  });
}

const SELECT_SECTION = {
  id: true,
  title: true,
  body: true,
  position: true,
  code: true,
  videoUrl: true,
  exercises: true,
} as const;

const SELECT_GUIDE = {
  slug: true,
  title: true,
  topic: true,
  summary: true,
  courseSlug: true,
  updatedAt: true,
  user: { select: { username: true, name: true } },
  sections: { select: SELECT_SECTION },
} as const;

function rowToDetail(row: RowWithUser): GuideDetail {
  const sections: GuideSection[] = [...row.sections]
    .sort((a, b) => a.position - b.position)
    .map((section) => ({
      id: section.id,
      title: section.title,
      body: section.body,
      code: storedCode(section.code),
      videoUrl: section.videoUrl,
      questions: storedQuestions(section.exercises),
    }));
  return {
    slug: row.slug,
    title: row.title,
    topic: row.topic,
    summary: row.summary,
    courseSlug: row.courseSlug,
    sectionCount: sections.length,
    minutes: guideMinutes(sections),
    builtIn: false,
    updatedAt: row.updatedAt.toISOString(),
    author: row.user,
    sections,
  };
}

function rowToSummary(row: RowWithUser): GuideSummary {
  const detail = rowToDetail(row);
  const { sections: _sections, ...summary } = detail;
  return summary;
}

/** Built-in guides first (they are the shelf), then whatever the community has
 *  written, newest first. */
export async function listGuides(): Promise<GuideSummary[]> {
  const rows = await prisma.guide.findMany({
    orderBy: { updatedAt: "desc" },
    take: 100,
    select: SELECT_GUIDE,
  });

  // The index only needs a card, so neither the built-in text nor the row
  // bodies travel with it.
  const builtIn = BUILT_IN_GUIDES.map((guide) => {
    const detail = builtInDetail(guide.slug)!;
    const { sections: _sections, ...summary } = detail;
    return summary;
  });
  return [...builtIn, ...rows.map(rowToSummary)];
}

export async function getGuide(slug: string): Promise<GuideDetail | null> {
  const builtIn = builtInDetail(slug);
  if (builtIn) return builtIn;

  const row = await prisma.guide.findUnique({
    where: { slug },
    select: SELECT_GUIDE,
  });
  if (!row || row.sections.length === 0) return null;
  return rowToDetail(row);
}

/** Finds the guide row (not content) so a caller can check ownership. */
export async function getGuideRow(slug: string) {
  return prisma.guide.findUnique({
    where: { slug },
    select: { id: true, slug: true, userId: true },
  });
}

/** Slugs are public URLs, so a title never overwrites an existing guide —
 *  "kafka-2" is friendlier than a 409 the writer cannot act on. */
async function uniqueSlug(title: string, excludeId?: string): Promise<string> {
  const base = guideSlug(title);
  const taken = new Set<string>(BUILT_IN_BY_SLUG.keys());

  const rows = await prisma.guide.findMany({
    where: excludeId ? { id: { not: excludeId } } : undefined,
    select: { slug: true },
  });
  for (const row of rows) taken.add(row.slug);

  if (!taken.has(base)) return base;
  for (let n = 2; n < 100; n += 1) {
    const candidate = `${base}-${n}`;
    if (!taken.has(candidate)) return candidate;
  }
  return `${base}-${Date.now()}`;
}

export async function createGuide(userId: string, payload: GuidePayload) {
  const slug = await uniqueSlug(payload.title);
  const guide = await prisma.guide.create({
    data: {
      slug,
      title: payload.title,
      topic: payload.topic,
      summary: payload.summary,
      courseSlug: payload.courseSlug,
      userId,
      sections: {
        create: payload.sections.map((section, position) => ({
          title: section.title,
          body: section.body,
          code: section.code ?? undefined,
          videoUrl: section.videoUrl,
          exercises: section.questions.length ? section.questions : undefined,
          position,
        })),
      },
    },
    select: { slug: true, title: true },
  });
  return guide;
}

export async function updateGuide(id: string, payload: GuidePayload) {
  const guide = await prisma.$transaction(async (tx) => {
    await tx.guide.update({
      where: { id },
      data: {
        title: payload.title,
        topic: payload.topic,
        summary: payload.summary,
        courseSlug: payload.courseSlug,
      },
    });
    // Sections are rewritten wholesale: positions, removals and reordering all
    // fall out of the array order instead of needing three kinds of update.
    await tx.guideSection.deleteMany({ where: { guideId: id } });
    await tx.guideSection.createMany({
      data: payload.sections.map((section, position) => ({
        guideId: id,
        title: section.title,
        body: section.body,
        code: section.code ?? undefined,
        videoUrl: section.videoUrl,
        exercises: section.questions.length ? section.questions : undefined,
        position,
      })),
    });
    return tx.guide.findUniqueOrThrow({ where: { id }, select: { slug: true } });
  });
  return guide;
}

export async function deleteGuide(id: string) {
  await prisma.guide.delete({ where: { id } });
}
