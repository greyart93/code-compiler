# CodeVit — System Design

A working map of how CodeVit is built: the shape of the app, the decisions behind it,
how a request travels through it, how code is executed and judged, and how a live
interview stays in sync between two browsers.

Everything here is read off the code in this repository. Where a choice has a
trade-off, the trade-off is written down — including the parts that are weak.

---

## 1. What CodeVit is

One Next.js application that hosts several learning products over a shared account:

| Area | Route(s) | What it does |
|---|---|---|
| Compiler / playground | `/playground` | Ace editors for ~15 languages, run through glot.io, SQL lab on a WASM Postgres |
| Practice library | `/code-test`, `/code-test/[problemId]` | LeetCode-shaped problems with per-language starters, real tests, saved attempts |
| Live interview room | `/live`, `/live/join`, `/live/recap/[code]` | Two-seat room: shared code, whiteboard, chat, audio/video, per-question script, recap |
| AI mock interview | `/interview` | Spoken Q&A graded by an LLM, ends with one judged coding problem |
| Courses & guides | `/learn`, `/guide`, `/quiz` | Static course content + user-written guides, notes, progress, streaks |
| Community | `/explore`, `/discuss`, `/feed`, `/u/[username]` | Snippets, questions/answers/votes, follows, collections |
| Video | `/videos` | Lessons with playlists — Mux uploads or YouTube links |
| AI tutor | floating widget | Any OpenAI-compatible provider, screenshot support, saved threads |
| Blog / media | `/blog`, `/api/uploads` | TipTap editor, Cloudinary and in-database images |

The through-line: **one Next.js app, one Postgres database, a handful of external
services, no separate backend service.**

---

## 2. Stack and why

| Choice | Why it is here |
|---|---|
| **Next.js 16 (App Router), React 19, TypeScript** | Server routes and client pages in one deployable. The app is mostly interactive editors, so pages are client components and the server exists as `/api/*` handlers. |
| **Tailwind CSS 3 + small local primitives** | No component library lock-in; `src/components/ui` holds the handful of primitives (Button, Input, Toaster…). |
| **Postgres on Neon + Prisma 7 (driver adapter)** | Relational data with real constraints (unique follow edges, cascading deletes). Prisma gives typed queries; the `@prisma/adapter-pg` driver adapter is what makes it runnable on Cloudflare Workers. |
| **JWT in an httpOnly cookie (jose) + bcryptjs** | Stateless session: any isolate can verify a request without a session table round-trip. |
| **glot.io for code execution** | A hosted, sandboxed multi-language runner. No containers to operate, no arbitrary code on our host. |
| **PGlite (Postgres compiled to WASM)** | Lets the SQL lab — and SQL grading — run DDL/DML locally, which the read-only runsql.com sandbox refuses. |
| **WebRTC (browser APIs)** | Audio/video between two participants with no media server to pay for or operate. |
| **OpenAI-compatible adapter (Groq by default)** | Tutor, interview grading, and transcription all speak the same protocol, so the provider is a config change. |
| **OpenNext → Cloudflare Workers** | The app deploys as a Worker + static assets (`open-next.config.ts`, `wrangler.jsonc`). |
| **Vitest** | Node-environment unit tests for the pure logic (judge transforms, splices, merging, payloads). |

Package manager is **pnpm 9**, Node **24.x**, and `next` is pinned to **16.4.6**.

---

## 3. Architecture at a glance

```
┌──────────────────────── Browser (React 19 client components) ────────────────────────┐
│  pages: /playground /code-test /live /interview /learn /explore …                    │
│  components: live-workspace, live-collab (whiteboard), editors, tutor widget          │
│  client libs: api-cache (TTL+dedupe), use-live-room (poller), use-live-av (WebRTC)    │
└───────────────┬──────────────────────────────────────────────────────────┬───────────┘
                │ fetch /api/* (JSON)                    │ /api/runCode       │ /api/live/signal long-poll
                ▼                                        ▼                    ▼
┌──────────────────────────── Next.js route handlers (55 of them) ─────────────────────┐
│  auth · snippets · guides · notes · progress · streak · tutor · interview · live ·    │
│  runCode · runSql · uploads · videos · webhooks                                     │
│  server libs: auth, db, rate-limit, streak, code-judge, code-run, sql-local, ai,     │
│               live-presence, live-chat, text-op, live-interview                     │
└──────┬───────────────────┬────────────────────┬───────────────────┬─────────────────┘
       │                   │                    │                   │
       ▼                   ▼                    ▼                   ▼
  Neon Postgres        glot.io mux         runsql.com        Groq / OpenAI / Fish Audio
  (Prisma + pg)        (code execution)    (SQL engines)     (LLM, Whisper, TTS)
```

There is **no middleware file**. Every route authenticates itself with
`getCurrentUser()` / `getSessionClaims()`; pages fetch `/api/auth/me` on mount.
That is deliberate: a single middleware gate would have to whitelist public pages
and public APIs anyway, and each of those routes needs its own ownership check
regardless.

### Directory map

```
src/app/                 routes (pages + api/*)
  api/**/route.ts        55 JSON endpoints
  live/                  host builder → room → recap
  code-test/             practice library
  interview/             AI interview (+ diagnostics)
  _editor, _input, _output   the Ace editor chunks (client-only)
src/components/          UI; live-* are the room
src/lib/                 server-safe helpers (judge, auth, db, ai, live-*)
src/data/                static content: problems, courses, courses' exercises
src/generated/prisma/    Prisma 7 generated client (pure TS, committed)
prisma/schema.prisma     the schema; prisma/migrations/ is the baseline + history (see §15)
```

---

## 4. Request lifecycle

A typical page request:

1. **Static shell** renders — most pages are client components, so they arrive as
   HTML + JS and then hydrate.
2. **Client fetch on mount** through `src/lib/api-cache.ts`:
   - in-memory payload per URL, trusted for `DEFAULT_TTL = 20s`;
   - in-flight requests are deduplicated (two components asking the same URL share one fetch);
   - every read aborts after `DEFAULT_TIMEOUT = 10s` with a clear message;
   - cache capped at 500 entries, expired-first eviction.
3. **Route handler** validates input, resolves the caller, runs Prisma, returns JSON
   with a meaningful status.
4. **Mutations** call `drop(prefix)` on the client cache so the next read is fresh.

Why a client-side cache at all: the database is a network hop away (~330 ms in the
comments), and pages typically need two or three endpoints. Without the cache every
navigation painted a spinner.

---

## 5. Authentication and sessions

`src/lib/auth.ts`

- **Password hashing**: bcryptjs, cost 10.
- **Session**: a JWT signed with HS256 (`jose`) carrying `sub`, `username`, `email`,
  stored in the `codevit_session` cookie — `httpOnly`, `sameSite: "lax"`,
  `secure` in production, 30-day expiry.
- **Two read paths, on purpose**:
  - `getSessionClaims()` — verifies the token and returns id/username/email from the
    JWT *without touching the database*. Used where the query only needs the id
    (tutor, STT, live signals).
  - `getCurrentUser()` — verifies the token, then loads the row (id, username, email,
    name, image, createdAt) and caches it for **60 s** in memory. Used when the page
    needs the profile.
- **`forgetSessionUser(id)`** clears that cache when a profile changes, so a rename
  is visible immediately.
- **`requireUser()`** throws `UNAUTHORIZED`; most routes instead return a 401 JSON
  body.

Because the cookie is `sameSite=lax`, cross-site POSTs do not carry it — that is the
CSRF defence, together with "mutations are JSON-only" (a form POST cannot set
`Content-Type: application/json` without CORS preflight).

