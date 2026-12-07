"use client";

import dynamic from "next/dynamic";
import {
  forwardRef,
  useCallback,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type DragEvent,
  type PointerEvent as ReactPointerEvent,
  type ReactNode,
} from "react";
import { useTheme } from "next-themes";
import {
  AlertCircle,
  Check,
  ChevronDown,
  Database,
  Download,
  FolderOpen,
  History,
  LayoutGrid,
  Loader2,
  Maximize2,
  Minimize2,
  Play,
  Plus,
  RotateCcw,
  Save,
  Table2,
  Trash2,
  Upload,
  X,
} from "lucide-react";

import { Button } from "@/components/ui/button";
import { SnippetNameDialog } from "@/components/snippet-name";
import { toast } from "@/components/ui/toaster";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  DEFAULT_SQL_ACTIVE_TABLE,
  DEFAULT_SQL_QUERY,
  DEFAULT_SQL_SCHEMA,
  DEFAULT_SQL_TABLES,
  MAX_CSV_BYTES,
  SQL_ENGINES,
  buildDataSample,
  cloneSqlTables,
  csvToSqlTable,
  diffSqlRowSignatures,
  engineLabel,
  findConstraintViolations,
  isDbmlBalanced,
  parseDbml,
  parseDbmlRefs,
  sqlCellToString,
  sqlRowSignatures,
  sqlRowsToCsv,
  syncSqlTables,
  type SqlConstraintViolation,
  type SqlEngine,
  type SqlRunResult,
  type SqlStatementResult,
  type SqlTable,
} from "@/lib/sql-lab";
import { runLocalSql, sqlCommand } from "@/lib/sql-local";
import {
  SQL_HISTORY_STORAGE_KEY,
  addSqlHistoryEntry,
  formatHistoryTime,
  historyPreview,
  parseSqlHistory,
  removeSqlHistoryEntry,
  type SqlHistoryEntry,
} from "@/lib/sql-history";
import {
  MAX_SAVED_DATASETS,
  SQL_DATASETS_STORAGE_KEY,
  addSavedDataset,
  datasetSummary,
  parseSavedDatasets,
  removeSavedDataset,
  type SavedSqlDataset,
} from "@/lib/sql-datasets";
import { cn } from "@/lib/utils";

const STORAGE_KEY = "codevit-sql-lab-v1";
const LAYOUT_KEY = "codevit-sql-layout-v1";

/* ── panel windows ──────────────────────────────────────────────────────────
 * Each panel can be docked (the default grid), floating (a dragged/resized
 * window) or maximized over the lab. Geometry is kept in the lab body's
 * padding box, in pixels, and saved with the rest of the lab.
 */
type PanelId = "schema" | "data" | "query" | "result";
type PanelRect = { x: number; y: number; w: number; h: number };
type PanelState = { open: boolean; maximized: boolean; rect: PanelRect | null };
type PanelLayout = Record<PanelId, PanelState>;

const PANEL_IDS: PanelId[] = ["schema", "data", "query", "result"];
const PANEL_LABELS: Record<PanelId, string> = {
  schema: "Schema",
  data: "Data",
  query: "Query",
  result: "Result",
};
const MIN_PANEL_W = 260;
const MIN_PANEL_H = 180;

const defaultPanels = (): PanelLayout => ({
  schema: { open: true, maximized: false, rect: null },
  data: { open: true, maximized: false, rect: null },
  query: { open: true, maximized: false, rect: null },
  result: { open: true, maximized: false, rect: null },
});

function isPanelRect(value: unknown): value is PanelRect {
  if (!value || typeof value !== "object") return false;
  const rect = value as PanelRect;
  return (
    [rect.x, rect.y, rect.w, rect.h].every((n) => typeof n === "number" && Number.isFinite(n)) &&
    rect.w >= MIN_PANEL_W &&
    rect.h >= MIN_PANEL_H
  );
}

function parsePanelLayout(raw: string | null): PanelLayout | null {
  if (!raw) return null;
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!parsed || typeof parsed !== "object") return null;

  const saved = parsed as Record<string, unknown>;
  const layout = defaultPanels();
  for (const id of PANEL_IDS) {
    const item = saved[id];
    if (!item || typeof item !== "object") continue;
    const state = item as Partial<PanelState>;
    layout[id] = {
      open: typeof state.open === "boolean" ? state.open : true,
      maximized: state.maximized === true,
      rect: isPanelRect(state.rect) ? state.rect : null,
    };
  }
  return layout;
}

function summarizeStatements(statements: SqlStatementResult[]): string {
  const sets = statements.filter((statement) => statement.fields.length > 0);
  if (!sets.length) {
    return `${statements.length} ${statements.length === 1 ? "statement" : "statements"}`;
  }
  const rows = sets.reduce((total, statement) => total + statement.rows.length, 0);
  return `${rows} ${rows === 1 ? "row" : "rows"}`;
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(Math.max(value, min), max);
}

/** Snapshot of the grid rows per table, used to report unrun changes. */
function baselinesFrom(tables: SqlTable[]): Record<string, string[]> {
  return Object.fromEntries(tables.map((table) => [table.name, sqlRowSignatures(table.rows)]));
}

const AceEditor = dynamic(() => import("@/app/_editor/(AceEditor)/page"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center font-mono text-[10px] text-muted-foreground">
      Loading editor…
    </div>
  ),
});

export type SqlWorkspaceHandle = {
  run: () => void;
};

type SqlWorkspaceProps = {
  query: string;
  onQueryChange: (value: string) => void;
  onRunningChange?: (running: boolean) => void;
};

type SavedSqlLab = {
  schema?: unknown;
  tables?: unknown;
  engine?: unknown;
  activeTable?: unknown;
};

function isSqlEngine(value: unknown): value is SqlEngine {
  return SQL_ENGINES.some((engine) => engine.value === value);
}

function isCsvFile(file: File): boolean {
  return (
    /\.(csv|tsv|txt)$/i.test(file.name) || /csv|tab-separated|text\/plain/i.test(file.type)
  );
}

function tableLabel(name: string): string {
  return name.split(".").pop() ?? name;
}

function isNumericType(type: string): boolean {
  return /(int|numeric|decimal|float|double|real|money)/i.test(type);
}

