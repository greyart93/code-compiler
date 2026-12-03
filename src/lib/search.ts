import { PROBLEMS, TRACKS, trackOf, type Problem } from "@/data/code-tests";
import { COURSES, type CourseMeta } from "@/data/courses";
import { prisma } from "@/lib/db";

/**
 * One search over everything the site can find by name.
 *
 * Two kinds of content meet here: problems and courses are static data compiled
 * into the bundle, so they are filtered in memory; guides and snippets are rows,
 * so Postgres does the `ILIKE`. Both halves are scored the same way — a term in
 * the title counts for much more than a term buried in the body — so a query
 * like "binary" puts "Binary Search" above a lesson that mentions it in passing.
 *
 * Results stay in labelled groups, but the groups themselves are ordered by
 * relevance: the section whose best hit scored highest comes first, so a blog
 * post called "Binary search" outranks a problem that only mentions it.
 *
 * Deliberately not a full-text index: with hundreds of problems and a few
 * thousand rows, `ILIKE` over a handful of columns is a few milliseconds, and a
 * `tsvector` column would need a migration, a trigger and a dictionary per
 * language before it earned that. When the tables grow, that is the next step.
 */

export type SearchKind =
  | "problem"
  | "guide"
  | "course"
  | "lesson"
  | "post"
  | "question"
  | "snippet";

export type SearchHit = {
  id: string;
  kind: SearchKind;
  title: string;
  href: string;
  /** short right-hand label: level, topic, language */
  meta: string | null;
  /** matching line from the body, with the terms kept visible */
  excerpt: string | null;
};

export type SearchGroup = { kind: SearchKind; label: string; hits: SearchHit[] };

export type SearchResults = {
  query: string;
  terms: string[];
  total: number;
  groups: SearchGroup[];
};

const MAX_QUERY = 80;
const PER_GROUP = 6;

/** collapse whitespace, trim, bound the length — the only input handling needed */
export function cleanQuery(raw: string | null | undefined): string {
  return (raw ?? "").replace(/\s+/g, " ").trim().slice(0, MAX_QUERY);
}

function termsOf(query: string): string[] {
  return query
    .toLowerCase()
    .split(" ")
    .map((t) => t.trim())
    .filter((t) => t.length >= 2)
    .slice(0, 6);
}

/**
 * Title hits are worth three, body hits one. Every term has to appear
 * somewhere, which is what keeps "binary tree" from matching a lesson that only
 * says "tree".
 */
function score(title: string, body: string, terms: string[]): number {
  const t = title.toLowerCase();
  const b = body.toLowerCase();
  let total = 0;
  for (const term of terms) {
    const inTitle = t.includes(term);
    const inBody = b.includes(term);
    if (!inTitle && !inBody) return 0;
    total += inTitle ? 3 : 1;
    if (t.startsWith(term)) total += 2;
  }
  return total;
}

type RankedHit = { points: number; hit: SearchHit };

/** the section a hit belongs to, with the score that decides where it sits */
type RankedGroup = { kind: SearchKind; label: string; hits: SearchHit[]; best: number };

const KIND_LABELS: Record<SearchKind, string> = {
  problem: "Practice problems",
  guide: "Guides",
  lesson: "Lessons",
  course: "Courses",
  post: "Blog posts",
  question: "Discussions",
  snippet: "Community code",
};

/** settles ties between sections that matched equally well — the familiar order */
const KIND_ORDER: SearchKind[] = [
  "problem",
  "guide",
  "lesson",
  "course",
  "post",
  "question",
  "snippet",
];

/** sort a section's hits by score, keep the best per section for the group order */
function rankedGroup(kind: SearchKind, ranked: RankedHit[]): RankedGroup {
  const sorted = [...ranked].sort((a, b) => b.points - a.points);
  return {
    kind,
    label: KIND_LABELS[kind],
    hits: sorted.slice(0, PER_GROUP).map((entry) => entry.hit),
    best: sorted[0]?.points ?? 0,
  };
}

