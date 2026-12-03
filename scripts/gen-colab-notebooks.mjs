// Builds the Colab notebooks for the ML courses from the lesson content, and
// points every ML lesson at its notebook.
//
//   node --experimental-strip-types scripts/gen-colab-notebooks.mjs           # dry run
//   node --experimental-strip-types scripts/gen-colab-notebooks.mjs --write   # write files
//
// Output: notebooks/ml/<course>/<lesson>.ipynb — the tree you push to the
// public repo named by NEXT_PUBLIC_COLAB_REPO (see src/lib/colab.ts). Lessons
// get `colab: "<path>"` plus a `:::colab <path> <title>` directive, which the
// lesson page turns into the header button and the in-body card.
//
// Re-running is safe: a lesson that already has a `colab:` field (comments and
// hand-written labels included) keeps it, and duplicate fields left by an older
// run are collapsed back to one.
import fs from "node:fs";
import path from "node:path";
import { register } from "node:module";
import { pathToFileURL } from "node:url";

// The data files import each other without extensions (the Next bundler copes,
// bare Node does not). Every import below this line is dynamic, so registering
// the hook first is enough.
register("./ts-resolve-hook.mjs", import.meta.url);

const ROOT = process.cwd();
const DATA = path.join(ROOT, "src", "data");
const OUT = path.join(ROOT, "notebooks");
const WRITE = process.argv.includes("--write");

const COURSES = [
  {
    file: "ml-numpy.ts",
    dir: "numpy",
    name: "NumPy",
    extras: ["BEGINNER_NUMPY", "NUMPY_EXTRA"],
  },
  {
    file: "ml-pandas.ts",
    dir: "pandas",
    name: "pandas",
    extras: ["BEGINNER_PANDAS", "PANDAS_EXTRA"],
  },
  {
    file: "ml-matplotlib.ts",
    dir: "matplotlib",
    name: "Matplotlib",
    extras: ["BEGINNER_MPL", "MATPLOTLIB_EXTRA"],
  },
  {
    file: "ml-sklearn.ts",
    dir: "sklearn",
    name: "scikit-learn",
    extras: ["BEGINNER_SKLEARN", "SKLEARN_EXTRA", "SKLEARN_CONCEPTS", "SKLEARN_GLOSSARY"],
  },
  { file: "ml-pytorch.ts", dir: "pytorch", name: "PyTorch", extras: ["BEGINNER_TORCH"] },
  {
    file: "ml-tensorflow.ts",
    dir: "tensorflow",
    name: "TensorFlow",
    extras: ["BEGINNER_TF", "TF_EXTRA", "TF_CONCEPTS", "TF_GLOSSARY"],
  },
  {
    file: "ml-xgboost.ts",
    dir: "xgboost",
    name: "XGBoost",
    extras: ["BEGINNER_XGB", "XGB_EXTRA", "XGB_CONCEPTS", "XGB_GLOSSARY"],
  },
  {
    file: "ml-transformers.ts",
    dir: "transformers",
    name: "Hugging Face Transformers",
    extras: ["BEGINNER_HF", "HF_EXTRA", "HF_CONCEPTS", "HF_GLOSSARY"],
  },
];

// Sections that live outside a course file. Each name maps to the file it is
// declared in, so the patch step edits the right source.
const EXTRA_SOURCES = [
  {
    file: path.join(DATA, "ml-roadmap.ts"),
    names: [
      "NUMPY_EXTRA",
      "PANDAS_EXTRA",
      "MATPLOTLIB_EXTRA",
      "SKLEARN_EXTRA",
      "XGB_EXTRA",
      "TF_EXTRA",
      "HF_EXTRA",
    ],
  },
  {
    file: path.join(DATA, "ml-glossary.ts"),
    names: ["SKLEARN_GLOSSARY", "XGB_GLOSSARY", "TF_GLOSSARY", "HF_GLOSSARY"],
  },
  {
    file: path.join(DATA, "ml-basics.ts"),
    names: [
      "BEGINNER_NUMPY",
      "BEGINNER_PANDAS",
      "BEGINNER_MPL",
      "BEGINNER_SKLEARN",
      "BEGINNER_TORCH",
      "BEGINNER_TF",
      "BEGINNER_XGB",
      "BEGINNER_HF",
    ],
  },
  { file: path.join(DATA, "ml-concepts-sklearn.ts"), names: ["SKLEARN_CONCEPTS"] },
  { file: path.join(DATA, "ml-concepts-tf.ts"), names: ["TF_CONCEPTS"] },
  { file: path.join(DATA, "ml-concepts-hf.ts"), names: ["HF_CONCEPTS"] },
  { file: path.join(DATA, "ml-concepts-xgb.ts"), names: ["XGB_CONCEPTS"] },
];

