import type { LessonSeed, SectionSeed } from "./course-types";
import { REACT_PRACTICE } from "./react-practice";

/** React course — JS/UI foundations applied to React 18/19 idioms. */
export const REACT_BASICS: SectionSeed = {
  id: "react-basics",
  title: "React Basics",
  lessons: [
    {
      id: "react-what",
      title: "What is React?",
      minutes: 6,
      md: `# What is React?

**React** is a JavaScript **library** (not a framework) for building user interfaces out of small, reusable pieces called **components**.

## The three ideas behind React

1. **Components** — a component is a function that returns UI.
2. **JSX** — HTML-like syntax inside JavaScript, compiled to plain function calls.
3. **Declarative state → UI** — you describe what the screen should look like for the current state; React figures out how to update the DOM.

\`\`\`jsx
function Greeting({ name }) {
  return <h1>Hello, {name}!</h1>;
}

// usage
<Greeting name="Ada" />
\`\`\`

That \`<Greeting name=\"Ada\" />\` compiles to \`Greeting({ name: \"Ada\" })\` — it's just a function call.

## Why not just write HTML?

Because real UIs change: lists update, buttons toggle, data arrives from the network. With plain HTML you'd touch the DOM yourself; React instead swaps the whole section of UI generated from the new state (a *re-render*).`,
    },
    {
      id: "react-jsx",
      title: "JSX rules",
      minutes: 7,
      md: `# JSX rules

JSX looks like HTML but is JavaScript, with a few strict rules:

## 1. One root element

A component must return **one** element. Use a fragment \`<>\...</>\` when you don't want a wrapper div:

\`\`\`jsx
function Profile() {
  return (
    <>
      <h1>Ada Lovelace</h1>
      <p>First programmer</p>
    </>
  );
}
\`\`\`

## 2. \`className\`, not \`class\`

\`\`\`jsx
<input className=\"box\" />   // ok
<input class=\"box\" />       // JSX treats this as nothing
\`\`\`

## 3. Curly braces evaluate JavaScript

\`\`\`jsx
const user = { name: "Grace" };
<h2>{user.name.toUpperCase()}</h2>       // → GRACE
<h2>{2 + 2}</h2>                         // → 4
\`\`\`

## 4. Conditionals and loops are just JS

\`\`\`jsx
{isLoggedIn ? <Logout /> : <Login />}

{todos.map((t) => (
  <li key={t.id}>{t.text}</li>
))}
\`\`\`

Always give lists a stable \`key\` — it lets React match items between renders,
which is vital for performance and animation.

## 5. Style is an object

\`\`\`jsx
<h1 style={{ color: "crimson", fontSize: 24 }}>
\`\`\``,
    },
    {
      id: "react-components",
      title: "Components & props",
      minutes: 7,
      md: `# Components & props

Props are the arguments of components — read-only inputs flowing down:

\`\`\`jsx
function Avatar({ src, size = 64 }) {
  return <img src={src} width={size} height={size} />;
}

<>
  {/* size 64 by default */}
  <Avatar src="/cat.svg" />
  <Avatar src="/dog.svg" size={96} />
</>
\`\`\`

## Rules of props

- A component receives **only one** argument: the props object.
- Props are **read-only** — never assign \`props.x = …\`.
- \`children\` is just a prop:

\`\`\`jsx
function Card({ title, children }) {
  return (
    <div className="card">
      <h3>{title}</h3>
      {children}
    </div>
  );
}

<Card title="About">
  <p>Any content goes here</p>
</Card>
\`\`\`

## Composition over inheritance

Need a component to behave differently? Wrap it or pass props instead of extending it. React rarely — if ever — uses class inheritance for reuse.`,
    },
    {
      id: "react-state",
      title: "State — the memory of a component",
      minutes: 8,
      md: `# State

Props flow **in** from parents. **State** is the memory the component owns and can change over time.

\`\`\`jsx
import { useState } from "react";

function Counter() {
  const [count, setCount] = useState(0);

  return (
    <button onClick={() => setCount(count + 1)}>
      Clicked {count} times
    </button>
  );
}
\`\`\`

## The rules of state

1. \`useState(initial)\` returns a pair: current value and setter.
2. **Never mutate state** — \`todos.push(x)\` is invisible to React. Replace it: \`setTodos([...todos, x])\`.
3. Updates are **queued per event** — three clicks land three \`+1\`s.
4. When the next state depends on the previous, use the **updater form**:

\`\`\`jsx
setCount((c) => c + 1);   // safe even in stale closures
\`\`\`

## What triggers a re-render?

A re-render happens when: state changes, props change, or the parent re-renders.
Any local variable you touch during a render that isn't state will be **reset** on
the next render — that's why render values must live in state or refs.`,
    },
    {
      id: "react-events",
      title: "Handling events",
      minutes: 6,
      md: `# Handling events

Event handlers are passed as functions, not strings, and are camelCase:

\`\`\`jsx
export default function Form() {
  function handleSubmit(e) {
    e.preventDefault();          // stop the browser from reloading
    alert("Submitted!");
  }

  return (
    <form onSubmit={handleSubmit}>
      <button type="submit">Go</button>
    </form>
  );
}
\`\`\`

## Common events

- \`onClick\`, \`onDoubleClick\`
- \`onChange\` (fires on every keystroke in inputs)
- \`onSubmit\`, \`onKeyDown\`, \`onKeyUp\`
- \`onMouseEnter\`, \`onMouseLeave\`

## Passing arguments

Wrap the call so it happens at click time, not render time:

\`\`\`jsx
<button onClick={() => remove(id)}>Delete</button>   // ok
<button onClick={remove(id)}>Delete</button>         // runs NOW — bug!
\`\`\`

React events are pooled wrappers of native events — but for all practical purposes
treat \`e\` like a native DOM event and call \`e.preventDefault()\` for forms and links.`,
    },
  ],
};

