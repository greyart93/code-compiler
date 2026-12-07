/**
 * Follow-along build recipes: short, ordered steps that produce one working
 * thing. Content is code (like courses), not rows, so a fix ships with a
 * deploy and nothing here needs a migration.
 *
 * Ordering is the product: `category` decides both the badge and the reading
 * order on /build, from HTML basics through to real-world projects. The bulk
 * of the recipes live in ./build/*, one module per category; the seed recipes
 * below shipped with the first version of /build and stay here.
 */
import { BASICS_RECIPES } from "./build/recipes-basics";
import { LAYOUT_RECIPES } from "./build/recipes-layout";
import { COMPONENTS_RECIPES } from "./build/recipes-components";
import { INTERACTIONS_RECIPES } from "./build/recipes-interactions";
import { FORMS_RECIPES } from "./build/recipes-forms";
import { PROJECT_RECIPES } from "./build/recipes-projects";
import { BASICS_MORE_RECIPES } from "./build/recipes-basics-more";
import { BASICS_FUNDAMENTALS_RECIPES } from "./build/recipes-basics-fundamentals";
import { LAYOUT_MORE_RECIPES } from "./build/recipes-layout-more";
import { COMPONENTS_MORE_RECIPES } from "./build/recipes-components-more";
import { INTERACTIONS_MORE_RECIPES } from "./build/recipes-interactions-more";
import { FORMS_MORE_RECIPES } from "./build/recipes-forms-more";
import { PROJECTS_MORE_RECIPES } from "./build/recipes-projects-more";
import { CSS_ONLY_RECIPES } from "./build/recipes-css-only";
import { A11Y_RECIPES } from "./build/recipes-a11y";
import { ANIMATION_RECIPES } from "./build/recipes-animation";

/** Joins lines into markdown, so fences and inline code need no escaping. */
const md = (...lines: string[]) => lines.join("\n");

export type BuildCategoryId =
  | "basics"
  | "layout"
  | "components"
  | "interactions"
  | "forms"
  | "projects"
  | "css-only"
  | "a11y"
  | "animation";

export type BuildStep = {
  id: string;
  title: string;
  /** Obsidian-ish markdown: fenced code blocks are highlighted by RichContent. */
  md: string;
};

export type BuildRecipe = {
  slug: string;
  title: string;
  category: BuildCategoryId;
  summary: string;
  minutes: number;
  stack: string[];
  steps: BuildStep[];
};

export const BUILD_CATEGORIES: {
  id: BuildCategoryId;
  label: string;
  blurb: string;
}[] = [
  {
    id: "basics",
    label: "HTML & CSS Basics",
    blurb: "The pieces every page needs: a hero, cards, a form, a footer, buttons, badges, breadcrumbs.",
  },
  {
    id: "layout",
    label: "Layout & Responsive Design",
    blurb: "Grid and flex put to work: columns, the holy grail, galleries, sidebars, tables that stack.",
  },
  {
    id: "components",
    label: "Components & UI Patterns",
    blurb: "Dialogs, menus, tabs, tooltips, toasts and loaders — the widgets with behaviour and edge cases.",
  },
  {
    id: "interactions",
    label: "JavaScript Interactions",
    blurb: "State, events and data: counters, todos, validation, search, timers and fetching.",
  },
  {
    id: "forms",
    label: "Forms & Inputs",
    blurb: "Wizards, strength meters, custom controls, uploads, sliders and pickers.",
  },
  {
    id: "projects",
    label: "Advanced & Real-World Projects",
    blurb: "Whole apps: APIs, storage, drag and drop, and the failure states production adds.",
  },
  {
    id: "css-only",
    label: "CSS-Only Challenges",
    blurb: "Interactive UI with no JavaScript: radios, :target, :focus-within and scroll snap.",
  },
  {
    id: "a11y",
    label: "Accessibility & Best Practices",
    blurb: "Focus, labels, live regions, motion preferences — the checks that make a component usable.",
  },
  {
    id: "animation",
    label: "Animation & Transitions",
    blurb: "Compositor-friendly motion that still shows its content when motion is turned off.",
  },
];