const extras = new Map(); // export name -> { file, section }
for (const source of EXTRA_SOURCES) {
  const mod = await import(pathToFileURL(source.file).href);
  for (const name of source.names) {
    if (mod[name]) extras.set(name, { file: source.file, section: mod[name] });
  }
}

// sk-1 already ships a hand-written path; keep it stable.
const FIXED = { "sk-1": "estimator-api" };

const slugify = (s) =>
  s
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "")
    .slice(0, 60)
    .replace(/-+$/g, "");

function notebookName(lesson) {
  return FIXED[lesson.id] ?? slugify(lesson.title);
}

/**
 * nbformat wants a list of lines where every line but the last carries its own
 * `\n`; splitting on "\n" alone makes Colab glue the lines together with no
 * separator (a paragraph and the next heading become one run-on line).
 */
const toSource = (text) =>
  text.split("\n").map((line, i, all) => (i < all.length - 1 ? `${line}\n` : line));

/** lesson markdown -> nbformat cells (code fences become code cells) */
function toCells(lesson) {
  const cells = [];
  let md = [];
  let code = null;
  let lang = "python";

  const flushMd = () => {
    const text = md.join("\n").replace(/\n{3,}/g, "\n\n").trim();
    if (text) cells.push({ cell_type: "markdown", metadata: {}, source: toSource(text) });
    md = [];
  };
  const flushCode = () => {
    let lines = code.join("\n").replace(/\s+$/g, "").split("\n");
    if (lang === "bash" || lang === "sh") {
      lines = lines.map((l) => (!l.trim() || l.trim().startsWith("#") ? l : `!${l}`));
    }
    const text = lines.join("\n").trim();
    if (text) {
      cells.push({
        cell_type: "code",
        execution_count: null,
        metadata: {},
        outputs: [],
        source: toSource(text),
      });
    }
    code = null;
    lang = "python";
  };

  for (const line of lesson.md.split("\n")) {
    const open = line.match(/^```(\w*)\s*$/);
    if (code === null && open) {
      flushMd();
      code = [];
      lang = (open[1] || "python").toLowerCase();
      continue;
    }
    if (code !== null) {
      if (/^```\s*$/.test(line)) flushCode();
      else code.push(line);
      continue;
    }
    // the Colab directive is site chrome, not notebook content
    if (/^\s*:::\s*colab\b/i.test(line)) continue;
    md.push(line);
  }
  if (code !== null) flushCode();
  flushMd();
  return cells;
}

function buildNotebook(course, lesson) {
  const intro = {
    cell_type: "markdown",
    metadata: {},
    source: toSource(
      [
        `# ${lesson.title}`,
        "",
        `Companion notebook for the **${course.name}** course on CodeVit — every code cell below is the lesson's code, ready to run.`,
        "",
        "Run cells top to bottom. Cells that read a local file (`orders.csv`, `data/…`) need that file uploaded to the Colab session, or your own equivalent.",
      ].join("\n")
    ),
  };
  return {
    cells: [intro, ...toCells(lesson)],
    metadata: {
      kernelspec: { display_name: "Python 3", language: "python", name: "python3" },
      language_info: { name: "python" },
      colab: { provenance: [] },
    },
    nbformat: 4,
    nbformat_minor: 5,
  };
}

/**
 * Insert `colab:` + a `:::colab` directive into the lessons that lack them and
 * collapse duplicates from an older run. The whole lesson block is inspected,
 * not just the lines around `minutes:`, so a field hidden behind a comment (as
 * on sk-1) is still recognised as present.
 */
