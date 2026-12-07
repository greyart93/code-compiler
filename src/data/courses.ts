// Structured course catalog for the Learn page.
// Lessons are authored in Obsidian-style markdown (```lang fences become
// highlighted code blocks). The JavaScript course lessons are generated from
// the user's own notes (see scripts/gen-js-notes.mjs); other languages ship
// authored lessons, grouped into sections in src/data/<lang>-*.ts.

import type { Exercise, LessonSeed, SectionSeed } from "./course-types";
import { isCourseSlug } from "./course-slugs";
import { PY_BASICS } from "./python-basics";
import { PY_INTERMEDIATE } from "./python-intermediate";
import { PY_ADVANCED } from "./python-advanced";
import { FLASK_CORE, FLASK_PRO } from "./flask";
import { DJANGO_CORE, DJANGO_PRO } from "./django";
import { FASTAPI_CORE, FASTAPI_PRO } from "./fastapi";
import { HTML_CORE, HTML_FORMS } from "./html-course";
import { CSS_CORE, CSS_LAYOUT } from "./css-course";
import { PYTEST_CORE, PYTEST_APPS } from "./pytest-course";
import { DOCKER_CORE, DOCKER_SHIP } from "./docker-course";
import { LANGCHAIN_CORE, LANGCHAIN_RAG } from "./langchain";
import { LANGGRAPH_CORE, LANGGRAPH_PRO } from "./langgraph";
import { LLAMAINDEX_CORE, LLAMAINDEX_PRO } from "./llamaindex";
import { JAVA_BASICS, JAVA_OOP, JAVA_ADVANCED } from "./java";
import { JAVA_MODERN, JAVA_DEEP, JAVA_JVM } from "./java-extended";
import { JAVA_SPRING, JAVA_HIBERNATE } from "./java-backend";
import { CPP_BASICS, CPP_OOP, CPP_ADVANCED } from "./cpp";
import { TS_BASICS, TS_ADVANCED } from "./typescript";
import { GO_BASICS, GO_ADVANCED } from "./go";
import { RUST_BASICS, RUST_ADVANCED } from "./rust";
import { PHP_BASICS, PHP_ADVANCED } from "./php";
import { CS_BASICS, CS_ADVANCED } from "./csharp";
import { KT_BASICS, KT_ADVANCED } from "./kotlin";
import { DART_BASICS } from "./dart";
import { SWIFT_BASICS } from "./swift";
import { RB_BASICS } from "./ruby";
import { LUA_BASICS } from "./lua";
import { BASH_BASICS } from "./bash";
import { ASM_BASICS } from "./assembly";
import { REACT_SECTIONS } from "./react-course";
import { NEXTJS_SECTIONS } from "./nextjs-course";
import { SQL_BASICS, SQL_ADVANCED, MONGO_BASICS, MONGO_ADVANCED } from "./sql-mongo-prisma-courses";
import { SQL_PRACTICE } from "./sql-practice";
import {
  PRISMA_FOUNDATIONS,
  PRISMA_QUERYING,
  PRISMA_PRODUCTION,
} from "./prisma-course";
import {
  GITHUB_FOUNDATIONS,
  GITHUB_COLLABORATION,
  GITHUB_PRO,
} from "./github-course";
import { DSA_START, DSA_SORTING, DSA_STRUCTURES } from "./dsa-course";
import { DSA_TREES, DSA_HEAPS, DSA_GRAPHS } from "./dsa-advanced";
import { NUMPY_CORE, NUMPY_APPLIED } from "./ml-numpy";
import { PANDAS_CORE, PANDAS_APPLIED } from "./ml-pandas";
import { MATPLOTLIB_CORE, MATPLOTLIB_APPLIED } from "./ml-matplotlib";
import { SKLEARN_START, SKLEARN_APPLIED } from "./ml-sklearn";
import { TORCH_CORE, TORCH_APPLIED } from "./ml-pytorch";
import { TF_CORE, TF_APPLIED } from "./ml-tensorflow";
import { XGB_CORE, XGB_APPLIED } from "./ml-xgboost";
import { HF_CORE, HF_APPLIED } from "./ml-transformers";
import {
  NUMPY_EXTRA,
  PANDAS_EXTRA,
  MATPLOTLIB_EXTRA,
  SKLEARN_EXTRA,
  XGB_EXTRA,
  TF_EXTRA,
  HF_EXTRA,
} from "./ml-roadmap";
import { SKLEARN_GLOSSARY, XGB_GLOSSARY, TF_GLOSSARY, HF_GLOSSARY } from "./ml-glossary";
import {
  BEGINNER_NUMPY,
  BEGINNER_PANDAS,
  BEGINNER_MPL,
  BEGINNER_SKLEARN,
  BEGINNER_TORCH,
  BEGINNER_TF,
  BEGINNER_XGB,
  BEGINNER_HF,
} from "./ml-basics";
// One lesson per glossary term — see src/data/ml-concepts.ts for the generator.
import { linkConceptTerms } from "./ml-concepts";
import { SKLEARN_CONCEPTS } from "./ml-concepts-sklearn";
import { XGB_CONCEPTS } from "./ml-concepts-xgb";
import { TF_CONCEPTS } from "./ml-concepts-tf";
import { HF_CONCEPTS } from "./ml-concepts-hf";

