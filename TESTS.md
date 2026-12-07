# Test documentation — CodeVit

How the automated test suite is laid out, what each test proves, what a passing run
looks like, and how to reproduce every result in this document yourself.

| | |
|---|---|
| **Suite** | Vitest 5.1.2, node environment, 21 files, 174 tests |
| **Command** | `pnpm test` (the `test` script: `vitest run`) |
| **Last verified** | 6 December 2026 — a `--reporter=json` run of all 21 files passed 174/174; the names and counts below are that run |
| **Wall-clock** | ~5 s end to end; ~1.8 s of it is SQLP executing every lesson's reference query |
| **Requires** | nothing — no database, no network, no `.env`, no Mux/YouTube credentials |
| **Runs in CI** | `.github/workflows/ci.yml` — `tsc --noEmit`, `pnpm lint`, `pnpm test`, then `pnpm build`, all against an unreachable `DATABASE_URL` |

---

## 1. How to run the suite

```bash
pnpm test                   # every test, once — what CI runs
npx vitest                  # watch mode while you work
npx vitest run src/lib/__tests__/site.test.ts          # one file
npx vitest run -t "rejects a tampered nonce"           # one test, by name
npx vitest run --reporter=verbose                      # name every test as it passes
npx vitest run --reporter=json --outputFile=results.json   # machine-readable report
```

The supporting checks CI runs around it:

```bash
pnpm exec tsc --noEmit      # types (no emit)
pnpm lint                   # eslint .
pnpm build                  # next build; proves nothing under test needs a live DB at build time
```

What a healthy run prints at the end:

```
 Test Files  21 passed (21)
      Tests  174 passed (174)
   Duration  ~5s
```

A failure prints the test's full name (`FAIL src/lib/__tests__/oauth-state.test.ts > OAuth state >
rejects a tampered nonce`), the expected and received values, and the exact line. Copy that name
into `npx vitest run -t "<name>"` to re-run only that test while you debug.

### Reading the tables

* **ID** — stable handle for the test, used in reviews, issues and this document. The prefix names
  the suite; the number is the order the test appears in the file. IDs are for talking about a
  test, not for finding it in code — search the test's own name.
* **Test** — the test's full name as Vitest prints it (describe block + `it`), so
  `npx vitest run -t "<name>"` selects exactly it. The names are the specification; read them as
  sentences.
* **Expected** — the behaviour the assertion requires, in words. This is what must be true for the
  test to pass, and the reason the test exists.
* **Purpose** (per suite, above its table) — the production failure the suite is defending
  against. A test's own purpose is its Expected line; the suite paragraph explains why anyone
  should care.

---

## 2. At a glance

| IDs | Suite | File | Tests | Protects |
|---|---|---|---|---|
| SITE-01…13 | Public origin & cookie flags | `site.test.ts` | 13 | OAuth callbacks and session cookies resolving the right host |
| WARN-01…09 | Startup configuration warning | `startup-warning.test.ts` | 9 | A deploy that forgot `APP_URL`, caught at boot |
| OAUTH-01…08 | OAuth `state` parameter | `oauth-state.test.ts` | 8 | CSRF protection on sign-in, double-login recovery |
| RATE-01…04 | In-memory rate limiter | `rate-limit.test.ts` | 4 | Abuse limits on sign-in, AI tutor, uploads |
| CERT-01…15 | Certificate issuance rules | `certificate-rules.test.ts` | 15 | One serial per (learner, course), never for unfinished work; a lookup returns a held one without asking again |
| DSET-01…06 | Saved SQL datasets | `sql-datasets.test.ts` | 6 | The SQL workspace's named result sets |
| SQLH-01…05 | SQL run history | `sql-history.test.ts` | 5 | The SQL workspace's recent queries |
| SQLP-01…05 | SQL practice grading | `sql-practice.test.ts` | 5 | Lesson exercises grading the learner's query |
| GUIDE-01…28 | Guide payload parsing | `guide-payload.test.ts` | 28 | Writer-submitted guide content being accepted or refused |
| SAN-01…07 | HTML sanitising | `sanitize.test.ts` | 7 | Stored XSS in blog posts, guides and comments |
| RICH-01…08 | Markdown vs HTML detection | `rich-content-format.test.ts` | 8 | Articles rendering as literal `**markdown**` or as raw HTML |
| LANG-01…07 | Language resolution | `language.test.ts` | 7 | Which languages the playground can run, and highlighting |
| COLAB-01…11 | Colab links & directives | `colab.test.ts` | 11 | Notebook cards in guides opening the right notebook |
| CBF-01…02 | Code blocks with a file name | `code-block-with-file.test.ts` | 2 | Fenced blocks keeping both language and file name |
| CHAT-01…10 | Live-room chat merge | `live-chat.test.ts` | 10 | Two interview tabs never losing or duplicating chat lines |
| RET-01…06 | Live signal retention | `live-retention.test.ts` | 6 | Live rooms not growing forever, records never deleted |
| OP-01…10 | Collaborative text operations | `text-op.test.ts` | 10 | Concurrent edits in the interview editor |
| VID-01…04 | Video URL parsing | `video-url.test.ts` | 4 | YouTube/Mux/Vimeo/direct links in the video library |
| PLV-01…05 | Playlist cover choice | `playlist-cover.test.ts` | 5 | A playlist row or share card picking the Mux or YouTube still |
| WEB-01…07 | Web playground projects | `web-playground.test.ts` | 7 | The HTML/CSS/JS preview and its sandboxing |
| ML-01…04 | ML course content integrity | `ml-concept-links.test.ts` | 4 | Glossary links landing on lessons that exist |

Total: **174 tests, all passing** on the recorded run. Counts are stable facts; timings are not, so
only the one suite that dominates is mentioned (SQLP). The other twenty together run in well under a
second, and a green run means every test in these tables passed.

---

## 3. Suites

### SITE — Public origin and cookie flags

**File:** `src/lib/__tests__/site.test.ts` · **Run:** `npx vitest run src/lib/__tests__/site.test.ts`

**Purpose.** Every URL the app hands to the outside world has to name the host the browser is
actually on: OAuth `redirect_uri`, `redirect()` targets and the `Secure`/origin attributes of the
session cookie. Behind the Cloudflare/Next proxy the request that reaches the code is an internal
hop (`localhost:3000`), so trusting `request.url` signs people out or sends Google/GitHub back to a
address that does not exist. The suite pins the single resolver in `src/lib/site.ts` that decides
the answer, including every way `APP_URL` can be missing, loopback or malformed.

| ID | Test | Expected |
|---|---|---|
| SITE-01 | `appOriginFor (OAuth redirect_uri, redirects) uses the configured origin in production even when request.url is the internal hop` | Pass: with `APP_URL` set, `request.url` on `localhost` yields the configured public origin |
| SITE-02 | `appOriginFor (OAuth redirect_uri, redirects) normalises a configured value with a trailing slash` | Pass: `https://x.dev/` resolves to `https://x.dev`, no doubled slash in a callback URL |
| SITE-03 | `appOriginFor (OAuth redirect_uri, redirects) keeps local OAuth on the dev server even when APP_URL is the deployed site` | Pass: a loopback request in development keeps `localhost`, so dev sign-in does not bounce to production |
| SITE-04 | `appOriginFor (OAuth redirect_uri, redirects) still prefers the configured origin for a non-loopback request in development` | Pass: development + a public host still prefers `APP_URL` |
| SITE-05 | `appOriginFor (OAuth redirect_uri, redirects) falls back to the request origin when nothing is configured` | Pass: no `APP_URL` means the request's own origin is used |
| SITE-06 | `appOriginFor (OAuth redirect_uri, redirects) treats a loopback APP_URL as no configuration` | Pass: `APP_URL=http://localhost:3000` is ignored rather than propagated |
| SITE-07 | `appOriginFor (OAuth redirect_uri, redirects) ignores a malformed configured value` | Pass: `not a url` falls back instead of throwing |
| SITE-08 | `appOriginFor (OAuth redirect_uri, redirects) accepts NEXT_PUBLIC_APP_URL as a fallback for APP_URL` | Pass: the older variable still resolves an origin |
| SITE-09 | `appOriginForHost (session cookie flags) never marks a loopback cookie Secure, even with a public APP_URL` | Pass: `http://localhost` gets a non-`Secure` cookie, or the browser would drop it |
| SITE-10 | `appOriginForHost (session cookie flags) reads the configured origin for a public host, ignoring a rewritten one` | Pass: a public `Host` resolves through `APP_URL`, not the rewritten internal value |
| SITE-11 | `appOriginForHost (session cookie flags) keeps a plain http public host working when nothing is configured in development` | Pass: `http://example.test` stays http in development |
| SITE-12 | `appOriginForHost (session cookie flags) assumes https for a public host in production with no configuration` | Pass: production + no `APP_URL` + public host resolves to `https`, never plain http |
| SITE-13 | `appOriginForHost (session cookie flags) falls back to a usable origin when there is no Host header` | Pass: a missing `Host` header resolves an origin instead of throwing |

