import { prisma } from "@/lib/db";
import { PRESENCE_TTL_MS } from "@/lib/live-constants";

/**
 * Who is actually in the room.
 *
 * The seat (`candidateId`) only says someone claimed it once — a closed tab
 * still looks like a live participant for the rest of the interview. Presence
 * is refreshed by the tab's own signal long-poll (no extra loop), and rows go
 * stale on their own, so "candidate left" is a fact rather than a guess.
 *
 * The TTL and the snapshot type list live in `live-constants.ts`, so the
 * retention sweep and its tests can use them without loading the database.
 */
export { PRESENCE_TTL_MS, SNAPSHOT_TYPES } from "@/lib/live-constants";

export type PresenceMap = { interviewer: boolean; candidate: boolean };

type PresenceRow = { id: bigint; payload: string; createdAt: Date };

function tabOf(payload: string): string | null {
  try {
    const parsed = JSON.parse(payload) as { tabId?: unknown };
    return typeof parsed.tabId === "string" ? parsed.tabId : null;
  } catch {
    return null;
  }
}

/** mark this tab as alive; stale rows from dead tabs are dropped on the way */
export async function touchPresence(
  roomId: string,
  tabId: string,
  role: "interviewer" | "candidate"
) {
  if (!tabId) return;
  const rows = (await prisma.signal.findMany({
    where: { roomId, type: "presence" },
    select: { id: true, payload: true, createdAt: true },
  })) as PresenceRow[];

  const now = Date.now();
  const mine = rows.find((r) => tabOf(r.payload) === tabId);
  // one write per tab every ~15s is plenty: the TTL is 45s, and the long-poll
  // calls this several times a minute
  if (mine && now - mine.createdAt.getTime() < 15_000) return;

  const stale = rows.filter((r) => now - r.createdAt.getTime() > PRESENCE_TTL_MS);
  const payload = JSON.stringify({ tabId, role });

  await prisma.$transaction([
    ...(stale.length
      ? [prisma.signal.deleteMany({ where: { id: { in: stale.map((r) => r.id) } } })]
      : []),
    ...(mine
      ? [prisma.signal.update({ where: { id: mine.id }, data: { payload, createdAt: new Date() } })]
      : [prisma.signal.create({ data: { roomId, sender: "", type: "presence", payload } })]),
  ]);
}

/** a tab that leaves stops being present immediately, not in 45 seconds */
export async function clearPresence(roomId: string, tabId: string) {
  if (!tabId) return;
  const rows = (await prisma.signal.findMany({
    where: { roomId, type: "presence" },
    select: { id: true, payload: true, createdAt: true },
  })) as PresenceRow[];
  const ids = rows.filter((r) => tabOf(r.payload) === tabId).map((r) => r.id);
  if (ids.length) await prisma.signal.deleteMany({ where: { id: { in: ids } } });
}

/** which seat currently has a live tab */
export async function readPresence(roomId: string): Promise<PresenceMap> {
  const rows = (await prisma.signal.findMany({
    where: { roomId, type: "presence" },
    select: { id: true, payload: true, createdAt: true },
  })) as PresenceRow[];

  const out: PresenceMap = { interviewer: false, candidate: false };
  for (const row of rows) {
    if (Date.now() - row.createdAt.getTime() > PRESENCE_TTL_MS) continue;
    try {
      const parsed = JSON.parse(row.payload) as { role?: unknown };
      if (parsed.role === "interviewer") out.interviewer = true;
      else if (parsed.role === "candidate") out.candidate = true;
    } catch {
      /* a malformed presence row is simply not presence */
    }
  }
  return out;
}
