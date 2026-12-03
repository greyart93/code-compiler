// `after` is aliased: GET already has a local `const after` (the cursor)
import { NextResponse, after as afterResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { SNAPSHOT_TYPES } from "@/lib/live-presence";

/**
 * Transport for room events. The client long-polls GET with after=<lastId>
 * (silently re-issuing immediately) — near-instant on a serverless DB without
 * needing a WebSocket server, which Next.js on Node can't serve here.
 *
 * POST /api/live/signal  { code, type, payload }  → 1 row
 * GET  /api/live/signal?code=&after=&wait=1&tab=  → { signals, room, presence }
 */

/** rows that are state, not events: they must never be replayed as signals */
const notSnapshot = { notIn: [...SNAPSHOT_TYPES] };

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { code, type, payload } = await request.json();
  if (!code || !type) return NextResponse.json({ error: "code and type are required" }, { status: 400 });

  const room = await prisma.liveInterviewRoom.findUnique({
    where: { code: String(code).toUpperCase() },
    select: { id: true, interviewerId: true, candidateId: true },
  });
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });
  if (room.interviewerId !== user.id && room.candidateId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // presence is bookkeeping, not an event: it updates a row and never enters
  // the stream (a "left" removes the tab's row immediately)
  if (type === "presence") {
    const { clearPresence } = await import("@/lib/live-presence");
    if (payload?.leaving && typeof payload.tabId === "string") {
      await clearPresence(room.id, payload.tabId);
    }
    return NextResponse.json({ ok: true });
  }

  // the payload must always stay parseable JSON: a blind string slice can cut a
  // long code buffer mid-token, which used to make every GET on the room throw
  // and stall the whole room's sync. Trim the text field instead.
  let encoded = JSON.stringify(payload ?? {});
  if (encoded.length > 200_000) {
    const safe = { ...(payload ?? {}) } as Record<string, unknown>;
    if (typeof safe.text === "string") safe.text = (safe.text as string).slice(0, 150_000);
    encoded = JSON.stringify(safe);
  }

  const signal = await prisma.signal.create({
    data: {
      roomId: room.id,
      sender: user.id,
      type: String(type).slice(0, 24),
      payload: encoded,
    },
  });
  return NextResponse.json({ id: signal.id.toString() });
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  const after = Number(searchParams.get("after") ?? "0");
  const wait = searchParams.get("wait") === "1";
  const tab = searchParams.get("tab") ?? "";

  if (!code) return NextResponse.json({ error: "code is required" }, { status: 400 });

  const room = await prisma.liveInterviewRoom.findUnique({
    where: { code: code.toUpperCase() },
    select: { id: true, interviewerId: true, candidateId: true },
  });
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });
  if (room.interviewerId !== user.id && room.candidateId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  // this request IS the heartbeat: the tab is present while it keeps polling
  const { readPresence, touchPresence } = await import("@/lib/live-presence");
  const role = room.interviewerId === user.id ? "interviewer" : "candidate";
  if (tab) {
    await touchPresence(room.id, tab, role).catch(() => {
      /* presence is best-effort — never fail the room over it */
    });
  }

  // long-poll: if no new signals yet, poll briefly server-side (keeps the
  // client loop tight without hot-spinning on the database)
  if (wait) {
    for (let i = 0; i < 20; i++) {
      // snapshot rows (board/chat/presence) are not events: counting them
      // here would make every poll return immediately and hot-spin.
      const count = await prisma.signal.count({
        where: { roomId: room.id, id: { gt: BigInt(after) }, type: notSnapshot },
      });
      if (count > 0) break;
      await new Promise((r) => setTimeout(r, 250));
    }
  }

  const signals = await prisma.signal.findMany({
    where: { roomId: room.id, id: { gt: BigInt(after) }, type: notSnapshot },
    orderBy: { id: "asc" },
    take: 200,
  });

  // retention rides on the heartbeat: every open room polls, so the sweep needs
  // no cron. It runs after the response, at most once a minute per isolate, and
  // only ever drops rows nobody can still be waiting for (see live-retention).
  afterResponse(() => {
    void import("@/lib/live-retention")
      .then(({ pruneLiveSignals }) => pruneLiveSignals(room.id))
      .catch(() => {
        /* cleanup is best-effort — never surface it to the room */
      });
  });

  // room row also carries higher-frequency sync state (code buffer, cursor)
  const fresh = await prisma.liveInterviewRoom.findUnique({
    where: { code: code.toUpperCase() },
    select: {
      phase: true,
      cursor: true,
      codeState: true,
      codeLang: true,
      candidateId: true,
      questions: true,
      // the shared question clock rides along, so both seats agree on the
      // deadline without an extra read (see live-workspace)
      questionStartedAt: true,
      questionKey: true,
      // names come along so "Candidate joined" can show who, without waiting
      // for the slow fallback refresh
      interviewer: { select: { username: true, name: true } },
      candidate: { select: { username: true, name: true } },
    },
  });

  return NextResponse.json({
    signals: signals.map((s) => ({
      id: s.id.toString(),
      sender: s.sender,
      type: s.type,
      payload: (() => {
        try {
          return JSON.parse(s.payload);
        } catch {
          // a legacy row written by the old slicer must not break the loop
          return {};
        }
      })(),
    })),
    room: fresh,
    presence: await readPresence(room.id),
  });
}