// The Java path: language -> modern features -> the JVM. Spring Boot and
// Hibernate are their own tracks (see SPRING_SECTIONS/HIBERNATE_SECTIONS), so
// each earns its own progress and certificate.
const JAVA_SECTIONS: SectionSeed[] = [JAVA_BASICS, JAVA_OOP, JAVA_ADVANCED, JAVA_MODERN, JAVA_DEEP, JAVA_JVM];
const SPRING_SECTIONS: SectionSeed[] = [JAVA_SPRING];
const HIBERNATE_SECTIONS: SectionSeed[] = [JAVA_HIBERNATE];
const CPP_SECTIONS: SectionSeed[] = [CPP_BASICS, CPP_OOP, CPP_ADVANCED];

/** Every course is authored in sections so it reads Basics → Advanced. */
const PYTHON_SECTIONS: SectionSeed[] = [PY_BASICS, PY_INTERMEDIATE, PY_ADVANCED];
const FLASK_SECTIONS: SectionSeed[] = [FLASK_CORE, FLASK_PRO];
const DJANGO_SECTIONS: SectionSeed[] = [DJANGO_CORE, DJANGO_PRO];
const FASTAPI_SECTIONS: SectionSeed[] = [FASTAPI_CORE, FASTAPI_PRO];
const HTML_SECTIONS: SectionSeed[] = [HTML_CORE, HTML_FORMS];
const CSS_SECTIONS: SectionSeed[] = [CSS_CORE, CSS_LAYOUT];
const PYTEST_SECTIONS: SectionSeed[] = [PYTEST_CORE, PYTEST_APPS];
const DOCKER_SECTIONS: SectionSeed[] = [DOCKER_CORE, DOCKER_SHIP];
const LANGCHAIN_SECTIONS: SectionSeed[] = [LANGCHAIN_CORE, LANGCHAIN_RAG];
const LANGGRAPH_SECTIONS: SectionSeed[] = [LANGGRAPH_CORE, LANGGRAPH_PRO];
const LLAMAINDEX_SECTIONS: SectionSeed[] = [LLAMAINDEX_CORE, LLAMAINDEX_PRO];
const TS_SECTIONS: SectionSeed[] = [TS_BASICS, TS_ADVANCED];
const GO_SECTIONS: SectionSeed[] = [GO_BASICS, GO_ADVANCED];
const RUST_SECTIONS: SectionSeed[] = [RUST_BASICS, RUST_ADVANCED];
const PHP_SECTIONS: SectionSeed[] = [PHP_BASICS, PHP_ADVANCED];
const CSHARP_SECTIONS: SectionSeed[] = [CS_BASICS, CS_ADVANCED];
const KOTLIN_SECTIONS: SectionSeed[] = [KT_BASICS, KT_ADVANCED];
const DART_SECTIONS: SectionSeed[] = [DART_BASICS];
const SWIFT_SECTIONS: SectionSeed[] = [SWIFT_BASICS];
const RUBY_SECTIONS: SectionSeed[] = [RB_BASICS];
const LUA_SECTIONS: SectionSeed[] = [LUA_BASICS];
const BASH_SECTIONS: SectionSeed[] = [BASH_BASICS];
const ASM_SECTIONS: SectionSeed[] = [ASM_BASICS];
const REACT_SECTIONS_GROUP: SectionSeed[] = REACT_SECTIONS;
const NEXT_SECTIONS: SectionSeed[] = NEXTJS_SECTIONS;
const SQL_SECTIONS: SectionSeed[] = [SQL_BASICS, SQL_ADVANCED, SQL_PRACTICE];
const MONGO_SECTIONS: SectionSeed[] = [MONGO_BASICS, MONGO_ADVANCED];
const PRISMA_SECTIONS_GROUP: SectionSeed[] = [
  PRISMA_FOUNDATIONS,
  PRISMA_QUERYING,
  PRISMA_PRODUCTION,
];
const GITHUB_SECTIONS: SectionSeed[] = [
  GITHUB_FOUNDATIONS,
  GITHUB_COLLABORATION,
  GITHUB_PRO,
];
const DSA_SECTIONS: SectionSeed[] = [
  DSA_START,
  DSA_SORTING,
  DSA_STRUCTURES,
  DSA_TREES,
  DSA_HEAPS,
  DSA_GRAPHS,
];

/**
 * Point every `**Term**` in a glossary at that term's concept lesson. Applied
 * only to the glossary, so a bold word in a tutorial stays emphasis.
 */
const withConceptLinks = (slug: string, sections: SectionSeed[]): SectionSeed[] =>
  sections.map((s) => ({
    ...s,
    lessons: s.lessons.map((l) => ({ ...l, md: linkConceptTerms(l.md, slug) })),
  }));

