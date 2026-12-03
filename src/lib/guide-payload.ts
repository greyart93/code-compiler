/**
 * The single definition of a valid guide, kept free of the database and of
 * `server-only` so it can be unit tested directly (see
 * `src/lib/__tests__/guide-payload.test.ts`). POST and PUT both go through
 * `parseGuidePayload`, so they cannot drift.
 */

import { sanitizeRichHtml } from "@/lib/sanitize";
import { isCourseSlug } from "@/data/course-slugs";
import {
  GUIDE_LIMITS,
  parseEmbed,
  type GuideCode,
  type GuideQuestion,
} from "@/lib/guide-types";
import { resolveLanguage } from "@/lib/language";

export type GuideSectionPayload = {
  title: string;
  body: string;
  code: GuideCode | null;
  videoUrl: string | null;
  questions: GuideQuestion[];
};

export type GuidePayload = {
  title: string;
  topic: string;
  summary: string | null;
  courseSlug: string | null;
  sections: GuideSectionPayload[];
};

/**
 * The practice a section can carry: an MCQ graded in the browser, or a coding
 * challenge whose tests are run through the same /api/runCode a lesson uses.
 * Both are authored in the guide editor, so this is the only gate they pass.
 */
function parseQuestions(
  value: unknown,
  label: string
): { questions: GuideQuestion[] } | { error: string } {
  if (value == null) return { questions: [] };
  if (!Array.isArray(value)) return { error: `${label}: questions must be a list` };
  if (value.length > GUIDE_LIMITS.questions) {
    return { error: `${label} can hold at most ${GUIDE_LIMITS.questions} questions` };
  }

  const questions: GuideQuestion[] = [];
  for (const [index, entry] of value.entries()) {
    const where = `${label}, question ${index + 1}`;
    const row = (entry ?? {}) as Record<string, unknown>;

    if (row.type === "mcq") {
      const prompt = typeof row.prompt === "string" ? row.prompt.trim() : "";
      if (!prompt) return { error: `${where} needs a prompt` };
      if (prompt.length > GUIDE_LIMITS.questionPrompt) {
        return { error: `${where}'s prompt is too long` };
      }
      const options = Array.isArray(row.options)
        ? row.options.map((option) => (typeof option === "string" ? option.trim() : "")).filter(Boolean)
        : [];
      if (options.length < 2) return { error: `${where} needs at least two options` };
      if (options.length > GUIDE_LIMITS.questionOptions) {
        return { error: `${where} can hold at most ${GUIDE_LIMITS.questionOptions} options` };
      }
      const answer = Number(row.answer);
      if (!Number.isInteger(answer) || answer < 0 || answer >= options.length) {
        return { error: `${where} needs exactly one correct option` };
      }
      const explanation = typeof row.explanation === "string" ? row.explanation.trim() : "";
      questions.push({
        type: "mcq",
        prompt,
        options,
        answer,
        ...(explanation ? { explanation } : {}),
      });
      continue;
    }

    if (row.type === "challenge") {
      // `problem` is the field name every lesson challenge already uses, so a
      // guide challenge is literally the same object as a lesson one.
      const problem = typeof row.problem === "string" ? row.problem.trim() : "";
      if (!problem) return { error: `${where} needs a problem statement` };
      if (problem.length > GUIDE_LIMITS.questionPrompt) {
        return { error: `${where}'s problem is too long` };
      }
      const language = resolveLanguage(typeof row.language === "string" ? row.language : "");
      if (!language) return { error: `${where} needs a language the playground can run` };
      const starterCode = typeof row.starterCode === "string" ? row.starterCode.slice(0, GUIDE_LIMITS.codeSource) : "";
      const tests = Array.isArray(row.tests)
        ? row.tests
            .map((test) => {
              const rowTest = (test ?? {}) as Record<string, unknown>;
              const expected = typeof rowTest.expected === "string" ? rowTest.expected : "";
              const input = typeof rowTest.input === "string" ? rowTest.input : undefined;
              const testLabel = typeof rowTest.label === "string" ? rowTest.label.trim() : "";
              return { input, expected, ...(testLabel ? { label: testLabel } : {}) };
            })
            .filter((test) => test.expected !== "" || test.input)
        : [];
      if (tests.length === 0) return { error: `${where} needs at least one test case` };
      if (tests.length > GUIDE_LIMITS.questionTests) {
        return { error: `${where} can hold at most ${GUIDE_LIMITS.questionTests} tests` };
      }
      const hint = typeof row.hint === "string" ? row.hint.trim() : "";
      questions.push({
        type: "challenge",
        problem,
        language,
        starterCode,
        tests,
        ...(hint ? { hint } : {}),
      });
      continue;
    }

    return { error: `${where} must be an MCQ or a coding challenge` };
  }

  return { questions };
}

