import { describe, expect, it } from "vitest";
import {
  MAX_SQL_HISTORY,
  addSqlHistoryEntry,
  formatHistoryTime,
  historyPreview,
  parseSqlHistory,
  removeSqlHistoryEntry,
  type SqlHistoryEntry,
} from "../sql-history";

const ENGINES = ["postgres-16", "mssql-2022", "mysql-8.4"];

function entry(sql: string, at: number, engine: SqlHistoryEntry["engine"] = "postgres-16") {
  return { id: `id-${at}-${sql}`, sql, engine, ok: true, summary: "1 row", at };
}

describe("SQL history", () => {
  it("puts the newest run first and moves a repeated query instead of duplicating it", () => {
    const first = addSqlHistoryEntry([], entry("select 1", 1));
    const second = addSqlHistoryEntry(first, entry("select 2", 2));
    const again = addSqlHistoryEntry(second, entry(" select 1 ", 3));

    expect(again.map((item) => item.sql.trim())).toEqual(["select 1", "select 2"]);
    expect(again[0].at).toBe(3);
  });

  it("caps the list", () => {
    let list: SqlHistoryEntry[] = [];
    for (let index = 0; index < MAX_SQL_HISTORY + 10; index++) {
      list = addSqlHistoryEntry(list, entry(`select ${index}`, index));
    }
    expect(list).toHaveLength(MAX_SQL_HISTORY);
    expect(list[0].sql).toBe(`select ${MAX_SQL_HISTORY + 9}`);
  });

  it("removes one run and leaves the rest in order", () => {
    const list = [entry("select 1", 1), entry("select 2", 2), entry("select 3", 3)];
    expect(removeSqlHistoryEntry(list, "id-2-select 2").map((item) => item.sql)).toEqual([
      "select 1",
      "select 3",
    ]);
    expect(removeSqlHistoryEntry(list, "missing")).toHaveLength(3);
  });

  it("drops malformed stored entries", () => {
    const parsed = parseSqlHistory(
      JSON.stringify([
        entry("select 1", 1),
        { id: "x", sql: "", engine: "postgres-16", at: 1, ok: true, summary: "" },
        { id: "y", sql: "select 2", engine: "sqlite", at: 1, ok: true, summary: "" },
        null,
      ]),
      ENGINES
    );
    expect(parsed.map((item) => item.sql)).toEqual(["select 1"]);
    expect(parseSqlHistory("{not json", ENGINES)).toEqual([]);
  });

  it("formats recent times and previews the first real line", () => {
    const now = 10 * 60 * 60 * 1000;
    expect(formatHistoryTime(now - 10_000, now)).toBe("just now");
    expect(formatHistoryTime(now - 4 * 60_000, now)).toBe("4 min ago");
    expect(formatHistoryTime(now - 3 * 60 * 60_000, now)).toBe("3 h ago");

    expect(historyPreview("-- a note\n\nSELECT 1;")).toBe("SELECT 1;");
    expect(historyPreview("SELECT 1;", 5)).toBe("SELE…");
  });
});