export const REACT_TOOLING: SectionSeed = {
  id: "react-tooling",
  title: "Hooks & Patterns",
  lessons: [
    {
      id: "react-effect",
      title: "The useEffect hook",
      minutes: 9,
      md: `# useEffect

Effects run **after** render, for work that touches the outside world: network calls, timers, subscriptions, the DOM directly.

\`\`\`jsx
import { useEffect, useState } from "react";

function Repo() {
  const [repo, setRepo] = useState(null);

  useEffect(() => {
    let cancelled = false;
    fetch("https://api.github.com/repos/facebook/react")
      .then((r) => r.json())
      .then((d) => { if (!cancelled) setRepo(d); });
    return () => { cancelled = true; };   // cleanup runs before every next effect & on unmount
  }, []);                                  // [] = run once after mount

  if (!repo) return <p>Loading…</p>;
  return <p>{repo.full_name} — ⭐ {repo.stargazers_count}</p>;
}
\`\`\`

## Dependency array cheat sheet

| deps | when the effect runs |
|---|---|
| *(none)* | **every** render — usually a bug |
| \`[]\` | once, after mount |
| \`[a, b]\` | when \`a\` or \`b\` changes (compared with \`Object.is\`) |

## Rules that prevent 95% of bugs

- Every value used inside the effect must be in the deps array (the linter enforces this).
- Return a **cleanup** for anything you started: timers, subscriptions, in-flight fetches.
- For things derived from props/state, compute them during render instead —
  \`useEffect\` is not for "math on render".

## You might not need an effect

Setting state in response to a prop change → derive it instead.
\`\`\`jsx
// wrong: extra render + flicker
const [full, setFull] = useState();
useEffect(() => setFull(first + " " + last), [first, last]);

// right: computed during render
const full = first + " " + last;
\`\`\``,
    },
    {
      id: "react-hooks-more",
      title: "useRef, useMemo, useCallback",
      minutes: 8,
      md: `# useRef, useMemo, useCallback

## useRef — a box that survives re-renders

\`\`\`jsx
const inputRef = useRef(null);
const timerId = useRef(0);

// 1. Dom access
<input ref={inputRef} />;
inputRef.current.focus();

// 2. Mutable value that does NOT trigger re-renders
timerId.current = setInterval(tick, 1000);
\`\`\`

Unlike state, **mutating a ref does not re-render** — use it for values you want to
persist but never paint (timers, "is running" flags, previous values).

## useMemo — cache an expensive computation

\`\`\`jsx
const sorted = useMemo(
  () => [...items].sort(byPrice),
  [items]      // recompute only when items changes
);
\`\`\`

## useCallback — cache a function identity

\`\`\`jsx
const onSave = useCallback((draft) => save(draft), [save]);
\`\`\`

Use it when a memoized component would otherwise rebuild its tree because it
receives a "new" function every render. Together \`useMemo\` + \`useCallback\`
implement the same idea: **referential stability**.
\`\`\`jsx
const MemoRow = memo(Row);
\`\`\`

**Don't sprinkle these everywhere** — first make the computation cheap, then cache
only if a profiler shows a real problem.`,
    },
    {
      id: "react-lifecyle-lists",
      title: "Lists, keys and conditional rendering",
      minutes: 7,
      md: `# Lists, keys, conditionals

## Rendering a list

\`\`\`jsx
{users.map((u) => (
  <UserRow key={u.id} user={u} />
))}
\`\`\`

Keys must be **stable, unique among siblings**. Array index is a poor key when the
list can reorder — React may reuse the wrong row entirely.

## Conditional rendering — four idioms

\`\`\`jsx
{loading && <Spinner />}              // short-circuit
{error ?? <ErrorBox error={error} />} // null-coalesce fallback
{active ? <A /> : <B />}              // ternary
{active && <Panel />}                 // careful: 0 renders as "0"!

// safer guard for numbers:
{active > 0 && <Panel />}
\`\`\``,
    },
    {
      id: "react-context",
      title: "Context — avoiding prop drilling",
      minutes: 8,
      md: `# Context

When many components need the same value (theme, current user, locale) passing it
through every level is *prop drilling*. Context hands the value to the whole tree:

\`\`\`jsx
import { createContext, useContext, useState } from "react";

const ThemeContext = createContext(null);

export function App() {
  const [theme, setTheme] = useState("dark");
  return (
    <ThemeContext.Provider value={{ theme, setTheme }}>
      <Page />
    </ThemeContext.Provider>
  );
}

function Page() {
  const { theme, setTheme } = useContext(ThemeContext);
  return <button onClick={() => setTheme(t => t === "dark" ? "light" : "dark")}>{theme}</button>;
}
\`\`\`

## When — and when not

- ✅ genuinely global, slowly-changing values: theme, auth, locale, feature flags
- ❌ data that changes often or is used by one subtree — **pass it as props** instead.
  Context changes re-render every consumer.`,
    },
    {
      id: "react-forms",
      title: "Forms the React way",
      minutes: 7,
      md: `# Forms

## Controlled inputs

The value lives in state; the input just displays it:

\`\`\`jsx
function Signup() {
  const [email, setEmail] = useState("");

  return (
    <form onSubmit={(e) => { e.preventDefault(); submit(email); }}>
      <input value={email} onChange={(e) => setEmail(e.target.value)} />
      <button>Sign up</button>
    </form>
  );
}
\`\`\`

## Uncontrolled — read the DOM only when you need it

\`\`\`jsx
const ref = useRef(null);
<input ref={ref} defaultValue="" />;
// on submit: ref.current.value
\`\`\`

Controlled is the default because it lets you validate on every keystroke.
Reach for uncontrolled when performance matters (a giant form) or when you
integrate non-React code.`,
    },
    {
      id: "react-async",
      title: "Data fetching patterns",
      minutes: 9,
      md: `# Data fetching

## The classic three-state pattern

\`\`\`jsx
function Todos() {
  const [state, setState] = useState({ status: "idle", data: null, error: null });

  useEffect(() => {
    setState({ status: "loading", data: null, error: null });
    const ctrl = new AbortController();
    fetch("/api/todos", { signal: ctrl.signal })
      .then((r) => r.json())
      .then((data) => setState({ status: "success", data, error: null }))
      .catch((error) => { if (error.name !== "AbortError") setState({ status: "error", data: null, error }); });
    return () => ctrl.abort();
  }, []);

  if (state.status === "loading") return <Spinner />;
  if (state.status === "error") return <p>Boom: {state.error.message}</p>;
  return <List items={state.data} />;
}
\`\`\`

Three things this example does right:

1. **One state object** — no impossible "loading + data" combinations.
2. **AbortController** — kills stale requests when a filter changes.
3. **Guards AbortError** — aborting is expected, not an error to show.

## Race conditions

If the user types fast and you fetch per keystroke, two responses can arrive out of
order. Either compare a request id, or debounce.

## In production

Teams usually add **TanStack Query** or **SWR** — they cache, dedupe, refetch on
focus, and expose \`isLoading\` for free; the manual pattern above shows you what
they automate.`,
    },
  ],
};

