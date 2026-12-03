import "server-only";
import { prisma } from "@/lib/db";
import {
  SIGNAL_ROWS_PER_ROOM,
  STATE_TYPES,
  dueForSweep,
  eventCutoff,
  presenceCutoff,
} from "@/lib/live-constants";

/**
 * Retention for live-room signals.
 *
 * A room writes one row per stroke, chat line, code splice and A/V candidate,
 * and nothing used to remove them: an abandoned room kept growing forever. The
 * rows that matter long-term are the *state* ones (board, chat, recap) — event
 * rows are only useful to a tab that is currently in the room, and it reads
 * them by cursor, so dropping the oldest is invisible to everyone still there.
 *
 * The sweep is opportunistic: the long-poll — the only thing every open room
 * does — schedules it after the response, at most once per minute per isolate.
 * No cron, no extra service, and an idle app does no cleanup work. The rules sit
 * in `live-constants.ts` so they can be unit tested without a database.
 */

export type PruneReport = {
  presence: number;
  expired: number;
  overflow: number;
};

let lastSweep = 0;

/**
 * Drop dead presence rows, expired event signals and anything past the per-room
 * cap. Best-effort: a sweep must never be able to break a live interview, so
 * the caller swallows failures.
 */
export async function pruneLiveSignals(roomId?: string): Promise<PruneReport | null> {
  const now = Date.now();
  if (!dueForSweep(lastSweep, now)) return null;
  // set before the queries so concurrent polls in this isolate do not queue up
  lastSweep = now;

  const stateWhere = { notIn: [...STATE_TYPES] };

  // 1. a tab that closed without a leave beacon, or a room nobody re-entered:
  //    presence rows only ever disappear while some tab is polling.
  const presence = await prisma.signal.deleteMany({
    where: { type: "presence", createdAt: { lt: presenceCutoff(now) } },
  });

  // 2. the event history of every room, live or abandoned
  const expired = await prisma.signal.deleteMany({
    where: { type: stateWhere, createdAt: { lt: eventCutoff(now) } },
  });

  // 3. a heavy room (a long interview with a lot of drawing) can still produce
  //    more than the cap inside the TTL window: keep the newest N, drop the rest
  let overflow = { count: 0 };
  if (roomId) {
    const boundary = await prisma.signal.findMany({
      where: { roomId, type: stateWhere },
      orderBy: { id: "desc" },
      skip: SIGNAL_ROWS_PER_ROOM - 1,
      take: 1,
      select: { id: true },
    });
    const oldest = boundary[0]?.id;
    if (oldest !== undefined) {
      overflow = await prisma.signal.deleteMany({
        where: { roomId, type: stateWhere, id: { lt: oldest } },
      });
    }
  }

  return { presence: presence.count, expired: expired.count, overflow: overflow.count };
}

/** test seam: forget the throttle */
export function resetSweepClock() {
  lastSweep = 0;
}