const SEED_RECIPES: BuildRecipe[] = [
  // ───────────────────────────── seed ────────────────────────────────────────
  {
    slug: "center-a-div",
    title: "Center a div",
    category: "basics",
    summary:
      "Five ways to center, and the one line that decides which you should use. Build the card, then break it with long content and a narrow window.",
    minutes: 7,
    stack: ["CSS"],
    steps: [
      {
        id: "flexbox",
        title: "Flexbox: one axis, both directions",
        md: md(
          "Create the container, make it a flex box, and center on both axes. `min-height` rather than `height` keeps the layout from clipping when the child grows.",
          "```css",
          ".stage {",
          "  display: flex;",
          "  align-items: center;      /* the cross axis (vertical here) */",
          "  justify-content: center;  /* the main axis (horizontal) */",
          "  min-height: 100vh;",
          "  padding: 24px;",
          "}",
          "```",
          "**Check:** the card sits in the middle at any window size, and when the card is taller than the window you can still scroll to its top."
        ),
      },
      {
        id: "grid",
        title: "Grid: the shortest version",
        md: md(
          "Grid centers on both axes with one declaration. `place-items` is `align-items` + `justify-items`, which is what you almost always mean.",
          "```css",
          ".stage {",
          "  display: grid;",
          "  place-items: center;",
          "  min-height: 100vh;",
          "}",
          "```",
          "**Gotcha:** on a container with `overflow: auto`, a centered child taller than the container overflows in *both* directions and the top becomes unreachable. `place-items: center` plus `margin: auto` on the child is the safe combination there:",
          "```css",
          ".stage { display: grid; overflow: auto; min-height: 100vh; }",
          ".stage > .card { margin: auto; }",
          "```"
        ),
      },
      {
        id: "absolute",
        title: "Absolute + transform, for overlays",
        md: md(
          "When the centered thing must float over other content (a dialog, a tooltip, a loading shade), take it out of flow. The `-50%` translate is what makes it exact for any child size, which `top: 50%` alone does not.",
          "```css",
          ".stage { position: relative; }",
          ".card {",
          "  position: absolute;",
          "  top: 50%;",
          "  left: 50%;",
          "  transform: translate(-50%, -50%);",
          "}",
          "```",
          "**Check:** give the card a long word (a 60-character URL). It must not push the card off-center; add `max-width` and `overflow-wrap: anywhere` if it does."
        ),
      },
      {
        id: "text",
        title: "A single line of text",
        md: md(
          "For one line, no layout container is needed: `text-align` handles horizontal, `line-height` equal to the height handles vertical.",
          "```css",
          ".badge {",
          "  text-align: center;",
          "  line-height: 40px;  /* same as height */",
          "  height: 40px;",
          "}",
          "```",
          "This breaks the moment the text wraps — which is the point at which you should switch to flex. Never use it for more than one line."
        ),
      },
      {
        id: "choose",
        title: "Which one to reach for",
        md: md(
          "A short decision list beats memorising four snippets:",
          "- **Flow content on a page** → flex with `min-height` and padding.",
          "- **A card in a fixed area** → grid with `place-items: center`.",
          "- **Something floating over other content** → absolute + translate.",
          "- **One line of text** → `text-align` + `line-height`.",
          "",
          "**Done when:** you can center a card three ways from memory and explain why flex is the default. Next recipe: put something above it — a navbar."
        ),
      },
    ],
  },
  {
    slug: "responsive-navbar",
    title: "A responsive navbar",
    category: "basics",
    summary:
      "A brand, a few links and a menu button that actually works on a phone: proper markup, a real toggle with ARIA, and a fix for the anchor hidden under the sticky bar.",
    minutes: 15,
    stack: ["HTML", "CSS", "JavaScript"],
    steps: [
      {
        id: "markup",
        title: "Markup first: a header, a list, a button",
        md: md(
          "Write the semantic version before styling anything. A `<header>` with a `<nav>` and a list, plus one button that only exists on small screens.",
          "```html",
          "<header class=\"site-nav\">",
          "  <a class=\"brand\" href=\"/\">CodeVit</a>",
          "",
          "  <button class=\"nav-toggle\" aria-expanded=\"false\" aria-controls=\"nav-panel\">",
          "    Menu",
          "  </button>",
          "",
          "  <nav id=\"nav-panel\" class=\"nav-panel\" aria-label=\"Main\">",
          "    <ul>",
          "      <li><a href=\"/learn\">Learn</a></li>",
          "      <li><a href=\"/build\">Build</a></li>",
          "      <li><a href=\"/blog\">Blog</a></li>",
          "    </ul>",
          "  </nav>",
          "</header>",
          "```",
          "`aria-expanded` and `aria-controls` are the contract with screen readers: they say \"this button opens that panel, and here is whether it is open\". Without them the button is just a clickable word."
        ),
      },
      {
        id: "layout",
        title: "Lay it out with flex",
        md: md(
          "Three items on one row: brand, panel, button. `margin-left: auto` on the panel pushes it (and everything after it) to the right, which is cheaper than `justify-content: space-between` when the brand is the only left item.",
          "```css",
          ".site-nav {",
          "  display: flex;",
          "  align-items: center;",
          "  gap: 16px;",
          "  padding: 12px 20px;",
          "}",
          ".nav-panel ul {",
          "  display: flex;",
          "  gap: 20px;",
          "  list-style: none;",
          "  margin: 0;",
          "  padding: 0;",
          "}",
          ".nav-panel { margin-left: auto; }",
          "```",
          "**Check:** with a wide window the links sit right-aligned, vertically centered with the brand."
        ),
      },
      {
        id: "mobile",
        title: "Collapse it on small screens",
        md: md(
          "The mobile panel is the same markup, stacked. Hide the list and show the toggle by default; undo both at the breakpoint. One stylesheet, no duplicated nav.",
          "```css",
          ".nav-toggle { display: inline-flex; margin-left: auto; }",
          ".nav-panel { display: none; width: 100%; }",
          ".nav-panel[data-open=\"true\"] { display: block; }",
          ".nav-panel ul { flex-direction: column; padding: 12px 0; }",
          "",
          "@media (min-width: 768px) {",
          "  .nav-toggle { display: none; }",
          "  .nav-panel, .nav-panel[data-open=\"true\"] {",
          "    display: block;",
          "    width: auto;",
          "    margin-left: auto;",
          "  }",
          "  .nav-panel ul { flex-direction: row; padding: 0; }",
          "}",
          "```",
          "The `[data-open]` rule is repeated inside the media query on purpose: on desktop the panel is always shown, so an open/closed attribute must not be able to hide it after a resize."
        ),
      },
      {
        id: "toggle",
        title: "Make the toggle honest",
        md: md(
          "Opening is one attribute. The interesting part is everything that should also close it — a link tap, Escape, a click outside, and a resize to desktop.",
          "```js",
          "const toggle = document.querySelector('.nav-toggle');",
          "const panel = document.querySelector('#nav-panel');",
          "",
          "function setOpen(open) {",
          "  panel.dataset.open = String(open);",
          "  toggle.setAttribute('aria-expanded', String(open));",
          "}",
          "",
          "toggle.addEventListener('click', () => {",
          "  setOpen(panel.dataset.open !== 'true');",
          "});",
          "panel.addEventListener('click', (event) => {",
          "  if (event.target.closest('a')) setOpen(false);",
          "});",
          "document.addEventListener('keydown', (event) => {",
          "  if (event.key === 'Escape') setOpen(false);",
          "});",
          "const desktop = window.matchMedia('(min-width: 768px)');",
          "desktop.addEventListener('change', (event) => {",
          "  if (event.matches) setOpen(false);",
          "});",
          "```",
          "**Check:** open the menu, then press Escape — it closes and the button's `aria-expanded` reads `false`. Open it again and press Tab: focus must reach the links."
        ),
      },
      {
        id: "sticky",
        title: "Pin it, and fix the anchor you just broke",
        md: md(
          "`position: sticky` needs the header to be a direct child of the scrolling container; inside a wrapper with `overflow: hidden` it silently does nothing.",
          "```css",
          ".site-nav {",
          "  position: sticky;",
          "  top: 0;",
          "  z-index: 10;",
          "  background: white;",
          "  border-bottom: 1px solid #e5e5e5;",
          "}",
          "html { scroll-padding-top: 72px; }",
          "```",
          "`scroll-padding-top` is the one line most people miss: without it, in-page links and `#section` URLs scroll the target *under* the sticky bar.",
          "**Done when:** on a 375 px window the menu opens, closes on a link, Escape and resize, and clicking an anchor lands below the bar instead of behind it."
        ),
      },
    ],
  },
  // ─────────────────────────── intermediate ─────────────────────────────────
  {
    slug: "pagination",
    title: "Pagination",
    category: "components",
    summary:
      "Slice a list into pages, render a page window with ellipses, keep the page in the URL, and survive the cases that break naive versions: page 999, an empty list, deleting the last item.",
    minutes: 18,
    stack: ["React", "TypeScript"],
    steps: [
      {
        id: "slice",
        title: "Start with the slice, not the buttons",
        md: md(
          "Pagination is two numbers and one `slice`. Get that right and the buttons are decoration.",
          "```tsx",
          "const PAGE_SIZE = 10;",
          "",
          "const start = (page - 1) * PAGE_SIZE;",
          "const visible = items.slice(start, start + PAGE_SIZE);",
          "const totalPages = Math.max(1, Math.ceil(items.length / PAGE_SIZE));",
          "```",
          "`Math.max(1, …)` matters: an empty list has zero pages by arithmetic, but the UI should say \"page 1 of 1\" with an empty state, not \"page 1 of 0\"."
        ),
      },
      {
        id: "window",
        title: "A page window that survives 200 pages",
        md: md(
          "Rendering every page number breaks at scale. Render a window around the current page, always with the first and last, and an ellipsis where numbers were skipped.",
          "```ts",
          "export function pageWindow(page: number, total: number): (number | 'gap')[] {",
          "  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);",
          "",
          "  const pages = new Set<number>([1, total, page, page - 1, page + 1]);",
          "  const sorted = [...pages].filter((p) => p >= 1 && p <= total).sort((a, b) => a - b);",
          "",
          "  const out: (number | 'gap')[] = [];",
          "  for (const p of sorted) {",
          "    const prev = out[out.length - 1];",
          "    if (typeof prev === 'number' && p - prev > 1) out.push('gap');",
          "    out.push(p);",
          "  }",
          "  return out;",
          "}",
          "```",
          "**Check:** `pageWindow(1, 20)` → `1 2 gap 20`; `pageWindow(10, 20)` → `1 gap 9 10 11 gap 20`. Two ellipses, no duplicates, current page always present."
        ),
      },
      {
        id: "component",
        title: "The component, with disabled states",
        md: md(
          "Previous/next are the controls people actually use, so they must be real buttons with a disabled state — not links that navigate to page 0.",
          "```tsx",
          "function Pager({ page, total, onChange }: {",
          "  page: number; total: number; onChange: (next: number) => void;",
          "}) {",
          "  return (",
          "    <nav aria-label='Pagination' className='flex items-center gap-2'>",
          "      <button disabled={page <= 1} onClick={() => onChange(page - 1)}>Previous</button>",
          "      {pageWindow(page, total).map((entry, i) =>",
          "        entry === 'gap' ? (",
          "          <span key={'gap-' + i} aria-hidden>…</span>",
          "        ) : (",
          "          <button",
          "            key={entry}",
          "            aria-current={entry === page ? 'page' : undefined}",
          "            onClick={() => onChange(entry)}",
          "          >",
          "            {entry}",
          "          </button>",
          "        )",
          "      )}",
          "      <button disabled={page >= total} onClick={() => onChange(page + 1)}>Next</button>",
          "    </nav>",
          "  );",
          "}",
          "```",
          "`aria-current=\"page\"` is what tells a screen reader which number is the current one; the visual highlight is CSS on that attribute."
        ),
      },
      {
        id: "url",
        title: "Keep the page in the URL",
        md: md(
          "State-only pagination loses the page on reload and cannot be shared. Read it from the query string, write it back with `replace` so Back is not a page-by-page undo.",
          "```tsx",
          "const searchParams = useSearchParams();",
          "const router = useRouter();",
          "const raw = Number(searchParams.get('page') ?? '1');",
          "const requested = Number.isFinite(raw) && raw > 0 ? Math.floor(raw) : 1;",
          "",
          "useEffect(() => {",
          "  if (requested > totalPages) {",
          "    const params = new URLSearchParams(searchParams);",
          "    params.set('page', String(totalPages));",
          "    router.replace('?' + params.toString(), { scroll: false });",
          "  }",
          "}, [requested, totalPages]);",
          "```",
          "Clamping the URL (instead of silently rendering page 1) keeps the address bar and the list in agreement after someone deletes the last item on the last page."
        ),
      },
      {
        id: "edges",
        title: "The four edge cases",
        md: md(
          "Every broken pagination you have seen is one of these:",
          "1. **Page beyond the end** — clamp, as above, or `?page=999` shows an empty list with working controls.",
          "2. **Empty list** — one page, an empty state, and Previous/Next both disabled.",
          "3. **Deleting the last row of the last page** — recompute `totalPages` from the new data and move back one page.",
          "4. **Scroll position** — after a page change, `window.scrollTo({ top: 0 })` unless the pager is sticky; otherwise the reader lands mid-list.",
          "",
          "**Done when:** you can load `?page=3`, reload (still page 3), delete items until the page disappears, and land on a page that exists."
        ),
      },
    ],
  },
  {
    slug: "debounced-search",
    title: "Debounced search",
    category: "interactions",
    summary:
      "Stop firing a request per keystroke, then handle the two things debouncing does not fix: responses arriving out of order, and a loading state that lies.",
    minutes: 16,
    stack: ["React", "TypeScript"],
    steps: [
      {
        id: "naive",
        title: "See the problem first",
        md: md(
          "Fetching inside `onChange` sends one request per character. Typing \"pagination\" is ten requests, nine of them already stale before they land.",
          "```tsx",
          "<input",
          "  value={query}",
          "  onChange={(event) => {",
          "    setQuery(event.target.value);",
          "    void search(event.target.value);  // one per keystroke",
          "  }}",
          "/>",
          "```",
          "Slow is not the only cost: responses can arrive out of order, so the results for \"pag\" can overwrite the results for \"pagination\"."
        ),
      },
      {
        id: "debounce",
        title: "Debounce in ten lines",
        md: md(
          "A debounce keeps a timer and resets it on every call; only a pause longer than the delay runs the function. The returned `cancel` is not optional — it is how you clean up.",
          "```ts",
          "export function debounce<T extends (...args: never[]) => void>(fn: T, delay: number) {",
          "  let timer: ReturnType<typeof setTimeout> | undefined;",
          "",
          "  const wrapped = (...args: Parameters<T>) => {",
          "    clearTimeout(timer);",
          "    timer = setTimeout(() => fn(...args), delay);",
          "  };",
          "  wrapped.cancel = () => clearTimeout(timer);",
          "  return wrapped as typeof wrapped & { cancel: () => void };",
          "}",
          "```",
          "300 ms is the usual starting point. Below ~150 ms you have not saved much; above ~500 ms typing feels disconnected."
        ),
      },
      {
        id: "hook",
        title: "In React, debounce the value — not the effect",
        md: md(
          "The clean version debounces the *value*, then lets a normal effect react to it. No timer inside the effect, no stale closure.",
          "```tsx",
          "export function useDebouncedValue<T>(value: T, delay = 300) {",
          "  const [debounced, setDebounced] = useState(value);",
          "",
          "  useEffect(() => {",
          "    const timer = setTimeout(() => setDebounced(value), delay);",
          "    return () => clearTimeout(timer);   // the cleanup IS the debounce",
          "  }, [value, delay]);",
          "",
          "  return debounced;",
          "}",
          "```",
          "This also gives you a free \"is the user still typing?\" signal: `value !== debounced` means a request is about to happen."
        ),
      },
      {
        id: "abort",
        title: "Cancel the request that lost",
        md: md(
          "Debouncing cuts requests; it does not order them. Two responses can still race (a slow first request, a fast second). Abort the previous one and ignore anything from an older query.",
          "```tsx",
          "useEffect(() => {",
          "  if (!debounced.trim()) { setResults([]); return; }",
          "",
          "  const controller = new AbortController();",
          "  setLoading(true);",
          "",
          "  fetch('/api/search?q=' + encodeURIComponent(debounced), {",
          "    signal: controller.signal,",
          "  })",
          "    .then((res) => res.json())",
          "    .then((data) => { setResults(data.items); setLoading(false); })",
          "    .catch((error) => {",
          "      if (error.name !== 'AbortError') setLoading(false);",
          "    });",
          "",
          "  return () => controller.abort();",
          "}, [debounced]);",
          "```",
          "The abort in the cleanup runs before the next effect, so only the newest query can write state."
        ),
      },
      {
        id: "ux",
        title: "Make the states tell the truth",
        md: md(
          "A search box has more states than \"results\", and confusing them is what makes a UI feel broken:",
          "- **Typing** (`query !== debounced`): keep the old results, show a subtle spinner. Clearing them to a skeleton makes the page flicker on every key.",
          "- **No results**: say which query found nothing — \"No matches for *pagiantion*\" — and offer a correction hint.",
          "- **Empty query**: show recent/popular items, not \"0 results\".",
          "- **Error**: a retry button, and keep what was on screen.",
          "",
          "**Done when:** throttling the network to Slow 3G and typing fast leaves the final query's results on screen — never an older query's."
        ),
      },
    ],
  },
  {
    slug: "modal-dialog",
    title: "A modal dialog",
    category: "components",
    summary:
      "A dialog that behaves: focus moves in, Tab cannot escape, Escape closes, the page behind cannot scroll, and focus returns to the button that opened it.",
    minutes: 15,
    stack: ["React", "Accessibility"],
    steps: [
      {
        id: "semantics",
        title: "Give it a name and a role",
        md: md(
          "A `<div>` with a high z-index is a visual box, not a dialog. Assistive tech needs to know what it is and what it is for.",
          "```tsx",
          "<div role='dialog' aria-modal='true' aria-labelledby='confirm-title'>",
          "  <h2 id='confirm-title'>Delete this list?</h2>",
          "  <p>The videos stay in your library.</p>",
          "  <button>Cancel</button>",
          "  <button>Delete</button>",
          "</div>",
          "```",
          "`aria-modal` tells a screen reader to ignore the page behind it. That claim is only true if you also stop Tab from leaving — which is step 3."
        ),
      },
      {
        id: "portal",
        title: "Portal it to the body",
        md: md(
          "Rendered where it is declared, a modal inherits every ancestor's `overflow`, `transform` and `z-index`. A `transform` on any ancestor even makes `position: fixed` behave like `absolute`.",
          "```tsx",
          "import { createPortal } from 'react-dom';",
          "",
          "export function Modal({ open, children }: { open: boolean; children: React.ReactNode }) {",
          "  if (!open) return null;",
          "  return createPortal(",
          "    <div className='modal-overlay'>{children}</div>,",
          "    document.body,",
          "  );",
          "}",
          "```",
          "Now the styles are predictable: the overlay is a viewport-fixed layer, nothing between it and `<body>` can move it."
        ),
      },
      {
        id: "focus",
        title: "Trap focus, and give it back",
        md: md(
          "Move focus into the dialog on open, cycle Tab inside it, and restore focus to the trigger on close. Otherwise a keyboard user tabs into the page behind and cannot see where they are.",
          "```tsx",
          "useEffect(() => {",
          "  if (!open) return;",
          "  const trigger = document.activeElement as HTMLElement | null;",
          "  const panel = panelRef.current;",
          "  panel?.querySelector<HTMLElement>('button, [href], input, select, textarea, [tabindex]:not([tabindex=\"-1\"])')?.focus();",
          "",
          "  const onKey = (event: KeyboardEvent) => {",
          "    if (event.key === 'Escape') return close();",
          "    if (event.key !== 'Tab' || !panel) return;",
          "",
          "    const items = [...panel.querySelectorAll<HTMLElement>('button, [href], input')]",
          "      .filter((el) => !el.hasAttribute('disabled'));",
          "    if (items.length === 0) return;",
          "",
          "    const first = items[0];",
          "    const last = items[items.length - 1];",
          "    if (event.shiftKey && document.activeElement === first) {",
          "      event.preventDefault(); last.focus();",
          "    } else if (!event.shiftKey && document.activeElement === last) {",
          "      event.preventDefault(); first.focus();",
          "    }",
          "  };",
          "",
          "  document.addEventListener('keydown', onKey);",
          "  return () => {",
          "    document.removeEventListener('keydown', onKey);",
          "    trigger?.focus();",
          "  };",
          "}, [open]);",
          "```"
        ),
      },
      {
        id: "scroll",
        title: "Lock the page behind it",
        md: md(
          "Without a scroll lock, a wheel gesture outside the dialog scrolls the page and the dialog appears to drift. Save the previous value and restore it, so nested or sequential dialogs cannot leave the page frozen.",
          "```tsx",
          "useEffect(() => {",
          "  if (!open) return;",
          "  const previous = document.body.style.overflow;",
          "  document.body.style.overflow = 'hidden';",
          "  return () => { document.body.style.overflow = previous; };",
          "}, [open]);",
          "```",
          "Clicking the backdrop should close the dialog; clicking the panel must not. Compare `event.target === event.currentTarget` rather than stopping propagation on the panel — fewer surprises inside."
        ),
      },
      {
        id: "native",
        title: "Or let the browser do it",
        md: md(
          "Modern browsers ship `<dialog>`: `showModal()` gives you a focus trap, an inert page behind, Escape handling and a `::backdrop` for free.",
          "```tsx",
          "function ConfirmDialog({ open, onClose }: { open: boolean; onClose: () => void }) {",
          "  const ref = useRef<HTMLDialogElement>(null);",
          "",
          "  useEffect(() => {",
          "    const el = ref.current;",
          "    if (!el) return;",
          "    if (open && !el.open) el.showModal();",
          "    if (!open && el.open) el.close();",
          "  }, [open]);",
          "",
          "  return (",
          "    <dialog ref={ref} onClose={onClose} onCancel={onClose}>",
          "      <h2>Delete this list?</h2>",
          "      <form method='dialog'>",
          "        <button value='cancel'>Cancel</button>",
          "        <button value='delete'>Delete</button>",
          "      </form>",
          "    </dialog>",
          "  );",
          "}",
          "```",
          "What it does not do: style itself, return focus to the trigger automatically, or animate. **Done when:** with only a keyboard you can open the dialog, tab in a loop, press Escape, and land back on the button you opened it with."
        ),
      },
    ],
  },
  {
    slug: "theme-toggle",
    title: "A dark-mode toggle",
    category: "interactions",
    summary:
      "One set of CSS variables, a persisted choice, and the inline script that stops the white flash before your app hydrates.",
    minutes: 14,
    stack: ["CSS", "React"],
    steps: [
      {
        id: "variables",
        title: "Define the colours once",
        md: md(
          "Theme switching is a variable swap, not a second stylesheet. Name variables by role, never by colour: `--surface`, not `--white`.",
          "```css",
          ":root {",
          "  --surface: #ffffff;",
          "  --ink: #111113;",
          "  --border: #e4e4e7;",
          "  color-scheme: light;",
          "}",
          "",
          "[data-theme='dark'] {",
          "  --surface: #111113;",
          "  --ink: #f4f4f5;",
          "  --border: #27272a;",
          "  color-scheme: dark;",
          "}",
          "",
          "body { background: var(--surface); color: var(--ink); }",
          "```",
          "`color-scheme` is the detail that makes native scrollbars, form controls and the caret match the page instead of staying light."
        ),
      },
      {
        id: "toggle",
        title: "Toggle an attribute on <html>",
        md: md(
          "The attribute goes on `<html>`, not `<body>`: the browser paints the root background before body styles exist, and a body-only theme flashes on load.",
          "```tsx",
          "const [theme, setTheme] = useState<'light' | 'dark'>('light');",
          "",
          "useEffect(() => {",
          "  document.documentElement.dataset.theme = theme;",
          "  localStorage.setItem('theme', theme);",
          "}, [theme]);",
          "```",
          "Persist the value where the *next* page load can read it synchronously — `localStorage`, not component state."
        ),
      },
      {
        id: "no-flash",
        title: "Stop the flash before first paint",
        md: md(
          "A `useEffect` runs after paint, so a dark-mode user sees a white frame on every navigation. Read the stored choice with a blocking inline script in `<head>`, before anything renders.",
          "```html",
          "<script>",
          "  (function () {",
          "    try {",
          "      var saved = localStorage.getItem('theme');",
          "      var dark = saved",
          "        ? saved === 'dark'",
          "        : window.matchMedia('(prefers-color-scheme: dark)').matches;",
          "      document.documentElement.dataset.theme = dark ? 'dark' : 'light';",
          "    } catch (e) {}",
          "  })();",
          "</script>",
          "```",
          "In Next.js, put the same string in `<head>` via your root layout (or a small client component that renders the raw `<script>` with `dangerouslySetInnerHTML`). Keep it tiny — it blocks rendering."
        ),
      },
      {
        id: "system",
        title: "Three states, not two",
        md: md(
          "Users expect \"follow my OS\" until they choose explicitly. Store `null` for system, `'dark'`/`'light'` for a choice, and remove the key when they switch back to system.",
          "```tsx",
          "function apply(theme: 'light' | 'dark' | null) {",
          "  const dark =",
          "    theme === null",
          "      ? window.matchMedia('(prefers-color-scheme: dark)').matches",
          "      : theme === 'dark';",
          "  document.documentElement.dataset.theme = dark ? 'dark' : 'light';",
          "",
          "  if (theme === null) localStorage.removeItem('theme');",
          "  else localStorage.setItem('theme', theme);",
          "}",
          "```",
          "Also listen for OS changes while the user has no explicit choice — otherwise the app ignores a sunset-mode switch until reload."
        ),
      },
      {
        id: "check",
        title: "Check it like a user",
        md: md(
          "1. Set the OS to dark, load the page: no white flash (throttle to Slow 3G to see it clearly if your machine is fast).",
          "2. Toggle to light, reload: still light.",
          "3. Clear the saved key, reload with the OS in light mode: light, and the toggle shows \"system\".",
          "4. Tab through a form in dark mode: the input background, caret and scrollbar match.",
          "",
          "**Done when:** reloading never shows the wrong theme, even for one frame."
        ),
      },
    ],
  },
  // ───────────────────────────── advanced ───────────────────────────────────
  {
    slug: "infinite-scroll",
    title: "Infinite scroll",
    category: "interactions",
    summary:
      "Cursor pagination, an IntersectionObserver sentinel, and the guards that stop it from firing five requests at once or looping forever at the end of the list.",
    minutes: 22,
    stack: ["React", "TypeScript"],
    steps: [
      {
        id: "cursor",
        title: "Paginate by cursor, not offset",
        md: md(
          "Offset pagination (`?page=3`) duplicates and skips rows when items are inserted while reading. A cursor — the last id you saw — is stable under inserts.",
          "```ts",
          "type Page = { items: Item[]; nextCursor: string | null };",
          "",
          "// server",
          "const rows = await db.item.findMany({",
          "  take: 20,",
          "  ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),",
          "  orderBy: { createdAt: 'desc' },",
          "});",
          "```",
          "`nextCursor: null` is the only reliable \"this is the end\" signal. Deriving it from `items.length < 20` breaks when a page happens to be short."
        ),
      },
      {
        id: "observer",
        title: "Watch a sentinel, not the scroll event",
        md: md(
          "A scroll listener fires dozens of times a second and forces layout reads. An observer tells you exactly when a 1 px element enters the viewport.",
          "```tsx",
          "const sentinelRef = useRef<HTMLDivElement>(null);",
          "",
          "useEffect(() => {",
          "  const el = sentinelRef.current;",
          "  if (!el) return;",
          "",
          "  const observer = new IntersectionObserver(",
          "    (entries) => {",
          "      if (entries[0]?.isIntersecting) void loadMore();",
          "    },",
          "    { rootMargin: '400px 0px' },   // start early: the user should never see the end",
          "  );",
          "  observer.observe(el);",
          "  return () => observer.disconnect();",
          "}, [loadMore]);",
          "```",
          "`rootMargin` buys you the load time: 400 px of runway is about one flick of a trackpad."
        ),
      },
      {
        id: "append",
        title: "Append, dedupe, and stop",
        md: md(
          "Two things make this correct: an in-flight guard (the observer fires repeatedly while the sentinel is visible) and dedupe by id (a retry after a partial failure must not double a page).",
          "```tsx",
          "const [items, setItems] = useState<Item[]>([]);",
          "const [cursor, setCursor] = useState<string | null>(null);",
          "const [done, setDone] = useState(false);",
          "const inFlight = useRef(false);",
          "",
          "async function loadMore() {",
          "  if (inFlight.current || done) return;",
          "  inFlight.current = true;",
          "  try {",
          "    const res = await fetch('/api/items?take=20' + (cursor ? '&cursor=' + cursor : ''));",
          "    const page: Page = await res.json();",
          "",
          "    setItems((prev) => {",
          "      const seen = new Set(prev.map((item) => item.id));",
          "      return [...prev, ...page.items.filter((item) => !seen.has(item.id))];",
          "    });",
          "    setCursor(page.nextCursor);",
          "    if (!page.nextCursor) setDone(true);",
          "  } finally {",
          "    inFlight.current = false;",
          "  }",
          "}",
          "```",
          "The `finally` is load-bearing: without it, one failed request blocks every later attempt."
        ),
      },
      {
        id: "errors",
        title: "Failures, retries and the double-mount",
        md: md(
          "Three production failures you will meet on day one:",
          "1. **Strict mode double-invokes effects** in development, so the first fetch can run twice — the in-flight ref handles it, and so does an `AbortController` on unmount.",
          "2. **A failed page** must show a retry row, not silently stop loading; the sentinel stays visible, so it will keep firing — guard on `status === 'error'` and require a click.",
          "3. **Empty first page** is not \"end of list\"; distinguish `items.length === 0 && !done` (empty state) from `done` (footer).",
          "",
          "```tsx",
          "if (firstPageEmpty) return <Empty title='Nothing here yet' />;",
          "if (done) return <p className='text-sm text-muted-foreground'>You have reached the end.</p>;",
          "```"
        ),
      },
      {
        id: "fallback",
        title: "Know when not to use it",
        md: md(
          "Infinite scroll breaks the footer, Ctrl+F, and \"go back to where I was\" after a reload. A visible **Load more** button is more useful than scroll-triggered loading for anything a reader might return to.",
          "Ship both: the observer for the common path, and a real button as the fallback — rendered at the sentinel, and used automatically when `IntersectionObserver` is unavailable.",
          "```tsx",
          "<div ref={sentinelRef} className='py-8 text-center'>",
          "  {done ? null : (",
          "    <button onClick={() => void loadMore()} disabled={inFlight.current}>",
          "      Load more",
          "    </button>",
          "  )}",
          "</div>",
          "```",
          "**Done when:** scrolling fast loads pages in order, the network tab shows one request at a time, and the end of the list is stated rather than implied by a dead spinner."
        ),
      },
    ],
  },
  {
    slug: "autocomplete",
    title: "An autocomplete input",
    category: "forms",
    summary:
      "The ARIA combobox pattern done properly: focus stays in the input, arrows move a highlighted option, Enter selects, Escape closes, and stale responses cannot overwrite the list.",
    minutes: 26,
    stack: ["React", "Accessibility"],
    steps: [
      {
        id: "pattern",
        title: "Pick the pattern before the markup",
        md: md(
          "There are three different widgets people call \"autocomplete\". Choose deliberately:",
          "- **Combobox** — free text plus suggestions. Focus stays in the input; arrows move a highlight. This recipe.",
          "- **Select-only combobox** — suggestions only, no free text.",
          "- **Dialog search** — a full search page; no popup to position.",
          "",
          "The combobox rule that everything else follows: **focus never leaves the input**. The highlighted option is announced with `aria-activedescendant`, not by moving focus — otherwise typing would be interrupted every arrow press."
        ),
      },
      {
        id: "markup",
        title: "Markup with the right attributes",
        md: md(
          "`role=\"combobox\"` on the input, `aria-expanded` for the popup, `aria-controls` pointing at the listbox, and `aria-activedescendant` pointing at the active option's id.",
          "```tsx",
          "<div className='relative'>",
          "  <input",
          "    role='combobox'",
          "    aria-autocomplete='list'",
          "    aria-expanded={open}",
          "    aria-controls='search-listbox'",
          "    aria-activedescendant={activeId ?? undefined}",
          "    value={query}",
          "    onChange={(event) => setQuery(event.target.value)}",
          "    onKeyDown={onKeyDown}",
          "  />",
          "",
          "  <ul id='search-listbox' role='listbox' hidden={!open}>",
          "    {options.map((option) => (",
          "      <li",
          "        key={option.id}",
          "        id={'option-' + option.id}",
          "        role='option'",
          "        aria-selected={option.id === activeId}",
          "        onMouseDown={(event) => { event.preventDefault(); choose(option); }}",
          "      >",
          "        {option.label}",
          "      </li>",
          "    ))}",
          "  </ul>",
          "</div>",
          "```",
          "`onMouseDown` with `preventDefault` (not `onClick`) is the small trick that stops the input from blurring before the selection lands."
        ),
      },
      {
        id: "keys",
        title: "Keyboard: the whole contract",
        md: md(
          "Five keys, and each has one correct behaviour. Wrap around, and keep the input text untouched while the highlight moves.",
          "```tsx",
          "function onKeyDown(event: React.KeyboardEvent<HTMLInputElement>) {",
          "  if (!open && (event.key === 'ArrowDown' || event.key === 'ArrowUp')) {",
          "    setOpen(true);",
          "    return;",
          "  }",
          "  if (event.key === 'ArrowDown') {",
          "    event.preventDefault();",
          "    setActiveIndex((i) => (i + 1) % options.length);",
          "  } else if (event.key === 'ArrowUp') {",
          "    event.preventDefault();",
          "    setActiveIndex((i) => (i - 1 + options.length) % options.length);",
          "  } else if (event.key === 'Enter' && open && activeIndex >= 0) {",
          "    event.preventDefault();",
          "    choose(options[activeIndex]);",
          "  } else if (event.key === 'Escape') {",
          "    setOpen(false);          // close the popup, keep the typed text",
          "  }",
          "}",
          "```",
          "`preventDefault` on the arrows is required: without it the caret jumps to the start/end of the input while the list also moves."
        ),
      },
      {
        id: "races",
        title: "Debounce, abort, and ignore stale queries",
        md: md(
          "Reuse the debounced-search hook from that recipe. The extra rule here is that the list must clear while a *new* query is loading, or the user selects an option that no longer matches what they typed.",
          "```tsx",
          "useEffect(() => {",
          "  if (debounced.length < 2) { setOptions([]); setOpen(false); return; }",
          "",
          "  const controller = new AbortController();",
          "  fetch('/api/suggest?q=' + encodeURIComponent(debounced), { signal: controller.signal })",
          "    .then((res) => res.json())",
          "    .then((data) => {",
          "      setOptions(data.items);",
          "      setActiveIndex(-1);",
          "      setOpen(data.items.length > 0);",
          "    })",
          "    .catch(() => {});",
          "  return () => controller.abort();",
          "}, [debounced]);",
          "```",
          "Also reset `activeIndex` to `-1` on every new result set: keeping index 2 from the previous query highlights a different item, which is how people select the wrong suggestion."
        ),
      },
      {
        id: "a11y",
        title: "Close the loop: outside click, count, selection",
        md: md(
          "The finishing details that separate a demo from a usable widget:",
          "- Close on blur, but after a tick, so `onMouseDown` on an option still runs (`setTimeout(() => setOpen(false), 120)` or a container-level `pointerdown` check).",
          "- Announce the count in a polite live region: `<p aria-live=\"polite\">7 suggestions available</p>` — screen-reader users otherwise have no idea the list changed.",
          "- On select: set the text, close, clear the highlight, and call `onSelect(option)`; keep the option's id if the parent needs to link to it.",
          "- Keep the input value free-form if the field is a search (selection is optional); force it to a chosen option only for an ID-picker.",
          "",
          "**Done when:** with the keyboard alone you can type two letters, arrow down twice, press Enter, and the input holds that suggestion — and nothing in the console fires a request after the list closes."
        ),
      },
    ],
  },
];

