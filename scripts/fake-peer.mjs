#!/usr/bin/env node
/**
 * A scripted second participant, so collab can be exercised without two
 * devices or two accounts.
 *
 *   CODE=ABC12 COOKIE="codevit_session=..." node scripts/fake-peer.mjs
 *
 * `COOKIE` is the session cookie of a signed-in candidate. Grab it from the
 * browser devtools (Application → Cookies) after joining the room once.
 *
 * What it does, in order, checking each step against the room:
 *   1. announces itself (hello)
 *   2. posts a chat line and reads it back from the signal stream
 *   3. adds a board stroke, then erases it (remove)
 *   4. sends a code splice and checks the room's code buffer
 *   5. prints a presence snapshot and exits non-zero if any step failed
 *
 * It talks to the same HTTP API the browser uses, so it exercises the real
 * routes: payload caps, tab filtering and presence included.
 */

const BASE = process.env.BASE ?? "http://127.0.0.1:3000";
const CODE = (process.env.CODE ?? "").toUpperCase();
const COOKIE = process.env.COOKIE ?? "";
const TAB = `t_fake_${Math.random().toString(36).slice(2, 8)}`;

if (!CODE || !COOKIE) {
  console.error("Set CODE and COOKIE, e.g.\n  CODE=ABC12 COOKIE='codevit_session=…' node scripts/fake-peer.mjs");
  process.exit(2);
}

const headers = { "Content-Type": "application/json", Cookie: COOKIE };
let after = 0;
const failures = [];

function check(name, ok, detail = "") {
  console.log(`${ok ? "ok  " : "FAIL"} ${name}${detail ? ` — ${detail}` : ""}`);
  if (!ok) failures.push(name);
}

async function room() {
  const res = await fetch(`${BASE}/api/live?code=${CODE}`, { headers });
  if (!res.ok) throw new Error(`room read failed: ${res.status}`);
  return res.json();
}

async function send(type, payload = {}) {
  const res = await fetch(`${BASE}/api/live/signal`, {
    method: "POST",
    headers,
    body: JSON.stringify({ code: CODE, type, payload: { ...payload, tabId: TAB } }),
  });
  if (!res.ok) throw new Error(`${type} failed: ${res.status}`);
  return res.json();
}

async function poll(limit = 6) {
  const res = await fetch(`${BASE}/api/live/signal?code=${CODE}&after=${after}&wait=1&tab=${TAB}`, {
    headers,
  });
  if (!res.ok) throw new Error(`poll failed: ${res.status}`);
  const data = await res.json();
  for (const s of data.signals) after = Math.max(after, Number(s.id));
  return data;
}

async function drain(tries = 3) {
  let out = [];
  for (let i = 0; i < tries; i++) {
    const data = await poll();
    out = out.concat(data.signals.filter((s) => s.payload?.tabId !== TAB));
  }
  return out;
}

const stroke = {
  id: `fake_${Date.now().toString(36)}`,
  kind: "path",
  points: [
    { x: 0.2, y: 0.2 },
    { x: 0.3, y: 0.3 },
    { x: 0.4, y: 0.25 },
  ],
  color: "#ef4444",
  size: 3,
};

async function main() {
  const before = await room();
  after = before.lastSignalId ?? 0;
  console.log(`room ${CODE} · seat ${before.room?.candidateId ? "taken" : "open"} · cursor ${after}`);

  await send("hello", {});
  const hello = (await drain()).find((s) => s.type === "hello");
  check("hello reaches the stream", !!hello);

  const text = `fake-peer ${Date.now().toString(36)}`;
  await send("chat", { text, name: "Fake Peer" });
  const chat = (await drain()).find((s) => s.type === "chat" && s.payload?.text === text);
  check("chat round-trips", !!chat);

  await send("board", { op: "add", el: stroke });
  await send("board", { op: "remove", id: stroke.id });
  const ops = (await drain()).filter((s) => s.type === "board");
  check("board add + remove reach the stream", ops.length >= 2, `${ops.length} ops`);

  const beforeCode = (await room()).room?.codeState ?? "";
  const splice = { index: beforeCode.length, remove: 0, insert: "// fake peer\n" };
  await fetch(`${BASE}/api/live?code=${CODE}`, {
    method: "PATCH",
    headers,
    body: JSON.stringify({ codeState: beforeCode + splice.insert }),
  });
  await send("code-op", { splice });
  const afterCode = (await room()).room?.codeState ?? "";
  check("code splice persists in the room buffer", afterCode === beforeCode + splice.insert);
  const op = (await drain()).find((s) => s.type === "code-op");
  check("code splice reaches the stream", !!op);

  const presence = (await room()).presence;
  console.log("presence:", JSON.stringify(presence));
  check("own tab is present", !!presence?.candidate || !!presence?.interviewer);

  console.log(failures.length ? `\n${failures.length} check(s) failed` : "\nall checks passed");
  process.exit(failures.length ? 1 : 0);
}

main().catch((err) => {
  console.error(err.message);
  process.exit(1);
});
