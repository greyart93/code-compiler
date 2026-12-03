import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { recordActivity } from "@/lib/streak";
import { makeRoomCode, isPhase, type RoomQuestion } from "@/lib/live-interview";
import { rateLimit, clientKey } from "@/lib/rate-limit";

// POST /api/live  { questions } → creates a room, returns { code, room }
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to host an interview" }, { status: 401 });

  const { questions, lang } = await request.json().catch(() => ({}));
  if (!Array.isArray(questions) || questions.length === 0) {
    return NextResponse.json({ error: "questions are required" }, { status: 400 });
  }

  // one active room per host (reuse) — simple and avoids orphan rooms
  const existing = await prisma.liveInterviewRoom.findFirst({
    where: { interviewerId: user.id, phase: { not: "done" } },
    orderBy: { createdAt: "desc" },
  });
  if (existing) {
    await prisma.liveInterviewRoom.update({
      where: { id: existing.id },
      data: { questions, ...(lang ? { codeLang: String(lang) } : {}) },
    });
    return NextResponse.json({ room: existing });
  }

  const room = await prisma.liveInterviewRoom.create({
    data: {
      code: makeRoomCode(),
      interviewerId: user.id,
      questions,
      ...(lang ? { codeLang: String(lang) } : {}),
    },
  });
  return NextResponse.json({ room }, { status: 201 });
}

// GET /api/live?code=XXXXX → room snapshot (join view)
//
// A room is a private conversation behind a five-character code, so the read
// needs a session AND a seat in that room. A signed-in stranger who has the
// code gets a locked preview (who is hosting, whether the interview is over)
// and nothing else: no question script, no board, no chat. Guessing codes is
// the attack this closes, and it is priced per IP below.
export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Sign in to open a room" }, { status: 401 });

  // generous for real tabs (the slow fallback refreshes every 8 s), expensive
  // for a script walking the code space
  const perIp = rateLimit(clientKey(request, "live-read"), 60, 60_000);
  if (!perIp.ok) {
    return NextResponse.json(
      { error: "Too many room lookups — try again in a moment" },
      { status: 429, headers: { "Retry-After": String(perIp.retryAfter) } }
    );
  }

  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  if (!code) return NextResponse.json({ error: "code is required" }, { status: 400 });

  const room = await prisma.liveInterviewRoom.findUnique({
    where: { code: code.toUpperCase() },
    include: {
      interviewer: { select: { username: true, name: true } },
      candidate: { select: { username: true, name: true } },
    },
  });
  const isMember = !!room && (room.interviewerId === user.id || room.candidateId === user.id);

  // wrong codes and rooms you are not in share one bucket: ten misses a minute
  // per IP is plenty for a person and useless for enumeration
  if (!room || !isMember) {
    const miss = rateLimit(clientKey(request, "live-read-miss"), 10, 60_000);
    if (!miss.ok) {
      return NextResponse.json(
        { error: "Too many room lookups — try again in a moment" },
        { status: 429, headers: { "Retry-After": String(miss.retryAfter) } }
      );
    }
  }
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });

  // Cursor for the signal long-poll: the highest id already in the room.
  // A client that starts at 0 replays every old hello/chat/stroke row on each
  // mount (the "candidate joined" toast for a room nobody just joined, and the
  // whiteboard crash on a legacy stroke), so the join view seeds from here.
  const latest = await prisma.signal.findFirst({
    where: { roomId: room.id },
    orderBy: { id: "desc" },
    select: { id: true },
  });

  // Not a member yet — the join card still needs the code, the phase (a closed
  // room says so) and the host's name. Everything a participant came for is
  // withheld until the seat is actually theirs; `locked` tells the client not
  // to treat this as the room's snapshot.
  if (!isMember) {
    return NextResponse.json({
      locked: true,
      room: {
        code: room.code,
        phase: room.phase,
        cursor: room.cursor,
        interviewerId: room.interviewerId,
        interviewer: room.interviewer,
        candidateId: room.candidateId,
        candidate: room.candidate,
        questions: [],
        codeState: null,
        codeLang: null,
        questionKey: null,
        questionStartedAt: null,
      },
      lastSignalId: latest ? Number(latest.id) : 0,
      board: [],
      chat: [],
      presence: { interviewer: false, candidate: false },
    });
  }

  // The whiteboard is a snapshot, not a stream: one `board-state` row holds the
  // whole board so a reload/rejoin can paint what was already drawn. It is
  // excluded from the signal stream (see /api/live/signal) so it can never be
  // replayed as an event.
  const boardRow = await prisma.signal.findFirst({
    where: { roomId: room.id, type: "board-state" },
    orderBy: { id: "desc" },
    select: { payload: true },
  });
  let board: unknown = [];
  if (boardRow) {
    try {
      board = JSON.parse(boardRow.payload);
    } catch {
      board = [];
    }
  }

  // chat is a snapshot too: without it a reload or rejoin wiped the thread,
  // which is where the clarifications and setup instructions live
  const chatRow = await prisma.signal.findFirst({
    where: { roomId: room.id, type: "chat-state" },
    orderBy: { id: "desc" },
    select: { payload: true },
  });
  let chat: unknown = [];
  if (chatRow) {
    try {
      chat = JSON.parse(chatRow.payload);
    } catch {
      chat = [];
    }
  }

  const { readPresence } = await import("@/lib/live-presence");

  return NextResponse.json({
    room,
    lastSignalId: latest ? Number(latest.id) : 0,
    board: Array.isArray(board) ? board : [],
    chat: Array.isArray(chat) ? chat : [],
    presence: await readPresence(room.id),
  });
}