---

### WARN — Startup configuration warning

**File:** `src/lib/__tests__/startup-warning.test.ts` · **Run:** `npx vitest run src/lib/__tests__/startup-warning.test.ts`

**Purpose.** `warnIfAppUrlUnusable()` in `src/instrumentation.ts` runs at boot. It exists because a
deploy that forgot `APP_URL` looks healthy — pages load, sign-in works locally — and then OAuth
callbacks fail in production with a redirect-URI mismatch nobody can see. The suite pins exactly
when the warning fires, so it does not become noise that gets ignored.

| ID | Test | Expected |
|---|---|---|
| WARN-01 | `warnIfAppUrlUnusable warns in production when the public origin is not configured` | Pass: one warning, naming `APP_URL` |
| WARN-02 | `warnIfAppUrlUnusable stays quiet once APP_URL names the public site` | Pass: no output |
| WARN-03 | `warnIfAppUrlUnusable accepts the older variable as a configured origin` | Pass: `NEXT_PUBLIC_APP_URL` alone silences it |
| WARN-04 | `warnIfAppUrlUnusable treats a blank or malformed APP_URL as missing` | Pass: `""` and `not-a-url` both warn |
| WARN-05 | `warnIfAppUrlUnusable warns when APP_URL points at localhost` | Pass: warns — a loopback origin cannot receive a real OAuth callback |
| WARN-06 | `warnIfAppUrlUnusable warns when APP_URL points at 127.0.0.1 or [::1], whatever the scheme` | Pass: both loopback forms, http and https, warn |
| WARN-07 | `warnIfAppUrlUnusable does not warn about a public host that merely contains 'local'` | Pass: `localcode.dev` is treated as public — no false positive |
| WARN-08 | `warnIfAppUrlUnusable never warns outside production, where loopback is the right origin` | Pass: development and test print nothing |
| WARN-09 | `warnIfAppUrlUnusable runs at boot, before the server accepts requests` | Pass: the instrumentation module registers the check on `register()` |

---

### OAUTH — The `state` parameter of the sign-in round trip

**File:** `src/lib/__tests__/oauth-state.test.ts` · **Run:** `npx vitest run src/lib/__tests__/oauth-state.test.ts`

**Purpose.** `state` is the CSRF token of the OAuth flow. It used to be a bare random string checked
against a cookie, which meant any cookie loss came back as "session expired" and forced a second
sign-in — the "expired double-login" bug. It is now self-verifying: `<issued-at>.<nonce>.<hmac>`,
signed with `AUTH_SECRET`, valid for ten minutes. These tests prove it cannot be forged, cannot be
replayed after ten minutes, and cannot be re-signed with another secret.

