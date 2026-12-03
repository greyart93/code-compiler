import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";

/**
 * The interview record.
 *
 * Leaving used to delete the room, so the 45 minutes a host just spent
 * interviewing evaporated. Now the recap is written only when the host ends the
 * interview on purpose, and the room itself is left intact: the board, chat and
 * code rows stay readable instead of being cleared on the way out.
 *
 * POST /api/live/recap  { code, recap }  → host closes the interview, writes the recap
 * GET  /api/live/recap?code=             → participants read it back
 */

const MAX_RECAP_CHARS = 250_000;

export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const { code, recap } = await request.json().catch(() => ({}));
  if (!code || !recap) return NextResponse.json({ error: "code and recap are required" }, { status: 400 });

  const room = await prisma.liveInterviewRoom.findUnique({ where: { code: String(code).toUpperCase() } });
  if (!room || room.interviewerId !== user.id) {
    return NextResponse.json({ error: "Room not found" }, { status: 404 });
  }

  let encoded = JSON.stringify(recap);
  if (encoded.length > MAX_RECAP_CHARS) {
    // keep the text (it is what the candidate reads) and drop the board image
    // data before giving up on the whole record
    const { board, ...rest } = recap as Record<string, unknown>;
    void board;
    encoded = JSON.stringify(rest);
    if (encoded.length > MAX_RECAP_CHARS) {
      return NextResponse.json({ error: "recap too large" }, { status: 413 });
    }
  }

  // The room's own rows are kept. Closing an interview is not the same as
  // discarding it: a mis-clicked Leave should not be able to empty a board and
  // a transcript, and a finished room's rows cannot leak into the next
  // interview anyway — a new one gets a new room row and code.
  await prisma.$transaction([
    prisma.signal.deleteMany({ where: { roomId: room.id, type: "recap" } }),
    prisma.signal.create({
      data: { roomId: room.id, sender: user.id, type: "recap", payload: encoded },
    }),
    prisma.liveInterviewRoom.update({
      where: { id: room.id },
      data: { phase: "done" },
    }),
  ]);

  return NextResponse.json({ ok: true, code: room.code });
}

export async function GET(request: Request) {
  const user = await getCurrentUser();
  if (!user) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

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
  if (!room) return NextResponse.json({ error: "Room not found" }, { status: 404 });
  if (room.interviewerId !== user.id && room.candidateId !== user.id) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }

  const row = await prisma.signal.findFirst({
    where: { roomId: room.id, type: "recap" },
    orderBy: { id: "desc" },
    select: { payload: true, createdAt: true },
  });

  let recap: unknown = null;
  if (row) {
    try {
      recap = JSON.parse(row.payload);
    } catch {
      recap = null;
    }
  }

  // the host's private notes are part of the record but not part of what the
  // candidate gets to read
  if (recap && room.interviewerId !== user.id && typeof recap === "object") {
    const { notes, ...rest } = recap as Record<string, unknown>;
    void notes;
    recap = rest;
  }

  return NextResponse.json({ recap, room, savedAt: row?.createdAt ?? null });
}
