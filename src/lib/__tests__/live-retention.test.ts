import { describe, expect, it } from "vitest";
import {
  PRESENCE_TTL_MS,
  SIGNAL_ROWS_PER_ROOM,
  SIGNAL_TTL_MS,
  SNAPSHOT_TYPES,
  STATE_TYPES,
  SWEEP_INTERVAL_MS,
  dueForSweep,
  eventCutoff,
  presenceCutoff,
} from "@/lib/live-constants";

const NOW = 1_700_000_000_000;

describe("live signal retention", () => {
  it("expires event rows six hours back, not sooner", () => {
    expect(eventCutoff(NOW).getTime()).toBe(NOW - SIGNAL_TTL_MS);
    expect(SIGNAL_TTL_MS).toBe(6 * 60 * 60_000);
  });

  it("treats presence as far shorter-lived than events", () => {
    expect(presenceCutoff(NOW).getTime()).toBe(NOW - PRESENCE_TTL_MS);
    expect(PRESENCE_TTL_MS).toBeLessThan(SIGNAL_TTL_MS);
  });

  it("sweeps at most once per interval", () => {
    expect(dueForSweep(0, NOW)).toBe(true);
    expect(dueForSweep(NOW, NOW)).toBe(false);
    expect(dueForSweep(NOW, NOW + SWEEP_INTERVAL_MS - 1)).toBe(false);
    expect(dueForSweep(NOW, NOW + SWEEP_INTERVAL_MS)).toBe(true);
  });

  it("never expires the rows that are the record", () => {
    expect([...STATE_TYPES].sort()).toEqual(["board-state", "chat-state", "recap"]);
    expect(STATE_TYPES).not.toContain("presence");
  });

  it("covers every snapshot type: a new one must be classified deliberately", () => {
    // Snapshot rows are filtered out of the event stream; the retention rule has
    // to agree, or a snapshot would be pruned as if it were an event.
    expect([...SNAPSHOT_TYPES].filter((type) => type !== "presence").sort()).toEqual(
      [...STATE_TYPES].sort()
    );
  });

  it("keeps a bounded number of rows per room", () => {
    expect(SIGNAL_ROWS_PER_ROOM).toBeGreaterThan(0);
    expect(SIGNAL_ROWS_PER_ROOM).toBeLessThanOrEqual(10_000);
  });
});