| ID | Test | Expected |
|---|---|---|
| OAUTH-01 | `OAuth state round-trips a state it just minted` | Pass: three dot-separated parts, `verifyOAuthState` accepts it |
| OAUTH-02 | `OAuth state mints a different state every time` | Pass: two calls differ (nonce is 96 random bits) |
| OAUTH-03 | `OAuth state rejects a tampered nonce` (used to be flaky — §4) | Pass: changing one hex digit of the nonce breaks the HMAC |
| OAUTH-04 | `OAuth state rejects a tampered issued-at` | Pass: shifting the timestamp invalidates the signature |
| OAUTH-05 | `OAuth state rejects a tampered signature` | Pass: flipping the first signature character is refused |
| OAUTH-06 | `OAuth state rejects truncated, empty and malformed states` | Pass: `null`, `undefined`, `""`, `"x.y.z"`, a missing part and a truncated string all return `false` |
| OAUTH-07 | `OAuth state accepts a state for the whole ten-minute window and no longer` | Pass: valid at exactly +10 min, refused at +10 min 1 ms |
| OAUTH-08 | `OAuth state is only valid under the secret that signed it` | Pass: a different `AUTH_SECRET` refuses it; the original secret accepts it again |

---

### RATE — The in-memory rate limiter

**File:** `src/lib/__tests__/rate-limit.test.ts` · **Run:** `npx vitest run src/lib/__tests__/rate-limit.test.ts`

**Purpose.** `src/lib/rate-limit.ts` guards sign-in attempts, AI tutor calls and uploads. It has to
be per key (so one noisy account cannot lock out another), expire by itself, and tell the caller
when to retry. The tests use fake timers, so they assert the window without sleeping.

| ID | Test | Expected |
|---|---|---|
| RATE-01 | `rateLimit allows up to the limit and then refuses with a retry hint` | Pass: calls up to the limit succeed, the next is refused and carries a positive `retryAfter` |
| RATE-02 | `rateLimit counts each key separately` | Pass: exhausting one key leaves another at full budget |
| RATE-03 | `rateLimit forgets the window once it expires` | Pass: after the window advances, the key is allowed again |
| RATE-04 | `clientKey uses the first forwarded hop and the lowercase extra key` | Pass: the key is the first `x-forwarded-for` entry plus the lowercase discriminator |

---

### CERT — Certificate issuance rules

**File:** `src/lib/__tests__/certificate-rules.test.ts` · **Run:** `npx vitest run src/lib/__tests__/certificate-rules.test.ts`

**Purpose.** A certificate is a permanent, public artefact (`/certificate/<serial>`), so the rules
around it are the contract: none for an unfinished course, exactly one per (learner, course) for
ever, and a database failure must surface rather than silently produce nothing. The pure rules in
`src/lib/certificate-rules.ts` take an injected store, which is how these run without a database.

The route that serves `?course=<slug>` does find-or-issue, not issue: an existing certificate is
returned **without consulting completion at all**, because progress can be lost (`CourseProgress`
removed) while the certificate is meant to stand. CERT-12…15 cover that rule directly — the second
one is the unticked-lesson case, asserted with a completion spy that must never be called.

| ID | Test | Expected |
|---|---|---|
| CERT-01 | `certificateSerial is a readable CV-XXXX-XXXX serial` | Pass: every serial matches `CV-[A-Z0-9]{4}-[A-Z0-9]{4}` |
| CERT-02 | `certificateSerial does not repeat across many issues` | Pass: 50 issued serials are 50 distinct values |
| CERT-03 | `issueCertificate issues nothing for a course that is not finished` | Pass: returns `null`, and the store records zero writes |
| CERT-04 | `issueCertificate checks completion before it looks at the store` | Pass: an unfinished course never touches the store, even if one exists |
| CERT-05 | `issueCertificate returns one serial for a finished course` | Pass: exactly one create, one stored row |
| CERT-06 | `issueCertificate returns the same serial every time that course is asked about again` | Pass: a repeat call returns the stored serial and creates nothing new |
| CERT-07 | `issueCertificate gives the same learner a different serial for a different course` | Pass: two courses, two serials |
| CERT-08 | `issueCertificate gives a different learner their own serial for the same course` | Pass: one course, two learners, two serials |
| CERT-09 | `issueCertificate resolves a concurrent first completion to the certificate that won` | Pass: a race between two requests ends with both returning the single stored serial |
| CERT-10 | `issueCertificate retries past a rare serial collision instead of failing` | Pass: a colliding serial is regenerated and the issue succeeds |
| CERT-11 | `issueCertificate surfaces a real database failure instead of swallowing it` | Pass: the store's error propagates to the caller |
| CERT-12 | `findOrIssueCertificate returns the certificate already held when the course is finished` | Pass: the stored serial is returned and nothing new is created |
| CERT-13 | `findOrIssueCertificate returns an earned certificate without asking whether the course is finished` | Pass: the held serial comes back even when completion reports false, and `hasCompleted` is never called |
| CERT-14 | `findOrIssueCertificate issues on first read for a finished course that has none yet` | Pass: a finished course with an empty store gets exactly one new certificate |
| CERT-15 | `findOrIssueCertificate returns null and writes nothing for an unfinished course with no certificate` | Pass: `null`, zero store writes |

---

### DSET — Saved SQL datasets

**File:** `src/lib/__tests__/sql-datasets.test.ts` · **Run:** `npx vitest run src/lib/__tests__/sql-datasets.test.ts`

**Purpose.** The SQL workspace lets a learner keep a result set under a name and reuse it. The
stored payload is user data: it is parsed from JSON that may be old, hand-edited or hostile, so
saving must replace by name, the library must stay bounded, and a broken entry must be dropped
without taking the good ones with it.

| ID | Test | Expected |
|---|---|---|
| DSET-01 | `SQL saved datasets saves under a name and replaces that name instead of duplicating it` | Pass: saving the same name twice leaves two datasets with the newer contents |
| DSET-02 | `SQL saved datasets caps the library` | Pass: the list never exceeds the cap; the newest save survives |
| DSET-03 | `SQL saved datasets removes one saved dataset by id` | Pass: the id is removed, the others keep their order; an unknown id leaves the list at 2 |
| DSET-04 | `SQL saved datasets drops malformed stored datasets and keeps valid ones` | Pass: invalid entries are discarded, valid neighbours kept |
| DSET-05 | `SQL saved datasets normalises request tables and rejects non-table payloads` | Pass: a well-formed table is accepted and normalised; a payload that is not tables is refused (1 table kept) |
| DSET-06 | `SQL saved datasets summarises tables and rows` | Pass: the summary names the tables and their row counts |

---

### SQLH — SQL run history

