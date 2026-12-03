import type { SectionSeed } from "./course-types";

/**
 * Machine-coding practice for the React track: the "build this in 25 minutes"
 * round of a frontend interview. Every lesson is one screen-sized task with a
 * starter file, progressive hints and a worked answer that runs in the
 * playground — build it first, then compare.
 */
export const REACT_PRACTICE: SectionSeed = {
  id: "react-practice",
  title: "Machine coding practice",
  lessons: [
    {
      id: "react-practice-todos",
      title: "Practice: a todo app that survives a refresh",
      minutes: 25,
      md: `# Build a todo app

This is the most common React screen in a machine-coding round, because it hits add / toggle / delete / filter / persist in twenty lines of state.

**What the interviewer is watching**

- Can you add, toggle and delete items without mutating state arrays?
- Do ids stay stable when the filter changes (keys, not indices)?
- Is \`localStorage\` read once on mount and written only when the list changes?
- Do empty and whitespace-only submissions get ignored?

**The prompt:** add a todo with the button or Enter, toggle it with a checkbox, delete it, switch between All / Active / Completed with a live count of what's left, clear the finished ones, and keep the list after a refresh.

**How to spend the time:** 3 minutes planning the state shape, 12 minutes on the happy path, 5 minutes on the filter and counts, 5 minutes on storage and edge cases.`,
      exercise: {
        type: "build",
        language: "react",
        prompt:
          "Build the todo app. Everything lives in one component; no server, no libraries beyond React.",
        requirements: [
          "Add a todo from the input with Enter or the Add button; ignore empty or whitespace-only text.",
          "Toggle done with a checkbox and delete a single todo.",
          "All / Active / Completed filters, plus a live count of items still left.",
          "Clear all completed in one click.",
          "Persist to localStorage and read it back on mount; never mutate the array.",
        ],
        starterCode: `import { useState } from "react";

export default function App() {
  // one list of { id, text, done }, one input draft, one active filter
  const [todos, setTodos] = useState([]);
  const [draft, setDraft] = useState("");
  const [filter, setFilter] = useState("all");

  // TODO: load from localStorage once (lazy useState), save on every change
  // TODO: add / toggle / delete / clear completed
  // TODO: derive the visible list and the remaining count during render

  return (
    <div style={{ display: "grid", gap: 12, width: "100%", maxWidth: 420 }}>
      <h1 style={{ fontSize: 20 }}>Todos</h1>
      <form onSubmit={(e) => e.preventDefault()} style={{ display: "flex", gap: 8 }}>
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="What needs doing?"
          style={{ flex: 1 }}
        />
        <button type="submit">Add</button>
      </form>
      <p style={{ fontSize: 12, opacity: 0.7 }}>Nothing here yet.</p>
    </div>
  );
}`,
        hints: [
          "Keep the filter as state, but compute the visible list during render: `todos.filter(...)` in the JSX, never in an effect. Store only the raw list.",
          "Read storage lazily (`useState(() => JSON.parse(...))` wrapped in try/catch) and write it in a `useEffect` that depends on `todos`. The try/catch matters: the preview iframe may block storage.",
          "For ids, `Date.now()` plus a counter is enough here — a duplicate id is a React key bug, and `crypto.randomUUID` is not available in every sandbox.",
        ],
        solution: `import { useEffect, useState } from "react";

const KEY = "codevit-todos";
const FILTERS = ["all", "active", "completed"];

function loadTodos() {
  try {
    const raw = localStorage.getItem(KEY);
    return raw ? JSON.parse(raw) : [];
  } catch {
    return [];
  }
}

export default function App() {
  // lazy initialiser: read storage once, not on every render
  const [todos, setTodos] = useState(loadTodos);
  const [draft, setDraft] = useState("");
  const [filter, setFilter] = useState("all");

  useEffect(() => {
    try {
      localStorage.setItem(KEY, JSON.stringify(todos));
    } catch {
      // storage blocked: the app still works for this session
    }
  }, [todos]);

  const add = () => {
    const text = draft.trim();
    if (!text) return;
    setTodos((list) => [{ id: Date.now(), text, done: false }, ...list]);
    setDraft("");
  };

  const toggle = (id) =>
    setTodos((list) => list.map((t) => (t.id === id ? { ...t, done: !t.done } : t)));

  const remove = (id) => setTodos((list) => list.filter((t) => t.id !== id));

  const clearCompleted = () => setTodos((list) => list.filter((t) => !t.done));

  const remaining = todos.filter((t) => !t.done).length;
  const visible = todos.filter((t) =>
    filter === "active" ? !t.done : filter === "completed" ? t.done : true
  );

  return (
    <div style={{ display: "grid", gap: 12, width: "100%", maxWidth: 420 }}>
      <h1 style={{ fontSize: 20 }}>Todos</h1>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          add();
        }}
        style={{ display: "flex", gap: 8 }}
      >
        <input
          value={draft}
          onChange={(e) => setDraft(e.target.value)}
          placeholder="What needs doing?"
          aria-label="New todo"
          style={{ flex: 1 }}
        />
        <button type="submit">Add</button>
      </form>

      <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
        {FILTERS.map((f) => (
          <button
            key={f}
            type="button"
            onClick={() => setFilter(f)}
            aria-pressed={filter === f}
            style={{ opacity: filter === f ? 1 : 0.6 }}
          >
            {f}
          </button>
        ))}
        <span style={{ marginLeft: "auto", fontSize: 12, opacity: 0.7 }}>
          {remaining} left
        </span>
      </div>

      <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 6 }}>
        {visible.map((t) => (
          <li key={t.id} style={{ display: "flex", alignItems: "center", gap: 8 }}>
            <input
              type="checkbox"
              checked={t.done}
              onChange={() => toggle(t.id)}
              aria-label={"Toggle " + t.text}
            />
            <span
              style={{
                flex: 1,
                textDecoration: t.done ? "line-through" : "none",
                opacity: t.done ? 0.6 : 1,
              }}
            >
              {t.text}
            </span>
            <button type="button" onClick={() => remove(t.id)} aria-label={"Delete " + t.text}>
              ×
            </button>
          </li>
        ))}
      </ul>

      {visible.length === 0 && (
        <p style={{ fontSize: 12, opacity: 0.7 }}>Nothing here yet.</p>
      )}

      {todos.some((t) => t.done) && (
        <button type="button" onClick={clearCompleted} style={{ justifySelf: "start" }}>
          Clear completed
        </button>
      )}
    </div>
  );
}`,
      },
    },
    {
      id: "react-practice-search",
      title: "Practice: debounced search that never shows stale results",
      minutes: 25,
      md: `# Build a search box

The round is usually "type in this box, call this endpoint, show the results". The hidden score is **race conditions**: two requests in flight, the older one answers last, and the list jumps back to a result the user already left.

**What the interviewer is watching**

- Is the input immediate while the request is debounced (urgency split)?
- Are stale responses discarded — by aborting them or by comparing a request id?
- Are loading, empty and error states all distinguishable?
- Does clearing the box return to idle instead of "no results"?

**The prompt:** a search field that waits 300 ms after the last keystroke, calls the fake API in the starter, cancels the previous request, and renders idle / loading / results / empty / error.

**Trick in the starter:** make queries slower than others, and reject on the word "boom" so the error path is testable.`,
      exercise: {
        type: "build",
        language: "react",
        prompt:
          "Wire the search field to the fake API: debounce 300 ms, cancel the stale request, and show every state honestly.",
        requirements: [
          "Typing updates the input instantly; the request fires 300 ms after the last keystroke.",
          "A new query aborts the previous one (AbortController) or ignores its late answer.",
          "Loading, results, empty and error are separate states — none of them lies.",
          "An empty or whitespace-only query goes back to idle and shows nothing.",
          "AbortErrors are never rendered as failures.",
        ],
        starterCode: `import { useEffect, useState } from "react";

const TOPICS = ["react", "redux", "vite", "typescript", "testing", "hooks", "context", "suspense"];

// A stand-in for the network: 400-800 ms, and it throws on "boom".
function searchApi(query, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (query === "boom") reject(new Error("Search failed"));
      else resolve(TOPICS.filter((t) => t.includes(query.toLowerCase())));
    }, 400 + Math.random() * 400);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    });
  });
}

export default function App() {
  const [query, setQuery] = useState("");
  // TODO: one state object for status / results / error
  // TODO: debounce inside a useEffect, abort on cleanup

  return (
    <div style={{ display: "grid", gap: 12, width: "100%", maxWidth: 380 }}>
      <h1 style={{ fontSize: 20 }}>Search topics</h1>
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Type to search…"
        aria-label="Search topics"
      />
      <p style={{ fontSize: 12, opacity: 0.7 }}>Nothing searched yet.</p>
    </div>
  );
}`,
        hints: [
          "The debounce belongs in the effect, not in the input handler: `const timer = setTimeout(run, 300); return () => clearTimeout(timer)` — clearing on cleanup is what makes it a debounce.",
          "Create the AbortController in the same effect and abort it in cleanup. Because cleanup runs before the next effect, the old request dies exactly when a new query arrives.",
          "Keep one state object (`{ status, results, error }`). Three separate `useState`s let you paint `loading` and `results` together, which is the bug they are looking for.",
        ],
        solution: `import { useEffect, useState } from "react";

const TOPICS = ["react", "redux", "vite", "typescript", "testing", "hooks", "context", "suspense"];

function searchApi(query, signal) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      if (query === "boom") reject(new Error("Search failed"));
      else resolve(TOPICS.filter((t) => t.includes(query.toLowerCase())));
    }, 400 + Math.random() * 400);
    signal.addEventListener("abort", () => {
      clearTimeout(timer);
      reject(new DOMException("Aborted", "AbortError"));
    });
  });
}

export default function App() {
  const [query, setQuery] = useState("");
  const [state, setState] = useState({ status: "idle", results: [], error: null });

  useEffect(() => {
    const term = query.trim();
    if (!term) {
      setState({ status: "idle", results: [], error: null });
      return;
    }

    const controller = new AbortController();
    const timer = setTimeout(() => {
      setState({ status: "loading", results: [], error: null });
      searchApi(term, controller.signal)
        .then((results) => setState({ status: "done", results, error: null }))
        .catch((error) => {
          if (error.name === "AbortError") return;
          setState({ status: "error", results: [], error: error.message });
        });
    }, 300);

    // debounce + cancel: the previous request never gets to answer
    return () => {
      clearTimeout(timer);
      controller.abort();
    };
  }, [query]);

  return (
    <div style={{ display: "grid", gap: 12, width: "100%", maxWidth: 380 }}>
      <h1 style={{ fontSize: 20 }}>Search topics</h1>

      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Type to search (try boom)"
        aria-label="Search topics"
      />

      <p role="status" style={{ fontSize: 12, opacity: 0.7, minHeight: 18 }}>
        {state.status === "loading"
          ? "Searching…"
          : state.status === "idle"
            ? "Nothing searched yet."
            : ""}
      </p>

      {state.status === "error" && <p style={{ color: "#fca5a5" }}>{state.error}</p>}

      {state.status === "done" && state.results.length === 0 && (
        <p style={{ fontSize: 12, opacity: 0.7 }}>No topics match that.</p>
      )}

      <ul style={{ listStyle: "none", padding: 0, margin: 0, display: "grid", gap: 6 }}>
        {state.results.map((topic) => (
          <li key={topic} style={{ padding: "6px 10px", border: "1px solid #2c2d33", borderRadius: 8 }}>
            {topic}
          </li>
        ))}
      </ul>
    </div>
  );
}`,
      },
    },
    {
      id: "react-practice-table",
      title: "Practice: sortable, paginated table",
      minutes: 25,
      md: `# Build a data table

Every dashboard round has this table. The two things that separate a good answer from a failing one: **the sort is derived, not stored**, and **a sort click resets the page**.

**What the interviewer is watching**

- Is sorting a pure function of \`{ key, direction }\` over a copy of the rows?
- Do numbers sort numerically and strings alphabetically?
- Does changing the sort drop you back to page 1 (otherwise you are looking at an empty page 4)?
- Are the header buttons real buttons with \`aria-sort\`, and are page controls disabled at the edges?

**The prompt:** 47 rows, 10 per page, click a header to sort asc → desc → asc, previous/next page, and a "page X of Y" readout.

**Bonus if you have time:** a page-size select and a row count ("showing 11–20 of 47").`,
      exercise: {
        type: "build",
        language: "react",
        prompt:
          "Turn the static rows in the starter into a sortable, paginated table with accessible header controls.",
        requirements: [
          "10 rows per page with Previous / Next and a `page X of Y` readout.",
          "Clicking a header sorts by that column; clicking again reverses it.",
          "Numbers compare numerically, text alphabetically, and sorting never mutates the source array.",
          "Changing the sort goes back to page 1.",
          "Header buttons carry `aria-sort`; edge page buttons are disabled.",
        ],
        starterCode: `import { useState } from "react";

const PEOPLE = Array.from({ length: 47 }, (_, i) => ({
  id: i + 1,
  name: "Person " + String(i + 1).padStart(2, "0"),
  role: ["Engineer", "Designer", "PM"][i % 3],
  score: (i * 37) % 100,
}));

const COLUMNS = [
  { key: "name", label: "Name" },
  { key: "role", label: "Role" },
  { key: "score", label: "Score" },
];

const PAGE_SIZE = 10;

export default function App() {
  // TODO: { key, dir } sort state, page state
  // TODO: sorted = copy of PEOPLE with a comparator, then a page slice

  return (
    <div style={{ width: "100%", maxWidth: 520 }}>
      <h1 style={{ fontSize: 20 }}>People</h1>
      <p style={{ fontSize: 12, opacity: 0.7 }}>Pick a column to sort.</p>
    </div>
  );
}`,
        hints: [
          "Sort a copy: `const rows = [...PEOPLE].sort(cmp)`. Sort state is only `{ key, dir }`; the rows themselves stay untouched.",
          "One comparator handles both types: `typeof a[key] === \"number\" ? a[key] - b[key] : String(a[key]).localeCompare(String(b[key]))`, then flip the sign for `desc`.",
          "Reset the page whenever the sort changes — or compute `page` defensively against `Math.ceil(total / PAGE_SIZE)` so a stale page never renders empty.",
        ],
        solution: `import { useMemo, useState } from "react";

const PEOPLE = Array.from({ length: 47 }, (_, i) => ({
  id: i + 1,
  name: "Person " + String(i + 1).padStart(2, "0"),
  role: ["Engineer", "Designer", "PM"][i % 3],
  score: (i * 37) % 100,
}));

const COLUMNS = [
  { key: "name", label: "Name" },
  { key: "role", label: "Role" },
  { key: "score", label: "Score" },
];

const PAGE_SIZE = 10;

export default function App() {
  const [sort, setSort] = useState({ key: "name", dir: "asc" });
  const [page, setPage] = useState(0);

  const sorted = useMemo(() => {
    const rows = [...PEOPLE];
    rows.sort((a, b) => {
      const left = a[sort.key];
      const right = b[sort.key];
      const result =
        typeof left === "number" ? left - right : String(left).localeCompare(String(right));
      return sort.dir === "asc" ? result : -result;
    });
    return rows;
  }, [sort]);

  const pageCount = Math.max(1, Math.ceil(sorted.length / PAGE_SIZE));
  const current = Math.min(page, pageCount - 1);
  const rows = sorted.slice(current * PAGE_SIZE, current * PAGE_SIZE + PAGE_SIZE);
  const from = current * PAGE_SIZE + 1;
  const to = Math.min(sorted.length, current * PAGE_SIZE + PAGE_SIZE);

  const sortBy = (key) => {
    setSort((prev) => ({
      key,
      dir: prev.key === key && prev.dir === "asc" ? "desc" : "asc",
    }));
    setPage(0); // page 4 of a newly sorted list is disorienting
  };

  return (
    <div style={{ width: "100%", maxWidth: 520, display: "grid", gap: 10 }}>
      <h1 style={{ fontSize: 20 }}>People</h1>

      <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 13 }}>
        <thead>
          <tr>
            {COLUMNS.map((column) => (
              <th
                key={column.key}
                aria-sort={
                  sort.key !== column.key
                    ? "none"
                    : sort.dir === "asc"
                      ? "ascending"
                      : "descending"
                }
                style={{ textAlign: "left", borderBottom: "1px solid #2c2d33", padding: 6 }}
              >
                <button
                  type="button"
                  onClick={() => sortBy(column.key)}
                  style={{ background: "none", border: 0, padding: 0, color: "inherit", cursor: "pointer" }}
                >
                  {column.label}
                  {sort.key === column.key ? (sort.dir === "asc" ? " ↑" : " ↓") : ""}
                </button>
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((person) => (
            <tr key={person.id}>
              <td style={{ borderBottom: "1px solid #202127", padding: 6 }}>{person.name}</td>
              <td style={{ borderBottom: "1px solid #202127", padding: 6 }}>{person.role}</td>
              <td style={{ borderBottom: "1px solid #202127", padding: 6 }}>{person.score}</td>
            </tr>
          ))}
        </tbody>
      </table>

      <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
        <button type="button" disabled={current === 0} onClick={() => setPage(current - 1)}>
          Previous
        </button>
        <span style={{ fontSize: 12, opacity: 0.7 }}>
          Page {current + 1} of {pageCount} · showing {from}–{to} of {sorted.length}
        </span>
        <button
          type="button"
          disabled={current >= pageCount - 1}
          onClick={() => setPage(current + 1)}
          style={{ marginLeft: "auto" }}
        >
          Next
        </button>
      </div>
    </div>
  );
}`,
      },
    },
    {
      id: "react-practice-dialog",
      title: "Practice: an accessible dialog",
      minutes: 25,
      md: `# Build a dialog that behaves

The modal round is where accessibility and DOM knowledge meet: portal, focus, Escape, Tab and scroll lock. Interviewers ask for it because a div with a black background passes a screenshot and fails a keyboard.

**What the interviewer is watching**

- Is it in a portal, so a parent's \`overflow: hidden\` cannot clip it?
- Does focus move **into** the dialog on open and back to the trigger on close?
- Does Tab cycle inside instead of escaping to the page behind?
- Does Escape close, does the backdrop close, does a click on the panel *not* close?
- Is the background scroll restored even if the dialog unmounts mid-way?

**The prompt:** a "Delete account" dialog opened from a button, with two actions inside, \`role="dialog"\`, \`aria-modal="true"\` and \`aria-labelledby\`.

**The trap:** \`e.stopPropagation()\` on the panel is what keeps a click inside the panel from also hitting the backdrop's close handler.`,
      exercise: {
        type: "build",
        language: "react",
        prompt:
          "Implement the dialog in the starter. The overlay is already styled — the behaviour is the exercise.",
        requirements: [
          "Render through `createPortal` into `document.body`.",
          "`role=\"dialog\"`, `aria-modal=\"true\"` and a title wired with `aria-labelledby`.",
          "Move focus into the dialog on open; return it to the trigger on close.",
          "Escape closes; Tab and Shift+Tab wrap inside the panel.",
          "Backdrop click closes, panel click does not; body scroll is locked and restored.",
        ],
        starterCode: `import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

function Dialog({ open, title, onClose, children }) {
  // TODO: portal, focus trap, Escape, scroll lock
  return null;
}

export default function App() {
  const [open, setOpen] = useState(false);
  const triggerRef = useRef(null);

  return (
    <div style={{ display: "grid", gap: 12, width: "100%", maxWidth: 420 }}>
      <h1 style={{ fontSize: 20 }}>Settings</h1>
      <p style={{ fontSize: 13, opacity: 0.8 }}>
        Open the dialog with the keyboard, tab around it, then press Escape.
      </p>
      <button ref={triggerRef} type="button" onClick={() => setOpen(true)} style={{ justifySelf: "start" }}>
        Delete account
      </button>
      <Dialog open={open} title="Delete account?" onClose={() => setOpen(false)}>
        <p style={{ fontSize: 13 }}>This cannot be undone.</p>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button">Cancel</button>
          <button type="button">Delete</button>
        </div>
      </Dialog>
    </div>
  );
}`,
        hints: [
          "Do the DOM work in one effect keyed on `open`: remember `document.activeElement` (the trigger) before focusing the first control, then restore it in cleanup.",
          "A focus trap is one `keydown` listener: on Tab, collect the focusable elements, and if the active element is the last (or Shift+Tabbing off the first), wrap by focusing the other end and calling `preventDefault`.",
          "Lock scroll by saving `document.body.style.overflow` before setting it to 'hidden', and restore the saved value in the effect's cleanup — not just on the close button.",
        ],
        solution: `import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";

const FOCUSABLE = 'button, [href], input, select, textarea, [tabindex]:not([tabindex="-1"])';

function Dialog({ open, title, onClose, children }) {
  const panelRef = useRef(null);

  useEffect(() => {
    if (!open) return;

    const opener = document.activeElement;
    const panel = panelRef.current;
    const items = panel ? Array.from(panel.querySelectorAll(FOCUSABLE)) : [];
    if (items.length) items[0].focus();
    else panel && panel.focus();

    const onKeyDown = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== "Tab" || !panel) return;

      const focusable = Array.from(panel.querySelectorAll(FOCUSABLE));
      if (focusable.length === 0) {
        event.preventDefault();
        return;
      }
      const first = focusable[0];
      const last = focusable[focusable.length - 1];
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };

    document.addEventListener("keydown", onKeyDown);
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";

    return () => {
      document.removeEventListener("keydown", onKeyDown);
      document.body.style.overflow = previousOverflow;
      if (opener instanceof HTMLElement) opener.focus();
    };
  }, [open, onClose]);

  if (!open) return null;

  return createPortal(
    <div
      onClick={onClose}
      style={{
        position: "fixed",
        inset: 0,
        background: "rgba(0,0,0,.62)",
        display: "grid",
        placeItems: "center",
        padding: 20,
      }}
    >
      <div
        ref={panelRef}
        role="dialog"
        aria-modal="true"
        aria-labelledby="dialog-title"
        tabIndex={-1}
        onClick={(event) => event.stopPropagation()}
        style={{
          background: "#17181c",
          border: "1px solid #2c2d33",
          borderRadius: 14,
          padding: 20,
          width: "100%",
          maxWidth: 360,
          display: "grid",
          gap: 10,
        }}
      >
        <h2 id="dialog-title" style={{ fontSize: 16 }}>{title}</h2>
        {children}
        <button type="button" onClick={onClose}>Close</button>
      </div>
    </div>,
    document.body
  );
}

export default function App() {
  const [open, setOpen] = useState(false);
  // a stable onClose: an inline arrow would re-run the dialog effect on every
  // parent render, and the cleanup would steal focus back to the trigger
  const close = useCallback(() => setOpen(false), []);

  return (
    <div style={{ display: "grid", gap: 12, width: "100%", maxWidth: 420 }}>
      <h1 style={{ fontSize: 20 }}>Settings</h1>
      <p style={{ fontSize: 13, opacity: 0.8 }}>
        Open the dialog with the keyboard, tab around it, then press Escape.
      </p>
      <button type="button" onClick={() => setOpen(true)} style={{ justifySelf: "start" }}>
        Delete account
      </button>
      <Dialog open={open} title="Delete account?" onClose={close}>
        <p style={{ fontSize: 13 }}>This cannot be undone.</p>
        <div style={{ display: "flex", gap: 8 }}>
          <button type="button" onClick={close}>Cancel</button>
          <button type="button" onClick={close}>Delete</button>
        </div>
      </Dialog>
    </div>
  );
}`,
      },
    },
    {
      id: "react-practice-form",
      title: "Practice: a multi-step form with validation",
      minutes: 25,
      md: `# Build a wizard

Forms are the most under-practised round and the most common one in product interviews. This version is a three-step signup: validation per step, values preserved when you go back, one review screen before submit.

**What the interviewer is watching**

- Is validation a pure function of \`(step, values)\` rather than scattered \`if\`s in handlers?
- Does "Next" refuse to advance while the current step is invalid — errors shown only after an attempt?
- Do values survive Back and forward navigation (one state object, not one per step)?
- Does the review step render from the same values, and does submit reset cleanly?
- Are errors wired to their fields with \`aria-invalid\` and \`aria-describedby\`?

**The prompt:** step 1 name + email, step 2 city + short bio, step 3 review and submit. Back on every step after the first, a progress indicator, and a success screen replacing the form.

**Time budget:** state shape and validation first (8 min), rendering the three steps (10 min), keyboard/aria polish and the success state (7 min).`,
      exercise: {
        type: "build",
        language: "react",
        prompt:
          "Finish the wizard: one values object, per-step validation, a review step, and a success screen.",
        requirements: [
          "Three steps: Account (name, email), Profile (city, bio), Review.",
          "`Next` is blocked by the current step's errors; messages stay hidden until the first attempt.",
          "Validation lives in one pure `validate(step, values)` function.",
          "Back keeps every value; the review step reads the same state.",
          "Submitting shows a success screen; invalid fields get `aria-invalid` and a described error.",
        ],
        starterCode: `import { useState } from "react";

const STEPS = ["Account", "Profile", "Review"];

function validate(step, values) {
  const errors = {};
  // TODO: step 0 → name, email; step 1 → city, bio
  return errors;
}

export default function App() {
  const [step, setStep] = useState(0);
  const [values, setValues] = useState({ name: "", email: "", city: "", bio: "" });
  const [errors, setErrors] = useState({});
  const [submitted, setSubmitted] = useState(false);

  // TODO: next / back, changing one field, review, submit

  return (
    <div style={{ display: "grid", gap: 12, width: "100%", maxWidth: 380 }}>
      <h1 style={{ fontSize: 20 }}>Sign up</h1>
      <p style={{ fontSize: 12, opacity: 0.7 }}>Step 1 of 3</p>
    </div>
  );
}`,
        hints: [
          "Keep a single `values` object and update it with a computed key: `setValues((v) => ({ ...v, [field]: value }))`. Never keep per-step copies — that is where 'going back loses my email' comes from.",
          "`next()` should run `validate(step, values)`, store the result, and only advance when it is empty. Tracking `attempted` lets you show errors after the first click but not before.",
          "For the review step, render from `values` with labels, and make the submit set `submitted` — the success screen is a different return branch, not a modal on top of the form.",
        ],
        solution: `import { useState } from "react";

const STEPS = ["Account", "Profile", "Review"];

function validate(step, values) {
  const errors = {};
  if (step === 0) {
    if (!values.name.trim()) errors.name = "Your name is required";
    if (!/^\\S+@\\S+\\.\\S+$/.test(values.email)) errors.email = "Enter a valid email";
  }
  if (step === 1) {
    if (!values.city.trim()) errors.city = "City is required";
    if (values.bio.trim().length < 10) errors.bio = "Tell us a little more (10+ characters)";
  }
  return errors;
}

const FIELDS = { name: "Name", email: "Email", city: "City", bio: "Bio" };

export default function App() {
  const [step, setStep] = useState(0);
  const [values, setValues] = useState({ name: "", email: "", city: "", bio: "" });
  const [errors, setErrors] = useState({});
  const [attempted, setAttempted] = useState(false);
  const [submitted, setSubmitted] = useState(false);

  const setField = (field, value) => {
    setValues((prev) => ({ ...prev, [field]: value }));
    if (attempted) setErrors(validate(step, { ...values, [field]: value }));
  };

  const next = () => {
    const found = validate(step, values);
    setErrors(found);
    setAttempted(true);
    if (Object.keys(found).length === 0) {
      setStep((s) => s + 1);
      setAttempted(false);
    }
  };

  const back = () => {
    setStep((s) => Math.max(0, s - 1));
    setErrors({});
    setAttempted(false);
  };

  if (submitted) {
    return (
      <div style={{ display: "grid", gap: 10, width: "100%", maxWidth: 380 }}>
        <h1 style={{ fontSize: 20 }}>You are in, {values.name}.</h1>
        <p style={{ fontSize: 13, opacity: 0.8 }}>Confirmation sent to {values.email}.</p>
        <button
          type="button"
          onClick={() => {
            setValues({ name: "", email: "", city: "", bio: "" });
            setStep(0);
            setErrors({});
            setAttempted(false);
            setSubmitted(false);
          }}
          style={{ justifySelf: "start" }}
        >
          Start over
        </button>
      </div>
    );
  }

  const field = (name, placeholder, multiline) => (
    <label style={{ display: "grid", gap: 4, fontSize: 12 }}>
      {FIELDS[name]}
      {multiline ? (
        <textarea
          value={values[name]}
          onChange={(e) => setField(name, e.target.value)}
          placeholder={placeholder}
          aria-invalid={Boolean(errors[name])}
          aria-describedby={errors[name] ? name + "-error" : undefined}
        />
      ) : (
        <input
          value={values[name]}
          onChange={(e) => setField(name, e.target.value)}
          placeholder={placeholder}
          aria-invalid={Boolean(errors[name])}
          aria-describedby={errors[name] ? name + "-error" : undefined}
        />
      )}
      {errors[name] && (
        <span id={name + "-error"} role="alert" style={{ color: "#fca5a5" }}>
          {errors[name]}
        </span>
      )}
    </label>
  );

  return (
    <div style={{ display: "grid", gap: 12, width: "100%", maxWidth: 380 }}>
      <h1 style={{ fontSize: 20 }}>Sign up</h1>
      <p style={{ fontSize: 12, opacity: 0.7 }}>
        Step {step + 1} of {STEPS.length} · {STEPS[step]}
      </p>

      {step === 0 && (
        <>
          {field("name", "Ada Lovelace")}
          {field("email", "ada@example.com")}
        </>
      )}

      {step === 1 && (
        <>
          {field("city", "London")}
          {field("bio", "What you work on…", true)}
        </>
      )}

      {step === 2 && (
        <dl style={{ display: "grid", gap: 6, fontSize: 13, margin: 0 }}>
          {Object.keys(FIELDS).map((name) => (
            <div key={name} style={{ display: "grid", gridTemplateColumns: "90px 1fr", gap: 8 }}>
              <dt style={{ opacity: 0.65 }}>{FIELDS[name]}</dt>
              <dd style={{ margin: 0 }}>{values[name] || "—"}</dd>
            </div>
          ))}
        </dl>
      )}

      <div style={{ display: "flex", gap: 8 }}>
        {step > 0 && (
          <button type="button" onClick={back}>
            Back
          </button>
        )}
        {step < STEPS.length - 1 ? (
          <button type="button" onClick={next} style={{ marginLeft: "auto" }}>
            Next
          </button>
        ) : (
          <button type="button" onClick={() => setSubmitted(true)} style={{ marginLeft: "auto" }}>
            Create account
          </button>
        )}
      </div>
    </div>
  );
}`,
      },
    },
    {
      id: "react-practice-tabs",
      title: "Practice: keyboard-accessible tabs",
      minutes: 20,
      md: `# Build tabs with ARIA and roving focus

Tabs look trivial and are a reliable filter: most candidates render three buttons and a panel, and fail on the keyboard. The ARIA tabs pattern is small and worth memorising — you will meet it in design-system rounds.

**What the interviewer is watching**

- Proper roles: \`tablist\` / \`tab\` / \`tabpanel\`, \`aria-selected\`, \`aria-controls\`, \`aria-labelledby\`.
- Arrow keys move between tabs, Home/End jump to the ends, and only the selected tab is in the tab order (\`tabIndex={0}\` / \`-1\`).
- The panel is labelled by its tab and receives focus when you use the arrow keys (\`focus()\` on the tab is what actually moves focus).
- Panels hidden with \`hidden\`, not \`display: none\` written by hand.

**The prompt:** three tabs (Overview, Pricing, FAQ) with real content, arrow-key navigation, and a visible focus ring.

**The detail that impresses:** clicking a tab with the mouse should not force focus behaviour that breaks the roving tabIndex — the tab that is selected is the one with \`tabIndex={0}\`.`,
      exercise: {
        type: "build",
        language: "react",
        prompt:
          "Implement the tabs in the starter: mouse selection plus the full keyboard pattern.",
        requirements: [
          "Roles and relationships: tablist/tab/tabpanel, aria-selected, aria-controls, aria-labelledby.",
          "Left/Right arrows move the selection and the focus; Home/End jump to the first/last tab.",
          "Only the selected tab has `tabIndex={0}`; the rest are `-1`.",
          "Every panel is rendered, and the inactive ones are hidden with the `hidden` attribute.",
          "Works from the keyboard alone, with a visible focus style.",
        ],
        starterCode: `import { useRef, useState } from "react";

const TABS = [
  { id: "overview", label: "Overview", body: "What the product does, in two sentences." },
  { id: "pricing", label: "Pricing", body: "Three plans: Free, Pro, Team." },
  { id: "faq", label: "FAQ", body: "Billing, exports and how to cancel." },
];

export default function App() {
  const [active, setActive] = useState(0);
  const tabRefs = useRef([]);

  // TODO: arrow / Home / End handling, roving tabIndex, aria wiring

  return (
    <div style={{ display: "grid", gap: 12, width: "100%", maxWidth: 420 }}>
      <h1 style={{ fontSize: 20 }}>Product</h1>
      <p style={{ fontSize: 12, opacity: 0.7 }}>Click a tab, then use the arrow keys.</p>
    </div>
  );
}`,
        hints: [
          "Give each button `role=\"tab\"` and `id={tab.id + \"-tab\"}`; the panel gets `role=\"tabpanel\"`, `aria-labelledby` pointing at the tab id, and `hidden` when it is not active.",
          "Roving tabIndex is two lines: `tabIndex={index === active ? 0 : -1}` on every tab. That is what makes Tab jump into the tab list once instead of visiting all three.",
          "In the keydown handler, compute the next index (`(active + 1) % TABS.length`, `-1` for Left, `0`/`length - 1` for Home/End), then call `setActive(next)` **and** `tabRefs.current[next]?.focus()` — state alone does not move focus.",
        ],
        solution: `import { useRef, useState } from "react";

const TABS = [
  { id: "overview", label: "Overview", body: "What the product does, in two sentences." },
  { id: "pricing", label: "Pricing", body: "Three plans: Free, Pro, Team." },
  { id: "faq", label: "FAQ", body: "Billing, exports and how to cancel." },
];

export default function App() {
  const [active, setActive] = useState(0);
  const tabRefs = useRef([]);

  const select = (index) => {
    setActive(index);
    tabRefs.current[index] && tabRefs.current[index].focus();
  };

  const onKeyDown = (event) => {
    const last = TABS.length - 1;
    let next = null;
    if (event.key === "ArrowRight") next = active === last ? 0 : active + 1;
    if (event.key === "ArrowLeft") next = active === 0 ? last : active - 1;
    if (event.key === "Home") next = 0;
    if (event.key === "End") next = last;
    if (next === null) return;
    event.preventDefault();
    select(next);
  };

  return (
    <div style={{ display: "grid", gap: 12, width: "100%", maxWidth: 420 }}>
      <h1 style={{ fontSize: 20 }}>Product</h1>

      <div role="tablist" aria-label="Product information" onKeyDown={onKeyDown} style={{ display: "flex", gap: 6 }}>
        {TABS.map((tab, index) => {
          const selected = index === active;
          return (
            <button
              key={tab.id}
              ref={(node) => {
                tabRefs.current[index] = node;
              }}
              type="button"
              role="tab"
              id={tab.id + "-tab"}
              aria-selected={selected}
              aria-controls={tab.id + "-panel"}
              tabIndex={selected ? 0 : -1}
              onClick={() => select(index)}
              style={{
                borderColor: selected ? "#7c9cff" : "#34343a",
                background: selected ? "#1d2333" : "#17181c",
                outlineOffset: 2,
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </div>

      {TABS.map((tab, index) => (
        <div
          key={tab.id}
          role="tabpanel"
          id={tab.id + "-panel"}
          aria-labelledby={tab.id + "-tab"}
          hidden={index !== active}
          tabIndex={0}
          style={{ border: "1px solid #2c2d33", borderRadius: 10, padding: 14, fontSize: 13, lineHeight: 1.6 }}
        >
          {tab.body}
        </div>
      ))}
    </div>
  );
}`,
      },
    },
  ],
};