**Rate limiting** (`src/lib/rate-limit.ts`) is a fixed-window counter in isolate
memory: registration 5/hour per IP; login 10 per 10 minutes per IP+email. It prunes
expired buckets and caps the map at 5000 keys. The honest limitation is written in
the file: on a multi-instance deploy each isolate counts separately, so this raises
the cost of a spray but is not a distributed guarantee.

**OAuth** (`/api/auth/oauth/[provider]`): Google and GitHub. The start route mints a
self-verifying `state` (an HMAC over `<issued-at>.<nonce>`, 10-minute TTL, signed
with `AUTH_SECRET`), also sets it as an httpOnly cookie and redirects. The callback
checks the signature, so a lost or overwritten cookie no longer forces a second
sign-in, then exchanges the code, reads the profile, and links by email — GitHub
falls back to `/user/emails` when the profile email is private. Absolute URLs
(`redirect_uri` and every redirect back) come from `appOriginFor()` in
`src/lib/site.ts`: the configured `APP_URL`, never the proxy-rewritten
`request.url`. Production always uses it; the only exception is a loopback
request in development, so a dev server on any port still matches. If credentials are not configured, it redirects to
`/login?oauth=setup` instead of erroring.

All account data is scoped by `user.id` from the session; no route accepts a
client-supplied user id.

---

## 6. API design

55 route handlers under `src/app/api/**/route.ts`. Conventions:

- **JSON in, JSON out**, `NextResponse.json` everywhere except `/api/runCode`
  (which forwards the runner's payload with `new Response`).
- **Status codes carry meaning**: 400 bad input, 401 no session, 403 wrong seat /
  not the owner, 404 not found, 409 conflict (candidate seat taken), 413 too large,
  429 rate limited (with `Retry-After`), 500 unexpected, 502 upstream down,
  504 upstream too slow.
- **Ownership is checked per row**, not per route prefix. e.g. `/api/live/recap` GET
  returns 403 unless the caller is that room's host or candidate; the recap payload
  also strips the host's private `notes` for the candidate.
- **Size ceilings before work**: live signals cap a payload at 200 kB and trim a
  `text` field rather than slicing JSON; board snapshots reject > 200 kB with 413;
  recaps trim the board instead of failing; `/api/runSql` caps schema at 60 k chars,
  query at 30 k, serialized body at 1.5 MB.
- **Long-lived endpoints** set `maxDuration` (e.g. `runSql` 30 s, `stt` 60 s) and use
  `AbortController` for upstream timeouts.

Grouped inventory:

| Group | Endpoints |
|---|---|
| auth | register, login, logout, me, forgot-password, reset-password, oauth start/callback |
| account | me (patch), users/[username], users/[username]/follow, streak, progress, social |
| content | snippets (+like, comments), collections (+items), guides (+[slug]), tutorials, questions (+detail), answers, replies, votes, feed |
| learning | code-attempt, notes, interview, interview-sessions, tutor (+chats) |
| discovery | search |
| live | live (create/read/update/delete), live/party (claim seat), live/signal (post/long-poll), live/recap |
| execution | runCode, runSql |
| media | uploads, uploads/cloudinary, uploads/[id], videos (+quota, [id]), webhooks/mux |
| voice | stt, stt/diagnostics, tts |

### 6.1 Search

`GET /api/search?q=` is the only read that spans content types, so it returns grouped
hits instead of one ranked list: `{ query, terms, total, groups: [{ kind, label, hits }] }`
where each hit is `{ id, kind, title, href, meta, excerpt }`. `/search` renders it (a
plain GET form, results server-rendered, so a result URL is shareable), and the header
magnifier links there.

Two halves, one scoring function. Problems and courses are static data compiled into the
bundle, so they are filtered in memory; lessons are pulled once per isolate from each
course's loader (titles only, cached — never the markdown); guides, published blog posts
(`Tutorial`), discussion questions and public snippets are rows, matched with Postgres
`ILIKE` (`contains` + `mode: insensitive`) in four concurrent queries. A term in the
title is worth 3, a leading match 5, a body match 1 (post bodies and question bodies
included, at four characters or more), and every term must appear somewhere — which is
why "binary search" puts *Binary Search* first and still lists the lesson and the
snippet that mention it. `excerpt` is cut around the first matching term so a result
shows why it matched.

Groups keep their labels, but they are **ordered by relevance, not by kind**: a section
is placed by its best hit's score (ties fall back to the familiar problem → guide →
lesson → course → post → question → snippet order). So a blog post whose *title* is the
query heads the page, while practice problems — usually the largest group — drop below
it when they only mention the term in a statement. The grouped shape is what keeps a
seven-way result set readable; within each group the same score sorts the hits. Hrefs go to the real page: `/guide/<slug>`, `/blog/<id>`,
`/discuss/<id>`, `/learn/<course>/<lesson>`, `/code-test/<problem>`; a snippet has no
URL of its own (it opens in the explore panel) so it links to its author's `/codes/<username>`.

It is deliberately not a `tsvector` index: a few thousand rows across four columns is a
few milliseconds of `ILIKE`, and full-text would need a generated column, a trigger and
a dictionary before it earned that. The limit that matters is the write side — code
search only runs for a query of four characters or more. The route is rate-limited to
40 queries a minute per IP.

---

## 7. Data model

`prisma/schema.prisma` — 25-ish models. Grouped by purpose, with the reasoning that
is written into the schema comments:

### Identity and social

- **User** — identity row; `password` is nullable because OAuth accounts have none.
- **Follow** — a directed edge with `@@unique([followerId, followingId])`. Friends are
  "both directions exist", so there is no friend table to keep consistent.
- **Collection / CollectionItem** — a collection item *references* a snippet, never
  copies it, so a snippet saved from explore still belongs to its author.
  `@@unique([collectionId, snippetId])` makes saving twice idempotent.
- **Snippet, Like, Comment, Question, Answer, Reply, Vote** — community content.
  Votes are one row with nullable `questionId`/`answerId` plus two unique
  constraints, so "one vote per user per target" is a database rule.

### Progress and habit

- **ActivityDay** — one row per user per UTC day (`@@unique([userId, day])`, upserted
  on write), `kind` records what kind of activity.
- **Streak** — a denormalised cache (`current`, `longest`, `lastDay`) recomputed from
  ActivityDay on every write. The log is the source of truth; the cache exists
  because the dashboard reads it on every page.
- **CourseProgress** — `@@unique([userId, slug])`, "completed" is the row existing.
- **Certificate** — `@@unique([userId, courseSlug])`, a public `serial` (`CV-XXXX-XXXX`). Issued the moment a course reaches 100% (and backfilled for courses already finished); never revoked, even if a lesson is unticked later. Shown on the profile's finished-courses cards and rendered at `/certificate/<serial>`.

### Learning content

- **Guide / GuideSection** — user-written guides. `position` orders sections, and the
  reader derives anchors from it so renaming a section does not break links.
  `code` is a `Json` column `{ language, source }` because the two only make sense
  together; `exercises` is a `Json` column in the same shape the courses use.
- **Blog reader** — the essay page derives its contents from the `h2`/`h3` nodes it
  actually rendered, so anchors come from the body and renaming a section cannot
  break them. On wide screens the right gutter holds a compact rail of ticks (the
  current section drawn in the accent colour) that opens into the section list on
  hover: one truncated line per section with a dot on the current one. The open
  card's header drags it anywhere (the spot is kept in
  `codevit:blog-contents-position`), and it closes on leaving or Escape. The
  essay details panel opens in the left gutter under the reader controls, since
  the contents own the right side; below 1280px the list folds into a disclosure
  above the essay and the controls and details sit inline.