**File:** `src/lib/__tests__/sql-history.test.ts` · **Run:** `npx vitest run src/lib/__tests__/sql-history.test.ts`

**Purpose.** The "recent queries" list in the SQL workspace. Re-running a query must move it to the
top rather than stack duplicates, the list must stay short, and a corrupted entry must not break
the panel.

| ID | Test | Expected |
|---|---|---|
| SQLH-01 | `SQL history puts the newest run first and moves a repeated query instead of duplicating it` | Pass: order is newest-first, a repeat appears once at index 0 |
| SQLH-02 | `SQL history caps the list` | Pass: the list never exceeds the cap |
| SQLH-03 | `SQL history removes one run and leaves the rest in order` | Pass: removal keeps the order; a missing id leaves 3 entries |
| SQLH-04 | `SQL history drops malformed stored entries` | Pass: invalid rows vanish, valid ones survive |
| SQLH-05 | `SQL history formats recent times and previews the first real line` | Pass: relative time is rendered and the preview skips blank leading lines |

---

### SQLP — SQL practice grading

**File:** `src/lib/__tests__/sql-practice.test.ts` · **Run:** `npx vitest run src/lib/__tests__/sql-practice.test.ts`

**Purpose.** Every SQL lesson ships a reference query, and the grader compares the learner's result
rows against it. This is the slowest suite because it really executes the queries (in-process SQL
engine): the reference query for **every** lesson must be valid SQL and match itself, or that
lesson is unpassable for everyone.

| ID | Test | Expected |
|---|---|---|
| SQLP-01 | `SQL practice exercises has one graded query per lesson` | Pass: every SQL lesson has exactly one reference query |
| SQLP-02 | `SQL practice exercises every reference query runs and matches itself` | Pass: all reference queries execute and grade as correct against themselves |
| SQLP-03 | `SQL practice exercises returns the rows documented by the first lesson` | Pass: the documented result rows are what the query returns |
| SQLP-04 | `SQL practice exercises fails a query that returns the wrong rows` | Pass: a wrong-result query is graded incorrect |
| SQLP-05 | `SQL practice exercises reports a SQL error instead of a wrong answer` | Pass: invalid SQL produces an error message, not a "wrong answer" verdict |

---

### GUIDE — Guide payload parsing and validation

**File:** `src/lib/__tests__/guide-payload.test.ts` · **Run:** `npx vitest run src/lib/__tests__/guide-payload.test.ts`

**Purpose.** A guide is the one place a signed-in writer submits rich structure: prose, code samples,
embedded video, multiple-choice questions, coding challenges and an optional course version. This
parser is the gate between that submission and the database. Everything it accepts is rendered to
other people; everything it refuses is what keeps a broken or unsafe guide out. It is also where
shorthand fence tags (`js`, `py`) become playground languages, and where a bad section is dropped
instead of failing an entire save.

| ID | Test | Expected |
|---|---|---|
| GUIDE-01 | `parseGuidePayload — the fields a guide adds on top of prose keeps the code sample, video, MCQ and challenge exactly as written` | Pass: every field survives a round trip unchanged |
| GUIDE-02 | `parseGuidePayload — the fields a guide adds on top of prose resolves shorthand fence tags to a playground language` | Pass: `js`/`py` become the playground's keys |
| GUIDE-03 | `parseGuidePayload — the fields a guide adds on top of prose falls back to javascript when the sample has no usable language` | Pass: an unlabelled sample becomes `javascript` |
| GUIDE-04 | `parseGuidePayload — the fields a guide adds on top of prose drops a section's code sample when the source is blank` | Pass: whitespace-only code becomes `null`, not an empty block |
| GUIDE-05 | `parseGuidePayload — the fields a guide adds on top of prose keeps an embedded video and drops a link that cannot be framed` | Pass: a YouTube embed survives; a non-embeddable link is dropped |
| GUIDE-06 | `parseGuidePayload — the fields a guide adds on top of prose keeps a vimeo link and trims it` | Pass: Vimeo embed preserved and trimmed |
| GUIDE-07 | `parseGuidePayload — the fields a guide adds on top of prose sanitises the section body but keeps the allowed markup` | Pass: scripts removed, allowed tags kept |
| GUIDE-08 | `parseGuidePayload — the fields a guide adds on top of prose keeps a section's questions alongside its prose` | Pass: one section with its one question survives |
| GUIDE-09 | `parseGuidePayload — course versions accepts a real course slug` | Pass: a known slug is stored |
| GUIDE-10 | `parseGuidePayload — course versions stores null when no course is chosen` | Pass: `null`, not `undefined` or `""` |
| GUIDE-11 | `parseGuidePayload — course versions refuses a course that does not exist` | Pass: an unknown slug is rejected |
| GUIDE-12 | `parseGuidePayload — MCQ validation trims options and drops empty ones` | Pass: surrounding whitespace trimmed, blank options removed |
| GUIDE-13 | `parseGuidePayload — MCQ validation refuses fewer than two options` | Pass: a one-option question is refused |
| GUIDE-14 | `parseGuidePayload — MCQ validation refuses an answer index that is not an option` | Pass: an out-of-range answer is refused |
| GUIDE-15 | `parseGuidePayload — MCQ validation refuses a question with no prompt` | Pass: a blank prompt is refused |
| GUIDE-16 | `parseGuidePayload — MCQ validation refuses an unknown question type` | Pass: an unrecognised type is refused |
| GUIDE-17 | `parseGuidePayload — coding challenge validation drops a test with nothing to check and keeps the label` | Pass: an empty test is dropped, the challenge stays and keeps its label |
| GUIDE-18 | `parseGuidePayload — coding challenge validation refuses a challenge with no runnable test` | Pass: no usable test means no challenge |
| GUIDE-19 | `parseGuidePayload — coding challenge validation refuses a challenge with no problem statement` | Pass: blank statement is refused |
| GUIDE-20 | `parseGuidePayload — coding challenge validation refuses a language the playground cannot run` | Pass: an unsupported language is refused |
| GUIDE-21 | `parseGuidePayload — coding challenge validation keeps an input-only test` | Pass: a test with input and no expected output is kept |
| GUIDE-22 | `parseGuidePayload — coding challenge validation caps the number of questions per section` | Pass: the count stops at the cap |
| GUIDE-23 | `parseGuidePayload — section and guide gating refuses a guide with no sections` | Pass: rejected |
| GUIDE-24 | `parseGuidePayload — section and guide gating refuses a section without a title or content` | Pass: a title-less or empty section is refused |
| GUIDE-25 | `parseGuidePayload — section and guide gating drops a blank section instead of failing the whole save` | Pass: one good section is saved, the blank one discarded |
| GUIDE-26 | `parseGuidePayload — section and guide gating refuses a body that is not an object` | Pass: a string or array body is refused |
| GUIDE-27 | `parseEmbed recognises the YouTube and Vimeo shapes a writer pastes` | Pass: every documented paste shape yields an embed URL |
| GUIDE-28 | `parseEmbed rejects anything it cannot frame` | Pass: a non-embeddable URL yields `null` |

