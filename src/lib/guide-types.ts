/** Shapes shared by the guide pages, the editor and the API. Keeping them in
 *  one module means the client never has to guess what the server returns. */

/** A runnable sample that sits under a section's prose, like the code block a
 *  lesson hands to the playground. `language` is a playground key. */
export type GuideCode = { language: string; source: string };

/** A coding challenge a reader can run: the starter code plus visible tests. */
export type GuideChallenge = {
  type: "challenge";
  prompt: string;
  language: string;
  starterCode: string;
  tests: { input?: string; expected: string; label?: string }[];
  hint?: string;
};

/** Practice at the end of a section. MCQ is graded in the browser; a challenge
 *  is graded by running the code, the same way lesson exercises are. */
export type GuideQuestion =
  | {
      type: "mcq";
      prompt: string;
      options: string[];
      /** index into `options` */
      answer: number;
      explanation?: string;
    }
  | GuideChallenge;

export type GuideSection = {
  id: string;
  title: string;
  body: string;
  code: GuideCode | null;
  /** YouTube or Vimeo watch URL, rendered as an embed */
  videoUrl: string | null;
  questions: GuideQuestion[];
};

/** Only YouTube and Vimeo links are rendered as embeds; anything else is
 *  shown as a plain link, so a writer cannot inject arbitrary frame content. */
export type EmbedKind = { kind: "youtube" | "vimeo"; id: string };

export function parseEmbed(url: string | null | undefined): EmbedKind | null {
  if (!url) return null;
  const value = url.trim();
  const youtube =
    value.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([\w-]{6,20})/) ??
    null;
  if (youtube) return { kind: "youtube", id: youtube[1] };
  const vimeo = value.match(/vimeo\.com\/(?:video\/)?(\d{6,12})/);
  if (vimeo) return { kind: "vimeo", id: vimeo[1] };
  return null;
}

export type GuideAuthor = { username: string; name: string | null };

export type GuideSummary = {
  slug: string;
  title: string;
  topic: string;
  summary: string | null;
  /** set when this guide is offered as a version of a /learn course */
  courseSlug: string | null;
  sectionCount: number;
  minutes: number;
  builtIn: boolean;
  updatedAt: string;
  author: GuideAuthor | null;
};

export type GuideDetail = GuideSummary & { sections: GuideSection[] };

/** Guide content that ships with the app instead of living in the database. */
export type BuiltInGuide = {
  slug: string;
  title: string;
  topic: string;
  summary: string;
  /** a built-in guide can also be a version of a course */
  courseSlug?: string;
  sections: {
    title: string;
    body: string;
    code?: GuideCode;
    videoUrl?: string;
    questions?: GuideQuestion[];
  }[];
};

/** Limits the API enforces; the editor mirrors the first two so a long title
 *  is refused before a round trip. */
export const GUIDE_LIMITS = {
  title: 120,
  topic: 40,
  summary: 320,
  sections: 40,
  sectionTitle: 120,
  sectionBody: 40_000,
  codeSource: 20_000,
  questions: 6,
  questionPrompt: 400,
  questionOptions: 6,
  questionTests: 6,
} as const;

/** ~200 words a minute over the prose, so the number in the UI means something. */
export function guideMinutes(
  sections: { body: string; code?: GuideCode | null }[]
): number {
  const words = sections.reduce((total, section) => {
    const prose = section.body
      // guide bodies are TipTap HTML; built-ins still arrive as markdown
      .replace(/<(pre|code|script|style)\b[\s\S]*?<\/\1>/gi, " ")
      .replace(/<[^>]*>/g, " ")
      .replace(/```[\s\S]*?```/g, " ")
      .replace(/`[^`]*`/g, " ")
      .replace(/!?\[([^\]]*)\]\([^)]*\)/g, "$1")
      .replace(/[#>*_~-]/g, " ")
      .trim();
    return total + (prose ? prose.split(/\s+/).length : 0);
  }, 0);
  // a code sample is read, not just glanced at: count it at ~40 lines a minute
  const codeMinutes = sections.reduce(
    (total, section) => total + (section.code?.source ? section.code.source.split("\n").length / 40 : 0),
    0
  );
  return Math.max(1, Math.round(words / 200 + codeMinutes));
}

/** "Redis: one thread, many tricks" → "redis-one-thread-many-tricks" */
export function guideSlug(title: string): string {
  const slug = title
    .toLowerCase()
    .normalize("NFKD")
    .replace(/[^\p{Letter}\p{Number}]+/gu, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 64);
  return slug || "guide";
}