// Every ML course starts with "Start here" (assumes nothing) and ends with the
// glossary, whose terms link to a concept lesson each.
const NUMPY_SECTIONS: SectionSeed[] = [BEGINNER_NUMPY, NUMPY_CORE, NUMPY_APPLIED, NUMPY_EXTRA];
const PANDAS_SECTIONS: SectionSeed[] = [BEGINNER_PANDAS, PANDAS_CORE, PANDAS_APPLIED, PANDAS_EXTRA];
const MATPLOTLIB_SECTIONS: SectionSeed[] = [
  BEGINNER_MPL,
  MATPLOTLIB_CORE,
  MATPLOTLIB_APPLIED,
  MATPLOTLIB_EXTRA,
];
const SKLEARN_SECTIONS: SectionSeed[] = [
  BEGINNER_SKLEARN,
  SKLEARN_START,
  SKLEARN_APPLIED,
  SKLEARN_EXTRA,
  ...SKLEARN_CONCEPTS,
  ...withConceptLinks("scikit-learn", [SKLEARN_GLOSSARY]),
];
const TORCH_SECTIONS: SectionSeed[] = [BEGINNER_TORCH, TORCH_CORE, TORCH_APPLIED];
const TF_SECTIONS: SectionSeed[] = [
  BEGINNER_TF,
  TF_CORE,
  TF_APPLIED,
  TF_EXTRA,
  ...TF_CONCEPTS,
  ...withConceptLinks("tensorflow", [TF_GLOSSARY]),
];
const XGB_SECTIONS: SectionSeed[] = [
  BEGINNER_XGB,
  XGB_CORE,
  XGB_APPLIED,
  XGB_EXTRA,
  ...XGB_CONCEPTS,
  ...withConceptLinks("xgboost", [XGB_GLOSSARY]),
];
const HF_SECTIONS: SectionSeed[] = [
  BEGINNER_HF,
  HF_CORE,
  HF_APPLIED,
  HF_EXTRA,
  ...HF_CONCEPTS,
  ...withConceptLinks("transformers", [HF_GLOSSARY]),
];

export type { Exercise, LessonSeed, SectionSeed };

export type LessonData = {
  id: string;
  title: string;
  minutes: number;
  /** Obsidian-style markdown — fenced code blocks render highlighted */
  md: string;
  /** Optional lesson video: YouTube/Vimeo or a direct MP4/WebM URL. */
  videoUrl?: string;
  /** Optional animated walkthrough id (see DsaVisualizer). */
  visualizer?: string;
  /** Colab notebook for this lesson — see `colab` on LessonSeed. */
  colab?: string;
  raw?: string;
  /** first exercise — kept for single-exercise lessons */
  exercise?: Exercise;
  /** every exercise on the lesson; the lesson completes when all are solved */
  exercises?: Exercise[];
};

export type SectionMeta = { id: string; title: string; lessonIds: string[] };

export type CourseMeta = {
  slug: string;
  title: string;
  description: string;
  icon: string; // emoji or short label shown in the chip
  accent: string; // tailwind classes for the icon chip
  /**
   * False when the lesson code is illustrative rather than executable in the
   * Playground (database clients, framework server code, local Git commands).
   * Non-runnable courses hide every Run control instead of opening the editor
   * on a snippet that is guaranteed to fail.
   */
  runnable?: boolean;
  /** Official docs linked from non-runnable courses. */
  docsUrl?: string;
  docsLabel?: string;
  /**
   * Playground language used to run this course's exercises when the course
   * slug is not itself a runtime (e.g. DSA lessons run JavaScript).
   */
  exerciseLanguage?: string;
  load: () => Promise<{ sections: SectionMeta[]; lessons: Record<string, LessonData> }>;
};

// ─────────────────── JavaScript course exercises (notes overlay) ─────────────
// The JS lessons come from the user's own notes (generated); exercises are
// merged in by id at load time so the generated files stay pure.