---

### SAN — HTML sanitising

**File:** `src/lib/__tests__/sanitize.test.ts` · **Run:** `npx vitest run src/lib/__tests__/sanitize.test.ts`

**Purpose.** Blog posts, guides and comments are written by users and rendered as html, which is
stored XSS by construction unless something removes the dangerous parts. The sanitiser must strip
scripts, event handlers and `javascript:` URLs while keeping the markup the editor legitimately
produces — a sanitiser that is too strict silently destroys writers' posts.

| ID | Test | Expected |
|---|---|---|
| SAN-01 | `sanitizeRichHtml keeps the prose the editor actually produces` | Pass: headings, lists, links, bold/italic survive |
| SAN-02 | `sanitizeRichHtml keeps images, tables and language-tagged code blocks` | Pass: `<img>`, `<table>` and `<pre><code class="language-x">` survive |
| SAN-03 | `sanitizeRichHtml keeps the writer-typed file name on a code block` | Pass: the `data-file` attribute survives (it is rendered as a caption) |
| SAN-04 | `sanitizeRichHtml strips scripts, handlers and javascript: urls` | Pass: `<script>`, `onclick=`, `javascript:` all removed |
| SAN-05 | `sanitizeRichHtml drops iframes and style tags` | Pass: neither survives |
| SAN-06 | `sanitizeMarkdown leaves ordinary markdown alone` | Pass: the source is unchanged |
| SAN-07 | `sanitizeMarkdown removes embedded html attacks but keeps the prose` | Pass: raw `<script>`/handlers removed, surrounding text kept |

---

### RICH — Markdown vs HTML detection

**File:** `src/lib/__tests__/rich-content-format.test.ts` · **Run:** `npx vitest run src/lib/__tests__/rich-content-format.test.ts`

**Purpose.** Articles arrive in two shapes: TipTap HTML from the editor, and markdown from older
posts and guides. The renderer must pick the right one from the content itself. The bug this suite
locks down: a markdown post that *quotes* an html snippet inside a code fence was treated as html,
so its `**bold**` and fences appeared literally. HTML that only exists inside code must not count
as evidence of html.

| ID | Test | Expected |
|---|---|---|
| RICH-01 | `richContentHtml treats a guide as markdown when only a fence quotes HTML` | Pass: the post parses as markdown, the fenced html stays a code sample |
| RICH-02 | `richContentHtml does not leak fences or asterisks into the parsed output` | Pass: no stray fence markers or `**` in the html |
| RICH-03 | `richContentHtml ignores HTML that only appears in inline code` | Pass: `` `<script>` `` in a sentence does not switch the post to html mode |
| RICH-04 | `richContentHtml ignores HTML that only appears in an indented code block` | Pass: four-space-indented html is a code sample, not the format |
| RICH-05 | `richContentHtml strips an opening fence even when a later fence quotes another language` | Pass: the outer fence is removed correctly |
| RICH-06 | `richContentHtml returns editor HTML untouched` | Pass: real TipTap html is passed through as-is |
| RICH-07 | `richContentHtml sees real HTML even when the post also contains a code fence` | Pass: prose-level html wins that call |
| RICH-08 | `richContentHtml parses markdown that has no HTML at all` | Pass: plain markdown renders as html |

---

### LANG — Language resolution for the playground

**File:** `src/lib/__tests__/language.test.ts` · **Run:** `npx vitest run src/lib/__tests__/language.test.ts`

**Purpose.** A code fence says `js`, `py` or `Dockerfile`; the playground needs a real key, a
highlighter and a decision about whether "Run" is even possible. This suite keeps the alias table,
the runnability rules (read-only SQL only, no server-only imports) and the highlighter in step with
the language menu, so a lesson cannot offer a language the runner does not have.

| ID | Test | Expected |
|---|---|---|
| LANG-01 | `resolveLanguage maps aliases to playground keys` | Pass: every documented alias resolves to a key that exists |
| LANG-02 | `resolveLanguage offers the web mode but no Run button for a single fence` | Pass: a web snippet opens the preview mode and is not marked runnable |
| LANG-03 | `isRunnableSnippet allows read-only SQL and refuses writes` | Pass: `SELECT` runs, `DROP`/`INSERT` do not |
| LANG-04 | `isRunnableSnippet refuses server-only JS imports` | Pass: `fs`/`net`-style imports make a snippet non-runnable in the browser |
| LANG-05 | `language catalogue has no duplicate keys` | Pass: every key is unique |
| LANG-06 | `highlighting knows dockerfile in both highlighters, so guide code blocks get colour` | Pass: the registry and highlight.js both recognise it |
| LANG-07 | `highlighting offers every menu language to highlight.js` | Pass: no menu entry is missing from the highlighter |

---

### COLAB — Colab links and notebook directives

**File:** `src/lib/__tests__/colab.test.ts` · **Run:** `npx vitest run src/lib/__tests__/colab.test.ts`

**Purpose.** Guides can hand a reader a "Open in Colab" button. The mapping from a GitHub, gist or
Drive link to the Colab form is fiddly and easy to get subtly wrong (dropping the branch, losing the
file path), and a wrong link is worse than none. The suite pins every supported shape and the cases
that must be refused.