- **Note** — free-form, optionally tied to `courseSlug`/`lessonId`.
- **TutorChat / TutorMessage** — the AI tutor's saved threads; images are stored as
  the widget's downscaled data URLs so a reopened thread still reads correctly.

#### Colab and ML lessons

Notebooks are **handed off, not embedded**, and that is a hard constraint rather than a
preference: `colab.research.google.com` answers `X-Frame-Options: DENY` (plus CSP
`frame-ancestors`), so an `<iframe>` in a lesson or in the playground renders "refused to
connect" and no response header of ours can change it — Colab has no "publish to web"
the way Docs and Sheets do. Converting the notebook to static HTML would only buy a
read-only copy that cannot run a cell.

`src/lib/colab.ts` is the whole mechanism. `colabHref()` normalises what a lesson has:
a Colab URL passes through, `github.com/<o>/<r>/blob/<ref>/<path>.ipynb` becomes
`colab.research.google.com/github/…` (so staff keep linking the repo they already have),
`gist.github.com` and `drive.google.com/file/d/<id>` map to their Colab forms, and a bare
`ml/iris.ipynb` resolves against `NEXT_PUBLIC_COLAB_REPO`. Anything else — `javascript:`,
`data:`, a random host, a repo URL with no file — returns `null` and simply does not
render, so a bad path cannot ship a dead button.

Two places use it: `LessonSeed.colab` puts an **Open in Colab** button in the lesson
header next to *Run code*, and a `:::colab <notebook> [Name]` line in the markdown becomes
a card in the body (`MarkdownContent` expands the directive before marked). Both are plain
anchors with `target="_blank" rel="noopener noreferrer"` — no iframe, no third-party
script, nothing to load until the learner clicks. Reading, copying and small snippets stay
in-page: a `python` code fence keeps its ▶ Run button and goes through `/api/runCode`
(glot.io containers, CPU only, no dataset files), which is why heavy training is the one
thing that must happen in Colab's runtime.

All eight ML courses are wired to `https://github.com/greyart93/codevit-notebooks`
(`NEXT_PUBLIC_COLAB_REPO`): every lesson carries a `colab:` path inside that repo plus a
`:::colab` card, so the header button and the body card point at the same notebook. The
notebooks are generated from the lessons themselves — `node --experimental-strip-types
scripts/gen-colab-notebooks.mjs --write` reads `src/data/ml-*.ts`, turns each lesson's code
fences into code cells (`bash` fences become `!` lines) and its prose into markdown cells,
writes `notebooks/ml/<course>/<lesson>.ipynb`, and inserts the `colab:` field and the
directive into any lesson still missing them (idempotent — a lesson that already has one,
comments included, is skipped). So the lesson is the single source: edit the code there,
re-run the generator, and the app and the notebook agree. The notebook repo has to stay
public — Colab fetches it anonymously, and a private repo turns every button into a 404.

`src/data/ml-roadmap.ts` holds the syllabus the eight courses did not originally cover,
as one extra section appended to its course (see `*_EXTRA` in `courses.ts`): linear algebra
and statistics (NumPy), time series (pandas), box/violin/heatmap and export (Matplotlib),
bias–variance, SVM and K-Means/PCA (scikit-learn), the XGBoost parameter hierarchy, CNNs,
RNN/LSTM and transfer learning with TensorBoard, and the Datasets library with a Gradio
Space. The generator reads it the same way, so those fourteen lessons get notebooks too.

`src/data/ml-glossary.ts` is the terminology index: six lessons (`sk-10`, `sk-11`,
`xgb-6`, `tf-9`, `tf-10`, `hf-8`) that define every term in the ML roadmap once, in the
course that teaches it — foundations and evaluation in scikit-learn, the boosting family
in XGBoost, networks/vision/sequences/operations in TensorFlow, attention and the
Hugging Face stack in Transformers. New vocabulary goes there rather than being re-explained
inline in three lessons.

### Concept lessons (one page per term)

A glossary entry alone is a dead end, so every bold term is also a lesson. `src/data/ml-concepts.ts`
is the generator: its data files (`ml-concepts-sklearn.ts`, `-xgb.ts`, `-tf.ts`, `-hf.ts`)
hold one compact spec per term — `term`, `slug`, `parent` lesson, a plain-English
`plain` explanation, a short `code` snippet and one `quiz` — and `conceptSections()`
writes the lesson markdown, the `:::colab` directive, the notebook path
(`ml/<course>/concepts/<slug>.ipynb`) and the multiple-choice exercise. 130 lessons, grouped
into per-course sections titled `Concepts: …`, appended after the roadmap sections.

`linkConceptTerms(md, courseSlug)` is applied to the glossary sections in `courses.ts`:
it rewrites `**Term**` into `**[Term](/learn/<course>/<id>)**`, longest term first so
"Ridge regression" is not clipped by "Ridge". A term defined in one course and used in
another (Boosting, used by the XGBoost glossary) resolves through a `*` fallback key.
The lesson links back the other way in "Where you meet it": the term's `parent` lesson,
where the same idea is used with a full dataset. `src/lib/__tests__/ml-concept-links.test.ts`
loads every ML course through its real loader and asserts both directions: each glossary
bullet is a link to a concept lesson, and every `/learn/<course>/<id>` link in the course
resolves — so a renamed lesson fails `pnpm test` instead of 404ing in a lesson page.

Because these lessons are generated, the notebook script recognises them
(`lesson.colab` present and `md` starting with `:::colab`), keeps their declared path
instead of deriving one from the title, and skips the source patch step — there is no
`id:` line to edit. `scripts/ts-resolve-hook.mjs` teaches bare Node to resolve the
extensionless imports the data files use, so the generator can load them directly.

A snippet is promised to be runnable, so it must define everything it uses. Each
concept data file declares its shared openings once (a 12-row table, a train/test
split, a fitted model, a text column) and a spec's `code` is prefixed with the
opening it needs; the "Start here" lessons define their own imports and data. A
check parses every ML snippet and fails on a name that is used but never defined,
and the numpy/pandas/matplotlib/scikit-learn ones are executed in a throwaway
environment, so a snippet that drifts back to `X_tr` without its table fails the
check instead of breaking on a beginner's first run.

### Beginner entry point

`src/data/ml-basics.ts` adds a **Start here** section as the first section of all eight
ML courses (`np-0`, `pd-0`, `mpl-0`, `sk-0`, `torch-0`, `tf-0`, `xgb-0`, `hf-0`). Each
assumes only basic Python, says what the library is for, defines the five or six words the
first real lesson uses, gives the exact install command and one snippet with its output,
then explains how to work through a lesson and what the common first errors mean. The
scikit-learn entry (`sk-0`) is the track's on-ramp: what a model, a label and training
actually are, plus four lines from data to a scored model.

### Interviews and practice

- **InterviewSession** — one IRIS session; `questions` is `Json`
  `[{ q, a, eval: { verdict, score, feedback } }]`, `score` is the 0–100 average.
  JSON because the shape is per-session and is never queried field-by-field.
- **CodeAttempt** — one judged run: `problemId` (string, joins to the static problem
  set at read time), `passed`, `score`. No foreign key: problems are code, not rows.