const CATEGORY_ORDER = new Map(
  BUILD_CATEGORIES.map((entry, index) => [entry.id, index] as const)
);

/** Every recipe, ordered by category (and insertion order inside one). */
export const BUILD_RECIPES: BuildRecipe[] = [
  ...SEED_RECIPES,
  ...BASICS_RECIPES,
  ...BASICS_MORE_RECIPES,
  ...BASICS_FUNDAMENTALS_RECIPES,
  ...LAYOUT_RECIPES,
  ...LAYOUT_MORE_RECIPES,
  ...COMPONENTS_RECIPES,
  ...COMPONENTS_MORE_RECIPES,
  ...INTERACTIONS_RECIPES,
  ...INTERACTIONS_MORE_RECIPES,
  ...FORMS_RECIPES,
  ...FORMS_MORE_RECIPES,
  ...PROJECT_RECIPES,
  ...PROJECTS_MORE_RECIPES,
  ...CSS_ONLY_RECIPES,
  ...A11Y_RECIPES,
  ...ANIMATION_RECIPES,
].sort(
  (a, b) =>
    (CATEGORY_ORDER.get(a.category) ?? 99) - (CATEGORY_ORDER.get(b.category) ?? 99)
);

export function findBuildRecipe(slug: string) {
  return BUILD_RECIPES.find((recipe) => recipe.slug === slug) ?? null;
}

export function categoryLabel(category: BuildCategoryId) {
  return BUILD_CATEGORIES.find((entry) => entry.id === category)?.label ?? category;
}
