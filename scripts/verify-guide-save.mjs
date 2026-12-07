/**
 * End-to-end proof that a guide survives the API: POST a guide that carries a
 * code sample, a video, an MCQ and a coding challenge, read it back, edit it,
 * read it back again, then delete it.
 *
 * Run against a dev server that is already up:
 *   node --env-file=.env --env-file=.env.local scripts/verify-guide-save.mjs
 *   VERIFY_BASE_URL=http://127.0.0.1:3000 node --env-file=.env scripts/verify-guide-save.mjs
 *
 * It signs the same HS256 session cookie `src/lib/auth.ts` issues, using the
 * first user in the database, so no password is needed. Every row it creates is
 * deleted before it exits.
 */
import assert from "node:assert/strict";
import { Client } from "pg";
import { SignJWT } from "jose";
import { normalizeDatabaseUrl } from "./lib/db-url.mjs";

const BASE = process.env.VERIFY_BASE_URL ?? "http://127.0.0.1:3000";
const TITLE = "Verify guide save path (automated)";
const secret = new TextEncoder().encode(process.env.AUTH_SECRET ?? "dev-secret-change-me");

const CODE = 'function greet(name) {\n  return `Hello, ${name}`;\n}\n\ngreet("Saud");';
const CHALLENGE = {
  type: "challenge",
  problem: "Print the sum of 1, 2 and 3.",
  language: "javascript",
  starterCode: "const nums = [1, 2, 3];\n// print the sum\n",
  tests: [
    { input: "1 2 3", expected: "6", label: "1 2 3 → 6" },
    { input: "", expected: "6" },
  ],
  hint: "reduce",
};
const MCQ = {
  type: "mcq",
  prompt: "What does JSX compile to?",
  options: ["DOM nodes", "Function calls"],
  answer: 1,
  explanation: "Babel turns it into createElement calls.",
};

const payload = {
  title: TITLE,
  topic: "Verification",
  summary: "Written by scripts/verify-guide-save.mjs",
  courseSlug: "react",
  sections: [
    {
      title: "Why a version",
      body: "<p>Every course can have more than one telling.</p>",
      code: { language: "javascript", source: CODE },
      videoUrl: "https://www.youtube.com/watch?v=Tn6-PIqc4UM",
      questions: [MCQ, CHALLENGE],
    },
  ],
};

const checks = [];
function check(label) {
  checks.push(label);
  console.log(`  ✓ ${label}`);
}

/** The fields the reader renders, in the order POST/PUT wrote them. */
function sectionOf(guide) {
  return guide.sections.map((section) => ({
    title: section.title,
    body: section.body,
    code: section.code,
    videoUrl: section.videoUrl,
    questions: section.questions,
  }));
}

async function call(path, init = {}, cookie) {
  const response = await fetch(`${BASE}${path}`, {
    ...init,
    headers: {
      "content-type": "application/json",
      ...(cookie ? { cookie } : {}),
      ...(init.headers ?? {}),
    },
  });
  const text = await response.text();
  let json;
  try {
    json = JSON.parse(text);
  } catch {
    json = { raw: text };
  }
  return { status: response.status, json };
}

// ── Who is asking ───────────────────────────────────────────────────────────
const db = new Client({ connectionString: normalizeDatabaseUrl(process.env.DATABASE_URL) });
await db.connect();
const { rows } = await db.query(
  'select id, username, email from "User" order by "createdAt" asc limit 1'
);
if (rows.length === 0) {
  await db.end();
  throw new Error("No user in the database — sign in once before running this script.");
}
const [user] = rows;
// Clean up a run that died before its DELETE, so fixtures never pile up.
await db.query('delete from "Guide" where title = $1', [TITLE]);
await db.end();
check(`signed in as @${user.username} (${user.id})`);

const token = await new SignJWT({ sub: user.id, username: user.username, email: user.email })
  .setProtectedHeader({ alg: "HS256" })
  .setIssuedAt()
  .setExpirationTime("1h")
  .sign(secret);
const cookie = `codevit_session=${token}`;

// ── Signed out ──────────────────────────────────────────────────────────────
const anonymous = await call("/api/guides", { method: "POST", body: JSON.stringify(payload) });
assert.equal(anonymous.status, 401, `signed-out POST should be 401, got ${anonymous.status}`);
check("POST without a session is refused (401)");

// ── Create ──────────────────────────────────────────────────────────────────
const created = await call(
  "/api/guides",
  { method: "POST", body: JSON.stringify(payload) },
  cookie
);
assert.equal(created.status, 201, `POST failed: ${created.status} ${JSON.stringify(created.json)}`);
const { slug } = created.json.guide;
assert.ok(slug, "POST should return the new slug");
check(`POST /api/guides → 201, slug "${slug}"`);

// ── Read back ───────────────────────────────────────────────────────────────
const read = await call(`/api/guides/${slug}`, {}, cookie);
assert.equal(read.status, 200, `GET failed: ${read.status}`);
assert.equal(read.json.guide.title, payload.title);
assert.equal(read.json.guide.topic, payload.topic);
assert.equal(read.json.guide.summary, payload.summary);
assert.equal(read.json.guide.courseSlug, payload.courseSlug);
assert.deepEqual(sectionOf(read.json.guide), payload.sections);
check("GET /api/guides/:slug returns the code, video, MCQ and challenge byte-for-byte");

const list = await call("/api/guides", {}, cookie);
assert.equal(list.status, 200, `GET /api/guides failed: ${list.status}`);
const listed = list.json.guides.find((guide) => guide.slug === slug);
assert.ok(listed, "the new guide should appear on the shelf");
assert.equal(listed.courseSlug, "react");
assert.equal(listed.sectionCount, 1);
check("GET /api/guides lists it as a version of the react course");

// ── Edit ────────────────────────────────────────────────────────────────────
const edited = {
  ...payload,
  summary: "Edited by the verification script.",
  sections: [
    payload.sections[0],
    {
      title: "Second section",
      body: "<p>Questions and a video are optional.</p>",
      code: null,
      videoUrl: "https://vimeo.com/76979871",
      questions: [],
    },
  ],
};
const put = await call(`/api/guides/${slug}`, { method: "PUT", body: JSON.stringify(edited) }, cookie);
assert.equal(put.status, 200, `PUT failed: ${put.status} ${JSON.stringify(put.json)}`);
check("PUT /api/guides/:slug → 200");

const reread = await call(`/api/guides/${slug}`, {}, cookie);
assert.equal(reread.status, 200);
assert.equal(reread.json.guide.summary, edited.summary);
assert.deepEqual(sectionOf(reread.json.guide), edited.sections);
check("the edit round-trips: two sections, a Vimeo link, no questions on the second");

// ── Invalid payloads never reach the database ───────────────────────────────
const bad = await call(
  "/api/guides",
  {
    method: "POST",
    body: JSON.stringify({
      ...payload,
      sections: [{ title: "S", body: "<p>x</p>", questions: [{ ...MCQ, answer: 9 }] }],
    }),
  },
  cookie
);
assert.equal(bad.status, 400, `an out-of-range answer should be 400, got ${bad.status}`);
check("an invalid MCQ is refused with 400 before it is stored");

// ── Clean up ────────────────────────────────────────────────────────────────
const removed = await call(`/api/guides/${slug}`, { method: "DELETE" }, cookie);
assert.equal(removed.status, 200, `DELETE failed: ${removed.status}`);
const gone = await call(`/api/guides/${slug}`, {}, cookie);
assert.equal(gone.status, 404);
check("DELETE removes it; GET now 404");

console.log(`\n${checks.length} checks passed against ${BASE}`);
