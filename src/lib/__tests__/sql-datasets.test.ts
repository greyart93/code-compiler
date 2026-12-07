import { describe, expect, it } from "vitest";
import {
  MAX_SAVED_DATASETS,
  addSavedDataset,
  datasetSummary,
  normalizeTables,
  parseSavedDatasets,
  removeSavedDataset,
  type SavedSqlDataset,
} from "../sql-datasets";
import type { SqlTable } from "../sql-lab";

const ENGINES = ["postgres-16", "mssql-2022", "mysql-8.4"];

const table: SqlTable = {
  name: "people",
  columns: [
    { name: "id", type: "integer" },
    { name: "name", type: "varchar(80)" },
  ],
  rows: [
    [1, "Ada"],
    [2, "Grace"],
  ],
  primaryKey: ["id"],
};

function dataset(name: string, savedAt = 1): SavedSqlDataset {
  return {
    id: `id-${savedAt}-${name}`,
    name,
    schema: "Table people {\n  id integer [primary key]\n  name varchar(80)\n}",
    tables: [table],
    engine: "postgres-16",
    savedAt,
  };
}

describe("SQL saved datasets", () => {
  it("saves under a name and replaces that name instead of duplicating it", () => {
    const first = addSavedDataset([], { name: "Customers", schema: "", tables: [table], engine: "postgres-16" });
    const other = addSavedDataset(first, {
      name: "Orders",
      schema: "",
      tables: [table],
      engine: "postgres-16",
    });
    const again = addSavedDataset(other, {
      name: " customers ",
      schema: "Table people { id integer }",
      tables: [table],
      engine: "mysql-8.4",
    });

    expect(again).toHaveLength(2);
    expect(again[0].name).toBe("customers");
    expect(again[0].engine).toBe("mysql-8.4");
    expect(again[1].name).toBe("Orders");
  });

  it("caps the library", () => {
    let list: SavedSqlDataset[] = [];
    for (let index = 0; index < MAX_SAVED_DATASETS + 5; index++) {
      list = addSavedDataset(list, {
        name: `set ${index}`,
        schema: "",
        tables: [table],
        engine: "postgres-16",
      });
    }
    expect(list).toHaveLength(MAX_SAVED_DATASETS);
    expect(list[0].name).toBe(`set ${MAX_SAVED_DATASETS + 4}`);
  });

  it("removes one saved dataset by id", () => {
    const list = [dataset("a", 1), dataset("b", 2)];
    expect(removeSavedDataset(list, "id-1-a").map((item) => item.name)).toEqual(["b"]);
    expect(removeSavedDataset(list, "missing")).toHaveLength(2);
  });

  it("drops malformed stored datasets and keeps valid ones", () => {
    const parsed = parseSavedDatasets(
      JSON.stringify([
        dataset("kept", 1),
        { ...dataset("bad engine", 2), engine: "sqlite" },
        { ...dataset("bad rows", 3), tables: [{ name: "t", columns: [], rows: "nope" }] },
        { ...dataset("no tables", 4), tables: [] },
        null,
      ]),
      ENGINES
    );

    expect(parsed.map((item) => item.name)).toEqual(["kept"]);
    expect(parsed[0].tables[0].rows).toEqual([
      [1, "Ada"],
      [2, "Grace"],
    ]);
    expect(parseSavedDatasets("{not json", ENGINES)).toEqual([]);
  });

  it("normalises request tables and rejects non-table payloads", () => {
    expect(normalizeTables([])).toBeNull();
    expect(normalizeTables("nope")).toBeNull();
    expect(normalizeTables([{ name: "", columns: [], rows: [] }])).toBeNull();

    const tables = normalizeTables([
      { ...table, rows: [[1, "Ada"], [2, { nested: true }]] },
    ]);
    expect(tables).toHaveLength(1);
    expect(tables?.[0].rows[1]).toEqual([2, null]);
  });

  it("summarises tables and rows", () => {
    expect(datasetSummary(dataset("a"))).toBe("1 table · 2 rows");
    expect(
      datasetSummary({
        ...dataset("b"),
        tables: [{ ...table, rows: [] }, { ...table, name: "other" }],
      })
    ).toBe("2 tables · 2 rows");
  });
});