export const REACT_ADVANCED: SectionSeed = {
  id: "react-advanced",
  title: "Going Deeper",
  lessons: [
    {
      id: "react-perf",
      title: "Performance: memo, keys, code-splitting",
      minutes: 9,
      md: `# Performance

React is fast; most "slow React apps" are re-rendering too much.

## 1. Find the problem first

Use the **React DevTools Profiler** — record an interaction, look for the
components that flash grey on every keystroke. Don't memo blindly.

## 2. memo + stable props

\`\`\`jsx
const Row = memo(function Row({ user, onPick }) {
  return <li onClick={() => onPick(user.id)}>…</li>;
});
\`\`\`

\`memo\` skips a re-render when props are shallow-equal — but a fresh inline
\`onPick={() => …}\` every render defeats it: pair with \`useCallback\`.

## 3. Keys that help React help you

Stable \$ key \$ values let React move nodes instead of rebuilding them;
index keys during reordering cause focus loss and animation glitches.

## 4. Split the bundle

\`\`\`jsx
import { lazy, Suspense } from "react";
const Chart = lazy(() => import("./Chart"));

<Suspense fallback={<Spinner />}><Chart /></Suspense>
\`\`\`

## 5. Cheap wins

- Move state to the lowest common ancestor that needs it.
- \`useDeferredValue(input)\` keeps typing smooth while a heavy list catches up.
- Virtualize long lists (\`@tanstack/react-virtual\`).`,
    },
    {
      id: "react-testing",
      title: "Testing React apps",
      minutes: 8,
      md: `# Testing

Three layers, cheapest-first:

## Unit — pure functions and reducers

\`\`\`js
test("todos reducer adds", () => {
  expect(todosReducer([], { type: "add", text: "hi" })).toEqual([{ text: "hi", done: false }]);
});
\`\`\`

## Integration — render the component

\`\`\`jsx
test("counter increments", async () => {
  render(<Counter />);
  await userEvent.click(screen.getByRole("button", { name: /add/i }));
  expect(screen.getByText("Clicked 1 times")).toBeVisible();
});
\`\`\`

Query by **role and label** (what users see), not CSS classes — tests stop breaking
when styles change.

## E2E — Playwright / Cypress

Drive the real browser through the critical user journey: sign up → do the core
action → sign out. Keep it to the 5–10 flows that pay rent.

## What good tests look like

- Test **behavior**, not implementation details (no \`component.state.foo\`).
- One assert-per-idea; the failure message should tell the story.
- Mock the network boundary, not React.`,
    },
    {
      id: "react-patterns",
      title: "Patterns: composition, custom hooks",
      minutes: 9,
      md: `# Patterns

## Custom hooks — reuse stateful logic

\`\`\`jsx
function useFetch(url) {
  const [state, setState] = useState({ status: "idle", data: null });
  useEffect(() => {
    setState({ status: "loading", data: null });
    fetch(url).then(r => r.json())
      .then(data => setState({ status: "success", data }))
      .catch(() => setState({ status: "error", data: null }));
  }, [url]);
  return state;
}

// using it
const { status, data, error } = useFetch("/api/user");
\`\`\`

Rules: name it \`use…\`, call hooks unconditionally, return values (not JSX).

## Compound components — flexible APIs

\`\`\`jsx
<Tabs default={0}>
  <Tabs.List><Tabs.Tab>One</Tabs.Tab><Tabs.Tab>Two</Tabs.Tab></Tabs.List>
  <Tabs.Panel>…</Tabs.Panel>
</Tabs>
\`\`\`

Shared via context internally; the consumer composes pieces instead of you
imagining every prop they might need.

## The decision guide

- Share **logic** → custom hook.
- Share **UI with slots** → children / compound components.
- Share raw value to a deep tree → context.
- Everything else → props.`,
    },
    {
      id: "react-ssr",
      title: "SSR, RSC and where React is heading",
      minutes: 8,
      md: `# SSR, hydration and Server Components

## Rendering on the server vs the client

- **CSR** — ship an empty div, build the UI in the browser.
- **SSR** — server renders HTML, browser hydrates it.
- **RSC (React Server Components)** — components that render on the server
  *and never ship to the client*: zero JS for them.

## Server Component mental model

\`\`\`jsx
// server: async data, direct DB access
export default async function Page() {
  const posts = await db.post.findMany();
  return <List posts={posts} />;
}

function List({ posts }) {   // client component when it uses state
  "use client";
  const [q, setQ] = useState("");
  …
}
\`\`\`

Two grab-bag rules: server components can be \`async\`, can import secrets, cannot use state/effects.
Small leaf components that need interactivity opt in with \`"use client"\`.

## Hydration

The server-painted HTML becomes live: React attaches handlers and takes over.
If client HTML ≠ server HTML you get the classic
*"Hydration failed because the server rendered HTML didn't match the client"* —
usually a \`Date\`, random value, or browser-only API rendering differently.`,
    },
  ],
};

