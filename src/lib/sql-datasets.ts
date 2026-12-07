// SQL Lab saved data: the schema + rows named and kept, so a reset (or a new
// visit) does not mean importing the same CSV from the device again.
//
// Kept apart from the component so the replace-by-name rule, the cap and the
// storage parsing are ordinary functions with tests. Everything stays in the
// browser, like the rest of the lab.

import type { SqlEngine, SqlTable } from "./sql-lab";

export type SavedSqlDataset = {
  id: string;
  name: string;
  /** The DBML document, so loading restores the schema editor too. */
  schema: string;
  tables: SqlTable[];
  engine: SqlEngine;
  /** Epoch milliseconds when it was saved. */
  savedAt: number;
};

export const SQL_DATASETS_STORAGE_KEY = "codevit-sql-datasets-v1";
export const MAX_SAVED_DATASETS = 20;
export const MAX_DATASET_NAME = 120;

function newId(): string {
  if (typeof crypto !== "undefined" && typeof crypto.randomUUID === "function") {
    return crypto.randomUUID();
  }
  return `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 10)}`;
}

/**
 * Save a dataset under a name. Saving an existing name again replaces it and
 * moves it to the top, so "save" doubles as "update".
 */
export function addSavedDataset(
  datasets: SavedSqlDataset[],
  dataset: Omit<SavedSqlDataset, "id" | "savedAt"> & { savedAt?: number }
): SavedSqlDataset[] {
  const name = dataset.name.trim().slice(0, MAX_DATASET_NAME);
  const next: SavedSqlDataset = {
    ...dataset,
    name,
    id: newId(),
    savedAt: dataset.savedAt ?? Date.now(),
  };
  const rest = datasets.filter(
    (existing) => existing.name.toLowerCase() !== name.toLowerCase()
  );
  return [next, ...rest].slice(0, MAX_SAVED_DATASETS);
}

export function removeSavedDataset(datasets: SavedSqlDataset[], id: string): SavedSqlDataset[] {
  return datasets.filter((dataset) => dataset.id !== id);
}

/** "3 tables · 120 rows" for the saved-data list. */
export function datasetSummary(dataset: SavedSqlDataset): string {
  const tables = dataset.tables.length;
  const rows = dataset.tables.reduce((total, table) => total + table.rows.length, 0);
  return `${tables} ${tables === 1 ? "table" : "tables"} · ${rows} ${
    rows === 1 ? "row" : "rows"
  }`;
}

function isCell(value: unknown): boolean {
  return (
    value === null ||
    typeof value === "string" ||
    typeof value === "number" ||
    typeof value === "boolean"
  );
}

function parseTable(raw: unknown): SqlTable | null {
  if (!raw || typeof raw !== "object") return null;
  const table = raw as Record<string, unknown>;
  if (typeof table.name !== "string" || !table.name.trim()) return null;
  if (!Array.isArray(table.columns) || !Array.isArray(table.rows)) return null;

  const columns: SqlTable["columns"] = [];
  for (const item of table.columns) {
    if (!item || typeof item !== "object") return null;
    const column = item as Record<string, unknown>;
    if (typeof column.name !== "string" || typeof column.type !== "string") return null;
    columns.push({ name: column.name, type: column.type });
  }

  const rows: SqlTable["rows"] = [];
  for (const item of table.rows) {
    if (!Array.isArray(item)) return null;
    rows.push(item.map((cell) => (isCell(cell) ? (cell as SqlTable["rows"][number][number]) : null)));
  }

  const strings = (value: unknown): string[] | undefined =>
    Array.isArray(value) && value.every((entry) => typeof entry === "string")
      ? (value as string[])
      : undefined;

  const uniqueKeys = Array.isArray(table.uniqueKeys)
    ? (table.uniqueKeys
        .map((key) => strings(key))
        .filter((key): key is string[] => Boolean(key && key.length)))
    : undefined;

  return {
    name: table.name,
    columns,
    rows,
    primaryKey: strings(table.primaryKey),
    uniqueKeys: uniqueKeys?.length ? uniqueKeys : undefined,
  };
}

/** A valid table list from storage or a request body, or null when it is not one. */
export function normalizeTables(raw: unknown): SqlTable[] | null {
  if (!Array.isArray(raw)) return null;
  const tables = raw.map(parseTable).filter((table): table is SqlTable => table !== null);
  return tables.length ? tables : null;
}

/** Stored datasets, with anything malformed dropped rather than crashing the lab. */
export function parseSavedDatasets(
  raw: string | null,
  engines: readonly string[]
): SavedSqlDataset[] {
  if (!raw) return [];
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return [];
  }
  if (!Array.isArray(parsed)) return [];

  const datasets: SavedSqlDataset[] = [];
  for (const item of parsed) {
    if (!item || typeof item !== "object") continue;
    const candidate = item as Record<string, unknown>;
    if (
      typeof candidate.id !== "string" ||
      typeof candidate.name !== "string" ||
      !candidate.name.trim() ||
      typeof candidate.schema !== "string" ||
      typeof candidate.engine !== "string" ||
      !engines.includes(candidate.engine) ||
      typeof candidate.savedAt !== "number" ||
      !Number.isFinite(candidate.savedAt) ||
      !Array.isArray(candidate.tables)
    ) {
      continue;
    }

    const tables = normalizeTables(candidate.tables);
    if (!tables) continue;

    datasets.push({
      id: candidate.id,
      name: candidate.name,
      schema: candidate.schema,
      tables,
      engine: candidate.engine as SqlEngine,
      savedAt: candidate.savedAt,
    });
  }
  return datasets.slice(0, MAX_SAVED_DATASETS);
}