/** One place that decides what a valid guide is, so POST and PUT cannot drift. */
export function parseGuidePayload(body: unknown): { data: GuidePayload } | { error: string } {
  if (!body || typeof body !== "object") return { error: "Send a JSON body" };
  const input = body as Record<string, unknown>;

  const title = typeof input.title === "string" ? input.title.trim() : "";
  const topic = typeof input.topic === "string" ? input.topic.trim() : "";
  const summary = typeof input.summary === "string" ? input.summary.trim() : "";

  if (!title) return { error: "A title is required" };
  if (title.length > GUIDE_LIMITS.title) {
    return { error: `Keep the title under ${GUIDE_LIMITS.title} characters` };
  }
  if (!topic) return { error: "Add a topic — it is how readers find the guide" };
  if (topic.length > GUIDE_LIMITS.topic) {
    return { error: `Keep the topic under ${GUIDE_LIMITS.topic} characters` };
  }
  if (summary.length > GUIDE_LIMITS.summary) {
    return { error: `Keep the summary under ${GUIDE_LIMITS.summary} characters` };
  }

  // A guide can stand in for a course, so the slug has to be a real course.
  const courseSlug = typeof input.courseSlug === "string" ? input.courseSlug.trim() : "";
  if (courseSlug && !isCourseSlug(courseSlug)) {
    return { error: "That course does not exist" };
  }

  if (!Array.isArray(input.sections)) return { error: "A guide needs at least one section" };
  const raw = input.sections
    .map((section) => {
      const row = (section ?? {}) as Record<string, unknown>;
      const codeRow = (row.code ?? null) as Record<string, unknown> | null;
      const source = codeRow && typeof codeRow.source === "string" ? codeRow.source.trim() : "";
      const code: GuideCode | null = source
        ? {
            language: resolveLanguage(typeof codeRow?.language === "string" ? codeRow.language : "") ?? "javascript",
            source,
          }
        : null;
      return {
        title: typeof row.title === "string" ? row.title.trim() : "",
        // Section bodies render through RichContent, so they go through the
        // same allowlist as essays — this is the only place guides are written.
        body: typeof row.body === "string" ? sanitizeRichHtml(row.body.trim()) : "",
        code,
        // Only an embeddable YouTube/Vimeo link is stored; a typo is dropped
        // rather than becoming a dead frame on every reader's page.
        videoUrl:
          typeof row.videoUrl === "string" && parseEmbed(row.videoUrl) ? row.videoUrl.trim() : null,
        rawQuestions: row.questions,
      };
    })
    // The editor posts `questions: []` for an untouched section, so an empty
    // list must not count as content or a blank section blocks the save.
    .filter(
      (section) =>
        section.title ||
        section.body ||
        section.code ||
        (Array.isArray(section.rawQuestions) && section.rawQuestions.length > 0)
    );

  if (raw.length === 0) return { error: "A guide needs at least one section" };
  if (raw.length > GUIDE_LIMITS.sections) {
    return { error: `A guide can hold at most ${GUIDE_LIMITS.sections} sections` };
  }
  const sections: GuideSectionPayload[] = [];
  for (const [index, section] of raw.entries()) {
    const label = `Section ${index + 1}`;
    if (!section.title) return { error: `${label} needs a title` };
    if (!section.body) return { error: `${label} needs some content` };
    if (section.title.length > GUIDE_LIMITS.sectionTitle) {
      return { error: `${label}'s title is too long` };
    }
    if (section.body.length > GUIDE_LIMITS.sectionBody) {
      return { error: `${label} is too long — split it into two sections` };
    }
    if (section.code && section.code.source.length > GUIDE_LIMITS.codeSource) {
      return { error: `${label}'s code sample is too long` };
    }

    const questions = parseQuestions(section.rawQuestions, label);
    if ("error" in questions) return { error: questions.error };

    sections.push({
      title: section.title,
      body: section.body,
      code: section.code,
      videoUrl: section.videoUrl,
      questions: questions.questions,
    });
  }

  return {
    data: { title, topic, summary: summary || null, courseSlug: courseSlug || null, sections },
  };
}
