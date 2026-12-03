// Concept lessons — one lesson per ML term.
//
// The glossary used to be the only place a term appeared. Now every bold term in
// a glossary links here, to a short lesson with a plain-English definition, a
// runnable example and one question to answer. The data files stay compact
// (`ml-concepts-*.ts`) because this module writes the lesson markdown, the
// Colab path and the exercise from a spec.
//
// A concept lesson also links *back* to the lesson that uses the term with real
// data, so "what does this word mean" and "where is it used" are one click
// apart in both directions.
import type { Exercise, LessonSeed, SectionSeed } from "./course-types";

export type ConceptSpec = {
  /** The exact bold term the glossary uses, e.g. "Supervised learning". */
  term: string;
  /** URL-safe id suffix; the course prefix is added (`sk-supervised-learning`). */
  slug: string;
  /** Lesson id in the same course where the term is used in a full example. */
  parent: string;
  /**
   * What it is and why you care, in plain English — two sentences, no jargon a
   * beginner would have to look up. Jargon that is itself a concept is fine;
   * the glossary links it.
   */
  plain: string;
  /** A runnable snippet, around 4–8 lines. */
  code?: string;
  /** [question, options, index of the right option, explanation] */
  quiz: [string, string[], number, string];
};

export type ConceptCourse = {
  /** /learn slug, e.g. "scikit-learn" */
  slug: string;
  /** lesson id prefix, e.g. "sk" */
  prefix: string;
  /** notebook directory under notebooks/ml, e.g. "sklearn" */
  dir: string;
  /** the course's glossary lesson id, e.g. "sk-10" */
  glossary: string;
  sections: { id: string; title: string; specs: ConceptSpec[] }[];
};

// `${course}\u0000${term}` → href, with a `*\u0000${term}` fallback for a term
// that is defined in one course and used in another (e.g. Boosting).
const LINKS = new Map<string, string>();

function resolve(courseSlug: string, term: string): string | undefined {
  return LINKS.get(`${courseSlug}\u0000${term}`) ?? LINKS.get(`*\u0000${term}`);
}

function buildLesson(
  course: ConceptCourse,
  spec: ConceptSpec,
  titles: Record<string, string>
): LessonSeed {
  const id = `${course.prefix}-${spec.slug}`;
  const href = `/learn/${course.slug}/${id}`;
  const notebook = `ml/${course.dir}/concepts/${spec.slug}.ipynb`;

  LINKS.set(`${course.slug}\u0000${spec.term}`, href);
  if (!LINKS.has(`*\u0000${spec.term}`)) LINKS.set(`*\u0000${spec.term}`, href);

  const parentTitle = titles[spec.parent];
  const where = parentTitle
    ? `${spec.term} does real work in [${parentTitle}](/learn/${course.slug}/${spec.parent}) — that lesson walks through the same code with a full dataset.`
    : `${spec.term} comes up again in [the rest of this course](/learn/${course.slug}).`;

  const [prompt, options, answer, explanation] = spec.quiz;

  const md: string[] = [
    `:::colab ${notebook} ${spec.term}`,
    "",
    `**${spec.term}**, in plain English: ${spec.plain}`,
    "",
  ];

  if (spec.code) {
    md.push("## A tiny example", "", "```python\n" + spec.code.replace(/\s+$/, "") + "\n```", "");
  }

  md.push(
    "## Where you meet it",
    "",
    where,
    "",
    `Read the example, guess what it prints, then run it — that is the whole method. The [concept index](/learn/${course.slug}/${course.glossary}) lists every term in this course.`
  );

  const exercises: Exercise[] = [{ type: "mcq", prompt, options, answer, explanation }];

  return { id, title: spec.term, minutes: 3, colab: notebook, md: md.join("\n"), exercises };
}

/** Turn a course's compact specs into the sections the course catalog wants. */
export function conceptSections(
  course: ConceptCourse,
  titles: Record<string, string>
): SectionSeed[] {
  return course.sections.map((section) => ({
    id: section.id,
    title: section.title,
    lessons: section.specs.map((spec) => buildLesson(course, spec, titles)),
  }));
}

let sortedTerms: string[] | null = null;

/**
 * Rewrite `**Term**` into a link to that term's concept lesson. Applied to the
 * glossary lessons only, so a bold word in a tutorial stays emphasis.
 * Longer terms win, so "Ridge regression" is not clobbered by "Ridge".
 */
export function linkConceptTerms(md: string, courseSlug: string): string {
  if (!md.includes("**")) return md;
  sortedTerms ??= [...new Set([...LINKS.keys()].map((k) => k.split("\u0000")[1]))].sort(
    (a, b) => b.length - a.length
  );
  let out = md;
  for (const term of sortedTerms) {
    const needle = `**${term}**`;
    if (!out.includes(needle)) continue;
    const href = resolve(courseSlug, term);
    if (!href) continue;
    out = out.split(needle).join(`**[${term}](${href})**`);
  }
  return out;
}

/** Every concept lesson id, for the content audit script. */
export function conceptLessonIds(): string[] {
  return [...LINKS.entries()].filter(([k]) => !k.startsWith("*\u0000")).map(([, href]) => href);
}