function PanelHeader({
  number,
  title,
  badge,
  aside,
  maximized,
  onPointerDown,
  onToggleMaximize,
  onClose,
}: {
  number: number;
  title: string;
  badge?: string;
  aside?: ReactNode;
  /** Title bar drags the panel into a floating window (desktop only). */
  onPointerDown?: (event: ReactPointerEvent<HTMLElement>) => void;
  maximized: boolean;
  /** Omitted on touch-sized screens, where panels are always docked. */
  onToggleMaximize?: () => void;
  onClose: () => void;
}) {
  return (
    <header
      onPointerDown={onPointerDown}
      className={cn(
        "flex h-11 shrink-0 items-center justify-between gap-2 border-b border-border bg-secondary/45 px-3",
        onPointerDown && "cursor-grab touch-none select-none active:cursor-grabbing"
      )}
    >
      <div className="flex min-w-0 items-center gap-2">
        <span className="grid size-5 shrink-0 place-items-center rounded-full bg-primary font-mono text-[10px] font-semibold text-primary-foreground">
          {number}
        </span>
        <h2 className="truncate text-[12.5px] font-semibold tracking-tight">{title}</h2>
        {badge && <span className="mono-label shrink-0 !text-[8px]">{badge}</span>}
      </div>
      <div className="flex shrink-0 items-center gap-1.5">
        {aside}
        <div className="ml-0.5 flex items-center gap-0.5 border-l border-border pl-1.5">
          {onToggleMaximize && (
            <button
              type="button"
              onClick={onToggleMaximize}
              title={maximized ? "Restore panel" : "Full screen"}
              aria-label={maximized ? `Restore ${title}` : `Maximize ${title}`}
              className="grid size-6 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              {maximized ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            title="Close panel"
            aria-label={`Close ${title}`}
            className="grid size-6 place-items-center rounded-md text-muted-foreground transition-colors hover:bg-destructive/10 hover:text-destructive"
          >
            <X className="size-3.5" />
          </button>
        </div>
      </div>
    </header>
  );
}

function EmptyPanel({
  icon,
  title,
  body,
}: {
  icon: ReactNode;
  title: string;
  body: string;
}) {
  return (
    <div className="grid h-full min-h-[160px] place-items-center p-5">
      <div className="max-w-[260px] text-center">
        <span className="mx-auto grid size-10 place-items-center rounded-xl bg-secondary text-muted-foreground">
          {icon}
        </span>
        <p className="mt-3 text-[12.5px] font-medium text-foreground">{title}</p>
        <p className="mt-1 text-[11.5px] leading-relaxed text-muted-foreground">{body}</p>
      </div>
    </div>
  );
}

const ROW_CHANGING_COMMANDS = new Set(["INSERT", "UPDATE", "DELETE", "MERGE", "COPY", "TRUNCATE"]);

/** One statement's result: a grid for queries, a status line for writes/DDL. */
function StatementBlock({
  statement,
  index,
  showHeader,
}: {
  statement: SqlStatementResult;
  index: number;
  showHeader: boolean;
}) {
  if (!statement.fields.length) {
    return (
      <div className="flex flex-wrap items-center gap-x-2 gap-y-1 px-3 py-2">
        <span className="inline-flex items-center gap-1 rounded bg-emerald-500/10 px-1.5 py-0.5 font-mono text-[9px] font-semibold uppercase tracking-wide text-emerald-600 dark:text-emerald-400">
          <Check className="size-3" />
          {statement.command}
        </span>
        <span className="text-[11px] text-muted-foreground">
          {ROW_CHANGING_COMMANDS.has(statement.command) && statement.affectedRows != null
            ? `${statement.affectedRows} ${statement.affectedRows === 1 ? "row" : "rows"} affected`
            : "completed"}
        </span>
        <span className="font-mono text-[9.5px] text-muted-foreground/60">
          {statement.elapsedMs.toFixed(2)} ms
        </span>
      </div>
    );
  }

  return (
    <div>
      {showHeader && (
        <div className="flex items-center justify-between gap-2 bg-secondary/35 px-3 py-1.5">
          <span className="flex min-w-0 items-center gap-1.5">
            <span className="mono-label shrink-0 !text-[8px] text-muted-foreground">
              {index + 1} · {statement.command}
            </span>
            <span className="truncate font-mono text-[9.5px] text-muted-foreground/60">
              {statement.sql.replace(/\s+/g, " ")}
            </span>
          </span>
          <span className="mono-label shrink-0 !text-[8px] text-muted-foreground">
            {statement.rows.length} rows
          </span>
        </div>
      )}
      <table className="w-full min-w-max border-collapse text-left text-[11.5px]">
        <thead className="sticky top-0 z-10 bg-secondary/90 backdrop-blur">
          <tr className="border-b border-border">
            {statement.fields.map((field, fieldIndex) => (
              <th
                key={`${field}-${fieldIndex}`}
                className="min-w-[100px] border-l border-border/60 px-2.5 py-1.5 font-mono text-[9px] font-medium uppercase tracking-wide text-muted-foreground first:border-l-0"
              >
                {field}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {statement.rows.map((row, rowIndex) => (
            <tr
              key={`result-${rowIndex}`}
              className="border-b border-border/60 last:border-0 hover:bg-secondary/30"
            >
              {statement.fields.map((_, columnIndex) => {
                const cell = row[columnIndex];
                const value = sqlCellToString(cell);
                return (
                  <td
                    key={`result-${rowIndex}-${columnIndex}`}
                    title={value}
                    className={cn(
                      "max-w-[300px] truncate whitespace-nowrap border-l border-border/40 px-2.5 py-1.5 font-mono text-[10.5px] first:border-l-0",
                      cell === null || cell === undefined
                        ? "italic text-muted-foreground/55"
                        : "text-foreground/85"
                    )}
                  >
                    {value}
                  </td>
                );
              })}
            </tr>
          ))}
          {!statement.rows.length && (
            <tr>
              <td
                colSpan={statement.fields.length}
                className="px-3 py-8 text-center text-[11px] text-muted-foreground"
              >
                {statement.command} ran successfully — no rows returned.
              </td>
            </tr>
          )}
        </tbody>
      </table>
    </div>
  );
}

export const SqlWorkspace = forwardRef<SqlWorkspaceHandle, SqlWorkspaceProps>(
  function SqlWorkspace({ query, onQueryChange, onRunningChange }, ref) {
    const { resolvedTheme } = useTheme();
    const editorTheme = resolvedTheme === "dark" ? "monokai" : "chrome";

    const [schema, setSchema] = useState(DEFAULT_SQL_SCHEMA);
    const [tables, setTables] = useState<SqlTable[]>(() => cloneSqlTables(DEFAULT_SQL_TABLES));
    const [engine, setEngine] = useState<SqlEngine>("postgres-16");
    const [activeTable, setActiveTable] = useState(DEFAULT_SQL_ACTIVE_TABLE);
    const [result, setResult] = useState<SqlRunResult | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [errorStage, setErrorStage] = useState<string | null>(null);
    const [running, setRunning] = useState(false);
    const [ranOnce, setRanOnce] = useState(false);
    const [hydrated, setHydrated] = useState(false);
    const [dragActive, setDragActive] = useState(false);
    const [keyWarning, setKeyWarning] = useState<string | null>(null);
    const [baselines, setBaselines] = useState<Record<string, string[]>>(() =>
      baselinesFrom(DEFAULT_SQL_TABLES)
    );
    const [panels, setPanels] = useState<PanelLayout>(defaultPanels);
    // Floating panels are a desktop tool. On a phone the same drag on a panel
    // header fires while scrolling the page and shoves the layout around, so
    // below `lg` the panels stay docked in the grid and cannot be dragged.
    const [desktop, setDesktop] = useState(false);
    const [historyEntries, setHistoryEntries] = useState<SqlHistoryEntry[]>([]);
    const [historyOpen, setHistoryOpen] = useState(false);
    // Named schema + rows that survive a reset, kept in the browser.
    const [datasets, setDatasets] = useState<SavedSqlDataset[]>([]);
    const [datasetsOpen, setDatasetsOpen] = useState(false);
    const [saveDataOpen, setSaveDataOpen] = useState(false);
    // Signed in, the saved-data library lives with the account.
    const [signedIn, setSignedIn] = useState(false);
    const [savingDataset, setSavingDataset] = useState(false);

    useEffect(() => {
      const query = window.matchMedia("(min-width: 1024px)");
      const sync = () => setDesktop(query.matches);
      sync();
      query.addEventListener("change", sync);
      return () => query.removeEventListener("change", sync);
    }, []);

    const labBodyRef = useRef<HTMLDivElement | null>(null);
    const runningRef = useRef(false);
    const abortRef = useRef<AbortController | null>(null);
    const runIdRef = useRef(0);
    const csvInputRef = useRef<HTMLInputElement | null>(null);
    // A run blocked by key violations can be repeated to run anyway, briefly.
    const forceRunRef = useRef(false);
    const keyWarningTimer = useRef<number | null>(null);
    // dragenter/dragleave fire for every child element, so count nesting depth.
    const dragDepthRef = useRef(0);

    const parsedTables = useMemo(() => parseDbml(schema), [schema]);
    const balanced = isDbmlBalanced(schema);
    const currentTable =
      tables.find((table) => table.name === activeTable) ?? tables[0] ?? null;

    // Rows the declared keys would reject, so the grid can flag them while editing.
    // Changes the next run will pick up: edits, new rows and removed rows.
    const rowDiff = useMemo(() => {
      if (!currentTable) return null;
      const diff = diffSqlRowSignatures(
        baselines[currentTable.name] ?? [],
        sqlRowSignatures(currentTable.rows)
      );
      return diff.added || diff.edited || diff.deleted ? diff : null;
    }, [baselines, currentTable]);

    const constraintViolations = useMemo(
      () =>
        currentTable
          ? findConstraintViolations(currentTable)
          : new Map<number, SqlConstraintViolation[]>(),
      [currentTable]
    );

    useEffect(
      () => () => {
        if (keyWarningTimer.current) window.clearTimeout(keyWarningTimer.current);
      },
      []
    );

    const postDataset = useCallback(
      async (data: { name: string; schema: string; tables: SqlTable[]; engine: SqlEngine }) => {
        const res = await fetch("/api/sql-datasets", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(data),
        });
        if (!res.ok) return null;
        const payload = (await res.json().catch(() => null)) as { dataset?: unknown } | null;
        if (!payload?.dataset) return null;
        return (
          parseSavedDatasets(
            JSON.stringify([payload.dataset]),
            SQL_ENGINES.map((item) => item.value)
          )[0] ?? null
        );
      },
      []
    );

    const fetchAccountDatasets = useCallback(async (): Promise<SavedSqlDataset[] | null> => {
      const res = await fetch("/api/sql-datasets", { headers: { accept: "application/json" } });
      if (!res.ok) return null;
      const payload = (await res.json().catch(() => null)) as { datasets?: unknown } | null;
      if (!payload || !Array.isArray(payload.datasets)) return null;
      return parseSavedDatasets(
        JSON.stringify(payload.datasets),
        SQL_ENGINES.map((item) => item.value)
      );
    }, []);

    useEffect(() => {
      try {
        const raw = window.localStorage.getItem(STORAGE_KEY);
        if (raw) {
          const saved = JSON.parse(raw) as SavedSqlLab;
          if (typeof saved.schema === "string") setSchema(saved.schema);
          if (Array.isArray(saved.tables)) {
            const nextTables = saved.tables.filter(
              (table): table is SqlTable =>
                Boolean(table) &&
                typeof table === "object" &&
                typeof (table as SqlTable).name === "string" &&
                Array.isArray((table as SqlTable).columns) &&
                Array.isArray((table as SqlTable).rows)
            );
            if (nextTables.length) {
              setTables(nextTables);
              setBaselines(baselinesFrom(nextTables));
            }
          }
          if (isSqlEngine(saved.engine)) setEngine(saved.engine);
          if (typeof saved.activeTable === "string") setActiveTable(saved.activeTable);
        }

        const savedHistory = parseSqlHistory(
          window.localStorage.getItem(SQL_HISTORY_STORAGE_KEY),
          SQL_ENGINES.map((item) => item.value)
        );
        if (savedHistory.length) setHistoryEntries(savedHistory);

        const savedDatasets = parseSavedDatasets(
          window.localStorage.getItem(SQL_DATASETS_STORAGE_KEY),
          SQL_ENGINES.map((item) => item.value)
        );
        if (savedDatasets.length) setDatasets(savedDatasets);

        const savedLayout = parsePanelLayout(window.localStorage.getItem(LAYOUT_KEY));
        if (savedLayout) setPanels(savedLayout);
      } catch {
        // A corrupt local draft should never stop the lab from opening.
      } finally {
        setHydrated(true);
      }
    }, []);

    // Signed in? Load that account's library, and hand over any datasets this
    // browser saved before the account could hold them. Signed out, the local
    // library stays and is written as before.
    useEffect(() => {
      if (!hydrated) return;
      let cancelled = false;

      (async () => {
        try {
          const me = await fetch("/api/auth/me", { headers: { accept: "application/json" } });
          const payload = (await me.json().catch(() => null)) as { user?: { id?: string } } | null;
          const userId = payload?.user?.id;
          if (!userId || cancelled) return;
          setSignedIn(true);

          const engines = SQL_ENGINES.map((item) => item.value);
          const migrationKey = `codevit-sql-datasets-account:${userId}`;
          const local = parseSavedDatasets(
            window.localStorage.getItem(SQL_DATASETS_STORAGE_KEY),
            engines
          );
          if (local.length && !window.localStorage.getItem(migrationKey)) {
            let uploaded = 0;
            for (const dataset of local) {
              const saved = await postDataset({
                name: dataset.name,
                schema: dataset.schema,
                tables: dataset.tables,
                engine: dataset.engine,
              });
              if (saved) uploaded += 1;
            }
            // Only drop the browser copy once every entry made it across, so a
            // half-finished hand-off can be retried on the next visit.
            if (uploaded === local.length) {
              window.localStorage.removeItem(SQL_DATASETS_STORAGE_KEY);
              window.localStorage.setItem(migrationKey, "1");
            }
          }

          const account = await fetchAccountDatasets();
          if (!cancelled && account) setDatasets(account);
        } catch {
          // Signed out or unreachable: keep the browser library as the fallback.
        }
      })();

      return () => {
        cancelled = true;
      };
    }, [fetchAccountDatasets, hydrated, postDataset]);

    // Remember the panel layout (docked/floating/maximized, positions, sizes).
    useEffect(() => {
      if (!hydrated) return;
      try {
        window.localStorage.setItem(LAYOUT_KEY, JSON.stringify(panels));
      } catch {
        // Storage can be unavailable in private mode.
      }
    }, [hydrated, panels]);

    useEffect(() => {
      if (!hydrated) return;
      const timer = window.setTimeout(() => {
        try {
          window.localStorage.setItem(
            STORAGE_KEY,
            JSON.stringify({ schema, tables, engine, activeTable })
          );
        } catch {
          // Storage can be unavailable in private mode.
        }
      }, 350);
      return () => window.clearTimeout(timer);
    }, [activeTable, engine, hydrated, schema, tables]);

    // Keep the visual data grid in step with the DBML editor. Wait for a
    // balanced document so a half-typed table does not momentarily drop data.
    useEffect(() => {
      if (!hydrated) return;
      if (!schema.trim()) {
        setTables([]);
        return;
      }
      if (!isDbmlBalanced(schema)) return;

      const timer = window.setTimeout(() => {
        const parsed = parseDbml(schema);
        if (parsed.length) setTables((previous) => syncSqlTables(previous, parsed));
      }, 300);
      return () => window.clearTimeout(timer);
    }, [hydrated, schema]);

    useEffect(() => {
      if (tables.length && !tables.some((table) => table.name === activeTable)) {
        setActiveTable(tables[0].name);
      } else if (!tables.length && activeTable) {
        setActiveTable("");
      }
    }, [activeTable, tables]);

    useEffect(() => {
      onRunningChange?.(running);
    }, [onRunningChange, running]);

    useEffect(
      () => () => {
        abortRef.current?.abort();
        onRunningChange?.(false);
      },
      [onRunningChange]
    );

    const updateCell = (rowIndex: number, columnIndex: number, value: string) => {
      setTables((previous) =>
        previous.map((table) =>
          table.name !== activeTable
            ? table
            : {
                ...table,
                rows: table.rows.map((row, currentRow) =>
                  currentRow === rowIndex
                    ? row.map((cell, currentColumn) =>
                        currentColumn === columnIndex ? value : cell
                      )
                    : row
                ),
              }
        )
      );
    };

    const addRow = () => {
      if (!currentTable?.columns.length) return;
      setTables((previous) =>
        previous.map((table) =>
          table.name === currentTable.name
            ? { ...table, rows: [...table.rows, Array(table.columns.length).fill(null)] }
            : table
        )
      );
    };

    const deleteRow = (rowIndex: number) => {
      if (!currentTable) return;
      setTables((previous) =>
        previous.map((table) =>
          table.name === currentTable.name
            ? { ...table, rows: table.rows.filter((_, index) => index !== rowIndex) }
            : table
        )
      );
    };

    // Import one or more CSVs, one table each: infer every schema, then show
    // the rows in the data grid. Everything stays editable afterwards.
    const importCsvFiles = useCallback(
      async (fileList: File[]) => {
        if (!fileList.length) return;

        const files = fileList.filter(isCsvFile);
        if (!files.length) {
          toast(fileList.length === 1 ? "That is not a CSV file" : "Those are not CSV files", {
            description: "Drop .csv, .tsv or .txt files instead.",
            variant: "error",
          });
          return;
        }

        const accepted = files.filter((file) => file.size <= MAX_CSV_BYTES);
        const tooLarge = files.length - accepted.length;
        if (!accepted.length) {
          toast("Those CSVs are too large", {
            description: "Keep each file under 5 MB so the lab stays responsive.",
            variant: "error",
          });
          return;
        }

        const names = [
          ...tables.map((table) => table.name),
          ...parsedTables.map((table) => table.name),
        ];
        const importedTables: SqlTable[] = [];
        const dbmlParts: string[] = [];
        const failures: string[] = [];
        let skippedRows = 0;

        for (const file of accepted) {
          try {
            const imported = csvToSqlTable(await file.text(), file.name, names);
            if (!imported.ok) {
              failures.push(`${file.name}: ${imported.error}`);
              continue;
            }
            names.push(imported.table.name);
            importedTables.push(imported.table);
            dbmlParts.push(imported.dbml);
            skippedRows += imported.skippedRows;
          } catch {
            failures.push(`${file.name}: could not be read`);
          }
        }

        if (!importedTables.length) {
          toast("Could not import CSV", {
            description: failures[0] ?? "Check that each file has a header row and data.",
            variant: "error",
          });
          return;
        }

        setSchema((previous) => {
          const block = dbmlParts.join("\n\n");
          const trimmed = previous.trim();
          return trimmed ? `${trimmed}\n\n${block}\n` : `${block}\n`;
        });
        setTables((previous) => [
          ...previous.filter(
            (table) => !importedTables.some((imported) => imported.name === table.name)
          ),
          ...importedTables,
        ]);
        setActiveTable(importedTables[importedTables.length - 1].name);
        setBaselines((previous) => ({
          ...previous,
          ...Object.fromEntries(
            importedTables.map((table) => [table.name, sqlRowSignatures(table.rows)])
          ),
        }));

        const rows = importedTables.reduce((total, table) => total + table.rows.length, 0);
        const skipped = tooLarge + failures.length;
        const summary =
          importedTables.length === 1
            ? `Imported ${importedTables[0].name}`
            : `Imported ${importedTables.length} tables`;

        toast(skipped ? `${summary} (${skipped} skipped)` : summary, {
          description: [
            importedTables.length === 1
              ? `${rows} ${rows === 1 ? "row" : "rows"} · ${importedTables[0].columns.length} columns`
              : `${rows} ${rows === 1 ? "row" : "rows"} across ${importedTables.length} tables`,
            skippedRows ? `${skippedRows} extra rows skipped` : "schema added — edit anything",
            tooLarge ? `${tooLarge} over 5 MB` : "",
            ...failures.slice(0, 2),
            failures.length > 2 ? `${failures.length - 2} more failed` : "",
          ]
            .filter(Boolean)
            .join(" · "),
          variant: skipped ? "error" : "success",
        });
      },
      [parsedTables, tables]
    );

    const handleDragEnter = (event: DragEvent<HTMLElement>) => {
      if (!event.dataTransfer?.types.includes("Files")) return;
      event.preventDefault();
      dragDepthRef.current += 1;
      setDragActive(true);
    };

    const handleDragOver = (event: DragEvent<HTMLElement>) => {
      if (!event.dataTransfer?.types.includes("Files")) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
    };

    const handleDragLeave = () => {
      // Do not inspect `types` here: some browsers empty it by dragleave and a
      // skipped decrement would leave the overlay stuck on screen.
      dragDepthRef.current = Math.max(0, dragDepthRef.current - 1);
      if (dragDepthRef.current === 0) setDragActive(false);
    };

    const handleDrop = (event: DragEvent<HTMLElement>) => {
      const files = Array.from(event.dataTransfer?.files ?? []);
      if (!files.length) return;

      event.preventDefault();
      dragDepthRef.current = 0;
      setDragActive(false);

      void importCsvFiles(files);
    };

    /** Keep the run in the local history, newest first. */
    const remember = useCallback(
      (sql: string, ok: boolean, summary: string) => {
        setHistoryEntries((previous) => {
          const next = addSqlHistoryEntry(previous, { sql, engine, ok, summary });
          try {
            window.localStorage.setItem(SQL_HISTORY_STORAGE_KEY, JSON.stringify(next));
          } catch {
            // Storage can be unavailable in private mode.
          }
          return next;
        });
      },
      [engine]
    );

    const run = useCallback(async (overrideQuery?: string) => {
      if (runningRef.current) return;

      const sql = (overrideQuery ?? query).trim();

      if (!sql) {
        setRanOnce(true);
        setResult(null);
        setError("Write a query first.");
        setErrorStage(null);
        return;
      }

      if (schema.trim() && !isDbmlBalanced(schema)) {
        setRanOnce(true);
        setResult(null);
        setError("Close the open { } block in the schema before running.");
        setErrorStage("schema");
        return;
      }

      const parsed = schema.trim() ? parseDbml(schema) : [];
      if (schema.trim() && !parsed.length) {
        setRanOnce(true);
        setResult(null);
        setError("The schema has no valid Table blocks. Add one, or clear the schema.");
        setErrorStage("schema");
        return;
      }

      const runTables = parsed.length ? syncSqlTables(tables, parsed) : [];
      if (parsed.length) {
        setTables(runTables);
        if (runTables.length && !runTables.some((table) => table.name === activeTable)) {
          setActiveTable(runTables[0].name);
        }
      }

      // The grid rows are seeded with their keys before the query runs, so a
      // duplicate or empty key would fail the run before the query is reached.
      const violationsByTable = runTables
        .map((table) => ({ table, violations: findConstraintViolations(table) }))
        .filter((entry) => entry.violations.size > 0);

      if (violationsByTable.length && !forceRunRef.current) {
        const [firstOffender] = violationsByTable;
        const rows = [...firstOffender.violations.keys()]
          .map((rowIndex) => rowIndex + 1)
          .sort((a, b) => a - b);
        const detail =
          violationsByTable.length === 1
            ? `${firstOffender.table.name}: ${rows.length === 1 ? "row" : "rows"} ${rows.join(
                ", "
              )} ${rows.length === 1 ? "breaks" : "break"} a key`
            : `${violationsByTable.length} tables have rows that break a key (${violationsByTable
                .map((entry) => entry.table.name)
                .join(", ")})`;

        setActiveTable(firstOffender.table.name);
        setKeyWarning(`${detail} — fix them, or click Run again to run anyway`);
        forceRunRef.current = true;
        if (keyWarningTimer.current) window.clearTimeout(keyWarningTimer.current);
        keyWarningTimer.current = window.setTimeout(() => {
          forceRunRef.current = false;
          setKeyWarning(null);
          keyWarningTimer.current = null;
        }, 5000);
        return;
      }

      forceRunRef.current = false;
      setKeyWarning(null);

      runningRef.current = true;
      const runId = runIdRef.current + 1;
      runIdRef.current = runId;
      setRunning(true);
      setRanOnce(true);
      setResult(null);
      setError(null);
      setErrorStage(null);

      abortRef.current?.abort();
      const controller = new AbortController();
      abortRef.current = controller;

      // The grid was just handed to the engine, so it becomes the new baseline.
      const commitBaselines = () => {
        if (runTables.length) setBaselines(baselinesFrom(runTables));
      };

      try {
        // Postgres runs locally in the browser, so DDL and DML are allowed.
        // The database is rebuilt from the schema + data grid on every run.
        if (engine === "postgres-16") {
          const local = await runLocalSql(sql, runTables, parseDbmlRefs(schema));
          if (runIdRef.current !== runId) return;

          if (!local.ok) {
            setError(local.error);
            setErrorStage(local.stage);
            remember(sql, false, local.error);
            return;
          }

          setResult({ statements: local.statements, totalTimeInMs: local.totalTimeInMs });
          remember(sql, true, summarizeStatements(local.statements));
          commitBaselines();
          return;
        }

        const response = await fetch("/api/runSql", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            dbml: schema,
            dataSample: buildDataSample(runTables),
            query: sql,
            databaseType: engine,
          }),
          signal: controller.signal,
        });
        const payload = (await response.json().catch(() => null)) as
          | { rows?: unknown; rowCount?: unknown; totalTimeInMs?: unknown; error?: unknown; stage?: unknown }
          | null;

        if (runIdRef.current !== runId) return;

        if (!response.ok) {
          const message =
            typeof payload?.error === "string"
              ? payload.error
              : "The query could not be executed.";
          setError(message);
          setErrorStage(typeof payload?.stage === "string" ? payload.stage : null);
          remember(sql, false, message);
          return;
        }

        const rows = Array.isArray(payload?.rows)
          ? payload.rows.filter((row): row is unknown[] => Array.isArray(row))
          : [];
        const totalTimeInMs =
          typeof payload?.totalTimeInMs === "number" && Number.isFinite(payload.totalTimeInMs)
            ? payload.totalTimeInMs
            : null;
        const fields = (rows[0] ?? []).map((cell, index) =>
          cell === null || cell === undefined ? `column_${index + 1}` : String(cell)
        );

        const statements: SqlStatementResult[] = [
          {
            sql,
            command: sqlCommand(sql),
            fields,
            rows: fields.length ? rows.slice(1) : [],
            affectedRows: null,
            elapsedMs: totalTimeInMs ?? 0,
          },
        ];
        setResult({ statements, totalTimeInMs: totalTimeInMs ?? 0 });
        remember(sql, true, summarizeStatements(statements));
        commitBaselines();
      } catch (runError) {
        if (runError instanceof Error && runError.name === "AbortError") return;
        setError("Could not reach the SQL lab. Check your connection and try again.");
        setErrorStage("network");
        remember(sql, false, "network error");
      } finally {
        if (runIdRef.current === runId) {
          if (abortRef.current === controller) abortRef.current = null;
          runningRef.current = false;
          setRunning(false);
        }
      }
    }, [activeTable, engine, query, remember, schema, tables]);

    const reset = useCallback(() => {
      runIdRef.current += 1;
      abortRef.current?.abort();
      runningRef.current = false;
      setRunning(false);
      setSchema(DEFAULT_SQL_SCHEMA);
      setTables(cloneSqlTables(DEFAULT_SQL_TABLES));
      setBaselines(baselinesFrom(DEFAULT_SQL_TABLES));
      setEngine("postgres-16");
      setActiveTable(DEFAULT_SQL_ACTIVE_TABLE);
      setResult(null);
      setError(null);
      setErrorStage(null);
      setRanOnce(false);
      onQueryChange(DEFAULT_SQL_QUERY);
      try {
        window.localStorage.removeItem(STORAGE_KEY);
      } catch {
        // Storage can be unavailable in private mode.
      }
    }, [onQueryChange]);

    const downloadCsv = useCallback(() => {
      const sets = (result?.statements ?? []).filter((statement) => statement.fields.length > 0);
      const lastSet = sets[sets.length - 1];
      if (!lastSet) return;
      const blob = new Blob([sqlRowsToCsv([lastSet.fields, ...lastSet.rows])], {
        type: "text/csv;charset=utf-8;",
      });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement("a");
      anchor.href = url;
      anchor.download = `codevit-${engine}-query.csv`;
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 0);
    }, [engine, result]);

    useImperativeHandle(ref, () => ({ run: () => void run() }), [run]);

    const handleEngineChange = (value: string) => {
      if (!isSqlEngine(value)) return;
      runIdRef.current += 1;
      abortRef.current?.abort();
      runningRef.current = false;
      setRunning(false);
      setEngine(value);
      setResult(null);
      setError(null);
      setErrorStage(null);
      setRanOnce(false);
    };

    /* ── panel windows ─────────────────────────────────────────────────── */

    const setPanel = (id: PanelId, patch: Partial<PanelState>) =>
      setPanels((previous) => ({ ...previous, [id]: { ...previous[id], ...patch } }));

    const toggleMaximize = (id: PanelId) =>
      setPanels((previous) => ({
        ...previous,
        [id]: { ...previous[id], open: true, maximized: !previous[id].maximized },
      }));

    const resetPanelLayout = () => setPanels(defaultPanels());

    /**
     * Drag a panel by its title bar. The first press turns a docked panel into
     * a window at its current box, so nothing jumps under the pointer.
     */
    const beginDrag = (id: PanelId) => (event: ReactPointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      const target = event.target as HTMLElement | null;
      if (target?.closest("button, a, input, select, textarea")) return;

      const body = labBodyRef.current;
      const panel = (event.currentTarget as HTMLElement).closest<HTMLElement>("section[data-panel]");
      if (!body || !panel) return;
      event.preventDefault();

      const bodyRect = body.getBoundingClientRect();
      const panelRect = panel.getBoundingClientRect();
      const startRect: PanelRect = {
        x: panelRect.left - bodyRect.left,
        y: panelRect.top - bodyRect.top,
        w: panelRect.width,
        h: panelRect.height,
      };
      setPanel(id, { maximized: false, rect: startRect });

      const startX = event.clientX;
      const startY = event.clientY;
      const pointerId = event.pointerId;

      const onMove = (move: PointerEvent) => {
        if (move.pointerId !== pointerId) return;
        const maxX = Math.max(0, body.clientWidth - 160);
        const maxY = Math.max(0, body.clientHeight - 44);
        setPanels((previous) => ({
          ...previous,
          [id]: {
            ...previous[id],
            maximized: false,
            rect: {
              ...startRect,
              x: clamp(startRect.x + move.clientX - startX, -startRect.w + 160, maxX),
              y: clamp(startRect.y + move.clientY - startY, 0, maxY),
            },
          },
        }));
      };

      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    };

    /** Resize from the bottom-right grip (floating panels only). */
    const beginResize = (id: PanelId) => (event: ReactPointerEvent<HTMLElement>) => {
      if (event.button !== 0) return;
      const body = labBodyRef.current;
      const panel = (event.currentTarget as HTMLElement).closest<HTMLElement>("section[data-panel]");
      if (!body || !panel) return;
      event.preventDefault();
      event.stopPropagation();

      const bodyRect = body.getBoundingClientRect();
      const panelRect = panel.getBoundingClientRect();
      const startRect: PanelRect = {
        x: panelRect.left - bodyRect.left,
        y: panelRect.top - bodyRect.top,
        w: panelRect.width,
        h: panelRect.height,
      };
      const startX = event.clientX;
      const startY = event.clientY;
      const pointerId = event.pointerId;

      const onMove = (move: PointerEvent) => {
        if (move.pointerId !== pointerId) return;
        setPanels((previous) => ({
          ...previous,
          [id]: {
            ...previous[id],
            maximized: false,
            rect: {
              ...startRect,
              w: clamp(startRect.w + move.clientX - startX, MIN_PANEL_W, body.clientWidth - startRect.x),
              h: clamp(startRect.h + move.clientY - startY, MIN_PANEL_H, body.clientHeight - startRect.y),
            },
          },
        }));
      };

      const onUp = () => {
        window.removeEventListener("pointermove", onMove);
        window.removeEventListener("pointerup", onUp);
        window.removeEventListener("pointercancel", onUp);
      };

      window.addEventListener("pointermove", onMove);
      window.addEventListener("pointerup", onUp);
      window.addEventListener("pointercancel", onUp);
    };

    const windowStyle = (state: PanelState): CSSProperties | undefined => {
      if (!desktop || !state.open) return undefined;
      if (state.maximized) return { position: "absolute", inset: 8, zIndex: 40 };
      if (state.rect) {
        return {
          position: "absolute",
          left: state.rect.x,
          top: state.rect.y,
          width: state.rect.w,
          height: state.rect.h,
          zIndex: 30,
        };
      }
      return undefined;
    };

    // A layout saved on a desktop must not float over a phone that opens it.
    const isWindowed = (state: PanelState): boolean =>
      desktop && (Boolean(state.rect) || state.maximized);

    /* ── saved data ───────────────────────────────────────────────────── */

    const persistDatasets = (next: SavedSqlDataset[]): boolean => {
      try {
        window.localStorage.setItem(SQL_DATASETS_STORAGE_KEY, JSON.stringify(next));
        return true;
      } catch {
        // Quota or private mode: keep the list for this session.
        return false;
      }
    };

    const saveDataset = async (name: string) => {
      const entry = { name, schema, tables: cloneSqlTables(tables), engine };

      if (signedIn) {
        setSavingDataset(true);
        const saved = await postDataset(entry);
        setSavingDataset(false);
        if (!saved) {
          toast("Could not save to your account", {
            description: "Check your connection and try again.",
            variant: "error",
          });
          return;
        }
        setDatasets((previous) =>
          [
            saved,
            ...previous.filter(
              (item) => item.name.toLowerCase() !== saved.name.toLowerCase()
            ),
          ].slice(0, MAX_SAVED_DATASETS)
        );
        setSaveDataOpen(false);
        setDatasetsOpen(true);
        toast(`Saved “${saved.name}”`, {
          description: "Kept in your account — it follows you to any device.",
          variant: "success",
        });
        return;
      }

      const next = addSavedDataset(datasets, entry);
      setDatasets(next);
      setSaveDataOpen(false);
      setDatasetsOpen(true);
      const stored = persistDatasets(next);
      toast(stored ? `Saved “${next[0].name}”` : `Kept “${next[0].name}” for this session`, {
        description: stored
          ? "Stored in this browser — sign in to keep it with your account."
          : "Browser storage is full, so this copy lasts until the tab closes.",
        variant: stored ? "success" : "error",
      });
    };

    /** Replace the whole lab with a saved schema + rows. */
    const loadDataset = (dataset: SavedSqlDataset) => {
      runIdRef.current += 1;
      abortRef.current?.abort();
      runningRef.current = false;
      setRunning(false);
      setSchema(dataset.schema);
      setTables(cloneSqlTables(dataset.tables));
      setBaselines(baselinesFrom(dataset.tables));
      setEngine(dataset.engine);
      setActiveTable(dataset.tables[0]?.name ?? "");
      setResult(null);
      setError(null);
      setErrorStage(null);
      setRanOnce(false);
      setDatasetsOpen(false);
      toast(`Loaded “${dataset.name}”`, {
        description: `${datasetSummary(dataset)} — ready to query.`,
        variant: "success",
      });
    };

    const deleteDataset = async (dataset: SavedSqlDataset) => {
      if (signedIn) {
        const res = await fetch(`/api/sql-datasets?id=${encodeURIComponent(dataset.id)}`, {
          method: "DELETE",
        });
        if (!res.ok) {
          toast("Could not delete saved data", {
            description: "Check your connection and try again.",
            variant: "error",
          });
          return;
        }
      } else {
        persistDatasets(removeSavedDataset(datasets, dataset.id));
      }
      setDatasets((previous) => removeSavedDataset(previous, dataset.id));
      toast(`Deleted “${dataset.name}”`);
    };

    /* ── history ──────────────────────────────────────────────────────── */

    const clearHistory = () => {
      setHistoryEntries([]);
      try {
        window.localStorage.removeItem(SQL_HISTORY_STORAGE_KEY);
      } catch {
        // Storage can be unavailable in private mode.
      }
    };

    /** Drop one run the user no longer needs. */
    const deleteHistoryEntry = (id: string) => {
      setHistoryEntries((previous) => {
        const next = removeSqlHistoryEntry(previous, id);
        try {
          window.localStorage.setItem(SQL_HISTORY_STORAGE_KEY, JSON.stringify(next));
        } catch {
          // Storage can be unavailable in private mode.
        }
        return next;
      });
    };

    /** Put a past query back in the editor and run it on this engine. */
    const replayHistory = (entry: SqlHistoryEntry) => {
      onQueryChange(entry.sql);
      if (entry.engine !== engine) {
        handleEngineChange(entry.engine);
        return;
      }
      void run(entry.sql);
    };

    const closedPanels = PANEL_IDS.filter((id) => !panels[id].open);
    const anyWindowed = PANEL_IDS.some((id) => panels[id].open && isWindowed(panels[id]));
    const dockedCount = (ids: PanelId[]) =>
      ids.filter((id) => panels[id].open && !isWindowed(panels[id])).length;
    const leftDocked = dockedCount(["schema", "data"]);
    const rightDocked = dockedCount(["query", "result"]);

    const resultSets = (result?.statements ?? []).filter((statement) => statement.fields.length > 0);
    const statementCount = result?.statements.length ?? 0;
    const totalRows = resultSets.reduce((sum, statement) => sum + statement.rows.length, 0);
    const resultSummary = !result
      ? ""
      : resultSets.length
        ? `${totalRows} ${totalRows === 1 ? "row" : "rows"} returned`
        : `${statementCount} ${statementCount === 1 ? "statement" : "statements"} executed`;

    return (
      <div className="flex min-h-0 flex-1 flex-col overflow-hidden rounded-2xl border border-border bg-background shadow-[0_24px_70px_-55px_rgba(0,0,0,0.35)]">
        <div className="flex min-h-12 shrink-0 flex-wrap items-center justify-between gap-2 border-b border-border bg-card px-3 py-1.5">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="grid size-7 shrink-0 place-items-center rounded-lg bg-primary/10 text-primary">
              <Database className="size-4" />
            </span>
            <div className="min-w-0 leading-tight">
              <p className="truncate text-[12px] font-semibold tracking-tight">SQL Lab</p>
              <p className="mono-label !text-[8px]">DBML · sample data · live query</p>
            </div>
            <span className="hidden h-4 w-px bg-border sm:block" />
            <span className="mono-label hidden !text-[8px] text-muted-foreground sm:inline">
              {engine === "postgres-16" ? "local postgres" : "runsql engine"}
            </span>
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            {closedPanels.map((id) => (
              <button
                key={id}
                type="button"
                onClick={() => setPanel(id, { open: true })}
                title={`Reopen the ${PANEL_LABELS[id].toLowerCase()} panel`}
                className="flex h-7 items-center gap-1 rounded-md border border-dashed border-border px-1.5 text-[9.5px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <Plus className="size-3" /> {PANEL_LABELS[id]}
              </button>
            ))}
            {(anyWindowed || closedPanels.length > 0) && (
              <button
                type="button"
                onClick={resetPanelLayout}
                title="Dock every panel back into the grid"
                aria-label="Reset panel layout"
                className="grid size-8 place-items-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
              >
                <LayoutGrid className="size-3.5" />
              </button>
            )}
            <Select value={engine} onValueChange={handleEngineChange}>
              <SelectTrigger className="h-8 w-[172px] rounded-full border-border bg-background text-[11px]" aria-label="SQL engine">
                <SelectValue />
              </SelectTrigger>
              <SelectContent>
                {SQL_ENGINES.map((item) => (
                  <SelectItem key={item.value} value={item.value}>
                    {item.label}
                  </SelectItem>
                ))}
              </SelectContent>
            </Select>
            <button
              type="button"
              onClick={reset}
              title="Reset the demo schema, data and query"
              aria-label="Reset SQL demo"
              className="grid size-8 place-items-center rounded-full border border-border bg-background text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
            >
              <RotateCcw className="size-3.5" />
            </button>
          </div>
        </div>

        <div
          ref={labBodyRef}
          className="relative min-h-0 flex-1 overflow-auto p-2 sm:p-3 lg:overflow-hidden"
        >
          <div
            className={cn(
              "grid gap-2 lg:h-full",
              leftDocked > 0 && rightDocked > 0
                ? "lg:grid-cols-[minmax(0,0.92fr)_minmax(0,1.08fr)]"
                : "lg:grid-cols-1"
            )}
          >
            <div
              className="grid gap-2 lg:min-h-0"
              style={{
                gridTemplateRows: leftDocked
                  ? `repeat(${leftDocked}, minmax(0, 1fr))`
                  : undefined,
              }}
            >
              {/* ── 1 · schema ─────────────────────────────────────── */}
              <section
                data-panel="schema"
                style={windowStyle(panels.schema)}
                className={cn(
                  "relative flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-[0_1px_2px_rgba(0,0,0,0.04)]",
                  isWindowed(panels.schema)
                    ? "z-30 shadow-2xl shadow-black/25 ring-1 ring-black/5"
                    : "min-h-[300px] lg:min-h-0",
                  !panels.schema.open && "hidden"
                )}
              >
                <PanelHeader
                  number={1}
                  title="Define schema"
                  badge="DBML"
                  maximized={panels.schema.maximized}
                  onPointerDown={desktop ? beginDrag("schema") : undefined}
                  onToggleMaximize={desktop ? () => toggleMaximize("schema") : undefined}
                  onClose={() => setPanel("schema", { open: false })}
                  aside={
                    <span className="mono-label !text-[8px] text-muted-foreground">
                      {parsedTables.length} tables
                    </span>
                  }
                />
                <div className="relative min-h-0 flex-1 bg-[#fbfaf7] dark:bg-[#0b0c0f]">
                  <AceEditor
                    language="sql"
                    theme={editorTheme}
                    defaultCode=""
                    scode={schema}
                    onValueChange={setSchema}
                    onRun={() => void run()}
                    height="100%"
                    fontSize={12.5}
                  />
                </div>
                <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-t border-border bg-card px-3">
                  <span className="mono-label !text-[8px] text-muted-foreground">
                    {balanced ? "edits sync to data" : "close the open block"}
                  </span>
                  <span
                    className={cn(
                      "mono-label !text-[8px]",
                      parsedTables.length ? "text-emerald-600 dark:text-emerald-400" : "text-amber-600 dark:text-amber-400"
                    )}
                  >
                    {parsedTables.length ? "parsed" : "needs a table"}
                  </span>
                </div>
                {desktop && panels.schema.rect && !panels.schema.maximized && (
                  <span
                    onPointerDown={beginResize("schema")}
                    title="Drag to resize"
                    className="absolute bottom-0 right-0 z-10 size-4 cursor-nwse-resize touch-none"
                  />
                )}
              </section>

              {/* ── 2 · data ───────────────────────────────────────── */}
              <section
                onDragEnter={handleDragEnter}
                onDragOver={handleDragOver}
                onDragLeave={handleDragLeave}
                onDrop={handleDrop}
                data-panel="data"
                style={windowStyle(panels.data)}
                className={cn(
                  "relative flex flex-col overflow-hidden rounded-xl border bg-card shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-colors",
                  dragActive ? "border-primary ring-1 ring-inset ring-primary/35" : "border-border",
                  isWindowed(panels.data)
                    ? "z-30 shadow-2xl shadow-black/25 ring-1 ring-black/5"
                    : "min-h-[320px] lg:min-h-0",
                  !panels.data.open && "hidden"
                )}
              >
                {dragActive && (
                  <div className="pointer-events-none absolute inset-0 z-20 grid place-items-center bg-background/85 backdrop-blur-[1px]">
                    <div className="text-center">
                      <span className="mx-auto grid size-10 place-items-center rounded-xl bg-primary/10 text-primary">
                        <Upload className="size-4" />
                      </span>
                      <p className="mt-3 text-[12.5px] font-medium text-foreground">
                        Drop CSV files to import
                      </p>
                      <p className="mt-1 text-[11.5px] text-muted-foreground">
                        Each header row becomes a table.
                      </p>
                    </div>
                  </div>
                )}
                <PanelHeader
                  number={2}
                  title="Define data"
                  maximized={panels.data.maximized}
                  onPointerDown={desktop ? beginDrag("data") : undefined}
                  onToggleMaximize={desktop ? () => toggleMaximize("data") : undefined}
                  onClose={() => setPanel("data", { open: false })}
                  aside={
                    <div className="flex items-center gap-1.5">
                      <span className="mono-label hidden !text-[8px] text-muted-foreground sm:inline">
                        {currentTable
                          ? `${currentTable.rows.length} rows · ${currentTable.columns.length} cols`
                          : "no tables"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setSaveDataOpen(true)}
                        disabled={!tables.length}
                        title="Name and save this schema and data, so it survives a reset"
                        className="flex h-6 items-center gap-1 rounded-md border border-border bg-background px-1.5 text-[9.5px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Save className="size-3" /> Save
                      </button>
                      <button
                        type="button"
                        onClick={() => setDatasetsOpen((open) => !open)}
                        aria-expanded={datasetsOpen}
                        title="Load data you saved earlier, without importing the file again"
                        className={cn(
                          "flex h-6 items-center gap-1 rounded-md border px-1.5 text-[9.5px] transition-colors",
                          datasetsOpen
                            ? "border-primary/40 bg-secondary text-foreground"
                            : "border-border bg-background text-muted-foreground hover:bg-secondary hover:text-foreground"
                        )}
                      >
                        <FolderOpen className="size-3" /> Saved {datasets.length}
                      </button>
                      <button
                        type="button"
                        onClick={() => csvInputRef.current?.click()}
                        title="Import CSV files as new tables, or drag them onto this panel"
                        className="flex h-6 items-center gap-1 rounded-md border border-border bg-background px-1.5 text-[9.5px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                      >
                        <Upload className="size-3" /> CSV
                      </button>
                    </div>
                  }
                />
                <input
                  ref={csvInputRef}
                  type="file"
                  accept=".csv,text/csv,text/plain"
                  multiple
                  className="hidden"
                  onChange={(event) => {
                    const files = Array.from(event.target.files ?? []);
                    event.target.value = "";
                    void importCsvFiles(files);
                  }}
                />
                {datasetsOpen && (
                  <div className="max-h-[190px] shrink-0 overflow-auto border-b border-border bg-card">
                    <div className="flex items-center justify-between gap-2 px-3 py-1.5">
                      <span className="mono-label !text-[8px] text-muted-foreground">
                        saved data · {signedIn ? "in your account" : "stays after reset"}
                      </span>
                      <button
                        type="button"
                        onClick={() => setDatasetsOpen(false)}
                        className="mono-label !text-[8px] text-muted-foreground/70 transition-colors hover:text-foreground"
                      >
                        close
                      </button>
                    </div>
                    {datasets.length === 0 ? (
                      <p className="px-3 pb-3 text-[10.5px] text-muted-foreground">
                        {tables.length
                          ? "Click Save to keep these tables, then load them back any time — no need to import the CSV again."
                          : "Import a CSV, then click Save to keep it here for later."}
                      </p>
                    ) : (
                      datasets.map((dataset) => (
                        <div
                          key={dataset.id}
                          className="flex items-center gap-1 border-t border-border/50 pr-1.5"
                        >
                          <button
                            type="button"
                            onClick={() => loadDataset(dataset)}
                            title={`Load “${dataset.name}” into the lab`}
                            className="flex min-w-0 flex-1 items-center gap-2 px-2.5 py-1.5 text-left transition-colors hover:bg-secondary/50"
                          >
                            <Database className="size-3 shrink-0 text-muted-foreground" />
                            <span className="min-w-0 flex-1">
                              <span className="block truncate text-[10.5px] text-foreground/85">
                                {dataset.name}
                              </span>
                              <span className="mono-label block truncate !text-[8px] text-muted-foreground">
                                {datasetSummary(dataset)} · {formatHistoryTime(dataset.savedAt)} ·{" "}
                                {engineLabel(dataset.engine)}
                              </span>
                            </span>
                          </button>
                          <button
                            type="button"
                            onClick={() => deleteDataset(dataset)}
                            title="Delete this saved data"
                            aria-label={`Delete saved data ${dataset.name}`}
                            className="grid size-6 shrink-0 place-items-center rounded text-muted-foreground/60 transition-colors hover:bg-destructive/10 hover:text-destructive"
                          >
                            <Trash2 className="size-3" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                )}

                <div className="flex min-h-0 flex-1 flex-col">
                  <div className="flex shrink-0 items-center gap-1 overflow-x-auto border-b border-border px-2 py-1.5 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
                    {tables.length ? (
                      tables.map((table) => (
                        <button
                          key={table.name}
                          type="button"
                          onClick={() => setActiveTable(table.name)}
                          aria-pressed={table.name === activeTable}
                          className={cn(
                            "flex shrink-0 items-center gap-1.5 rounded-md px-2 py-1 text-[10.5px] font-medium transition-colors",
                            table.name === activeTable
                              ? "bg-secondary text-foreground"
                              : "text-muted-foreground hover:bg-secondary/60 hover:text-foreground"
                          )}
                        >
                          {tableLabel(table.name)}
                          <span className="font-mono text-[8.5px] opacity-55">
                            {table.rows.length}
                          </span>
                        </button>
                      ))
                    ) : (
                      <span className="mono-label !text-[8px] text-muted-foreground">
                        Add a Table block
                      </span>
                    )}
                  </div>

                  <div className="min-h-0 flex-1 overflow-auto">
                    {!currentTable ? (
                      <EmptyPanel
                        icon={<Table2 className="size-4" />}
                        title="No tables yet"
                        body="Add a Table block in the schema editor, or import a CSV with the button above (or drag one in) — its columns and rows will appear here."
                      />
                    ) : !currentTable.columns.length ? (
                      <EmptyPanel
                        icon={<Table2 className="size-4" />}
                        title="No columns yet"
                        body="Give this table at least one column in the schema editor."
                      />
                    ) : (
                      <table className="w-full min-w-max border-collapse text-left text-[11.5px]">
                        <thead className="sticky top-0 z-10 bg-secondary/90 backdrop-blur">
                          <tr className="border-b border-border">
                            <th className="w-9 px-2 py-1.5 text-left font-mono text-[8.5px] font-normal text-muted-foreground">
                              #
                            </th>
                            {currentTable.columns.map((column) => {
                              const primaryKey = currentTable.primaryKey ?? [];
                              const isPrimary = primaryKey.includes(column.name);
                              const uniqueKeys = (currentTable.uniqueKeys ?? []).filter((key) =>
                                key.includes(column.name)
                              );
                              const primaryTitle =
                                primaryKey.length > 1
                                  ? `Primary key (${primaryKey.join(", ")})`
                                  : "Primary key";
                              const uniqueTitle = uniqueKeys.length
                                ? `Unique (${uniqueKeys.map((key) => key.join(", ")).join("), (")})`
                                : "";

                              return (
                                <th
                                  key={column.name}
                                  className="min-w-[112px] border-l border-border/60 px-2 py-1.5 font-medium"
                                >
                                  <span className="flex min-w-0 items-center gap-1">
                                    <span className="truncate text-[10.5px] text-foreground">
                                      {column.name}
                                    </span>
                                    {isPrimary && (
                                      <span
                                        title={primaryTitle}
                                        className="shrink-0 rounded bg-primary/10 px-1 py-px font-mono text-[7.5px] font-semibold uppercase leading-[1.4] tracking-wide text-primary"
                                      >
                                        PK
                                      </span>
                                    )}
                                    {uniqueKeys.length > 0 && (
                                      <span
                                        title={uniqueTitle}
                                        className="shrink-0 rounded bg-secondary px-1 py-px font-mono text-[7.5px] font-semibold uppercase leading-[1.4] tracking-wide text-muted-foreground"
                                      >
                                        UQ
                                      </span>
                                    )}
                                  </span>
                                  <span className="mt-0.5 block truncate font-mono text-[8px] font-normal uppercase tracking-wide text-muted-foreground/75">
                                    {column.type}
                                  </span>
                                </th>
                              );
                            })}
                            <th className="w-8 border-l border-border/60" />
                          </tr>
                        </thead>
                        <tbody>
                          {currentTable.rows.map((row, rowIndex) => {
                            const issues = constraintViolations.get(rowIndex) ?? [];
                            const rowIssueText = issues
                              .map((violation) => violation.message)
                              .join("\n");
                            const change = rowDiff?.changes[rowIndex] ?? "same";
                            const changeText =
                              change === "added"
                                ? "New row — inserted on the next run"
                                : change === "edited"
                                  ? "Edited row — sent on the next run"
                                  : "";
                            const rowHintText = [rowIssueText, changeText]
                              .filter(Boolean)
                              .join("\n");
                            const rowLabel = [
                              issues.length > 0
                                ? `Row ${rowIndex + 1} breaks a key: ${issues
                                    .map((violation) => violation.message)
                                    .join("; ")}`
                                : "",
                              change === "same"
                                ? ""
                                : `Row ${rowIndex + 1} is ${change === "added" ? "new" : "edited"}`,
                            ]
                              .filter(Boolean)
                              .join(". ");

                            return (
                              <tr
                                key={`${currentTable.name}-${rowIndex}`}
                                className={cn(
                                  "group border-b border-border/60 last:border-0 hover:bg-secondary/30",
                                  issues.length > 0 &&
                                    "bg-destructive/[0.045] shadow-[inset_2px_0_0_var(--destructive)]"
                                )}
                              >
                                <td
                                  title={rowHintText || undefined}
                                  aria-label={rowLabel || undefined}
                                  className={cn(
                                    "px-2 py-0 font-mono text-[9px] text-muted-foreground/60",
                                    issues.length > 0 && "font-semibold text-destructive"
                                  )}
                                >
                                  <span className="flex items-center gap-1.5">
                                    <span
                                      aria-hidden
                                      className={cn(
                                        "size-1 shrink-0 rounded-full",
                                        change === "added" && "bg-emerald-500",
                                        change === "edited" && "bg-amber-500",
                                        change === "same" && "bg-transparent"
                                      )}
                                    />
                                    {rowIndex + 1}
                                  </span>
                                </td>
                                {currentTable.columns.map((column, columnIndex) => {
                                  const cellIssues = issues.filter((violation) =>
                                    violation.columnIndexes.includes(columnIndex)
                                  );
                                  const cellIssueText = cellIssues
                                    .map((violation) => violation.message)
                                    .join("\n");

                                  return (
                                    <td
                                      key={column.name}
                                      title={cellIssueText || undefined}
                                      className={cn(
                                        "border-l border-border/40 p-0",
                                        cellIssues.length > 0 &&
                                          "bg-destructive/[0.09] ring-1 ring-inset ring-destructive/30"
                                      )}
                                    >
                                      <input
                                        aria-label={`${currentTable.name} row ${rowIndex + 1} ${column.name}`}
                                        aria-invalid={cellIssues.length > 0 || undefined}
                                        value={
                                          row[columnIndex] === null ||
                                          row[columnIndex] === undefined
                                            ? ""
                                            : String(row[columnIndex])
                                        }
                                        onChange={(event) =>
                                          updateCell(rowIndex, columnIndex, event.target.value)
                                        }
                                        placeholder="NULL"
                                        className={cn(
                                          "h-8 w-full min-w-[108px] bg-transparent px-2 font-mono text-[11px] text-foreground outline-none placeholder:text-muted-foreground/35 focus:bg-background focus:ring-1 focus:ring-inset focus:ring-primary/60",
                                          isNumericType(column.type) && "text-right"
                                        )}
                                      />
                                    </td>
                                  );
                                })}
                                <td className="border-l border-border/40 p-0 text-center">
                                  <button
                                    type="button"
                                    onClick={() => deleteRow(rowIndex)}
                                    title="Delete row"
                                    aria-label={`Delete row ${rowIndex + 1}`}
                                    className="mx-auto grid size-6 place-items-center rounded text-muted-foreground/40 opacity-60 transition hover:bg-destructive/10 hover:text-destructive focus:opacity-100 sm:opacity-0 sm:group-hover:opacity-100"
                                  >
                                    <Trash2 className="size-3" />
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                          {!currentTable.rows.length && (
                            <tr>
                              <td
                                colSpan={currentTable.columns.length + 2}
                                className="px-3 py-8 text-center text-[11px] text-muted-foreground"
                              >
                                No rows yet. Add a row below.
                              </td>
                            </tr>
                          )}
                        </tbody>
                      </table>
                    )}
                  </div>

                  {currentTable && currentTable.columns.length > 0 && (
                    <div className="flex h-9 shrink-0 items-center justify-between border-t border-border px-2">
                      <button
                        type="button"
                        onClick={addRow}
                        className="flex h-7 items-center gap-1.5 rounded-md px-2 text-[10.5px] font-medium text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                      >
                        <Plus className="size-3" /> New row
                        <kbd className="ml-1 hidden rounded border border-border bg-background px-1 py-px font-sans text-[8px] text-muted-foreground sm:inline">
                          blank → NULL
                        </kbd>
                      </button>
                      <div className="flex min-w-0 items-center gap-2">
                        {constraintViolations.size > 0 && (
                          <span
                            title={[
                              ...new Set(
                                [...constraintViolations.values()]
                                  .flat()
                                  .map((violation) => violation.message)
                              ),
                            ].join("\n")}
                            className="flex items-center gap-1 text-[9.5px] font-medium text-destructive"
                          >
                            <AlertCircle className="size-3" />
                            {constraintViolations.size}{" "}
                            {constraintViolations.size === 1 ? "row breaks a key" : "rows break a key"}
                          </span>
                        )}
                        {rowDiff ? (
                          <span
                            title={[
                              `${rowDiff.added} added`,
                              `${rowDiff.edited} edited`,
                              `${rowDiff.deleted} deleted`,
                              "since the data was loaded — sent on the next run",
                            ].join(" · ")}
                            className="flex min-w-0 items-center gap-1.5 truncate font-mono text-[9px] tabular-nums"
                          >
                            {rowDiff.added > 0 && (
                              <span className="shrink-0 text-emerald-600 dark:text-emerald-400">
                                +{rowDiff.added} added
                              </span>
                            )}
                            {rowDiff.edited > 0 && (
                              <span className="shrink-0 text-amber-600 dark:text-amber-400">
                                ~{rowDiff.edited} edited
                              </span>
                            )}
                            {rowDiff.deleted > 0 && (
                              <span className="shrink-0 text-muted-foreground">
                                −{rowDiff.deleted} deleted
                              </span>
                            )}
                          </span>
                        ) : (
                          <span className="mono-label !text-[8px] text-muted-foreground/70">
                            cell edits save locally
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                </div>
                {desktop && panels.data.rect && !panels.data.maximized && (
                  <span
                    onPointerDown={beginResize("data")}
                    title="Drag to resize"
                    className="absolute bottom-0 right-0 z-10 size-4 cursor-nwse-resize touch-none"
                  />
                )}
              </section>
            </div>

            <div
              className="grid gap-2 lg:min-h-0"
              style={{
                gridTemplateRows: rightDocked
                  ? `repeat(${rightDocked}, minmax(0, 1fr))`
                  : undefined,
              }}
            >
              {/* ── 3 · query ──────────────────────────────────────── */}
              <section
                data-panel="query"
                style={windowStyle(panels.query)}
                className={cn(
                  "relative flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-[0_1px_2px_rgba(0,0,0,0.04)]",
                  isWindowed(panels.query)
                    ? "z-30 shadow-2xl shadow-black/25 ring-1 ring-black/5"
                    : "min-h-[300px] lg:min-h-0",
                  !panels.query.open && "hidden"
                )}
              >
                <PanelHeader
                  number={3}
                  title="Write query"
                  badge="SQL"
                  maximized={panels.query.maximized}
                  onPointerDown={desktop ? beginDrag("query") : undefined}
                  onToggleMaximize={desktop ? () => toggleMaximize("query") : undefined}
                  onClose={() => setPanel("query", { open: false })}
                  aside={
                    <span className="mono-label !text-[8px] text-muted-foreground">
                      Ctrl + Enter
                    </span>
                  }
                />
                <div className="shrink-0 border-b border-border bg-card">
                  <div className="flex h-8 items-center justify-between gap-2 px-3">
                    <button
                      type="button"
                      onClick={() => setHistoryOpen((open) => !open)}
                      aria-expanded={historyOpen}
                      className="flex min-w-0 items-center gap-1.5 text-[10.5px] font-medium text-muted-foreground transition-colors hover:text-foreground"
                    >
                      <History className="size-3" />
                      History
                      <span className="rounded bg-secondary px-1 font-mono text-[8.5px] tabular-nums text-muted-foreground">
                        {historyEntries.length}
                      </span>
                      <ChevronDown
                        className={cn(
                          "size-3 transition-transform",
                          historyOpen && "rotate-180"
                        )}
                      />
                    </button>
                    {historyEntries.length > 0 && (
                      <button
                        type="button"
                        onClick={clearHistory}
                        className="mono-label !text-[8px] text-muted-foreground/70 transition-colors hover:text-destructive"
                      >
                        clear
                      </button>
                    )}
                  </div>
                  {historyOpen && (
                    <div className="max-h-[190px] overflow-auto border-t border-border">
                      {historyEntries.length === 0 ? (
                        <p className="px-3 py-3 text-[10.5px] text-muted-foreground">
                          Run a query and it lands here — click one to load it, or press play to
                          run it again.
                        </p>
                      ) : (
                        historyEntries.map((entry) => (
                          <div
                            key={entry.id}
                            className="flex items-center gap-1 border-b border-border/50 pr-1.5 last:border-0"
                          >
                            <button
                              type="button"
                              onClick={() => onQueryChange(entry.sql)}
                              title="Load this query into the editor"
                              className="flex min-w-0 flex-1 items-center gap-2 px-2.5 py-1.5 text-left transition-colors hover:bg-secondary/50"
                            >
                              <span
                                aria-hidden
                                className={cn(
                                  "size-1.5 shrink-0 rounded-full",
                                  entry.ok ? "bg-emerald-500" : "bg-destructive"
                                )}
                              />
                              <span className="min-w-0 flex-1">
                                <span className="block truncate font-mono text-[10px] text-foreground/85">
                                  {historyPreview(entry.sql)}
                                </span>
                                <span className="mono-label block truncate !text-[8px] text-muted-foreground">
                                  {formatHistoryTime(entry.at)} · {engineLabel(entry.engine)} ·{" "}
                                  {entry.summary}
                                </span>
                              </span>
                            </button>
                            <button
                              type="button"
                              onClick={() => deleteHistoryEntry(entry.id)}
                              title="Delete this history entry"
                              aria-label={`Delete the history entry ${historyPreview(entry.sql, 40)}`}
                              className="grid size-6 shrink-0 place-items-center rounded text-muted-foreground/60 transition-colors hover:bg-destructive/10 hover:text-destructive"
                            >
                              <Trash2 className="size-3" />
                            </button>
                            <button
                              type="button"
                              onClick={() => replayHistory(entry)}

                              title={
                                entry.engine === engine
                                  ? "Run this query again"
                                  : "Load this query and switch engine"
                              }
                              aria-label={`Run the history entry ${historyPreview(entry.sql, 40)}`}
                              className="grid size-6 shrink-0 place-items-center rounded text-muted-foreground/60 transition-colors hover:bg-secondary hover:text-foreground"
                            >
                              <Play className="size-3" />
                            </button>
                          </div>
                        ))
                      )}
                    </div>
                  )}
                </div>
                <div className="relative min-h-0 flex-1 bg-[#fbfaf7] dark:bg-[#0b0c0f]">
                  <AceEditor
                    language="sql"
                    theme={editorTheme}
                    defaultCode=""
                    scode={query}
                    onValueChange={onQueryChange}
                    onRun={() => void run()}
                    height="100%"
                    fontSize={12.5}
                  />
                </div>
                <div className="flex min-h-11 shrink-0 items-center justify-between gap-2 border-t border-border bg-card px-2.5 py-1.5">
                  <div className="flex min-w-0 items-center gap-2">
                    <Button
                      type="button"
                      size="sm"
                      onClick={() => void run()}
                      disabled={running}
                      className="h-8 shrink-0 gap-1.5 px-3"
                    >
                      {running ? (
                        <Loader2 className="size-3.5 animate-spin" />
                      ) : (
                        <Play className="size-3.5" />
                      )}
                      {running ? "Running" : "Run query"}
                    </Button>
                    <span
                      className={cn(
                        "truncate text-[10.5px]",
                        keyWarning
                          ? "text-destructive"
                          : error
                            ? "text-destructive"
                            : result
                              ? "text-emerald-600 dark:text-emerald-400"
                              : "text-muted-foreground"
                      )}
                      title={keyWarning ?? undefined}
                    >
                      {keyWarning
                        ? keyWarning
                        : running
                          ? "Executing against the SQL engine…"
                          : error
                            ? "Query failed"
                            : result
                              ? resultSummary
                              : "Ready when you are"}
                    </span>
                  </div>
                  <span className="mono-label hidden shrink-0 !text-[8px] text-muted-foreground sm:inline">
                    {engineLabel(engine)} · {engine === "postgres-16" ? "ddl + dml" : "read-only"}
                  </span>
                </div>
                {desktop && panels.query.rect && !panels.query.maximized && (
                  <span
                    onPointerDown={beginResize("query")}
                    title="Drag to resize"
                    className="absolute bottom-0 right-0 z-10 size-4 cursor-nwse-resize touch-none"
                  />
                )}
              </section>

              {/* ── 4 · result ─────────────────────────────────────── */}
              <section
                data-panel="result"
                style={windowStyle(panels.result)}
                className={cn(
                  "relative flex flex-col overflow-hidden rounded-xl border border-border bg-card shadow-[0_1px_2px_rgba(0,0,0,0.04)]",
                  isWindowed(panels.result)
                    ? "z-30 shadow-2xl shadow-black/25 ring-1 ring-black/5"
                    : "min-h-[320px] lg:min-h-0",
                  !panels.result.open && "hidden"
                )}
              >
                <PanelHeader
                  number={4}
                  title="Query result"
                  maximized={panels.result.maximized}
                  onPointerDown={desktop ? beginDrag("result") : undefined}
                  onToggleMaximize={desktop ? () => toggleMaximize("result") : undefined}
                  onClose={() => setPanel("result", { open: false })}
                  aside={
                    <div className="flex items-center gap-1.5">
                      {result && (
                        <span className="mono-label !text-[8px] text-muted-foreground">
                          {resultSets.length ? `${totalRows} rows` : `${statementCount} stmt`}
                        </span>
                      )}
                      <button
                        type="button"
                        onClick={downloadCsv}
                        disabled={!resultSets.length}
                        className="flex h-6 items-center gap-1 rounded-md border border-border bg-background px-1.5 text-[9.5px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Download className="size-3" /> CSV
                      </button>
                    </div>
                  }
                />
                <div className="min-h-0 flex-1 overflow-auto">
                  {running ? (
                    <div className="grid h-full min-h-[180px] place-items-center p-5">
                      <div className="text-center">
                        <Loader2 className="mx-auto size-5 animate-spin text-primary" />
                        <p className="mt-3 text-[12px] font-medium">Running query…</p>
                        <p className="mono-label mt-1 !text-[8px] text-muted-foreground">
                          {engineLabel(engine)}
                        </p>
                      </div>
                    </div>
                  ) : error ? (
                    <div className="flex h-full min-h-[180px] items-start gap-3 p-4">
                      <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-destructive/10 text-destructive">
                        <AlertCircle className="size-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="text-[12px] font-semibold">Query failed</p>
                        <p className="mt-1 break-words font-mono text-[10.5px] leading-relaxed text-muted-foreground">
                          {error}
                        </p>
                        {errorStage && (
                          <p className="mono-label mt-2 !text-[8px] text-muted-foreground/70">
                            stage · {errorStage}
                          </p>
                        )}
                      </div>
                    </div>
                  ) : result ? (
                    statementCount ? (
                      <div className="divide-y divide-border">
                        {result.statements.map((statement, index) => (
                          <StatementBlock
                            key={`statement-${index}`}
                            statement={statement}
                            index={index}
                            showHeader={statementCount > 1}
                          />
                        ))}
                      </div>
                    ) : (
                      <EmptyPanel
                        icon={<Table2 className="size-4" />}
                        title="Nothing to run"
                        body="Write a statement in the query editor and run it again."
                      />
                    )
                  ) : ranOnce ? (
                    <EmptyPanel
                      icon={<Table2 className="size-4" />}
                      title="No result yet"
                      body="Run the query to see rows here."
                    />
                  ) : (
                    <EmptyPanel
                      icon={<Table2 className="size-4" />}
                      title="Your rows will appear here"
                      body="Edit the schema and sample data, then run the query on the left."
                    />
                  )}
                </div>
                <div className="flex h-8 shrink-0 items-center justify-between border-t border-border bg-card px-3">
                  <span className="mono-label !text-[8px] text-muted-foreground">
                    {result
                      ? resultSummary
                      : running
                        ? "executing"
                        : "query result"}
                  </span>
                  <span className="mono-label !text-[8px] text-muted-foreground/70">
                    {result
                      ? `${result.totalTimeInMs.toFixed(2)} ms`
                      : running
                        ? engineLabel(engine)
                        : engine === "postgres-16"
                          ? "local postgres · resets each run"
                          : "read-only sandbox"}
                  </span>
                </div>
                {desktop && panels.result.rect && !panels.result.maximized && (
                  <span
                    onPointerDown={beginResize("result")}
                    title="Drag to resize"
                    className="absolute bottom-0 right-0 z-10 size-4 cursor-nwse-resize touch-none"
                  />
                )}
              </section>
            </div>
          </div>
        </div>

        <SnippetNameDialog
          open={saveDataOpen}
          heading="Save this data"
          description="Keep the schema and rows under a name, so a reset or a new visit does not mean importing the file again."
          hint={
            signedIn
              ? "Saved to your account — available on any device you sign in on."
              : "Stored in this browser. Sign in to keep it with your account."
          }
          initialName={currentTable ? `${tableLabel(currentTable.name)} data` : "My data"}
          confirmLabel="Save data"
          busy={savingDataset}
          onCancel={() => {
            if (!savingDataset) setSaveDataOpen(false);
          }}
          onConfirm={saveDataset}
        />
      </div>
    );
  }
);

SqlWorkspace.displayName = "SqlWorkspace";