- **LiveInterviewRoom** — the room: unique short `code`, `interviewerId`,
  nullable `candidateId` (`onDelete: SetNull` — deleting a candidate does not delete
  the interview), `phase`, `cursor`, `questions` (JSON), `codeState` (full buffer text),
  `codeLang`.
- **Signal** — the room's event log: `BigInt` autoincrement id (that id is the
  long-poll cursor), `roomId`, `sender`, `type`, `payload` (JSON as text),
  `createdAt`, `@@index([roomId])`, cascade delete with the room.
- **TranscriptionLog** — deliberately metadata-only: provider, model, status, error
  code, latency, audio bytes/ms, silence ratio, no_speech probability, avg logprob,
  retry count, transcript *length*. No audio, no transcript text, no question. The
  point is to tell "the mic heard nothing" from "the model misheard" without keeping
  private content.

### Media

- **Media** — small images stored as base64 text in Postgres so a single deploy has
  no separate file host.
- **Video / Playlist / PlaylistItem** — bytes live at Mux; the row owns the upload,
  asset and playback ids plus a `VideoStatus` enum (`WAITING → UPLOADING →
  PROCESSING → READY | ERRORED`) driven by the Mux webhook.

Indexing follows the read patterns: `@@index([userId, updatedAt])` for "my things,
newest first", `@@index([isPublic, createdAt])` for explore, `@@index([roomId])` for
signals.

**Changes go through `prisma/migrations`, never `db push`.** `0_init` is a baseline
recorded against the existing database with `migrate resolve --applied`, so the history
starts at the current shape and every change after it is a reviewed SQL file — see §15.

---

## 8. Code execution: from editor to sandbox

### 8.1 The playground path

`components → POST /api/runCode → glot.io mux → stdout/stderr`

`src/app/api/runCode/route.ts` is a thin, explicit adapter:

- maps our language key to an image (`javascript → glot/javascript:latest`,
  `c_cpp → glot/clang:latest`, `go → glot/golang:latest`, …);
- picks the file name the image expects (`Main.java` uses the **class name parsed out of
  the source**, so `public class Foo` compiles);
- declares per-language **build commands** (`clang++ -std=c++11 -o a.out main.cpp`,
  `javac`, `go build`, `rustc -O`, `kotlinc`, `mcs`, `nasm`+`ld`) and the **run
  command** (`./a.out`, `node main.js`, `kotlin -classpath main.jar MainKt`, …);
- forwards `stdin`;
- returns the runner's JSON and status unchanged.

The API token is server-side (`GLOT_API_TOKEN`); the browser never sees it.

The **SQL lab** (`src/components/sql-workspace.tsx`) is its own workspace, because
Postgres runs in the tab through PGlite:

- **Panels are windows.** Schema, data, query and result are docked in a 2×2 grid by
default; the title bar drags a panel out into a floating window, the corner grip
resizes it, and each header maximizes it over the lab or closes it. Closed panels are
reopened from chips in the lab header, and a grid button docks everything again. The
layout (open/position/size/maximized) is saved with the rest of the lab in
`codevit-sql-layout-v1`, so it survives a reload.
- **Run history.** Every completed run is stored newest-first in
`codevit-sql-history-v1` (`src/lib/sql-history.ts`): the SQL, engine, time, whether it
worked and a one-line result. The query panel's History strip loads any entry back into
the editor and its play button runs it again (a run from another engine switches to
that engine instead of executing blindly). Re-running identical SQL moves its entry to
the top rather than duplicating it, and the list is capped at 40. Each row has its own
delete button, so an useless run can go without clearing the useful ones.
- **Saved data.** The schema + rows can be named and kept. Signed in, the library lives
in Postgres (`SqlDataset`, one row per user + name) through `/api/sql-datasets`, so it
follows the account to any device; the route scopes every read and delete by
`userId` and upserts by case-insensitive name. Signed out, the same library is kept in
`codevit-sql-datasets-v1` (`src/lib/sql-datasets.ts`) and used unchanged. On the first
signed-in visit, datasets already in the browser are uploaded once (a per-user marker
stops repeats) and the browser copy is dropped only if every entry made it across. Save
in the data panel opens a name dialog and Saved lists the library: loading an entry
replaces the schema, rows, baselines and engine, so a CSV does not have to be imported
from the device again. Saving an existing name updates that entry, and the library is
capped at 20 on both sides. Reset only returns the lab to the demo schema, so saved data
survives it. The CSV button (and a drop) accepts several files at once: each becomes its
own table, the DBML blocks are appended in order, and one over-size or unreadable file
is reported without losing the rest of the batch.

**New snippet.** The playground bar has a New button that resets the editor to the
language starter and returns to `/playground`, so save → new → save creates separate
snippets instead of overwriting the open one. Unsaved edits to an owned snippet still
open the leave guard first.

### 8.2 The judge (practice and interview coding round)

The judge is **two layers**: a pure program builder and one grading loop.

**Problem data** (`src/data/code-tests/types.ts`):
a problem is `{ id, title, level, statement, topics, hints, fn, params, returns, tests[] }`
where `tests[] = { input, expected, label }` and `params` is a compact spec like
`"nums:ints, k:int"`. Types are a closed set: `int | ints | string | words | lines | matrix`
and returns `int | bool | string | ints | words | lines | matrix | float1`.

**Building the program** (`src/lib/code-run.ts`):

1. `stubFor(problem, language)` renders a starter containing only the signature and a
   `//__RUN__` marker — never any I/O plumbing.
2. `parseArgs(problem, testCase.input)` turns each test's stored text into typed
   arguments (a line of comma-separated ints, a string line, a word list, a matrix
   with a dimensions line…).
3. `programFor(problem, language, userCode, args)` splices a **driver** into the user's
   code at the marker: it calls the learner's function with those arguments and prints
   the returned value in the language's own idiom (`console.log(x.join(" "))`,
   `System.out.println(joinInts(x))`, `for row in x: print(...)`, `fmt.Printf("%.1f\n", …)`).
   - `markerInScope` checks the marker is where code can actually run (top level for
     brace languages, one level deep inside the class for Java/C#, flush-left for
     Python/Ruby/Lua). A marker left inside a function by an older starter is dropped
     and the driver appended in the right scope instead — otherwise every test would
     report empty output.
   - Java/C# get their `main`/`Main` inside the class; Go's driver keeps `fmt` and
     `strings` referenced so an unused import cannot fail the build; Rust and Swift
     get the return-value printing their syntax needs.

**Grading** (`src/lib/code-judge.ts`):

```ts
for (const testCase of problem.tests) {
  const program = programFor(problem, language, source, parseArgs(problem, testCase.input));
  const res = await fetch("/api/runCode", { body: { code: program, language, input: "" } });
  const data = payload.data ?? payload;
  rows.push({ label, pass: !data.error && data.stdout.trim() === testCase.expected, got, want });
}
```

So: **one HTTP call per test case, one sandbox run each, stdout compared after
trimming.** No hidden trimming beyond that: whitespace inside the output matters,
which is why the drivers emit a stable, documented format (space-joined lists,
`true`/`false` lowercase, one decimal for `float1`).

Design consequences worth knowing:

- A build failure or runtime error is *not* an exception — it comes back as a failing
  row carrying the runner's error, so the UI can show "line 4: segmentation fault"
  next to the test it broke.
- Tests run sequentially, so the table fills in top-to-bottom and a slow language
  costs `tests × sandbox latency`.
- The same `judgeProgram` is called by `/code-test/[problemId]` and by the AI
  interview's coding round, so "passes" means the same thing in both.
- The learner writes a function; they never read stdin. That is why every problem is
  language-portable at all.