| ID | Test | Expected |
|---|---|---|
| COLAB-01 | `colabHref leaves a Colab URL alone` | Pass: an existing `colab.research.google.com` link is returned as-is |
| COLAB-02 | `colabHref turns a GitHub notebook link into the Colab GitHub form` | Pass: the GitHub URL is redirected through Colab |
| COLAB-03 | `colabHref keeps the ref when the notebook link name a branch` | Pass: a `/tree/<branch>/` link keeps its branch |
| COLAB-04 | `colabHref maps a gist link` | Pass: gists resolve to the Colab gist form |
| COLAB-05 | `colabHref maps a Drive file link to its Colab Drive form` | Pass: Drive file ids map correctly |
| COLAB-06 | `colabHref refuses anything Colab cannot open` | Pass: unrelated URLs return `null` |
| COLAB-07 | `colabHref needs NEXT_PUBLIC_COLAB_REPO before a bare path can resolve` | Pass: without the repo variable a bare path returns `null`, with it a link is built |
| COLAB-08 | `parseColabDirective reads the target and the notebook name` | Pass: both values are extracted |
| COLAB-09 | `parseColabDirective falls back to a generic label` | Pass: a directive with no name gets a default label |
| COLAB-10 | `parseColabDirective ignores other lines and unusable targets` | Pass: non-directives and bad targets yield nothing |
| COLAB-11 | `colabCardHtml renders a new-tab link and escapes the label` | Pass: `target="_blank"` plus `rel`, and `<`/`&` in the label are escaped |

---

### CBF — Code blocks that carry a file name

**File:** `src/lib/__tests__/code-block-with-file.test.ts` · **Run:** `npx vitest run src/lib/__tests__/code-block-with-file.test.ts`

**Purpose.** The editor extension adds a `file` attribute to TipTap's code block so a writer can label
a snippet (`app/api/chat/route.ts`). If the attribute is missing from the schema, TipTap silently
drops `data-file` on load and every saved post loses its caption. This suite inspects the real schema
that the editor is built from.

| ID | Test | Expected |
|---|---|---|
| CBF-01 | `CodeBlockWithFile adds a file attribute without losing the language one` | Pass: schema attrs include `file` (default `null`) **and** `language` |
| CBF-02 | `CodeBlockWithFile keeps the lowlight code block content model` | Pass: content is `text*` and the node is still a block |

---

### CHAT — Merging chat from two interview tabs

**File:** `src/lib/__tests__/live-chat.test.ts` · **Run:** `npx vitest run src/lib/__tests__/live-chat.test.ts`

**Purpose.** Live interview chat is saved by each tab as a whole thread, so two tabs (or a stale tab
flushing late) each write a document that may be missing the other's lines. The merge is what stops
messages from vanishing or duplicating: it unions by line identity, orders by time, and keeps the
newest lines when the thread exceeds the cap.

| ID | Test | Expected |
|---|---|---|
| CHAT-01 | `chat thread merge keeps stored lines when a stale tab writes a shorter thread` | Pass: the longer stored thread wins, nothing is lost |
| CHAT-02 | `chat thread merge unions two tabs that saved at the same time` | Pass: both lines are present |
| CHAT-03 | `chat thread merge is idempotent, so repeated saves cannot duplicate lines` | Pass: merging the same thread twice changes nothing |
| CHAT-04 | `chat thread merge dedupes by identity, not by object reference` | Pass: equal-content lines collapse without sharing an object |
| CHAT-05 | `chat thread merge treats the same text at a different time as two lines` | Pass: identical text with distinct timestamps stays two messages |
| CHAT-06 | `chat thread merge orders the union by time, then by arrival` | Pass: chronological, stable for ties |
| CHAT-07 | `chat thread merge keeps the newest lines when the thread is longer than the limit` | Pass: the result is exactly `CHAT_LIMIT` long and ends with the newest line |
| CHAT-08 | `chat thread merge ignores entries that are not chat lines` | Pass: junk entries are dropped, real ones kept |
| CHAT-09 | `chat thread merge round-trips through the stored payload shape` | Pass: `encodeChat`/`normalizeChat` reproduce the same thread |
| CHAT-10 | `chat thread merge drops the oldest lines instead of truncating the JSON` | Pass: the stored payload stays valid JSON and a long line is cut at 200 characters, not the document |

---

### RET — Live signal retention

**File:** `src/lib/__tests__/live-retention.test.ts` · **Run:** `npx vitest run src/lib/__tests__/live-retention.test.ts`

**Purpose.** Interview rooms write signal rows on every poll: WebRTC offers, answers, ICE candidates,
presence. Without a sweeper the table grows without bound; with a careless one, a room's actual record
(the chat thread, the code snapshot) is deleted. The tests pin the two time-to-live values, the sweep
cadence, the row cap, and — most importantly — that every snapshot type is classified deliberately,
so adding a new one cannot leave it unswept or wrongly swept.

| ID | Test | Expected |
|---|---|---|
| RET-01 | `live signal retention expires event rows six hours back, not sooner` | Pass: `SIGNAL_TTL_MS` is exactly 6 hours and a 5-hour-old event survives |
| RET-02 | `live signal retention treats presence as far shorter-lived than events` | Pass: the presence TTL is well under the event TTL |
| RET-03 | `live signal retention sweeps at most once per interval` | Pass: two sweeps inside the interval cost one pass |
| RET-04 | `live signal retention never expires the rows that are the record` | Pass: chat/code snapshot rows are excluded regardless of age |
| RET-05 | `live signal retention covers every snapshot type: a new one must be classified deliberately` | Pass: every type in the enum has an explicit disposition |
| RET-06 | `live signal retention keeps a bounded number of rows per room` | Pass: the per-room cap is enforced |

---

### OP — Collaborative text operations

**File:** `src/lib/__tests__/text-op.test.ts` · **Run:** `npx vitest run src/lib/__tests__/text-op.test.ts`

**Purpose.** In a live interview two people type into the same editor. Rather than exchanging whole
documents, each tab sends a small splice (where, what was removed, what was inserted). Applying a
peer's splice positions that shifted while the request was in flight is where naive editors corrupt
text. These tests pin the splice description, its inverse round trip, and a tolerant `applySplice`
that clamps instead of throwing.