export const REACT_UI: SectionSeed = {
  id: "react-ui",
  title: "Building Real UI",
  lessons: [
    {
      id: "react-routing",
      title: "Routing a React app",
      minutes: 8,
      md: `# Routing

React has no router built in — a router is just a component that reads the URL and
renders the matching page. **React Router** is the common choice on the client.

## The three moving parts

\`\`\`jsx
import { BrowserRouter, Routes, Route, Link } from "react-router-dom";

export default function App() {
  return (
    <BrowserRouter>
      <nav>
        <Link to="/">Home</Link>
        <Link to="/users">Users</Link>
      </nav>
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/users" element={<Users />} />
        <Route path="/users/:id" element={<UserDetail />} />
        <Route path="*" element={<NotFound />} />
      </Routes>
    </BrowserRouter>
  );
}
\`\`\`

- \`<Link>\` renders an \`<a>\` but intercepts the click — no full page reload.
- \`:id\` is a **dynamic segment**, read with \`useParams()\`.
- \`path="*"\` is the catch-all 404.

## Reading the URL

\`\`\`jsx
import { useParams, useSearchParams, useNavigate } from "react-router";

function UserDetail() {
  const { id } = useParams();                 // /users/42  →  "42"
  const [params, setParams] = useSearchParams(); // ?tab=posts
  const navigate = useNavigate();

  return (
    <>
      <h1>User {id}</h1>
      <p>Tab: {params.get("tab") ?? "profile"}</p>
      <button onClick={() => setParams({ tab: "posts" })}>Posts</button>
      <button onClick={() => navigate(-1)}>Back</button>
    </>
  );
}
\`\`\`

## Layouts without repeating markup

A parent route renders \`<Outlet />\` where its children appear:

\`\`\`jsx
<Route element={<Shell />}>
  <Route path="/dashboard" element={<Dashboard />} />
  <Route path="/settings" element={<Settings />} />
</Route>

function Shell() {
  return (
    <div className="app">
      <Sidebar />
      <main><Outlet /></main>
    </div>
  );
}
\`\`\`

## Rules that keep routes healthy

- One \`BrowserRouter\` at the top, never inside a component that re-mounts.
- Derive everything from the URL you can: \`/users?page=2\` survives a refresh, local state does not.
- Lazy-load route components so the first paint stays small:

\`\`\`jsx
const Settings = lazy(() => import("./Settings"));
<Route path="/settings" element={<Suspense fallback={<Spinner />}><Settings /></Suspense>} />
\`\`\`

In Next.js the file tree is the router (\`app/users/[id]/page.tsx\`) and you use
\`next/link\` + \`useRouter\` — same ideas, no route config file.`,
    },
    {
      id: "react-css",
      title: "Styling React components",
      minutes: 7,
      md: `# Styling

React only gives you \`className\`. Everything else is a choice.

## The four options

| approach | looks like | best for |
|---|---|---|
| global CSS | \`import "./app.css"\` | resets, tokens, base typography |
| CSS Modules | \`import s from "./Card.module.css"\` | component-scoped styles, no naming clashes |
| utility CSS (Tailwind) | \`className="flex gap-2 rounded-xl"\` | fast iteration, consistent spacing |
| CSS-in-JS | \`styled.div\` plus a template literal | dynamic themes, colocated styles |

Most teams mix two: tokens globally, utilities or modules per component.

## Conditional classes without string soup

\`\`\`jsx
const cls = ["btn", isActive && "btn-active", disabled && "btn-disabled"]
  .filter(Boolean)
  .join(" ");

// or with a tiny helper (clsx / tailwind-merge)
<button className={cn("btn", isActive && "btn-active")} />
\`\`\`

If two utilities fight (\`p-2 p-4\`), only the last one in the stylesheet wins —
that is why projects wrap Tailwind in a \`cn()\` that merges duplicates.

## Inline styles are objects

\`\`\`jsx
<div style={{ padding: 16, background: theme === "dark" ? "#111" : "#fff" }} />
\`\`\`

Handy for values computed at render time (a progress width). The catch: a fresh
object every render is a new value, so pass it to a \`memo\` child only if it is
stable, and remember there is no hover/media-query support inline.

## Theming with data attributes

One attribute on \`<html>\` switches every token — no prop drilling, no re-render:

\`\`\`css
:root { --bg: #fff; --ink: #111; }
[data-theme="dark"] { --bg: #0b0c0f; --ink: #eee; }
body { background: var(--bg); color: var(--ink); }
\`\`\`

\`\`\`jsx
useEffect(() => {
  document.documentElement.dataset.theme = theme;
  localStorage.setItem("theme", theme);
}, [theme]);
\`\`\`

Set it **before** first paint (a tiny inline script in \`<head>\`) or the page will
flash the wrong palette.`,
    },
    {
      id: "react-a11y",
      title: "Accessibility that React makes easy",
      minutes: 7,
      md: `# Accessibility

Accessible markup is cheaper than fixing it later, and it is what your tests
should query anyway.

## Prefer the element that already works

\`\`\`jsx
<button onClick={save}>Save</button>              // keyboard + focus for free
<div onClick={save}>Save</div>                    // needs role, tabIndex, key handlers
\`\`\`

A button is focusable, fires on Enter/Space and is announced as a button. A div is
none of those until you rebuild all of it by hand.

## Label every input

\`\`\`jsx
<label htmlFor="email">Email</label>
<input id="email" type="email" autoComplete="email" />

// or wrap it — no id needed
<label>Email <input type="email" /></label>
\`\`\`

Icon-only buttons need an accessible name:

\`\`\`jsx
<button aria-label="Close dialog"><XIcon aria-hidden /></button>
\`\`\`

## Announce dynamic changes

A spinner swapped for content is invisible to a screen reader unless you say so:

\`\`\`jsx
<p role="status" aria-live="polite">
  {status === "loading" ? "Saving…" : status === "saved" ? "Saved" : ""}
</p>
\`\`\`

Keep the live region **mounted** and change its text — unmounting it means nothing
is announced.

## Focus is state you must manage

- When a dialog opens, move focus into it; when it closes, return focus to the trigger.
- Route changes should move focus to the new \`<h1>\` (or a skip link) — otherwise
  keyboard users stay at the bottom of the old page.

## Test with roles, not classes

\`\`\`jsx
expect(screen.getByRole("button", { name: /close dialog/i })).toBeVisible();
\`\`\`

If a query needs \`data-testid\` because nothing semantic fits, that is usually the
component telling you its markup could be better.`,
    },
    {
      id: "react-portals",
      title: "Portals, modals and focus traps",
      minutes: 6,
      md: `# Portals

A modal must escape the parent's CSS (overflow: hidden, transform, z-index) while
staying in the React tree. That is exactly what \`createPortal\` does:

\`\`\`jsx
import { createPortal } from "react-dom";

function Modal({ open, onClose, children }) {
  if (!open) return null;
  return createPortal(
    <div className="backdrop" onClick={onClose}>
      <div role="dialog" aria-modal="true" onClick={(e) => e.stopPropagation()}>
        {children}
      </div>
    </div>,
    document.body
  );
}
\`\`\`

## What the portal does *not* change

- **Props and context still flow normally** — the modal is still a child of its
  React parent.
- **Events bubble through the React tree**, not the DOM tree, so a click inside
  the modal can still reach an \`onClick\` on the component that rendered it.

## The checklist for a real dialog

1. Render into \`document.body\` (or a dedicated \`#modal-root\`).
2. \`role="dialog" aria-modal="true"\` + \`aria-labelledby\` pointing at the title.
3. Move focus inside on open; restore it to the trigger on close.
4. Trap Tab inside the dialog and close on \`Escape\`.
5. Lock background scroll (\`body { overflow: hidden }\`) and put it back on unmount.
6. Clicking the backdrop closes; clicking the panel does not.

\`\`\`jsx
useEffect(() => {
  const onKey = (e) => { if (e.key === "Escape") onClose(); };
  document.addEventListener("keydown", onKey);
  const previous = document.body.style.overflow;
  document.body.style.overflow = "hidden";
  return () => {
    document.removeEventListener("keydown", onKey);
    document.body.style.overflow = previous;
  };
}, [onClose]);
\`\`\`

Native \`<dialog>\` with \`showModal()\` gives you focus trapping, the backdrop and
Escape for free on modern browsers — reach for a portal when you need custom
positioning (tooltips, popovers, toasts).`,
    },
    {
      id: "react-motion",
      title: "Motion and transitions",
      minutes: 6,
      md: `# Motion

Animate for feedback, not decoration: a fade tells the user something changed.

## Start with CSS

\`\`\`css
.card { transition: transform 200ms ease, box-shadow 200ms ease; }
.card:hover { transform: translateY(-2px); }
\`\`\`

Most hover, focus and open/close states need nothing more. Toggle a class from
state and let the browser interpolate.

## Enter/exit needs help

CSS cannot animate an element that is removed from the DOM, so either keep it
mounted and switch classes, or hand the job to a library (Framer Motion,
\`react-transition-group\`):

\`\`\`jsx
// Framer Motion: mount/unmount handled for you
<AnimatePresence>
  {open && (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      exit={{ opacity: 0, y: 8 }}
    />
  )}
</AnimatePresence>
\`\`\`

## Respect the user's settings

\`\`\`css
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after { animation-duration: 0.01ms !important; transition-duration: 0.01ms !important; }
}
\`\`\`

React can read it too, for JS-driven motion:

\`\`\`jsx
const reduce = useSyncExternalStore(
  (cb) => { const m = matchMedia("(prefers-reduced-motion: reduce)"); m.addEventListener("change", cb); return () => m.removeEventListener("change", cb); },
  () => matchMedia("(prefers-reduced-motion: reduce)").matches,
  () => false
);
\`\`\`

## Keep it cheap

Animate **transform** and **opacity** (GPU-friendly). Animating \`width\`, \`height\`
or \`top\` forces layout on every frame and drops frames on mid-range phones.`,
    },
  ],
};