function patchLessons(file, entries) {
  let lines = fs.readFileSync(file, "utf8").split("\n");
  let touched = false;

  for (const entry of entries) {
    const start = lines.findIndex((l) => l.trim() === `id: "${entry.id}",`);
    if (start < 0) throw new Error(`${path.basename(file)}: lesson ${entry.id} not found`);

    let end = lines.length;
    for (let i = start + 1; i < lines.length; i++) {
      if (/^\s*id:\s*"/.test(lines[i])) {
        end = i;
        break;
      }
    }

    const colabAt = [];
    const directiveAt = [];
    for (let i = start; i < end; i++) {
      if (/^\s*colab:\s*"/.test(lines[i])) colabAt.push(i);
      if (/^\s*":::\s*colab\b/i.test(lines[i])) directiveAt.push(i);
    }

    // keep the first of each, drop the rest (plus the blank line after a
    // duplicated directive, which we inserted with it)
    const drop = new Set();
    for (const i of colabAt.slice(1)) drop.add(i);
    for (const i of directiveAt.slice(1)) {
      drop.add(i);
      if ((lines[i + 1] ?? "").trim().replace(/,$/, "") === '""') drop.add(i + 1);
    }
    if (drop.size) {
      lines = lines.filter((_, i) => !drop.has(i));
      touched = true;
    }

    if (colabAt.length === 0) {
      let minutes = -1;
      for (let i = start; i < end; i++) {
        if (/^\s*minutes:\s*\d+,?\s*$/.test(lines[i])) {
          minutes = i;
          break;
        }
      }
      if (minutes < 0) throw new Error(`${path.basename(file)}: no minutes for ${entry.id}`);
      const indent = lines[minutes].match(/^\s*/)[0];
      lines.splice(minutes + 1, 0, `${indent}colab: "${entry.rel}",`);
      touched = true;
    }

    if (directiveAt.length === 0) {
      let md = -1;
      for (let i = start; i < lines.length; i++) {
        if (/^\s*md:\s*\[/.test(lines[i])) {
          md = i;
          break;
        }
      }
      if (md < 0) throw new Error(`${path.basename(file)}: no md for ${entry.id}`);
      lines.splice(md + 1, 0, `        ":::colab ${entry.rel} ${entry.title}",`, `        "",`);
      touched = true;
    }
  }

  if (touched && WRITE) fs.writeFileSync(file, lines.join("\n"));
}

const index = [];
const patches = new Map(); // file -> entries, so each file is read and written once

const addEntry = (file, entry) => {
  if (!patches.has(file)) patches.set(file, []);
  patches.get(file).push(entry);
};

for (const course of COURSES) {
  const file = path.join(DATA, course.file);
  const mod = await import(pathToFileURL(file).href);
  const own = Object.values(mod).filter(
    (v) => v && typeof v === "object" && Array.isArray(v.lessons)
  );
      const extra = (course.extras ?? [])
    .map((name) => extras.get(name))
    .filter(Boolean);

  // a concept course exports an array of sections; the rest export one
  for (const [sectionFile, sections] of [
    [file, own],
    ...extra.map((entry) => [entry.file, [].concat(entry.section)]),
  ]) {
    for (const section of sections) {
      for (const lesson of section.lessons) {
        // Concept lessons are generated by src/data/ml-concepts.ts: markdown,
        // colab path and exercise are computed, so there is no `id:` line in a
        // source file to patch and the declared path is authoritative.
        const generated = Boolean(lesson.colab) && /^\s*:::colab\b/.test(lesson.md);
        const rel = generated ? lesson.colab : `ml/${course.dir}/${notebookName(lesson)}.ipynb`;
        const notebook = buildNotebook(course, lesson);
        if (WRITE) {
          const target = path.join(OUT, rel);
          fs.mkdirSync(path.dirname(target), { recursive: true });
          fs.writeFileSync(target, JSON.stringify(notebook, null, 1) + "\n");
        }
        index.push({
          course: course.name,
          dir: course.dir,
          id: lesson.id,
          title: lesson.title,
          rel,
          cells: notebook.cells.length,
        });
        if (!generated) addEntry(sectionFile, { id: lesson.id, rel, title: lesson.title });
      }
    }
  }
}

for (const [file, entries] of patches) patchLessons(file, entries);

for (const row of index) {
  console.log(
    `${WRITE ? "wrote" : "would write"} ${row.rel.padEnd(56)} ${String(row.cells).padStart(2)} cells  (${row.id})`
  );
}
console.log(`\n${index.length} notebooks across ${COURSES.length} courses${WRITE ? "" : " (dry run — pass --write)"}`);

if (WRITE) {
  fs.writeFileSync(
    path.join(OUT, "README.md"),
    [
      "# codevit-notebooks",
      "",
      "Colab notebooks for the CodeVit machine-learning courses.",
      "",
      "Each file mirrors the code of one lesson. CodeVit links to them directly:",
      "",
      "```",
      "https://colab.research.google.com/github/greyart93/codevit-notebooks/blob/main/ml/<course>/<lesson>.ipynb",
      "```",
      "",
      "Lesson paths are declared in `src/data/ml-*.ts` as `colab:` and are generated",
      "by `scripts/gen-colab-notebooks.mjs` in the CodeVit app repo. Keep this repo",
      "public — Colab can only open notebooks it can read anonymously.",
      "",
      "| Course | Lesson | Notebook |",
      "| --- | --- | --- |",
      ...index.map((r) => `| ${r.course} | ${r.title} (${r.id}) | [${r.rel}](${r.rel}) |`),
      "",
    ].join("\n")
  );
}