| ID | Test | Expected |
|---|---|---|
| OP-01 | `diffSplice describes a single insertion at the caret` | Pass: one splice with the caret index and the inserted text |
| OP-02 | `diffSplice describes a deletion` | Pass: the removed range is reported, nothing inserted |
| OP-03 | `diffSplice describes a replacement` | Pass: removal and insertion in one splice |
| OP-04 | `diffSplice returns null when nothing changed` | Pass: identical text yields `null`, so no event is sent |
| OP-05 | `diffSplice handles typing at the start and the end` | Pass: both edge positions produce a valid splice |
| OP-06 | `diffSplice round-trips every edit` | Pass: applying the splice to the old text gives the new text |
| OP-07 | `applySplice applies a peer's splice to different text without exploding` | Pass: a stale position is clamped, the result stays a string |
| OP-08 | `applySplice is a no-op for an empty splice` | Pass: text unchanged |
| OP-09 | `isTextSplice accepts a well-formed splice` | Pass: a valid payload passes the guard |
| OP-10 | `isTextSplice rejects payloads from an older or broken client` | Pass: missing or wrongly-typed fields are refused |

---

### VID — Video URL parsing

**File:** `src/lib/__tests__/video-url.test.ts` · **Run:** `npx vitest run src/lib/__tests__/video-url.test.ts`

**Purpose.** The video library accepts a pasted link and decides what it is: a YouTube video (hosted
elsewhere, needs an id for the thumbnail and the player), a Mux asset, a Vimeo embed or a direct
file. Guessing wrong puts an unplayable video in a lesson, so this suite pins every shape YouTube
hands out and the links that must be refused (a channel, a playlist, a channel page).

| ID | Test | Expected |
|---|---|---|
| VID-01 | `youtube links reads every shape YouTube hands out` | Pass: `watch?v=`, `youtu.be/`, `/shorts/`, `/embed/` and `/live/` all yield the id |
| VID-02 | `youtube links normalises to a watch link and thumbnail` | Pass: id plus `youtube.com/watch?v=<id>` plus the `hqdefault` still |
| VID-03 | `youtube links refuses a channel, a playlist and a non-video page` | Pass: no id for those URLs |
| VID-04 | `other sources still parse keeps mux ids, vimeo and direct files working` | Pass: Mux playback ids, Vimeo links and `.mp4` files keep their existing parsing |

---

### PLV — Playlist cover choice

**File:** `src/lib/__tests__/playlist-cover.test.ts` · **Run:** `npx vitest run src/lib/__tests__/playlist-cover.test.ts`

**Purpose.** A playlist row and a share card each need exactly one still image, and a playlist can
hold a Mux-hosted video, a YouTube link, or a row that is still waiting on its upload. The rule
(`videoThumbnail`, `videoOgImage` in `src/lib/playlist-types.ts`) has to pick correctly rather than
show a broken image: Mux wins when both are present, YouTube falls back to `hqdefault`, and a missing
id is `null` rather than an empty URL handed to `<img>` or `og:image`. The width is part of the rule
too — a 240 px row still, 480 px overridden, and 1280 px for a share card.

| ID | Test | Expected |
|---|---|---|
| PLV-01 | `playlist cover takes the Mux still when Mux holds the video` | Pass: a Mux playback id yields its 1280 still and no YouTube URL |
| PLV-02 | `playlist cover takes the YouTube still when the video was added as a link` | Pass: a YouTube id yields `hqdefault` |
| PLV-03 | `playlist cover prefers Mux when a row somehow carries both` | Pass: the Mux image wins over the YouTube one |
| PLV-04 | `playlist cover has no cover while neither host has the video yet` | Pass: `null` for a row with no ids, and for empty-string ids, which count as absent |
| PLV-05 | `playlist cover uses the requested width for a row thumbnail and the fixed wide one for a share` | Pass: 240 by default, a requested 480, and 1280 from the share helper |

---

### WEB — Web playground projects and preview document

**File:** `src/lib/__tests__/web-playground.test.ts` · **Run:** `npx vitest run src/lib/__tests__/web-playground.test.ts`

**Purpose.** The web playground keeps html/style/script in one stored project and builds the document
shown in the preview iframe. Two things must hold: the three files round-trip without mixing, and
the generated document cannot be escaped by user code — a `</script>` typed into the JS pane must not
close the wrapper and run outside the sandbox.

| ID | Test | Expected |
|---|---|---|
| WEB-01 | `web project serialisation round-trips the three files through the store` | Pass: html, css and js come back identical |
| WEB-02 | `web project serialisation ignores code that is not a web project` | Pass: ordinary single-file snippets stay single-file |
| WEB-03 | `web project serialisation counts lines across all three files` | Pass: the line count is the sum of the three panes |
| WEB-04 | `preview document wraps a fragment with its css and js` | Pass: a bare fragment becomes a full document carrying both |
| WEB-05 | `preview document slots into a full document's head and body` | Pass: css lands in `head`, js at the end of `body` |
| WEB-06 | `preview document cannot be closed early by a script tag in user code` | Pass: a literal `</script>` in the JS pane is neutralised |
| WEB-07 | `preview document ships a starter that is valid for every file` | Pass: the default project has non-empty html, css and js that parse together |

---

### ML — Machine-learning course content integrity

**File:** `src/lib/__tests__/ml-concept-links.test.ts` · **Run:** `npx vitest run src/lib/__tests__/ml-concept-links.test.ts`

**Purpose.** The ML glossary links a term to a concept lesson (`/learn/<course>/<id>`). Content is
hand-written in TypeScript, so a renamed lesson or a duplicated section id produces a link that 404s
or a lesson that appears twice in the sidebar — invisible until a learner clicks it. This suite reads
the real course data and resolves every link.

| ID | Test | Expected |
|---|---|---|
| ML-01 | `ML concept links loads every ML course` | Pass: every declared ML course loads with sections |
| ML-02 | `ML concept links points every glossary bullet at a concept lesson` | Pass: each bullet's target resolves to an existing lesson |
| ML-03 | `ML concept links keeps every section id unique within its course` | Pass: no duplicate ids |
| ML-04 | `ML concept links resolves every /learn/<course>/<id> link` | Pass: every link in the course body points at a real lesson |