**Scoring a run** (`src/lib/interview-code.ts` → `codeEval`): deterministic, not
model-judged. `score = round(passed/total * 10)`; a full pass is 10 and the feedback
names the first two failing tests with got/want. This deliberately joins the spoken
answers' `{ score, feedback }` shape so the session average needs no special case.

### 8.3 SQL judging

Two different SQL paths, on purpose:

- **SQL lab / SQL Server / MySQL** → `POST /api/runSql` forwards `{dbml, dataSample,
  query, databaseType}` to `runsql.com`. The route validates the engine against an
  allowlist, bounds every field, sets an 8 s (mssql) or 15 s timeout, and translates
  upstream failures into useful messages (read-only sandbox, engine unavailable → 502,
  timeout → 504).
- **Postgres practice problems** → `src/lib/code-test-sql.ts` grades by **comparison**:
  run the learner's query and the problem's reference query against the same freshly
  seeded database, then compare result sets. A different-but-correct query passes.

The comparison details matter:

- Every cell is normalised through `compareKey` (numbers to 6 decimals, `true`/`false`,
  null as `∅`), so `1` and `1.0` are the same answer.
- Rows are compared `row.join("\u0000")`-wise, so `["a","b"]` cannot equal `["ab"]`.
- `ordered: false` sorts both sides before comparing, for set questions.
- The seeding database is `PGlite` (`src/lib/sql-local.ts`) — real Postgres 16 compiled
  to WASM — rebuilt per run, which is also what makes DDL/DML possible when the hosted
  sandbox is read-only.
- Runs are **sequential** because they share one PGlite instance; two concurrent runs
  would race on `CREATE TABLE`.
- A broken reference query is reported as *our* bug, not the learner's.

### 8.4 Course exercises

Lesson exercises are simpler and intentionally cheap: an `expectedOutput` string and a
`normalize()` comparison of trimmed stdout (`src/components/lesson-exercise.tsx`), or an
MCQ answer comparison. They are for teaching, not for grading a candidate.

---

## 9. The live interview room

The most intricate part of the app. Three ideas carry it: **rooms with a short code**,
**one append-only signal stream**, and **snapshots for state**.

### 9.1 Room lifecycle

1. Host builds a script in `/live` (template or hand-written questions, each with a
   `kind`, optional minutes, optional language) → `POST /api/live` creates the room
   with a 5-char code from an unambiguous alphabet (`ABCDEFGHJKLMNPQRSTUVWXYZ23456789`).
2. Re-posting while a room is not `done` **reuses** that room and updates the script —
   so an accidental page reload, or leaving and coming back, lands in the same room
   with the same code.
3. Candidate opens `/live/join?code=…`; `POST /api/live/party` claims the single
   candidate seat (409 if someone else holds it, 400 if the host tries).
4. Host ends the interview explicitly ("End interview") → `POST /api/live/recap`
   writes the record and sets `phase: "done"`. Leaving is *not* ending: it writes
   nothing and the room stays joinable. A done room keeps its board/chat/code rows;
   the next interview gets a new room row and code, so nothing leaks.

### 9.2 Transport: signals + long-poll

There is no WebSocket server. Two participants poll a single endpoint:

```
GET /api/live/signal?code=XXXXX&after=<cursor>&wait=1&tab=<per-tab id>
```

- `after` is the last `Signal.id` the tab has seen; the endpoint returns the next up to
  200 rows.
- `wait=1` long-polls server-side (20 × 250 ms) before returning an empty result, so an
  idle room costs one request per ~5 s instead of a hot loop.
- **Snapshot rows never appear in the stream** (`SNAPSHOT_TYPES = board-state,
  chat-state, presence, recap`), otherwise every poll would return immediately and the
  client would hot-spin.
- Every response also carries the fresh room row (`phase`, `cursor`, `codeState`,
  `codeLang`, `questions`, participant names) and the presence map, so the same request
  is heartbeat, event feed and state refresh.
- Signals are filtered by `tabId` in the payload: two windows on the same account are
  both participants and both receive each other's events, without echoing their own.

The client side (`src/lib/use-live-room.ts`) is **one loop per tab**. A slow standalone
refresh (8 s) runs as a fallback so a quiet room does not go stale. Writes are
optimistic: the tab applies its own change locally and broadcasts the op.

**Who may read a room.** `GET /api/live?code=` is the snapshot read (room row, question
script, whole board, whole chat). It requires a session *and* a seat: the interviewer or
that room's candidate. A signed-in stranger who has the code gets a **locked preview** —
`locked: true`, the code, the phase (a closed room says so), the host's name and the seat
state, with `questions: []`, `board: []`, `chat: []` and no code buffer — which is what
the join card needs and nothing more. The client treats a locked read as *not* the
snapshot, so the seat still seeds its board once it actually joins.

Guessing is what the code format invites (5 chars from 32 symbols, ~33M), so lookups are
priced per IP with the existing fixed-window limiter: 60 reads/min for a normal tab (the
8 s fallback is ~7.5), and 10 misses/min covering wrong codes, rooms you are not in, and
`POST /api/live/party` claims — the join endpoint answers 404/409 too, so it shares the
bucket. Past that it is `429` with `Retry-After`.

*Why not WebSockets or SSE?* Workers + serverless make long-lived sockets a paid
product and a state problem; a cursor over an append-only table is trivially
resumable, survives reloads, and needs no connection registry. The cost is latency
(bounded by the long-poll) and one open request per tab.

### 9.3 The four kinds of state

| State | How it travels | Why |
|---|---|---|
| **Events** (strokes, chat lines, code splices, A/V SDP) | `Signal` rows, consumed once | replayable, ordered by id |
| **Board** | `board-state` snapshot row, one per room, replaced in place | 400 strokes must not be 400 rows; a rejoin paints the board in one read |
| **Chat** | `chat-state` snapshot row, **merged by message identity** | a tab that missed signals holds a shorter thread; a wholesale write would delete other people's lines |
| **Presence** | `presence` rows, one per tab, TTL 45 s, refreshed by the poll itself | "candidate left" becomes a fact, not a guess |

The chat merge (`src/lib/live-chat.ts`) is worth a paragraph because it is subtle:
identity is `(fromId, at, text)`, the timestamp travels *in the signal* so both tabs
agree on it, the merge is a union ordered by `at`, and the write happens inside a
`Serializable` interactive transaction with one retry on write conflict. Two tabs
saving at the same instant therefore cannot lose a line.

### 9.4 Collaborative editing

**Code** is not synced as whole buffers — that deletes the other person's characters
when both type. Each edit is diffed into a **splice** `{ index, remove, insert }`
(`src/lib/text-op.ts`), sent as a `code-op`, and applied to the peer's Ace session with
`session.replace(...)` so the caret survives. The room row keeps the full text as the
truth for joiners. If a tab has no local edits for ~900 ms it converges on the room's
text, which repairs any divergence.

**Whiteboard** elements are normalised (0..1 coordinates) so both sides and the PNG
export agree. Ops are `add | update | remove | clear`; undo/redo is a per-action
timeline of before/after element lists, and an undo re-sends only the *difference*
(`stepTo`), so undoing your stroke never reverts the other participant's newer work.
Paths are decimated on commit; the board view supports wheel zoom (0.5×–4×),
middle/space drag to pan, and a fullscreen mode.

