// Shared content types.
//
// These live apart from `courses.ts` so the per-language lesson files can
// import them without creating a circular dependency back into the catalog.

export type Exercise =
  | {
      type: "output";
      prompt: string;
      starterCode: string;
      expectedOutput: string;
      /** shown above the answer box, e.g. "Type what this prints" */
      answerLabel?: string;
      hint?: string;
    }
  | {
      type: "fill-blank";
      prompt: string;
      /** code with ___ slots — one slot per blanks[] entry, in order */
      template: string;
      blanks: { options: string[]; answer: string }[];
      explanation?: string;
    }
  | {
      type: "challenge";
      problem: string;
      starterCode: string;
      /** visible test cases run through /api/runCode with `input` as stdin */
      tests: { input?: string; expected: string; label?: string }[];
      /** playground language to run in; a lesson challenge defaults to the
       *  lesson's language, a guide challenge names its own */
      language?: string;
      hint?: string;
    }
  | {
      /** multiple choice: the learner picks one option */
      type: "mcq";
      prompt: string;
      options: string[];
      /** index into `options` */
      answer: number;
      explanation?: string;
    }
  | {
      /**
       * A SQL query graded by running it against the seeded practice database
       * (src/data/code-tests/sql-data.ts) and comparing the result set with the
       * reference query's — the same grader the /code-test SQL track uses.
       */
      type: "sql";
      prompt: string;
      /** progressive nudges, easiest first */
      hints: string[];
      /** reference query; any query returning the same rows passes */
      solution: string;
      /** false when row order should not matter */
      ordered?: boolean;
      starterCode?: string;
    }
  | {
      /**
       * A machine-coding task: build a small app, not answer a question. There
       * is no automatic grader — the learner marks it built — so the value is
       * in the requirements, the progressive hints and the worked answer.
       */
      type: "build";
      prompt: string;
      /** what an interviewer looks for, one line each */
      requirements: string[];
      starterCode: string;
      /** revealed one at a time, so a stuck learner still does the thinking */
      hints: string[];
      /** the full answer, shown only on request */
      solution: string;
      /** playground language for the starter and the answer */
      language?: string;
    }
  | {
      /** free-text question: the learner types a value and we grade it */
      type: "quiz";
      prompt: string;
      /** every accepted answer, compared case-insensitively after trimming */
      answers: string[];
      /** optional inline code shown with the prompt */
      snippet?: string;
      placeholder?: string;
      /** shown after a wrong answer to nudge without giving it away */
      hint?: string;
      /** shown once it is solved */
      explanation?: string;
    };

export type LessonSeed = {
  id: string;
  title: string;
  minutes: number;
  md: string;
  /** Optional lesson video: Mux (`mux:{playbackId}` or HLS URL), YouTube/Vimeo, or a direct MP4/WebM URL. */
  videoUrl?: string;
  /** Optional animated walkthrough id rendered above the lesson (see DsaVisualizer). */
  visualizer?: string;
  /**
   * Google Colab notebook for this lesson — a GitHub/Drive/gist URL, or a path
   * inside NEXT_PUBLIC_COLAB_REPO. Colab cannot be framed, so this renders a
   * header button rather than an embed (see src/lib/colab.ts).
   */
  colab?: string;
  exercise?: Exercise;
  /** every exercise on the lesson; the lesson completes when all are solved */
  exercises?: Exercise[];
};

/** A named group of lessons, e.g. "Basics" or "Advanced patterns". */
export type SectionSeed = { id: string; title: string; lessons: LessonSeed[] };