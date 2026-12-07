/**
 * Every /learn track slug, listed here rather than derived from `courses.ts`.
 *
 * The guide payload parser only needs to know whether a slug exists, and
 * importing the catalog for that pulls every lesson file in the app into the
 * module graph — including the guide parser's unit test. `courses.ts` asserts
 * that this list and the catalog agree, so the two cannot drift.
 */
export const COURSE_SLUGS = [
  "react",
  "nextjs",
  "html",
  "css",
  "sql",
  "mongodb",
  "prisma",
  "github",
  "dsa",
  "javascript",
  "python",
  "flask",
  "django",
  "fastapi",
  "pytest",
  "docker",
  "langchain",
  "langgraph",
  "llamaindex",
  "java",
  "spring-boot",
  "hibernate",
  "c_cpp",
  "typescript",
  "go",
  "rust",
  "php",
  "csharp",
  "kotlin",
  "lua",
  "dart",
  "swift",
  "ruby",
  "bash",
  "assembly",
  "numpy",
  "pandas",
  "matplotlib",
  "scikit-learn",
  "pytorch",
  "tensorflow",
  "xgboost",
  "transformers",
] as const;

export type CourseSlug = (typeof COURSE_SLUGS)[number];

export function isCourseSlug(value: string): value is CourseSlug {
  return (COURSE_SLUGS as readonly string[]).includes(value);
}