**Pictures do not live in the board.** A pasted image is downscaled to a 640 px JPEG,
posted to `/api/uploads` (a `Media` row), and the element keeps only the serving URL
(`/api/uploads/<id>`, ~38 characters) as its `src`. Inline base64 used to be the element,
which meant one screenshot ate most of the 200 kB snapshot budget and two of them stopped
the board saving; now a board full of screenshots is a few kilobytes, and sending a
picture to the other seat is a ~30-byte op instead of a 100 kB signal. If the upload
fails (signed out, offline, rejected) the element falls back to the inline data URL so a
drawing is never lost, and `isBoardElement` still accepts those legacy inline images.
The cost is that images are served by an unguessable-id capability URL with immutable
caching, like the blog images they share a table with — and that `Media` rows are not
pruned when a room is deleted.

### 9.5 Audio and video

`src/lib/use-live-av.ts` — plain `RTCPeerConnection` with public STUN servers. SDP
offers/answers and ICE candidates ride the same signal stream as `av-offer`,
`av-answer`, `av-ice`, `av-start-request`, `av-stop`. One side offers; the other
prepares as answerer. Screen sharing swaps the outgoing video track with
`RTCRtpSender.replaceTrack`, so the same m-line is reused and the call keeps running
without renegotiation.

This is peer-to-peer: no TURN server is configured, so symmetric-NAT pairs that STUN
cannot traverse will fail to connect. That is the main known limitation of the video
feature.

### 9.6 Retention (bounded signal growth)

A room writes one row per stroke, chat line, code splice and A/V candidate, so an
abandoned room would otherwise grow forever. `src/lib/live-retention.ts` runs a sweep
with three rules:

| Rule | What it removes | Why that bound |
|---|---|---|
| event age | `stroke`, `chat`, `code-op`, `hello`, `run`, `av-*`… older than **6 h** | event rows only matter to a tab that is currently in the room; six hours is longer than any interview |
| per-room cap | event rows beyond the newest **2 000** in the room that just polled | a heavy drawing session can exceed the age window inside one interview |
| presence TTL | `presence` rows older than **45 s** (the presence TTL) | a tab that closed without a leave beacon, or a room nobody re-enters, would otherwise keep a row saying someone is there |

**Never pruned:** `board-state`, `chat-state` and `recap` (`STATE_TYPES`). Those are the
record — the boundary between "event" and "state" is the same one the long-poll uses,
and a unit test asserts `SNAPSHOT_TYPES` minus `presence` equals `STATE_TYPES`, so a new
snapshot type has to be classified deliberately.

Where it runs: the long-poll is the only thing every open room does, so the GET
schedules the sweep with `after()` — after the response, at most **once a minute per
isolate** (module-level clock). No cron, no extra service, and a failed sweep can never
break a room (errors are swallowed). The trade-off follows from that design: an app with
zero live traffic prunes nothing until the next poll, and each isolate sweeps
independently — the deletes are idempotent, so that is harmless.

Deleting rows below a tab's cursor is invisible to it (it reads `id > after`), and a tab
that has been away rehydrates from the `board-state` / `chat-state` snapshots anyway.

### 9.7 Recap

`POST /api/live/recap` stores one `recap` signal: phase, questions, code, language,
board, chat, rubric, host notes, duration. `GET` returns it to either participant, with
`notes` stripped for the candidate. `/live/recap/[code]` renders it: board preview,
code, chat, rubric, and "copy as text". The room keeps its own rows as well — the recap
is a readable artifact, not a migration.

---

## 10. AI features

One adapter, three products.

- **`src/lib/ai.ts`** speaks OpenAI `/chat/completions` against any compatible base URL
  (`OPENAI_BASE_URL`, default Groq), key from `OPENAI_API_KEY` or `GROQ_API_KEY`.
  - Image turns switch to a multimodal model via an ordered fallback list, because
    Groq's vision lineup changes often; a `404 model_not_found` moves to the next
    candidate instead of failing.
  - Failures are raised as `AiError` with a `kind` (`auth | rate_limit | model |
    provider | network`), so routes can log the detail and send a friendly code.
  - `chatJSON` tolerates ```json fences, and throws `AI_BAD_JSON` when nothing parses.
  - **No key configured → deterministic simulated replies**, clearly labelled. The app
    stays usable end-to-end without spending anything.
- **Interview grading** (`/api/interview`): questions come from a static bank
  (6 shuffled per round), each answer is graded by the model into
  `{score 0-10, feedback}`, and on *any* provider failure it falls back to
  `fallbackScore` (keyword/structure heuristic) so a session is never lost mid-way.
  The coding round is judged by `judgeProgram`, not by the model.
- **Tutor** (`/api/tutor`): system prompt + page context + up to 12 messages, images as
  data URLs capped at ~3 MB each and 2 per message, page text capped at 16 k chars.
  Turns can be persisted to `TutorChat`/`TutorMessage`.
- **Voice** (`/api/stt`, `/api/tts`): Whisper (Groq `whisper-large-v3-turbo` primary,
  OpenAI `whisper-1` secondary) transcribes the recorded answer with a domain prompt to
  bias technical terms; the browser's `SpeechRecognition` is only a live preview and is
  never trusted for grading. Every request writes one `TranscriptionLog` row via
  `after()` so logging never delays the response. TTS uses Fish Audio with a keyless
  fallback voice, then the browser's own `speechSynthesis`.

---

## 11. Error handling

Patterns used across the codebase, with the concrete instance:

| Pattern | Where |
|---|---|
| **Validate before spending** (allowlists, length ceilings, engine allowlist) | `runSql`, `live` PATCH, `tutor`, `interview` |
| **Status codes as the contract** | all routes (see §6) |
| **Upstream timeouts with `AbortController`** | `runSql` (8 s mssql / 15 s others), `api-cache` (10 s), `db` (4 s query, 5 s connect) |
| **Translate upstream errors into human ones** | `runSql` maps read-only/5xx/timeout; `ai.ts` maps 401/429/404 into `AiError` kinds |
| **Failure as data, not exception** | `judgeProgram` returns a failing row with the runner's error instead of throwing |
| **Graceful degradation** | no AI key → simulated replies; provider error → heuristic interview score; no TTS credit → fallback voice |
| **Ordered budget**: DB timeouts sum below the client abort | `db.ts` comments the 5 s + 4 s = 9 s < 10 s design so a 500 reaches the page before the browser gives up |
| **Truncation that cannot corrupt** | signals trim a `text` field rather than slicing JSON; board rejects > 200 kB with 413; recap drops the board before failing |
| **Retry only where it is safe** | chat snapshot write retries once on `P2034` serialization conflict |
| **Idempotent writes** | `ActivityDay` upsert, streak upsert, `recordActivity` |
| **Content Security in content** | `sanitize-html` for user markdown, allowlists for uploaders (`MUX_UPLOAD_ALLOWLIST`, `CLOUDINARY_UPLOAD_ALLOWLIST`, `DIAGNOSTICS_ALLOWLIST`) |
| **Client-side resilience** | `api-cache` dedupes and aborts; the live hook backs off 5 s on 401 and 2 s on other failures |

Two deliberate choices worth calling out:

- **A failing test run is not an error.** A compile error is a row with `got: "error"`,
  so the table stays consistent and the learner sees which test broke.
- **Logging never blocks a response.** STT uses `after()` from `next/server` so the
  diagnostics row is written after the transcript is returned.

---

## 12. Performance work baked in

- **Session cache** (60 s) removes a database round-trip from most authenticated
  requests; `getSessionClaims` removes it entirely where only the id is needed.
- **Small, kept-alive Postgres pool** (`max: 4`) because each connection costs a TLS
  handshake to a remote database.
- **One poll per tab** for live rooms (this is an explicit project rule — see
  `AGENTS.md`): no parallel 1-second room refresh, ever. Two loops per tab caused a
  request burst during idle interviews.
- **Snapshots instead of op replay** for board and chat: a rejoin is one read, not
  hundreds of signals.
- **Client payload cache** with dedupe, TTL and prefetch.
- **Path decimation** on whiteboard strokes and image downscaling before an element is
  created.
- **Bounded everything**: signal payloads, board elements (400), chat lines (200),
  history steps (60), rate-limit keys (5000), cache entries (500).

---

## 13. Deployment and configuration

- **Build**: `next build`; **deploy**: `opennextjs-cloudflare build && … deploy`
  (`npm run deploy`), producing a Worker + assets. `open-next.config.ts` uses the
  `cloudflare-node` wrapper with `edge` converter, dummy incremental/tag caches, and
  externalises `@prisma/client`, `sharp` (native binaries that cannot be bundled).
- **Next config** (`next.config.mjs`) marks the same packages as
  `serverExternalPackages`, allows `127.0.0.1` as a dev origin (HMR otherwise fails),
  and disables image optimisation (no `next/image` is used).
- **Database**: `DATABASE_URL` (Neon, `sslmode=verify-full`), schema applied directly.
- **Environment** is documented in `.env.example`: `APP_URL` (the one public origin
  used for OAuth callbacks, `secure` cookies, metadata and sitemaps), `AUTH_SECRET`,
  `GLOT_API_TOKEN`, `OPENAI_*`/`GROQ_API_KEY`, `FISH_AUDIO`/`FISH_VOICE_ID`,
  `GOOGLE_CLIENT_*`, `GITHUB_*` (OAuth), `MUX_*`, `CLOUDINARY_*`,
  `DIAGNOSTICS_ALLOWLIST`, `MUX_UPLOAD_ALLOWLIST`, `NEXT_PUBLIC_APP_URL` (accepted as
  a fallback for `APP_URL`).
- **APP_URL is the deployment's public origin** (scheme + host, no trailing slash,
  never localhost), e.g. `https://codevit.example.com`. Production derives the OAuth
  `redirect_uri`, `secure` session cookies, `metadataBase`, `robots.txt` and
  `sitemap.xml` from it, so a missing or loopback value sends sign-in back to a host
  the browser cannot reach; the app warns at boot for both. Register the matching
  callback with each provider, exactly scheme and host, no trailing slash:
  `APP_URL` + `/api/auth/oauth/google/callback` and `APP_URL` +
  `/api/auth/oauth/github/callback`.