const JS_EXERCISES: Record<string, Exercise[]> = {
  "ch1-variables": [
    {
      type: "fill-blank",
      prompt: "Declare a variable that can be **reassigned** but **not redeclared**",
      template: "___ b = 1;\nb = 2;  // reassign is OK",
      blanks: [{ options: ["let", "const", "var"], answer: "let" }],
      explanation:
        "`let` allows reassignment but not redeclaration; `const` allows neither; `var` allows both.",
    },
    {
      type: "quiz",
      prompt:
        "Per the summary table — which of these does `var` allow but `let` and `const` do not?",
      answers: ["redeclare", "redeclaration", "redeclaring"],
      snippet: "var a = 1\nvar a = 2   // fine",
      placeholder: "e.g. redeclare",
      hint: "Check the “redeclare” row of the table.",
      explanation:
        "`var` can be redeclared; `let` and `const` throw a SyntaxError on a second declaration of the same name.",
    },
    {
      type: "output",
      prompt: "Predict the output — `var` is function scoped, so the inner value leaks out.",
      starterCode:
        '(function () {\n  if (true) {\n    var a = 10;\n  }\n  console.log(a);\n})();',
      expectedOutput: "10",
      hint: "`var` is function scoped, so `a` is still visible after the `if` block.",
    },
  ],
  "ch2-datatypes": [
    {
      type: "output",
      prompt:
        "JavaScript is loosely typed — `+` concatenates when either side is a string. Predict, then experiment.",
      starterCode: 'console.log(1 + "1");',
      expectedOutput: "11",
      answerLabel: "Type what this prints",
      hint: 'Number + String → String: 1 becomes "1", then "1" + "1" = "11".',
    },
    {
      type: "quiz",
      prompt: "What does `typeof null` return?",
      answers: ["object"],
      snippet: "typeof null",
      placeholder: "the returned type",
      hint: "It is a famous bug from the very first version of JavaScript.",
      explanation:
        "`null` was implemented as the absence of an object, so `typeof null` is `\"object\"` — a quirk that was too late to change.",
    },
    {
      type: "quiz",
      prompt: "Which of these is **not** a primitive data type?",
      answers: ["object", "obj"],
      snippet: "string  number  boolean  undefined  symbol  bigint  object",
      placeholder: "type the primitive",
      hint: "Everything except object stores a value directly; objects are referenced.",
      explanation:
        "`object` (arrays, functions, plain objects) is non-primitive — it is stored and copied by reference.",
    },
  ],
  "ch2-control-flow": [
    {
      type: "output",
      prompt: "Predict the output — then tweak `n` and run again.",
      starterCode:
        'const n = 7;\nif (n % 2 === 0) {\n  console.log("even");\n} else {\n  console.log("odd");\n}',
      expectedOutput: "odd",
      hint: "7 % 2 is 1, so the else branch runs.",
    },
    {
      type: "quiz",
      prompt: "What does this print?",
      answers: ["0", "false"],
      snippet: 'console.log(0 || "default");',
      placeholder: "type the output",
      hint: "`||` returns the first truthy value, or the last one.",
      explanation:
        "`0` is falsy, so the expression falls through to the right side and returns `\"default\"`.",
    },
  ],
  "ch2-loop": [
    {
      type: "output",
      prompt: "How many lines, and what values? Predict first.",
      starterCode: "for (let i = 0; i < 3; i++) {\n  console.log(i);\n}",
      expectedOutput: "0\n1\n2",
      answerLabel: "Type the output (one value per line)",
      hint: "i takes 0, 1, 2 — the loop stops before 3.",
    },
    {
      type: "quiz",
      prompt: "Which loop uses **keys** — names for objects and indices for arrays?",
      answers: ["for...in", "for in", "for-in", "forin", "for...in loop"],
      snippet: "for (const k in obj) { ... }",
      placeholder: "the loop keyword",
      hint: "It pairs with `of`: one walks keys, the other walks values.",
      explanation:
        "`for...in` iterates enumerable property keys; `for...of` iterates the values themselves.",
    },
    {
      type: "quiz",
      prompt: "After `break`, where does execution continue?",
      answers: [
        "after the loop",
        "after the loop / after loop",
        "outside the loop",
        "after the entire loop",
        "next iteration",
        "to the next iteration",
      ],
      snippet: "for (let i = 0; i < 3; i++) {\n  if (i === 1) break;\n}",
      placeholder: "where does it go?",
      hint: "`break` leaves the loop entirely, unlike `continue`.",
      explanation: "`break` exits the loop completely; `continue` only skips the rest of this iteration.",
    },
  ],
  "ch3-function": [
    {
      type: "fill-blank",
      prompt: "Complete the function so it hands back a + b to the caller",
      template: "function add(a, b) {\n  ___ a + b;\n}\nconsole.log(add(1, 2));",
      blanks: [{ options: ["return", "print", "yield"], answer: "return" }],
      explanation: "`return` sends the value back to the caller and stops the function.",
    },
    {
      type: "quiz",
      prompt: "What does `call()` do that `apply()` does not?",
      answers: ["passes arguments individually", "individual arguments", "one by one", "comma-separated arguments"],
      snippet: "fn.call(thisArg, a, b)\nfn.apply(thisArg, [a, b])",
      placeholder: "describe the difference",
      hint: "One takes a list, the other takes the values directly.",
      explanation:
        "`call` takes arguments one by one; `apply` takes a single array (or array-like).",
    },
  ],
  "ch3-array": [
    {
      type: "challenge",
      problem:
        "Read numbers **separated by spaces** from stdin and print their **sum**.\n\nExample: input `1 2 3 4` → output `10`",
      starterCode:
        'const nums = require("fs").readFileSync(0, "utf8").trim().split(/\\s+/).map(Number);\n\n// print the sum of nums\n',
      tests: [
        { input: "1 2 3 4", expected: "10", label: "1 2 3 4 → 10" },
        { input: "5 5 5", expected: "15", label: "5 5 5 → 15" },
        { input: "42", expected: "42", label: "42 → 42" },
      ],
      hint: "`nums.reduce((a, b) => a + b, 0)`",
    },
    {
      type: "quiz",
      prompt: "What is the **index** of the last element of `[10, 20, 30]`?",
      answers: ["2"],
      snippet: "const a = [10, 20, 30];",
      placeholder: "the index",
      hint: "Indices start at zero.",
      explanation: "Indices are 0-based, so the last element sits at `length - 1` = 2.",
    },
    {
      type: "quiz",
      prompt: "Which method returns **new** elements without touching the original array?",
      answers: ["map", ".map", "array.prototype.map", "map()"],
      snippet: "const doubled = a.map((n) => n * 2);",
      placeholder: "the method name",
      hint: "The mutating one is `sort`.",
      explanation:
        "`map` builds a new array. `sort`, `reverse`, `splice` and `push` all mutate in place.",
    },
  ],
  "leetcode-foundation-twosum": [
    {
      type: "challenge",
      problem:
        "**Two Sum** — given an array of integers `nums` and a `target`, print the **indices** (space-separated) of the two numbers that add up to the target.\n\n**Input** — line 1: comma-separated `nums`; line 2: `target`.\n**Output** — the two indices, smallest first.\n\nExample: `nums = [2,7,11,15]`, `target = 9` → `0 1`",
      starterCode:
        'const lines = require("fs").readFileSync(0, "utf8").trim().split("\\n");\nconst nums = lines[0].split(",").map(Number);\nconst target = Number(lines[1]);\n\n// Example: nums = [2,7,11,15], target = 9  ->  print("0 1")\n',
      tests: [
        { input: "2,7,11,15\n9", expected: "0 1", label: "nums=[2,7,11,15], target=9" },
        { input: "3,2,4\n6", expected: "1 2", label: "nums=[3,2,4], target=6" },
        { input: "3,3\n6", expected: "0 1", label: "nums=[3,3], target=6" },
      ],
      hint: "A double loop works; a Map of seen numbers makes it O(n).",
    },
    {
      type: "quiz",
      prompt: "For `nums = [2,7,11,15]` and `target = 9`, which **index pair** works?",
      answers: ["0 1", "0,1", "0 and 1", "0, 1", "[0, 1]", "1 0", "1,0"],
      snippet: "nums = [2,7,11,15]\ntarget = 9",
      placeholder: "e.g. 0 1",
      explanation: "`2 + 7 = 9`, and those sit at indices 0 and 1.",
    },
    {
      type: "quiz",
      prompt: "Using a **Map** of seen values, what is the time complexity of Two Sum?",
      answers: ["o(n)", "o(n) time", "linear", "linear time", "on", "o(n)"],
      placeholder: "e.g. O(n)",
      hint: "You only walk the array once.",
      explanation:
        "Each element is visited once and looked up in O(1), so the whole pass is O(n) — better than the O(n²) double loop.",
    },
  ],
};