---

## 4. Case study — the one flaky test, and why it is now evidence

`OAUTH-03` used to fail on roughly one run in sixteen and pass otherwise, which is exactly the shape
of a flake that gets shrugged off. It was reproduced deliberately and fixed; the record is kept here
because it is the best example of how to investigate a test that fails only sometimes.

**Reproduce the investigation** (the fix is already in place, so this shows the *method*):

```bash
# run the file repeatedly — the old test failed ~1 in 16 runs
for i in $(seq 1 40); do npx vitest run src/lib/__tests__/oauth-state.test.ts || break; done
```

**What the failure said:**

```
FAIL src/lib/__tests__/oauth-state.test.ts > OAuth state > rejects a tampered nonce
AssertionError: expected true to be false // Object.is equality
```

**Cause.** The test built a tampered state with `nonce.replace(/^./, "f")`. The nonce is
`randomBytes(12).toString("hex")`, a 24-character hex string, so its first character is `f` about one
run in sixteen — and on that run the "tampered" state was byte-identical to the valid one, which
verified correctly. The production code was never wrong; the test asserted on a value it had not
changed.

**Fix.** Choose a first character guaranteed to differ, and assert the tamper actually happened:

```ts
const tampered = `${nonce[0] === "f" ? "0" : "f"}${nonce.slice(1)}`;
expect(tampered).not.toBe(nonce);
expect(verifyOAuthState(`${issued}.${tampered}.${signature}`)).toBe(false);
```

**Evidence after the fix:** the file ran 80 times with 0 failures (at 1-in-16 the old version would
have been expected to fail ~5 times); the full suite, then 165 tests, ran 5 more times, all green.

That is why the loop above is the first thing to try when a test fails only sometimes: a failure
that moves between runs and depends on the data is almost always the test's own mutation being a
no-op — not a timing problem.

---

## 5. What this suite does not cover

Being explicit, so nobody reads a green run as broader than it is. The suite is **unit tests over
`src/lib`** (`vitest.config` includes only `src/lib/__tests__/**/*.test.ts`, node environment). There
is no test in this repository that:

* renders a React page or component (no DOM environment, no testing-library);
* calls an API route or talks to Postgres/Prisma;
* drives a browser (no Playwright);
* exercises sign-in against a real Google/GitHub/Mux account.

Those paths were verified by hand during development. The table is the record of what was checked
and how, at the time — CI will not re-check any of it, so if you touch one of these areas, redo the
manual check rather than trusting that an old green row still holds:

| Area | How it was checked | Result |
|---|---|---|
| Certificate survives unticking a lesson | the rule is now unit-covered by CERT-12…15; the end-to-end proof was a temporary script signing a session JWT (`AUTH_SECRET`), completing a throwaway course, deleting its `CourseProgress` row, re-querying | `null` while unfinished → serial once finished → same serial after the progress row was deleted; rows cleaned up |
| YouTube link without the upload allowlist | same script as a non-allowlisted user | add link `201`; file upload `403` with the allowlist message; library `200` listing the link; quota `enabled:false` |
| Open Graph metadata | temporary rows (a Mux playlist, a YouTube playlist, an empty one), then reading the server-rendered `<meta>` tags | Mux still, YouTube `hqdefault`, plain-title fallback for an unknown slug, index picking the newest playlist with a cover |
| Migrations reproduce the schema | `pnpm db:from-scratch` (needs a reachable `DATABASE_URL`; it migrates a scratch schema, never `public`) | 6 migrations replay drift-free against `schema.prisma` |
| Build does not need a live database | `pnpm build` with the CI `DATABASE_URL` (a closed port, no `.env`) | exit 0; `/videos` and `/videos/[slug]` reported as request-time (`ƒ`); re-checked 6 Dec 2026 |

When you change one of those areas, the honest workflow is: run `pnpm test` for the logic you can
cover, then repeat the manual check and update its row here.

---

## 6. Conventions for new tests

1. **Where.** `src/lib/__tests__/<module>.test.ts`, importing the module under test (`../module` or
   `@/lib/module`). If it is not in that folder it does not run.
2. **Pure functions only.** No `fetch`, no Prisma, no `next/headers`. When the code needs a
   database, take a store/`hasCompleted` callback (see `certificate-rules.ts`) so the test can
   inject one — that is a production design decision, not a test-only seam.
3. **One behaviour per `it`.** The name is the specification: `it("rejects …")`, `it("keeps …")`.
   It is what CI prints on failure and what `-t` selects.
4. **Never mutate by no-op.** If a test tampers with a value, assert the tampered value differs
   first (`expect(tampered).not.toBe(original)`). §4 is what happens otherwise.
5. **Time.** Use `vi.useFakeTimers()`/`vi.setSystemTime()` with a fixed `START`, and restore in
   `afterEach` (`vi.useRealTimers`, `vi.unstubAllEnvs`). No `sleep` in a test.
6. **Add an ID here.** New tests get the next number in their suite's range and a row in this file;
   a suite that changes behaviour without this document being updated is incomplete work.
7. **Determinism.** A test that fails once in twenty is a broken test: fix it, do not rerun it.

---

## 7. Document history

| Date | Change |
|---|---|
| 5 Dec 2026 | First version: 20 suites, 165 tests documented from a recorded `--reporter=json` run; OAUTH-03 flake investigated and fixed; manual-verification record added. |
| 6 Dec 2026 | Added 9 tests → 21 suites, 174 tests: CERT-12…15 for the route's find-or-issue lookup (including the stored-certificate-without-completion case) and the new PLV suite for choosing a Mux or YouTube cover. Certificate-rules purpose extended; manual-verification row now points at the unit tests. |
| 6 Dec 2026 | Review pass. Dropped the per-test `Actual` column (174 identical `Pass` cells), the per-suite timings and the duplicated `Result:` line in each suite header, so the pass/fail fact lives in the header and counts only in §2. Corrected commands to the repo's `pnpm` script, added the missing section separators, and fixed stale "165 tests" counts in `README.md` and `SYSTEM_DESIGN.md`. |