- **Public vs secret**: only `NEXT_PUBLIC_*` reaches the browser. Every other key stays
  in route handlers; `runCode` in particular never exposes the glot token.
- **Webhooks**: `/api/webhooks/mux` is the only inbound third-party callback, verified
  with `MUX_WEBHOOK_SECRET`.

---

## 14. Why it is designed this way (the short answers)

**Why one Next.js app instead of a separate API service?**
Everything is user-facing and shares one database and one session. A separate service
would add a deploy, a CORS surface and a second auth implementation for no gain at this
size.

**Why a JWT cookie rather than a session table?**
Verification is stateless and cheap on Workers, where each request may land on a fresh
isolate. The cost — revocation — is handled by the 60 s profile cache plus an explicit
`forgetSessionUser`, which is enough for this app's threat model.

**Why Prisma with a driver adapter?**
Type-safe queries with real relations, plus a client that can actually run in the
Workers runtime (pure-TS generated client over `pg`).

**Why is the schema so JSON-heavy in places?**
`GuideSection.exercises`, `LiveInterviewRoom.questions`, `InterviewSession.questions`
and `TutorMessage.images` are read as a whole blob and never queried by field. Making
them tables would add joins and migrations for no query benefit. The places where
*filtering* matters (votes, follows, activity days, signals) are fully normalised and
indexed.

**Why signals in a table instead of a broker?**
The cursor is the primary key. Reconnect, replay, two tabs, a reload mid-interview — all
fall out of "select rows with id > cursor". A broker would add a service to operate and
still need persistence for the board.

**Why are board and chat snapshots separate rows?**
Because they are *state*, not events: they must be readable in one query at join time
and must never be replayed as if they just happened. Keeping them out of the signal
stream is also what keeps the long-poll from hot-spinning.

**Why send code splices instead of the whole buffer?**
Whole-buffer sync is last-writer-wins at buffer granularity, which silently deletes
concurrent typing. A splice is the smallest change that keeps both edits.

**Why does the learner write a function instead of a program?**
The driver supplies arguments and prints the result, so one problem definition works in
14 languages without 14 sets of I/O boilerplate, and stdout comparison stays exact.

**Why compare SQL result sets instead of matching query text?**
Because `SELECT … WHERE x IN (1,2)` and `SELECT … WHERE x = 1 OR x = 2` are the same
answer. Comparison grades the answer, not the phrasing.

**Why is the coding-round score deterministic?**
Tests already decide pass/fail. Asking a model to re-score passing tests would add
cost, latency and non-determinism to a question that is already settled.

**Why is there no middleware?**
Route-level ownership checks cannot be expressed globally without a mapping of
"which rows may this user touch", and public pages/endpoints would need exemptions
anyway.

---

## 15. Migrations and restore

**The rule:** schema changes ship as a migration file, never as `db push`. `db push`
compares the schema to the database and applies whatever it takes to make them match —
including dropping a renamed column, with the data in it, and no record of what
happened. A migration is a reviewed SQL file you can read before it runs, a history in
`_prisma_migrations`, and a `migrate diff` that tells you when the database and the
history disagree before you touch anything.

**The baseline.** `prisma/migrations/0_init/migration.sql` was generated from
`schema.prisma` (`migrate diff --from-empty --to-schema`) and then recorded against the
already-populated database with `migrate resolve --applied 0_init`. Nothing was dropped
or recreated: the live schema became revision zero.

The four migrations added later (`sql_datasets`, `tutorial_featured`, `tutorial_likes`,
`certificates`) had been run by hand against the dev database, so `_prisma_migrations`
knew nothing about them and `migrate deploy` would have tried to create tables that
already existed. Each is now recorded with `migrate resolve --applied <name>`: a history
row carrying the file's checksum, with no SQL run. `sql_datasets` is the exception — its
table was not actually in `public` (the endpoint would have failed with P2021), so the
file was applied first with `db execute` and then recorded. `migrate status` reports five
migrations and an up-to-date database, and `migrate deploy` prints “No pending migrations
to apply”.

**Making a change:**

```bash
# edit prisma/schema.prisma, then
npx prisma migrate dev --name add_something   # writes the SQL, applies it, regenerates
npx prisma migrate deploy                     # in every other environment / on deploy
pnpm db:status                                # what the database thinks it has
```

`migrate dev` wants a **shadow database** (it replays the history into a scratch DB to
check it). Neon gives you one as a branch or a second database; put its URL in
`SHADOW_DATABASE_URL` and add `shadowDatabaseUrl` to `prisma.config.ts`. Until that is
set, `migrate dev` cannot run — use `migrate diff --from-schema … --to-config-datasource`
to author the SQL and apply it with `db execute`, then record it with `migrate resolve`.
Also note `DATABASE_URL` is Neon's **pooled** endpoint (`-pooler`); migrations prefer the
direct host, so keep a direct URL handy for `migrate dev`/`deploy`. Running a migrate
command through the pooled URL can leave Prisma's advisory lock pinned on a pgbouncer
backend after the client is gone, and the next run fails with `P1002 … timed out trying
to acquire a postgres advisory lock`. If that happens, look for the lock key
`72707369` in `pg_locks` and terminate the idle `pgbouncer` backend holding it.