export const REACT_MODERN: SectionSeed = {
  id: "react-modern",
  title: "Modern React (19)",
  lessons: [
    {
      id: "react-reducer",
      title: "useReducer and state machines",
      minutes: 8,
      md: `# useReducer

When state has several fields that must change together, one \`useState\` per field
invites impossible combinations (\`loading\` true **and** \`error\` set). A reducer
keeps every transition in one testable function.

\`\`\`jsx
import { useReducer } from "react";

const initial = { status: "idle", data: [], error: null };

function reducer(state, action) {
  switch (action.type) {
    case "load":    return { ...state, status: "loading", error: null };
    case "success": return { status: "success", data: action.data, error: null };
    case "error":   return { ...state, status: "error", error: action.error };
    case "reset":   return initial;
    default:        throw new Error("Unknown action: " + action.type);
  }
}

function TodoList() {
  const [state, dispatch] = useReducer(reducer, initial);
  return <button onClick={async () => {
    dispatch({ type: "load" });
    try { dispatch({ type: "success", data: await getTodos() }); }
    catch (error) { dispatch({ type: "error", error }); }
  }}>Reload</button>;
}
\`\`\`

## Reducers compose

One \`useReducer\` at the top of a feature + context is a miniature store:

\`\`\`jsx
const Store = createContext(null);

export function Provider({ children }) {
  const [state, dispatch] = useReducer(reducer, initial);
  const value = useMemo(() => ({ state, dispatch }), [state]);
  return <Store.Provider value={value}>{children}</Store.Provider>;
}
\`\`\`

That is enough for most apps. Reach for Zustand or Redux Toolkit when you need
selector-level subscriptions (so one field changing does not re-render every
consumer) or devtools time-travel.

## useReducer vs useState

| use useState | use useReducer |
|---|---|
| one value, independent toggles | several values that change together |
| setter logic is trivial | next state depends on the previous in complex ways |
| you want it readable inline | you want to unit-test the transitions |`,
    },
    {
      id: "react-transitions",
      title: "useTransition and useDeferredValue",
      minutes: 7,
      md: `# Transitions

A keystroke that also re-renders 5,000 rows feels broken — but you usually cannot
debounce a controlled input. React can render the *slow part* at a lower priority.

## useTransition — mark an update as non-urgent

\`\`\`jsx
import { useTransition } from "react";

function Search() {
  const [query, setQuery] = useState("");
  const [results, setResults] = useState([]);
  const [isPending, startTransition] = useTransition();

  function onChange(e) {
    const next = e.target.value;
    setQuery(next);                        // urgent: keep the input responsive
    startTransition(() => {               // non-urgent: can be interrupted
      setResults(filterEverything(next));
    });
  }

  return (
    <>
      <input value={query} onChange={onChange} />
      {isPending && <Spinner />}
      <Results items={results} />
    </>
  );
}
\`\`\`

If a newer keystroke arrives, React **throws away** the half-finished low-priority
render and starts over — no stale result ever paints.

## useDeferredValue — same idea, no callback

\`\`\`jsx
const deferred = useDeferredValue(query);
const list = useMemo(() => filterEverything(deferred), [deferred]);
\`\`\`

The input reads \`query\` (instant); the list follows \`deferred\` (a frame behind).
Same component, no dispatch wiring.

## Suspense variants

\`startTransition\` also plays with \`<Suspense>\`: navigating to a page whose data
is not cached shows the old screen with a pending indicator instead of a blank
fallback — the behavior people mean by \"no layout shift navigation\".

## When **not** to use it

- Animations and clue-hunt input feedback should stay urgent.
- If the render is genuinely fast, a transition adds a frame of latency for nothing.
- Fetching is not made faster — transitions reorder *rendering*, they do not
  cancel network requests.`,
    },
    {
      id: "react-forms-actions",
      title: "Form actions, useActionState and optimistic UI",
      minutes: 9,
      md: `# Actions and forms

React 19 lets a \`<form>\` own its async submit lifecycle.

## action prop

\`\`\`jsx
async function save(formData) {
  const title = formData.get("title");
  await fetch("/api/posts", { method: "POST", body: JSON.stringify({ title }) });
}

<form action={save}>
  <input name="title" required />
  <button>Save</button>
</form>
\`\`\`

React calls \`save(formData)\` with the submitted fields, resets the form after a
successful action, and keeps a server error from crashing the page.

## useActionState — errors and pending without boilerplate

\`\`\`jsx
import { useActionState } from "react";

async function signup(_prev, formData) {
  const email = String(formData.get("email") || "");
  if (!email.includes("@")) return { error: "Enter a valid email" };
  await fetch("/api/signup", { method: "POST", body: formData });
  return { error: null };
}

function Signup() {
  const [state, formAction, isPending] = useActionState(signup, { error: null });

  return (
    <form action={formAction}>
      <input name="email" />
      {state.error && <p role="alert">{state.error}</p>}
      <button disabled={isPending}>{isPending ? "Creating…" : "Create account"}</button>
    </form>
  );
}
\`\`\`

The returned state is whatever the action returns — validation messages survive a
re-render, and \`isPending\` replaces a hand-written loading flag.

## useFormStatus — for the child that is not the form

\`\`\`jsx
import { useFormStatus } from "react-dom";

function SubmitButton() {
  const { pending } = useFormStatus();
  return <button disabled={pending}>{pending ? "Saving…" : "Save"}</button>;
}
// <form action={save}><SubmitButton /></form>
\`\`\`

## useOptimistic — show the result before the server answers

\`\`\`jsx
import { useOptimistic } from "react";

const [optimistic, addOptimistic] = useOptimistic(messages, (list, next) => [...list, next]);
function send(text) {
  addOptimistic({ id: crypto.randomUUID(), text, sending: true });
  startTransition(() => sendMessage(text));
}
\`\`\`

The optimistic entry disappears when the transition finishes — if the request
fails, the real list simply comes back, so always surface the error too.

In the Next.js App Router the same \`action\` may be a **server action** marked
\`"use server"\`; the client code is identical.`,
    },
    {
      id: "react-use-suspense",
      title: "use(), Suspense and error boundaries",
      minutes: 9,
      md: `# use() and boundaries

## use() reads a promise

\`\`\`jsx
import { use, Suspense } from "react";

function User({ userPromise }) {
  const user = use(userPromise);   // suspends until the promise resolves
  return <h1>{user.name}</h1>;
}

export function Page({ userPromise }) {
  return (
    <Suspense fallback={<Skeleton />}>
      <User userPromise={userPromise} />
    </Suspense>
  );
}
\`\`\`

Rules: do not create the promise during render (it re-creates every render and
suspends forever) — create it in a parent, an event handler, or on the server and
pass it down. Unlike hooks, \`use()\` may be called inside a loop or condition.

\`use()\` also reads context: \`const theme = use(ThemeContext);\`.

## Error boundaries catch render failures

Suspense handles \"waiting\"; an error boundary handles \"failed\". React only ships
the class form:

\`\`\`jsx
class Boundary extends Component {
  state = { error: null };
  static getDerivedStateFromError(error) { return { error }; }
  componentDidCatch(error, info) { report(error, info); }
  render() {
    if (this.state.error) return <p>Something broke: {this.state.error.message}</p>;
    return this.props.children;
  }
}
\`\`\`

Use \`react-error-boundary\` to get \`<ErrorBoundary fallback={…} onReset={…}>\`
without writing the class.

## What boundaries do and do not catch

| caught | not caught |
|---|---|
| errors thrown while rendering | errors in event handlers |
| errors in lifecycle methods | errors in async callbacks (\`setTimeout\`) |
| errors in \`use()\` / lazy loading | errors in the boundary itself |

Event-handler errors still need \`try/catch\` plus a toast or inline message.

## Where to place them

One boundary per **route panel** and one around any \`<Suspense>\` that loads data —
so one broken widget blanks its own box, not the whole page.`,
    },
    {
      id: "react-typescript",
      title: "React with TypeScript",
      minutes: 8,
      md: `# React + TypeScript

Types turn prop mistakes into compile errors instead of blank screens.

## Props

\`\`\`tsx
type ButtonProps = {
  label: string;
  tone?: "primary" | "ghost";        // union beats string
  onClick?: () => void;
  children?: React.ReactNode;
};

export function Button({ label, tone = "primary", onClick }: ButtonProps) {
  return <button data-tone={tone} onClick={onClick}>{label}</button>;
}
\`\`\`

Need everything a native \`<button>\` accepts? Intersect, do not retype:

\`\`\`tsx
type Props = React.ComponentProps<"button"> & { loading?: boolean };
\`\`\`

## Events

\`\`\`tsx
function Search({ onChange }: { onChange: (value: string) => void }) {
  return <input onChange={(e: React.ChangeEvent<HTMLInputElement>) => onChange(e.target.value)} />;
}
function onKey(e: React.KeyboardEvent<HTMLInputElement>) {
  if (e.key === "Enter") e.currentTarget.blur();
}
\`\`\`

Prefer \`e.currentTarget\` over \`e.target\` — it is typed as the element the handler
was attached to.

## State as a discriminated union

This is where types earn their keep — impossible states stop compiling:

\`\`\`tsx
type State =
  | { status: "idle" }
  | { status: "loading" }
  | { status: "error"; error: string }
  | { status: "success"; data: Post[] };

if (state.status === "success") state.data.map((p) => p.id);  // narrowed, no optional chaining
\`\`\`

## Hooks and generics

\`\`\`tsx
function useLocalStorage<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(() => {
    const raw = localStorage.getItem(key);
    return raw ? (JSON.parse(raw) as T) : initial;
  });
  useEffect(() => { localStorage.setItem(key, JSON.stringify(value)); }, [key, value]);
  return [value, setValue] as const;
}
const [theme, setTheme] = useLocalStorage<"light" | "dark">("theme", "light");
\`\`\`

\`as const\` keeps the tuple from widening to an array — otherwise \`setTheme\` would
arrive typed as \`Dispatch<SetStateAction<…>> | undefined\`.

## Three habits

- \`strict\` in \`tsconfig\` — half the value is gone without it.
- Type the boundary (props, return values), let inference handle locals.
- No \`any\` to silence a real mismatch; fix the shape instead.`,
    },
  ],
};

export const REACT_SECTIONS: SectionSeed[] = [
  REACT_BASICS,
  REACT_TOOLING,
  REACT_ADVANCED,
  REACT_UI,
  REACT_MODERN,
  REACT_PRACTICE,
];