/** a line around the first matching term, so a result shows *why* it matched */
function excerptAround(text: string, terms: string[]): string | null {
    const plain = text
    .replace(/```[\s\S]*?```/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/[*_`#>]/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  if (!plain) return null;
  const lower = plain.toLowerCase();
  let at = -1;
  for (const term of terms) {
    const i = lower.indexOf(term);
    if (i >= 0 && (at < 0 || i < at)) at = i;
  }
  if (at < 0) return null;
  const start = Math.max(0, at - 60);
  const slice = plain.slice(start, start + 160).trim();
  return `${start > 0 ? "…" : ""}${slice}${start + 160 < plain.length ? "…" : ""}`;
}

const trackLabel = (id: string) => TRACKS.find((t) => t.id === id)?.label ?? id;

function problemHit(problem: Problem, terms: string[]): RankedHit | null {
  const body = `${problem.blurb} ${problem.statement} ${problem.topics.join(" ")}`;
  const points = score(problem.title, body, terms);
  if (!points) return null;
  const where = excerptAround(body, terms) ?? problem.blurb;
  return {
    points,
    hit: {
      id: problem.id,
      kind: "problem",
      title: problem.title,
      href: `/code-test/${problem.id}`,
      meta: `Level ${problem.level * 10} · ${trackLabel(trackOf(problem))}${problem.kind === "sql" ? " · SQL" : ""}`,
      excerpt: where,
    },
  };
}

type LessonEntry = { course: CourseMeta; section: string; id: string; title: string };

/**
 * Lesson titles are what people actually remember ("closures", "two  pointers",
 * "window functions"), but they live inside each course's loader. Loading all
 * courses once per isolate and keeping the flat index costs a few milliseconds
 * the first time and nothing after; it never ships the markdown to the client.
 */
let lessonCache: Promise<LessonEntry[]> | null = null;

function lessonIndex(): Promise<LessonEntry[]> {
  lessonCache ??= Promise.all(
    COURSES.map(async (course) => {
      const { sections, lessons } = await course.load();
      return sections.flatMap((section) =>
        section.lessonIds.map((id) => ({
          course,
          section: section.title,
          id,
          title: lessons[id]?.title ?? id,
        }))
      );
    })
  )
    .then((all) => all.flat())
    .catch(() => []);
  return lessonCache;
}

function courseHit(course: (typeof COURSES)[number], terms: string[]): RankedHit | null {
  const points = score(course.title, course.description, terms);
  if (!points) return null;
  return {
    points,
    hit: {
      id: course.slug,
      kind: "course",
      title: course.title,
      href: `/learn/${course.slug}`,
      meta: "Course",
      excerpt: excerptAround(course.description, terms) ?? course.description,
    },
  };
}

/**
 * Guides, blog posts, discussions and snippets come from Postgres. `contains`
 * with `mode: insensitive` is `ILIKE '%term%'`; the `OR` keeps it to one round
 * trip per table, and the four tables are fetched concurrently.
 */
async function dbHits(
  terms: string[],
  query: string
): Promise<{
  guides: RankedHit[];
  snippets: RankedHit[];
  posts: RankedHit[];
  questions: RankedHit[];
}> {
  const spaced = query.replace(/\s+/g, " ");
  const [guides, snippets, posts, questions] = await Promise.all([
    prisma.guide.findMany({
      where: {
        OR: [
          { title: { contains: spaced, mode: "insensitive" } },
          { summary: { contains: spaced, mode: "insensitive" } },
          { topic: { contains: spaced, mode: "insensitive" } },
          // a single-word query still has to find "Caching" inside a title
          ...terms.map((term) => ({ title: { contains: term, mode: "insensitive" as const } })),
        ],
      },
      select: { id: true, slug: true, title: true, topic: true, summary: true, updatedAt: true },
      orderBy: { updatedAt: "desc" },
      take: 24,
    }),
    prisma.snippet.findMany({
      where: {
        isPublic: true,
        OR: [
          { title: { contains: spaced, mode: "insensitive" } },
          ...terms.map((term) => ({ title: { contains: term, mode: "insensitive" as const } })),
          ...terms.map((term) => ({ language: { contains: term, mode: "insensitive" as const } })),
          // code search only for a real term, so an empty-ish query cannot scan
          ...(spaced.length >= 4 ? [{ code: { contains: spaced, mode: "insensitive" as const } }] : []),
        ],
      },
      select: {
        id: true,
        title: true,
        language: true,
        code: true,
        user: { select: { username: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 24,
    }),
    // blog posts: title first, then the body, which is how someone remembers
    // "the one about debouncing" without recalling the title
    prisma.tutorial.findMany({
      where: {
        published: true,
        OR: [
          { title: { contains: spaced, mode: "insensitive" } },
          ...terms.map((term) => ({ title: { contains: term, mode: "insensitive" as const } })),
          ...terms.map((term) => ({ language: { contains: term, mode: "insensitive" as const } })),
          ...(spaced.length >= 4
            ? [{ content: { contains: spaced, mode: "insensitive" as const } }]
            : []),
        ],
      },
      select: {
        id: true,
        title: true,
        content: true,
        language: true,
        user: { select: { username: true } },
      },
      orderBy: { updatedAt: "desc" },
      take: 24,
    }),
    // discussions: the question title is the memory, the body and tags give it
    // a second chance
    prisma.question.findMany({
      where: {
        OR: [
          { title: { contains: spaced, mode: "insensitive" } },
          { tags: { contains: spaced, mode: "insensitive" } },
          ...terms.map((term) => ({ title: { contains: term, mode: "insensitive" as const } })),
          ...terms.map((term) => ({ tags: { contains: term, mode: "insensitive" as const } })),
          ...(spaced.length >= 4
            ? [{ body: { contains: spaced, mode: "insensitive" as const } }]
            : []),
        ],
      },
      select: {
        id: true,
        title: true,
        body: true,
        tags: true,
        createdAt: true,
        _count: { select: { answers: true } },
      },
      orderBy: { createdAt: "desc" },
      take: 24,
    }),
  ]);

  const rankedGuides: RankedHit[] = [];
  for (const guide of guides) {
    const points = score(guide.title, `${guide.summary ?? ""} ${guide.topic}`, terms);
    if (!points) continue;
    rankedGuides.push({
      points,
      hit: {
        id: guide.id,
        kind: "guide",
        title: guide.title,
        href: `/guide/${guide.slug}`,
        meta: guide.topic,
        excerpt: excerptAround(guide.summary ?? "", terms),
      },
    });
  }

  const rankedSnippets: RankedHit[] = [];
  for (const snippet of snippets) {
    const points = score(snippet.title, `${snippet.language} ${snippet.code}`, terms);
    if (!points) continue;
    rankedSnippets.push({
      points,
      hit: {
        id: snippet.id,
        kind: "snippet",
        title: snippet.title,
        // snippets open in the explore panel, not on their own URL
        href: `/codes/${snippet.user.username}`,
        meta: `${snippet.language} · @${snippet.user.username}`,
        excerpt: excerptAround(snippet.code, terms),
      },
    });
  }

  const rankedPosts: RankedHit[] = [];
  for (const post of posts) {
    const points = score(post.title, `${post.content} ${post.language ?? ""}`, terms);
    if (!points) continue;
    rankedPosts.push({
      points,
      hit: {
        id: post.id,
        kind: "post",
        title: post.title,
        href: `/blog/${post.id}`,
        meta: `${post.language ?? "Article"} · @${post.user.username}`,
        excerpt: excerptAround(post.content, terms),
      },
    });
  }

  const rankedQuestions: RankedHit[] = [];
  for (const question of questions) {
    const points = score(question.title, `${question.body} ${question.tags ?? ""}`, terms);
    if (!points) continue;
    const answers = question._count.answers;
    rankedQuestions.push({
      points,
      hit: {
        id: question.id,
        kind: "question",
        title: question.title,
        href: `/discuss/${question.id}`,
        meta:
          question.tags?.trim() || `${answers} ${answers === 1 ? "answer" : "answers"}`,
        excerpt: excerptAround(question.body, terms),
      },
    });
  }

  // unsorted and unsliced on purpose: `searchAll` ranks the sections against
  // each other, so the scores have to survive the trip
  return {
    guides: rankedGuides,
    snippets: rankedSnippets,
    posts: rankedPosts,
    questions: rankedQuestions,
  };
}

export async function searchAll(rawQuery: string | null | undefined): Promise<SearchResults> {
  const query = cleanQuery(rawQuery);
  const terms = termsOf(query);
  if (!terms.length) {
    return { query, terms, total: 0, groups: [] };
  }

  const [db, lessons, problems, courses] = await Promise.all([
    dbHits(terms, query),
    lessonIndex(),
    Promise.resolve(
      PROBLEMS.map((p) => problemHit(p, terms)).filter((h): h is RankedHit => !!h)
    ),
    Promise.resolve(
      COURSES.map((c) => courseHit(c, terms)).filter((h): h is RankedHit => !!h)
    ),
  ]);

  const lessonHits: RankedHit[] = lessons
    .map((lesson): RankedHit | null => {
      const points = score(lesson.title, `${lesson.section} ${lesson.course.title}`, terms);
      if (!points) return null;
      return {
        points,
        hit: {
          id: `${lesson.course.slug}/${lesson.id}`,
          kind: "lesson" as const,
          title: lesson.title,
          href: `/learn/${lesson.course.slug}/${lesson.id}`,
          meta: `${lesson.course.title} · ${lesson.section}`,
          excerpt: null,
        },
      };
    })
    .filter((entry): entry is RankedHit => entry !== null);

  // no fixed section order: the section holding the strongest match leads, and
  // only equal-scoring sections fall back to the familiar kind order
  const groups: SearchGroup[] = [
    rankedGroup("problem", problems),
    rankedGroup("guide", db.guides),
    rankedGroup("lesson", lessonHits),
    rankedGroup("course", courses),
    rankedGroup("post", db.posts),
    rankedGroup("question", db.questions),
    rankedGroup("snippet", db.snippets),
  ]
    .filter((group) => group.hits.length > 0)
    .sort(
      (a, b) =>
        b.best - a.best || KIND_ORDER.indexOf(a.kind) - KIND_ORDER.indexOf(b.kind)
    )
    .map(({ kind, label, hits }) => ({ kind, label, hits }));

  return {
    query,
    terms,
    total: groups.reduce((n, g) => n + g.hits.length, 0),
    groups,
  };
}