/**
 * Turns the authored sections (Basics → Advanced) into a course loader so a
 * long course stays navigable.
 */
const groupedToLoader =
  (sections: SectionSeed[]) =>
  async () => {
    const lessons: Record<string, LessonData> = {};
    for (const s of sections) {
      for (const l of s.lessons) lessons[l.id] = { ...l } as LessonData;
    }
    return {
      sections: sections.map((s) => ({
        id: s.id,
        title: s.title,
        lessonIds: s.lessons.map((l) => l.id),
      })),
      lessons,
    };
  };

export const COURSES: CourseMeta[] = [
  {
    slug: "react",
    title: "React",
    description:
      "A complete React course — JSX, state and hooks through context, forms, data fetching, routing, accessibility, performance, testing, Server Components and React 19 actions, transitions and use().",
    icon: "⚛",
    accent: "bg-sky-400/15 text-sky-400",
    load: groupedToLoader(REACT_SECTIONS_GROUP),
  },
  {
    slug: "nextjs",
    title: "Next.js",
    description:
      "A complete Next.js App Router course — layouts and routing through server components, streaming, middleware and production caching.",
    icon: "▲",
    accent: "bg-neutral-200/20 text-neutral-100",
    runnable: false,
    docsUrl: "https://nextjs.org/docs",
    docsLabel: "Next.js docs",
    load: groupedToLoader(NEXT_SECTIONS),
  },
  {
    slug: "html",
    title: "HTML",
    description:
      "The markup the browser actually acts on — the document skeleton and metadata, elements and the DOM, semantic landmarks, lists, figures and tables, forms with native validation, images and media, and one semantic page built end to end.",
    icon: "Ht",
    accent: "bg-orange-500/15 text-orange-600 dark:text-orange-400",
    runnable: false,
    docsUrl: "https://developer.mozilla.org/en-US/docs/Web/HTML",
    docsLabel: "MDN HTML docs",
    load: groupedToLoader(HTML_SECTIONS),
  },
  {
    slug: "css",
    title: "CSS",
    description:
      "From the cascade to real components — specificity and layers, the box model, units and readable measures, flexbox and grid, positioning and stacking contexts, media and container queries, colour and contrast, motion that respects the user, and a responsive card built end to end.",
    icon: "Cs",
    accent: "bg-blue-500/15 text-blue-600 dark:text-blue-400",
    runnable: false,
    docsUrl: "https://developer.mozilla.org/en-US/docs/Web/CSS",
    docsLabel: "MDN CSS docs",
    load: groupedToLoader(CSS_SECTIONS),
  },
  {
    slug: "sql",
    title: "SQL",
    description:
      "A complete SQL course — SELECT and aggregates through joins, indexing, window functions, CTEs, transactions and schema design.",
    icon: "🗄",
    accent: "bg-slate-500/15 text-slate-300",
    load: groupedToLoader(SQL_SECTIONS),
  },
  {
    slug: "mongodb",
    title: "MongoDB",
    description:
      "A complete MongoDB course — documents and CRUD through aggregation, indexing, and real-world Mongoose + Node patterns.",
    icon: "🍃",
    accent: "bg-green-500/15 text-green-500",
    runnable: false,
    docsUrl: "https://www.mongodb.com/docs/",
    docsLabel: "MongoDB docs",
    load: groupedToLoader(MONGO_SECTIONS),
  },
  {
    slug: "prisma",
    title: "Prisma 7.10",
    description:
      "A complete Prisma 7.10 course — driver adapters and the generated client through schema design, migrations, CRUD, relations, transactions, error handling, performance and deployment.",
    icon: "🔺",
    accent: "bg-blue-400/15 text-blue-400",
    runnable: false,
    docsUrl: "https://www.prisma.io/docs/orm/v7",
    docsLabel: "Prisma 7 docs",
    load: groupedToLoader(PRISMA_SECTIONS_GROUP),
  },
  {
    slug: "github",
    title: "GitHub",
    description:
      "A complete GitHub course — repositories, branches and pull requests through issues, Actions, Pages, security, the CLI and open-source collaboration.",
    icon: "GH",
    accent: "bg-neutral-800/10 text-neutral-700 dark:text-neutral-200",
    runnable: false,
    docsUrl: "https://docs.github.com/",
    docsLabel: "GitHub docs",
    load: groupedToLoader(GITHUB_SECTIONS),
  },
  {
    slug: "dsa",
    title: "DSA",
    description:
      "Data structures and algorithms from zero — Big-O, arrays, searching, four sorts, two pointers, stacks, queues, hash maps and memoized recursion, then trees, BSTs, heaps and graph BFS/DFS. Every lesson has an animated visualizer and a graded challenge.",
    icon: "DSA",
    accent: "bg-emerald-500/15 text-emerald-500",
    exerciseLanguage: "javascript",
    load: groupedToLoader(DSA_SECTIONS),
  },
  {
    slug: "javascript",
    title: "JavaScript",
    description:
      "A complete JavaScript course built from handwritten notes — basics, DOM, async, DSA and LeetCode patterns.",
    icon: "JS",
    accent: "bg-yellow-500/15 text-yellow-500",
    load: async () => {
      const [meta, lessonsMod] = await Promise.all([
        import("@/data/lessons/javascript"),
        import("@/data/lessons/javascript-lessons"),
      ]);
      const lessons = lessonsMod.JS_COURSE_LESSONS as unknown as Record<string, LessonData>;
      // merge authored exercises into the generated notes
      for (const [id, list] of Object.entries(JS_EXERCISES)) {
        if (lessons[id]) lessons[id] = { ...lessons[id], exercises: list };
      }
      return { sections: meta.JS_COURSE_SECTIONS as SectionMeta[], lessons };
    },
  },
  {
    slug: "python",
    title: "Python",
    description:
      "A complete Python course — basics through OOP, generators, decorators, typing, packaging and asyncio.",
    icon: "🐍",
    accent: "bg-sky-500/15 text-sky-500",
    load: groupedToLoader(PYTHON_SECTIONS),
  },
  {
    slug: "flask",
    title: "Flask",
    description:
      "A complete Flask course — routing, requests and responses, Jinja, blueprints and the app factory, configuration, SQLAlchemy with Alembic, error handling, tests and a gunicorn deployment.",
    icon: "Fl",
    accent: "bg-teal-500/15 text-teal-500",
    runnable: false,
    docsUrl: "https://flask.palletsprojects.com/",
    docsLabel: "Flask docs",
    load: groupedToLoader(FLASK_SECTIONS),
  },
  {
    slug: "django",
    title: "Django",
    description:
      "A complete Django course — projects and apps, URLs and views, models and migrations, the admin, templates and forms, auth and permissions, settings and security, testing, DRF and deployment.",
    icon: "Dj",
    accent: "bg-emerald-700/15 text-emerald-600",
    runnable: false,
    docsUrl: "https://docs.djangoproject.com/",
    docsLabel: "Django docs",
    load: groupedToLoader(DJANGO_SECTIONS),
  },
  {
    slug: "fastapi",
    title: "FastAPI",
    description:
      "A complete FastAPI course — ASGI and OpenAPI, path operations, Pydantic models, dependencies and routers, errors, async versus sync, SQLAlchemy, JWT auth, testing and deployment.",
    icon: "Fa",
    accent: "bg-teal-600/15 text-teal-400",
    runnable: false,
    docsUrl: "https://fastapi.tiangolo.com/",
    docsLabel: "FastAPI docs",
    load: groupedToLoader(FASTAPI_SECTIONS),
  },
  {
    slug: "pytest",
    title: "pytest",
    description:
      "Python testing that holds up — test discovery and plain asserts, fixtures and scope, tmp_path and monkeypatch, parametrisation, exceptions and markers, mocking at the boundary, Flask and FastAPI test clients, and coverage in CI.",
    icon: "Pt",
    accent: "bg-emerald-500/15 text-emerald-600",
    runnable: false,
    docsUrl: "https://docs.pytest.org/",
    docsLabel: "pytest docs",
    load: groupedToLoader(PYTEST_SECTIONS),
  },
  {
    slug: "docker",
    title: "Docker & deployment",
    description:
      "Ship the services you built — images versus containers, Dockerfiles and layer caching, volumes, tags and multi-stage builds, Compose with Postgres and migrations, running a Python service in production, and rollout, rollback and backups.",
    icon: "Dk",
    accent: "bg-sky-500/15 text-sky-500",
    runnable: false,
    docsUrl: "https://docs.docker.com/",
    docsLabel: "Docker docs",
    load: groupedToLoader(DOCKER_SECTIONS),
  },
  {
    slug: "langchain",
    title: "LangChain",
    description:
      "Building LLM applications with LangChain 1.x — models, messages and content blocks, LCEL, structured output, tools, create_agent and middleware, then a RAG pipeline with retrieval, citations and evaluation.",
    icon: "Lc",
    accent: "bg-lime-500/15 text-lime-600",
    runnable: false,
    docsUrl: "https://docs.langchain.com/oss/python/overview",
    docsLabel: "LangChain docs",
    load: groupedToLoader(LANGCHAIN_SECTIONS),
  },
  {
    slug: "langgraph",
    title: "LangGraph",
    description:
      "Stateful agents as graphs — state and reducers, conditional edges and loops, checkpointers and threads, human-in-the-loop interrupts, streaming, subgraphs and multi-agent patterns, testing and deployment.",
    icon: "Lg",
    accent: "bg-indigo-500/15 text-indigo-500",
    runnable: false,
    docsUrl: "https://docs.langchain.com/oss/python/langgraph/overview",
    docsLabel: "LangGraph docs",
    load: groupedToLoader(LANGGRAPH_SECTIONS),
  },
  {
    slug: "llamaindex",
    title: "LlamaIndex",
    description:
      "A data framework for LLM apps — loading and parsing, node splitting and ingestion pipelines, indexes and vector stores, query and chat engines, advanced retrieval, agents, evaluation and index updates.",
    icon: "Li",
    accent: "bg-rose-500/15 text-rose-500",
    runnable: false,
    docsUrl: "https://developers.llamaindex.ai/python/framework/",
    docsLabel: "LlamaIndex docs",
    load: groupedToLoader(LLAMAINDEX_SECTIONS),
  },
  {
    slug: "java",
    title: "Java",
    description:
      "A complete Java course — syntax and types through OOP, collections, streams, generics, concurrency and design patterns, then modern Java (records, sealed types, pattern matching) and the JVM with virtual threads. Spring Boot and Hibernate have their own tracks.",
    icon: "☕",
    accent: "bg-orange-600/15 text-orange-500",
    load: groupedToLoader(JAVA_SECTIONS),
  },
  {
    slug: "spring-boot",
    title: "Spring Boot",
    description:
      "The Java backend track — what Spring and Boot add, a first REST API, dependency injection, configuration and profiles, Spring Data JPA, validation and problem details, security, and testing and shipping a service.",
    icon: "SP",
    accent: "bg-green-600/15 text-green-600",
    runnable: false,
    docsUrl: "https://docs.spring.io/spring-boot/",
    docsLabel: "Spring Boot docs",
    load: groupedToLoader(SPRING_SECTIONS),
  },
  {
    slug: "hibernate",
    title: "Hibernate & JPA",
    description:
      "Persistence that holds up — JPA vs Hibernate vs Spring Data, entities and the persistence context, relationship mapping, fetching and N+1, transactions and locking, then schema migrations and caching.",
    icon: "Hb",
    accent: "bg-amber-700/15 text-amber-600",
    runnable: false,
    docsUrl: "https://hibernate.org/orm/documentation/",
    docsLabel: "Hibernate docs",
    load: groupedToLoader(HIBERNATE_SECTIONS),
  },
  {
    slug: "c_cpp",
    title: "C++",
    description:
      "A complete C++ course — syntax and pointers through OOP, templates, the STL, RAII, move semantics and concurrency.",
    icon: "C+",
    accent: "bg-blue-500/15 text-blue-400",
    load: groupedToLoader(CPP_SECTIONS),
  },
  {
    slug: "typescript",
    title: "TypeScript",
    description:
      "A complete TypeScript course — types and narrowing, generics, interfaces, async patterns and tooling.",
    icon: "TS",
    accent: "bg-blue-500/15 text-blue-500",
    load: groupedToLoader(TS_SECTIONS),
  },
  {
    slug: "go",
    title: "Go",
    description:
      "A complete Go course — syntax and types through interfaces, goroutines, channels and the standard library.",
    icon: "Go",
    accent: "bg-cyan-500/15 text-cyan-500",
    load: groupedToLoader(GO_SECTIONS),
  },
  {
    slug: "rust",
    title: "Rust",
    description:
      "A complete Rust course — ownership and borrowing through traits, lifetimes, error handling and concurrency.",
    icon: "🦀",
    accent: "bg-red-500/15 text-red-500",
    load: groupedToLoader(RUST_SECTIONS),
  },
  {
    slug: "php",
    title: "PHP",
    description:
      "A complete PHP course — arrays and functions through OOP, strict types, exceptions, traits and Composer.",
    icon: "php",
    accent: "bg-sky-500/15 text-sky-400",
    load: groupedToLoader(PHP_SECTIONS),
  },
  {
    slug: "csharp",
    title: "C#",
    description:
      "A complete C# course — types and nullability through OOP, LINQ, generics, async/await and the dotnet CLI.",
    icon: "C#",
    accent: "bg-blue-500/15 text-blue-500",
    load: groupedToLoader(CSHARP_SECTIONS),
  },
  {
    slug: "kotlin",
    title: "Kotlin",
    description:
      "A complete Kotlin course — data classes and collections through scope functions, coroutines and sealed types.",
    icon: "Ko",
    accent: "bg-red-500/15 text-red-400",
    load: groupedToLoader(KOTLIN_SECTIONS),
  },
  {
    slug: "lua",
    title: "Lua",
    description:
      "A complete Lua course — tables and functions through metatables, OOP patterns and the standard library.",
    icon: "🌙",
    accent: "bg-blue-400/15 text-blue-300",
    load: groupedToLoader(LUA_SECTIONS),
  },
  {
    slug: "dart",
    title: "Dart",
    description:
      "A complete Dart course — language basics through classes, null safety, collections and async.",
    icon: "Da",
    accent: "bg-teal-500/15 text-teal-400",
    load: groupedToLoader(DART_SECTIONS),
  },
  {
    slug: "swift",
    title: "Swift",
    description:
      "A complete Swift course — basics and optionals through structs, enums, protocols and value semantics.",
    icon: "🐦",
    accent: "bg-orange-500/15 text-orange-400",
    load: groupedToLoader(SWIFT_SECTIONS),
  },
  {
    slug: "ruby",
    title: "Ruby",
    description:
      "A complete Ruby course — blocks and collections through symbols, strings and idiomatic Ruby style.",
    icon: "💎",
    accent: "bg-rose-600/15 text-rose-500",
    load: groupedToLoader(RUBY_SECTIONS),
  },
  {
    slug: "bash",
    title: "Bash",
    description:
      "A complete Bash course — arguments and control flow through pipes, scripting and safe shell habits.",
    icon: "$_",
    accent: "bg-neutral-500/15 text-neutral-300",
    load: groupedToLoader(BASH_SECTIONS),
  },
  {
    slug: "assembly",
    title: "Assembly",
    description:
      "An Assembly course — the stack, registers and memory through procedures, syscalls and calling conventions.",
    icon: "⚙",
    accent: "bg-zinc-500/15 text-zinc-300",
    load: groupedToLoader(ASM_SECTIONS),
  },
  {
    slug: "numpy",
    title: "NumPy",
    description:
      "Begins from zero: what NumPy is, then arrays and dtypes, indexing and masks, broadcasting, linear algebra with @ and lstsq, statistical computing with NaN handling, and a linear model fitted with nothing but NumPy.",
    icon: "🔢",
    accent: "bg-indigo-500/15 text-indigo-400",
    runnable: false,
    docsUrl: "https://numpy.org/doc/stable/",
    docsLabel: "NumPy docs",
    load: groupedToLoader(NUMPY_SECTIONS),
  },
  {
    slug: "pandas",
    title: "pandas",
    description:
      "Begins from zero: what a table is, then read_csv to a cleaned export — loc and iloc, missing values and dtypes, groupby and pivot tables, merges, datetime indexes with resample and rolling, and a full analysis in one pass.",
    icon: "🐼",
    accent: "bg-violet-500/15 text-violet-400",
    runnable: false,
    docsUrl: "https://pandas.pydata.org/docs/",
    docsLabel: "pandas docs",
    load: groupedToLoader(PANDAS_SECTIONS),
  },
  {
    slug: "matplotlib",
    title: "Matplotlib",
    description:
      "Begins from zero: charts people can read — the Figure/Axes model, line/scatter/bar/hist, labels and annotations, subplots and twin axes, box/violin/heatmap statistical plots, and exporting figures that survive print.",
    icon: "📈",
    accent: "bg-orange-500/15 text-orange-400",
    runnable: false,
    docsUrl: "https://matplotlib.org/stable/",
    docsLabel: "Matplotlib docs",
    load: groupedToLoader(MATPLOTLIB_SECTIONS),
  },
  {
    slug: "scikit-learn",
    title: "scikit-learn",
    description:
      "Classical ML from zero: what machine learning is, then estimator API, leak-free pipelines, classification, regression, bias–variance, SVM, honest evaluation, tuning, K-Means and PCA, a saved model — plus a dedicated concept lesson for every term.",
    icon: "🧪",
    accent: "bg-amber-500/15 text-amber-400",
    runnable: false,
    docsUrl: "https://scikit-learn.org/stable/",
    docsLabel: "scikit-learn docs",
    load: groupedToLoader(SKLEARN_SECTIONS),
  },
  {
    slug: "pytorch",
    title: "PyTorch",
    description:
      "Deep learning the PyTorch way, from zero — tensors, autograd by hand, nn.Module with loss and optimizer, a real training loop with DataLoader, then saving and serving.",
    icon: "🔥",
    accent: "bg-red-500/15 text-red-400",
    runnable: false,
    docsUrl: "https://pytorch.org/docs/stable/index.html",
    docsLabel: "PyTorch docs",
    load: groupedToLoader(TORCH_SECTIONS),
  },
  {
    slug: "tensorflow",
    title: "TensorFlow",
    description:
      "TensorFlow and Keras from zero: eager tensors to a served artifact — Sequential and functional models, tf.data, CNNs, RNN/LSTM sequences, transfer learning with TensorBoard, export to SavedModel or TFLite, and a concept lesson per term.",
    icon: "🧠",
    accent: "bg-orange-600/15 text-orange-500",
    runnable: false,
    docsUrl: "https://www.tensorflow.org/api_docs",
    docsLabel: "TensorFlow docs",
    load: groupedToLoader(TF_SECTIONS),
  },
  {
    slug: "xgboost",
    title: "XGBoost",
    description:
      "Gradient boosting that wins on tabular data, from zero — first model, early stopping, the native DMatrix API, the full parameter hierarchy, SHAP explanations and a shippable artifact.",
    icon: "🌲",
    accent: "bg-lime-500/15 text-lime-500",
    runnable: false,
    docsUrl: "https://xgboost.readthedocs.io/",
    docsLabel: "XGBoost docs",
    load: groupedToLoader(XGB_SECTIONS),
  },
  {
    slug: "transformers",
    title: "Transformers",
    description:
      "Hugging Face Transformers from zero: pipelines, tokenizers and attention masks, model heads, fine-tuning with Trainer or LoRA, the Datasets library, a Gradio demo on Spaces, and a concept lesson per term.",
    icon: "🤗",
    accent: "bg-yellow-500/15 text-yellow-500",
    runnable: false,
    docsUrl: "https://huggingface.co/docs/transformers",
    docsLabel: "Transformers docs",
    load: groupedToLoader(HF_SECTIONS),
  },
];

// `course-slugs.ts` is the light list the guide parser validates a course
// version against. A track added here without a slug there would silently stop
// being offerable as a guide's course, so fail loudly while developing.
if (process.env.NODE_ENV !== "production") {
  for (const course of COURSES) {
    if (!isCourseSlug(course.slug)) {
      throw new Error(`Course "${course.slug}" is missing from src/data/course-slugs.ts`);
    }
  }
}