**Backup and restore.** `scripts/db-restore-drill.mjs` is both the backup tool and the
drill:

```bash
pnpm db:backup    # writes backups/drill-<timestamp>.json (every row, all 31 tables)
pnpm db:drill     # seed → lose the data → restore → verify, then clean up
```

The dump is schema-free on purpose: the structure comes from the migrations, the file
carries the rows. A restore truncates every table and replays the dump **inside one
transaction**, so a failure rolls back instead of leaving a half-restored database, and
the sequences are reset afterwards (restoring explicit ids does not move them, and the
next insert would collide).

`pnpm db:fidelity` proves the baseline still describes the database: it applies
`0_init` into a throwaway schema in the same database and compares every table, column,
index and constraint with `public`, then drops the schema. Nothing is written to the
live schema.

`pnpm db:from-scratch` checks the whole history rather than just `0_init`: it applies
every migration into an empty scratch schema with `migrate deploy`, then runs
`migrate diff --from-config-datasource --to-schema prisma/schema.prisma` and fails on any
difference. That is what shows a fresh database, built only from the migration files,
matches `schema.prisma`. It never touches `public`, so the certificate backfill in the
history writes nothing real. It needs the direct (non-pooled) host, because `migrate
deploy` places unqualified migration SQL through the session's `search_path`.

**The drill that was actually run** (2026-12-01, against the dev database): 220 rows
across 31 tables dumped; a throwaway account, room and three signals seeded; the
account deleted, taking the room and signals with it (`ON DELETE CASCADE`); the whole
database restored in 55 s; row counts matched table by table, the room's `questionKey`
and question text came back intact, and the next `Signal` insert got id 684 — above
the restored ids, so the sequence was genuinely reset. The throwaway account was then
deleted, leaving the database as it was found.

**Neon time-travel is the other half, and it is unexercised here** — it needs the Neon
API key (or the console) that this environment does not have. The procedure, in order
of preference:

1. **Branch from a point in time** (console → Branches → *Create branch* → parent =
   main, *Restore from* = the timestamp before the bad change), copy the branch's
   connection string, and verify the data there before promoting it.
2. **Restore in place** (console → the project → *Restore* on main, same timestamp) —
   irreversible, and it rewrites main for every connection.
3. With `NEON_API_KEY` set, the same thing from a terminal:
   `POST https://console.neon.tech/api/v2/projects/{project}/branches` with a
   `branch` payload using `parent_timestamp` — then diff the branch against main
   before cutting over.

Whatever the path, the check is the same: read a known row from the recovered database
(a room's `questionKey`, a user's email) and compare it with `backups/` before declaring
the restore done.

---

## 16. Known limitations (honest list)

1. **Restore is proven logically, not on Neon.** The dump/restore cycle above was run
   and verified end to end, but the Neon branch/time-travel path still has to be done
   once with the console or an API key (see §15) — until then it is documentation, not
   a rehearsed procedure.
2. **Rate limiting is per-isolate.** Fine against casual abuse, not against a
   distributed attacker.
3. **No TURN server.** WebRTC fails for peers that STUN cannot traverse.
4. **Retention is opportunistic, not scheduled.** Signals are pruned by age (6 h),
   per-room cap (2 000 event rows) and the 45 s presence TTL — but only when some room
   polls, because the sweep rides the long-poll with `after()`. A deployment with no
   live traffic at all does no pruning until the next poll, and state rows
   (`board-state`, `chat-state`, `recap`) are kept forever by design, so a long-lived
   completed room still holds its final snapshot and recap.
5. **The judge runs one sandbox per test case**, so a 6-test problem in a slow language
   is 6 sequential remote runs and can be slow.
6. **glot.io's availability is the judge's availability.** The route forwards its
   errors rather than queuing or retrying.
7. **SQL Server / MySQL come from runsql.com**, a read-only sandbox; only Postgres gets
   the full DDL/DML local engine.
8. **In-memory session cache** means a profile change is visible up to 60 s later
   across isolates (and immediately in the one that made the change).
9. **The AI fallbacks are heuristics.** When no key is configured, an interview score
   is a keyword/structure heuristic, clearly marked `simulated` — not a real grade.
10. **Recaps keep host notes out of the candidate's view**, but the room's own rows
    (chat, board, code) are readable by both seats by design.

---

## 17. Where to look when changing something

| You want to change… | Start at |
|---|---|
| how code runs | `src/app/api/runCode/route.ts`, `src/lib/language.ts` |
| how tests are graded | `src/lib/code-judge.ts`, `src/lib/code-run.ts` |
| a practice problem | `src/data/code-tests/code-*.ts` (+ `answers*.ts` for solutions) |
| SQL grading | `src/lib/code-test-sql.ts`, `src/lib/sql-local.ts` |
| the live room's sync | `src/lib/use-live-room.ts`, `src/app/api/live/signal/route.ts` |
| the whiteboard | `src/components/live-collab.tsx` |
| the room UI | `src/components/live-workspace.tsx` |
| chat merge | `src/lib/live-chat.ts` |
| code splice sync | `src/lib/text-op.ts` |
| presence | `src/lib/live-presence.ts` |
| signal retention | `src/lib/live-retention.ts`, rules in `src/lib/live-constants.ts` |
| a schema change | `prisma/schema.prisma` + a new `prisma/migrations/*` (see §15) |
| backup / restore | `scripts/db-restore-drill.mjs` (`pnpm db:backup`, `pnpm db:drill`) |
| what runs on every push | `.github/workflows/ci.yml` |
| search | `src/lib/search.ts`, `src/app/api/search/route.ts` (see §6.1) |
| auth | `src/lib/auth.ts`, `src/app/api/auth/**` |
| the data model | `prisma/schema.prisma` (read the comments — they explain the shape) |
| AI providers | `src/lib/ai.ts` |
| the deployment | `open-next.config.ts`, `next.config.mjs`, `.env.example` |

Project rules that constrain changes (from `AGENTS.md`): one long-poll per tab; no
1-second room refresh interval; do not lower the 401 backoff without fixing sessions;
read `node_modules/next/dist/docs/` before Next-specific work, because this is
Next 16 and much of the API differs from older versions.

### 17.1 The checks CI runs

`.github/workflows/ci.yml` runs on every push to `main`/`master`, on every pull request,
and on demand: install (`pnpm install --frozen-lockfile`), `tsc --noEmit`, `pnpm lint`,
`pnpm test` (vitest, 174 tests — see [`TESTS.md`](./TESTS.md)), `pnpm build`. One job, ~20 minute ceiling, serial, with
concurrency set to cancel a superseded push on the same ref.

Nothing in it needs a database, a provider key or a network service. The job exports a
dummy `DATABASE_URL` that points at a closed port, because every route and page that
touches Postgres is dynamic — verified by building with that URL and with `.env` moved
out of the way, twice, before the workflow was written. `pnpm lint` exits 0 today with
105 warnings, so warnings do not fail the build; only errors do.

The suite exists because two bugs this session (the `after` shadowing that silently
skipped retention, the chat-merge duplicates) were only found by running it by hand.

Every suite, its test IDs, what each test asserts, the result of the last recorded run
and the command to reproduce it are documented in [`TESTS.md`](./TESTS.md). That file
also lists what the suite deliberately does not cover (pages, API routes, the database,
the browser) and how those paths were checked instead.
