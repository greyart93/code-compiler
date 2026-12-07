// SQL Lab history: the last few queries a user ran, with whether they worked.
//
// Kept apart from the component so the de-duplication and the storage parsing
// are ordinary functions with tests. Every run is stored locally; nothing is
// sent anywhere.

import type { SqlEngine } from "./sql-lab";

export type SqlHistoryEntry = {
  id: string;
  sql: string;
  engine: SqlEngine;
  /** Epoch milliseconds of the run. */
  at: number;
  ok: boolean;
  /** Short result line, e.g. "12 rows" or the error message. */
  summary: string;
};

export const SQL_HISTORY_STORAGE_KEY = "codevit-sql-history-v1";
export const MAX_SQL_HISTORY = 40;

function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Put a run at the top of the list. Re-running the same SQL on the same engine
 * moves the old entry instead of stacking duplicates, and the list is capped.
 */
export function addSqlHistoryEntry(
  entries: SqlHistoryEntry[],
  entry: Omit<SqlHistoryEntry, "id" | "at"> & { at?: number }
): SqlHistoryEntry[] {
  const next: SqlHistoryEntry = {
    ...entry,
    id: newId(),
    at: entry.at ?? Date.now(),
  };
  const rest = entries.filter(
    (existing) =>
      !(existing.sql.trim() === next.sql.trim() && existing.engine === next.engine)
  );
  return [next, ...rest].slice(0, MAX_SQL_HISTORY);
}

/** Remove one run; the rest keep their order. */
export function removeSqlHistoryEntry(
  entries: SqlHistoryEntry[],
  id: string
): SqlHistoryEntry[] {
  return entries.filter((entry) => entry.id !== id);
}

/** A stored list, with anything malformed dropped rather than crashing the lab. */
export function parseSqlHistory(raw: string | null, engines: readonly string[]): SqlHistoryEntry[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  return parsed
    .filter((item): item is SqlHistoryEntry => {
      if (!item || typeof item !== "object") return false;
      const candidate = item as Record<string, unknown>;
      return (
        typeof candidate.id === "string" &&
        typeof candidate.sql === "string" &&
        candidate.sql.trim().length > 0 &&
        typeof candidate.engine === "string" &&
        engines.includes(candidate.engine) &&
        typeof candidate.at === "number" &&
        Number.isFinite(candidate.at) &&
        typeof candidate.ok === "boolean" &&
        typeof candidate.summary === "string"
      );
    })
    .slice(0, MAX_SQL_HISTORY);
}

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;

/** "just now", "4 min ago", "3 h ago", then a short date. */
export function formatHistoryTime(at: number, now: number = Date.now()): string {
  const delta = Math.max(0, now - at);
  if (delta < MINUTE) return "just now";
  if (delta < HOUR) return `${Math.floor(delta / MINUTE)} min ago`;
  if (delta < 24 * HOUR) return `${Math.floor(delta / HOUR)} h ago`;
  return new Date(at).toLocaleDateString(undefined, { month: "short", day: "numeric" });
}

/** The first meaningful line of a query, for the one-line history preview. */
export function historyPreview(sql: string, max = 120): string {
  const line =
    sql
      .split("\n")
      .map((part) => part.trim())
      .find((part) => part.length > 0 && !part.startsWith("--")) ?? sql.trim();
  return line.length > max ? `${line.slice(0, max - 1)}…` : line;
}
