/**
 * Live-room constants and retention arithmetic.
 *
 * Deliberately dependency-free (no Prisma, no `server-only`): the transport, the
 * presence bookkeeping, the retention sweep and their tests all import these.
 */

/** a presence row older than this means the tab is gone */
export const PRESENCE_TTL_MS = 45_000;

/**
 * Signal rows that describe state rather than an event: the board snapshot, the
 * chat snapshot, presence bookkeeping and the recap. They must never be
 * delivered by the long-poll as if someone had just done something.
 */
export const SNAPSHOT_TYPES = ["board-state", "chat-state", "presence", "recap"] as const;

/**
 * The subset of those that is the room's record, and is therefore never pruned
 * by age. `presence` is excluded on purpose: a stale presence row is a lie about
 * who is in the room, so it is dropped on the presence TTL instead.
 */
export const STATE_TYPES = ["board-state", "chat-state", "recap"] as const;

/** event rows older than this are dropped (six hours of interview history) */
export const SIGNAL_TTL_MS = 6 * 60 * 60_000;

/** how many event rows a single room may keep, newest first */
export const SIGNAL_ROWS_PER_ROOM = 2_000;

/** at most one sweep per interval per isolate */
export const SWEEP_INTERVAL_MS = 60_000;

export function eventCutoff(now: number = Date.now()): Date {
  return new Date(now - SIGNAL_TTL_MS);
}

export function presenceCutoff(now: number = Date.now()): Date {
  return new Date(now - PRESENCE_TTL_MS);
}

/** has enough time passed since the last sweep? */
export function dueForSweep(lastSweep: number, now: number = Date.now()): boolean {
  return now - lastSweep >= SWEEP_INTERVAL_MS;
}