// PATCH /api/live?code=  { phase?, cursor?, questions?, codeState?, codeLang? }
export async function PATCH(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  if (!code) return NextResponse.json({ error: "code is required" }, { status: 400 });

  const room = await prisma.liveInterviewRoom.findUnique({ where: { code: code.toUpperCase() } });
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });

  const isHost = room.interviewerId === user.id;
  const isCandidate = room.candidateId === user.id;
  if (!isHost && !isCandidate) return NextResponse.json({ error: "Forbidden" }, { status: 403 });

  const body = await request.json() as {
    phase?: string; cursor?: number; questions?: RoomQuestion[]; codeState?: string | null; codeLang?: string | null;
    /** host-only: claim the shared question clock for `${phase}:${cursor}` */
    questionKey?: string;
    board?: unknown;
    chat?: unknown;
  };

  // chat snapshot: one row, never replayed as an event. It has to *merge* by
  // message identity rather than replace: both tabs save the thread, and a tab
  // that missed signals holds a shorter view — writing that wholesale used to
  // drop lines the other side had already said.
  if (body.chat !== undefined) {
    const { mergeChat, encodeChat } = await import("@/lib/live-chat");
    let saved: string | null = null;

    // two tabs can save at the same instant; serializable + one retry makes the
    // merge read-modify-write atomic instead of last-writer-wins
    for (let attempt = 0; attempt < 2 && saved === null; attempt += 1) {
      try {
        saved = await prisma.$transaction(
          async (tx) => {
            const row = await tx.signal.findFirst({
              where: { roomId: room.id, type: "chat-state" },
              orderBy: { id: "desc" },
              select: { id: true, payload: true },
            });
            let stored: unknown = [];
            if (row) {
              try {
                stored = JSON.parse(row.payload);
              } catch {
                stored = [];
              }
            }
            const merged = mergeChat(stored, body.chat);
            const payload = encodeChat(merged);
            if (row) {
              await tx.signal.update({ where: { id: row.id }, data: { payload, sender: user.id } });
            } else {
              await tx.signal.create({
                data: { roomId: room.id, sender: user.id, type: "chat-state", payload },
              });
            }
            return payload;
          },
          { isolationLevel: "Serializable" }
        );
      } catch (err) {
        const code = (err as { code?: string }).code;
        if (attempt === 1 || (code !== "P2034" && code !== "P2028")) throw err;
      }
    }

    return NextResponse.json({ ok: true, chat: JSON.parse(saved ?? "[]") });
  }

  // Either participant may snapshot the board. It replaces the previous
  // snapshot in place, so the room always has exactly one row of board state.
  if (body.board !== undefined) {
    const elements = Array.isArray(body.board) ? body.board.slice(-400) : [];
    const encoded = JSON.stringify(elements);
    if (encoded.length > 200_000) {
      return NextResponse.json({ ok: false, error: "board too large" }, { status: 413 });
    }
    await prisma.$transaction([
      prisma.signal.deleteMany({ where: { roomId: room.id, type: "board-state" } }),
      prisma.signal.create({
        data: { roomId: room.id, sender: user.id, type: "board-state", payload: encoded },
      }),
    ]);
    return NextResponse.json({ ok: true });
  }

  // candidate can push their current code buffer (auto-save), not control the phase
  if (!isHost && body.codeState === undefined) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!isHost) {
    if (body.codeState !== undefined) {
      await prisma.liveInterviewRoom.update({
        where: { id: room.id },
        data: { codeState: String(body.codeState).slice(0, 20_000) },
      });
      return NextResponse.json({ ok: true });
    }
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const data: Record<string, unknown> = {};
  if (body.phase !== undefined) {
    if (!isPhase(body.phase)) return NextResponse.json({ error: "bad phase" }, { status: 400 });
    data.phase = body.phase;
    data.cursor = 0;
    if (body.phase === "done") await recordActivity(user.id, "interview");
  }
  if (body.cursor !== undefined) data.cursor = Math.max(0, Math.floor(body.cursor));
  if (body.questions !== undefined) data.questions = body.questions;
  if (body.codeLang !== undefined) data.codeLang = body.codeLang;
  // host may push code too (either side can type)
  if (body.codeState !== undefined) data.codeState = String(body.codeState).slice(0, 20_000);

  // The question clock is shared, so the start belongs to the room, not to a
  // tab: both seats count to the same deadline and a reload resumes it. Moving
  // to a question (phase/cursor) starts a new one, and the interviewer can also
  // claim a start explicitly with `questionKey` for a question that was already
  // on screen when this landed. Stamping is conditional on the key changing, so
  // a repeated claim cannot push the deadline back.
  if (body.phase !== undefined || body.cursor !== undefined || body.questionKey !== undefined) {
    const claimed = typeof body.questionKey === "string" ? body.questionKey.slice(0, 40) : "";
    const nextKey =
      claimed || `${(data.phase as string) ?? room.phase}:${(data.cursor as number) ?? room.cursor}`;
    if (nextKey !== room.questionKey) {
      data.questionKey = nextKey;
      data.questionStartedAt = new Date();
    }
  }

  const updated = await prisma.liveInterviewRoom.update({ where: { id: room.id }, data });
  return NextResponse.json({ room: updated });
}

// DELETE /api/live?code= → host ends/discards the room
export async function DELETE(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { searchParams } = new URL(request.url);
  const code = searchParams.get("code");
  if (!code) return NextResponse.json({ error: "code is required" }, { status: 400 });

  const room = await prisma.liveInterviewRoom.findUnique({ where: { code: code.toUpperCase() } });
  if (!room || room.interviewerId !== user.id) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

    // signals are the room's history; without this they would be replayed into
  // a future room that happens to reuse the row
  await prisma.signal.deleteMany({ where: { roomId: room.id } });
  await prisma.liveInterviewRoom.delete({ where: { id: room.id } });
  return NextResponse.json({ ok: true });
}
