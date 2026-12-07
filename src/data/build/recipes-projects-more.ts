// /build — Advanced & Real-World Projects, part two.
import type { BuildRecipe } from "@/data/build-recipes";
import { code, step } from "./shared";

const html = (source: string) => code("html", ...source.split("\n"));
const js = (source: string) => code("javascript", ...source.split("\n"));

export const PROJECTS_MORE_RECIPES: BuildRecipe[] = [
  {
    slug: "weather-multi-city",
    title: "A weather dashboard for several cities",
    category: "projects",
    summary:
      "One saved list, parallel requests that do not block each other, and per-card loading so a slow city does not blank the page.",
    minutes: 35,
    stack: ["JavaScript", "API"],
    steps: [
      step(
        "fetch",
        "Fetch in parallel, render independently",
        js(`const cities = JSON.parse(localStorage.getItem('cities') ?? '[]');

async function loadCity(city) {
  const card = document.querySelector('[data-city="' + city + '"]');
  card.dataset.state = 'loading';
  try {
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.search = new URLSearchParams({
      latitude: city.lat, longitude: city.lon,
      current: 'temperature_2m,weather_code', timezone: 'auto',
    });
    const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json();
    card.querySelector('.temp').textContent = Math.round(data.current.temperature_2m) + '°';
    card.dataset.state = 'ready';
  } catch {
    card.dataset.state = 'error';        // one card fails, the rest still render
  }
}

await Promise.allSettled(cities.map(loadCity));`)
      ),
      step(
        "check",
        "Hand over",
        "`Promise.allSettled`, not `all` — one failing city must not reject the batch. Each card keeps its own state attribute so the CSS can show a per-card skeleton. Persist the city list (not the weather), and refresh all cards on `visibilitychange` back to visible rather than on a timer."
      ),
    ],
  },
  {
    slug: "recipe-app",
    title: "A recipe app with filters",
    category: "projects",
    summary:
      "Filter by diet, time and ingredients from one data array, with URL state so a filtered view can be shared.",
    minutes: 32,
    stack: ["JavaScript"],
    steps: [
      step(
        "filter",
        "One predicate from the filter state",
        js(`const filters = { diet: 'all', maxMinutes: 60, ingredient: '' };

function matches(recipe) {
  if (filters.diet !== 'all' && !recipe.diet.includes(filters.diet)) return false;
  if (recipe.minutes > filters.maxMinutes) return false;
  if (filters.ingredient) {
    const q = filters.ingredient.toLowerCase();
    if (!recipe.ingredients.some((i) => i.toLowerCase().includes(q))) return false;
  }
  return true;
}

function card(recipe) {
  const el = document.createElement('article');
  el.className = 'recipe';
  const title = document.createElement('h2');
  title.textContent = recipe.title;
  const meta = document.createElement('p');
  meta.textContent = recipe.minutes + ' min · ' + recipe.diet.join(', ');
  el.append(title, meta);
  return el;
}

function render() {
  const list = recipes.filter(matches);
  grid.replaceChildren(...list.map(card));
  count.textContent = list.length + ' recipes';
  empty.hidden = list.length > 0;
  const params = new URLSearchParams(filters);
  history.replaceState(null, '', '?' + params);
}`)
      ),
      step(
        "check",
        "Hand over",
        "Every filter funnels through `matches`, so adding one means one branch. `history.replaceState` keeps the view shareable without filling the back history. Read the filters from `location.search` on load and set the controls from it — a shared link must show the same list."
      ),
    ],
  },
  {
    slug: "bookmark-manager",
    title: "A bookmark manager",
    category: "projects",
    summary:
      "Save a URL with a title and tags, search it, and validate the URL before it becomes a link people click.",
    minutes: 30,
    stack: ["JavaScript", "localStorage"],
    steps: [
      step(
        "store",
        "Validate, normalise, persist",
        js(`const KEY = 'bookmarks:v1';
let items = JSON.parse(localStorage.getItem(KEY) ?? '[]');

function add(input) {
  let url;
  try {
    url = new URL(input.url.trim().match(/^https?:/) ? input.url.trim() : 'https://' + input.url.trim());
  } catch {
    return { error: 'That does not look like a URL' };
  }
  if (!/^https?:$/.test(url.protocol)) return { error: 'Only http and https links' };

  items.unshift({
    id: crypto.randomUUID(),
    title: input.title.trim() || url.hostname,
    url: url.toString(),
    tags: input.tags.split(',').map((t) => t.trim()).filter(Boolean),
    savedAt: Date.now(),
  });
  localStorage.setItem(KEY, JSON.stringify(items));
  return {};
}

function renderLinks() {
  for (const item of items) {
    const a = document.createElement('a');
    a.href = item.url;
    a.textContent = item.title;
    a.rel = 'noopener noreferrer';     // new tab cannot touch window.opener
    a.target = '_blank';
  }
}`)
      ),
      step(
        "check",
        "Hand over",
        "Pasted `example.com` gets `https://`; `javascript:alert(1)` is rejected by the protocol check. `rel=\"noopener noreferrer\"` on every outbound link. Search filters title + tags + hostname; deleting asks once. A copy of the JSON behind an \"Export\" button is a 10-line backup feature worth having."
      ),
    ],
  },
  {
    slug: "expense-tracker",
    title: "An expense tracker with a chart",
    category: "projects",
    summary:
      "Categories, a running total and a bar chart drawn from the same grouped data — integer cents, no float drift.",
    minutes: 40,
    stack: ["JavaScript", "SVG"],
    steps: [
      step(
        "money",
        "Store cents",
        js(`const KEY = 'expenses:v1';
let expenses = JSON.parse(localStorage.getItem(KEY) ?? '[]');   // { id, cents, category, date, note }

function totals() {
  const byCategory = new Map();
  for (const e of expenses) {
    byCategory.set(e.category, (byCategory.get(e.category) ?? 0) + e.cents);
  }
  const month = new Date().toISOString().slice(0, 7);
  return {
    byCategory,
    month: expenses.filter((e) => e.date.startsWith(month)).reduce((s, e) => s + e.cents, 0),
    all: expenses.reduce((s, e) => s + e.cents, 0),
  };
}

const money = (cents) => (cents / 100).toLocaleString(undefined, { style: 'currency', currency: 'USD' });`)
      ),
      step(
        "chart",
        "Bars from the map, scaled to the largest",
        js(`function drawChart(map) {
  const entries = [...map.entries()].sort((a, b) => b[1] - a[1]);
  const max = Math.max(...entries.map(([, v]) => v), 1);
  svg.replaceChildren(...entries.map(([name, cents], i) => {
    const height = (cents / max) * 120;
    const bar = document.createElementNS('http://www.w3.org/2000/svg', 'rect');
    bar.setAttribute('x', String(i * 48 + 4));
    bar.setAttribute('y', String(140 - height));
    bar.setAttribute('width', '32');
    bar.setAttribute('height', String(height));
    bar.setAttribute('fill', '#2563eb');
    bar.setAttribute('rx', '4');
    return bar;
  }));
}`)+
          "\n\n**Check:** $0.10 + $0.20 totals $0.30, not 0.30000000000000004 (integers are why). The chart has an accessible alternative — a table of the same numbers — and its bars use `createElementNS`, not `innerHTML`."
      ),
    ],
  },
  {
    slug: "budget-planner",
    title: "A budget planner",
    category: "projects",
    summary:
      "Income in, fixed costs and savings goals out, with a remainder that turns negative visibly instead of silently.",
    minutes: 32,
    stack: ["JavaScript"],
    steps: [
      step(
        "model",
        "One reducer",
        js(`const money = (cents) => (cents / 100).toLocaleString(undefined, { style: 'currency', currency: 'USD' });

const plan = {
  income: 4200_00,
  items: [
    { id: 'rent', label: 'Rent', cents: 1500_00, kind: 'fixed' },
    { id: 'savings', label: 'Savings', cents: 600_00, kind: 'goal' },
  ],
};

function summary(plan) {
  const committed = plan.items.reduce((sum, i) => sum + i.cents, 0);
  const left = plan.income - committed;
  return { committed, left, perDay: Math.floor(left / 30) };
}

function render() {
  const { committed, left, perDay } = summary(plan);
  total.textContent = money(committed);
  remaining.textContent = money(left);
  remaining.dataset.state = left < 0 ? 'over' : left < plan.income * 0.1 ? 'tight' : 'ok';
  perDayEl.textContent = left > 0 ? money(perDay) + ' / day' : 'Over budget';
}`)
      ),
      step(
        "check",
        "Hand over",
        "A negative remainder is shown as \"-€120 — over budget\", not clamped to 0. Editing an amount re-runs `summary` and re-renders from it (no incremental math). Percentages of income are rounded once, at display. Saving the plan is one `localStorage` key with a version suffix, so a shape change does not crash on load."
      ),
    ],
  },
  {
    slug: "calendar-month",
    title: "A calendar (month view)",
    category: "projects",
    summary:
      "Grid from the first weekday, dates that cross month boundaries, and events keyed by local date — not UTC.",
    minutes: 40,
    stack: ["JavaScript", "CSS"],
    steps: [
      step(
        "build",
        "Compute the grid with Date arithmetic",
        js(`const today = new Date();
const year = today.getFullYear();
const month = today.getMonth();
const grid = document.getElementById('calendar');

// Local date keys, built the same way as the cells below.
const dateKey = (d) =>
  [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-');
const todayKey = dateKey(today);

// 'YYYY-MM-DD' -> that day's events, built once from your data.
const byDate = new Map();

function monthGrid(year, month) {
  const first = new Date(year, month, 1);
  const start = new Date(year, month, 1 - ((first.getDay() + 6) % 7));   // Monday-first
  return Array.from({ length: 42 }, (_, i) => {
    const d = new Date(start.getFullYear(), start.getMonth(), start.getDate() + i);
    return {
      date: d,
      key: [d.getFullYear(), d.getMonth() + 1, d.getDate()].map((n) => String(n).padStart(2, '0')).join('-'),
      inMonth: d.getMonth() === month,
    };
  });
}`)
      ),
      step(
        "render",
        "Six rows always, so the height never jumps",
        js(`const cells = monthGrid(year, month);
grid.replaceChildren(...cells.map((cell) => {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'day' + (cell.inMonth ? '' : ' is-outside');
  el.textContent = String(cell.date.getDate());
  el.dataset.date = cell.key;
  if (cell.key === todayKey) el.setAttribute('aria-current', 'date');
  const events = byDate.get(cell.key) ?? [];
  el.setAttribute('aria-label', cell.key + (events.length ? ', ' + events.length + ' events' : ''));
  return el;
}));`)+
          "\n\n**Check:** 1 February starts under the right weekday; 42 cells means five-row months do not change the page height. Keys are built from local getters — `toISOString()` would shift a date near midnight. Today is highlighted with `aria-current=\"date\"`."
      ),
    ],
  },
  {
    slug: "social-feed",
    title: "A social feed (static posts)",
    category: "projects",
    summary:
      "Post cards with avatars, timestamps, a like that toggles, and an optimistic count that reverts on failure.",
    minutes: 30,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "build",
        "Optimistic like, revert on failure",
        js(`const status = document.getElementById('feed-status');   // <p role="status">

async function toggleLike(button, postId) {
  const liked = button.getAttribute('aria-pressed') === 'true';
  const count = button.querySelector('.count');
  const before = Number(count.textContent);

  button.setAttribute('aria-pressed', String(!liked));
  count.textContent = String(before + (liked ? -1 : 1));

  try {
    const res = await fetch('/api/posts/' + postId + '/like', { method: liked ? 'DELETE' : 'POST' });
    if (!res.ok) throw new Error(String(res.status));
  } catch {
    button.setAttribute('aria-pressed', String(liked));
    count.textContent = String(before);
    status.textContent = 'Could not save your like';
  }
}`)
      ),
      step(
        "check",
        "Hand over",
        "The button flips instantly, then the server confirms — on failure both the pressed state and the number revert, so the UI never claims something that did not happen. `<time datetime>` holds the machine date and the visible text is relative (\"3 h ago\"). Post bodies render with `textContent`; avatars are `alt=\"\"` when adjacent to the name."
      ),
    ],
  },
  {
    slug: "profile-tabs",
    title: "A profile page with tabs",
    category: "projects",
    summary:
      "A header, a tablist and panels that lazy-load — with the URL hash so a tab can be linked.",
    minutes: 30,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "build",
        "Tabs from the hash",
        html(`<nav role="tablist" aria-label="Profile sections">
  <a role="tab" href="#posts" aria-selected="true">Posts</a>
  <a role="tab" href="#replies" aria-selected="false">Replies</a>
  <a role="tab" href="#likes" aria-selected="false">Likes</a>
</nav>
<section role="tabpanel" id="posts">…</section>`)+
          "\n" +
          js(`const tabs = [...document.querySelectorAll('[role="tab"]')];

function activate(id) {
  for (const tab of tabs) {
    const on = tab.getAttribute('href') === '#' + id;
    tab.setAttribute('aria-selected', String(on));
    tab.tabIndex = on ? 0 : -1;
    document.getElementById(tab.hash.slice(1)).hidden = !on;
  }
}

window.addEventListener('hashchange', () => activate(location.hash.slice(1) || 'posts'));
activate(location.hash.slice(1) || 'posts');`)+
          "\n\nLinks as tabs mean the hash works without JS and a middle-click opens a new tab. Add arrow-key handling from the tabs recipe on top."
      ),
      step(
        "check",
        "Hand over",
        "Reload on `#likes`: that tab is selected and the other panels are hidden. Each panel fetches on first show (cache the result) so the profile loads one tab's worth of data. The tablist has an `aria-label`; `aria-selected` is on the tab, `hidden` on the panel."
      ),
    ],
  },
  {
    slug: "settings-page",
    title: "A settings page with sections",
    category: "projects",
    summary:
      "Grouped sections with a save bar that appears only when something changed, and per-field validation.",
    minutes: 30,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "build",
        "Track dirtiness, not every keystroke",
        js(`const form = document.getElementById('settings');
const saveBar = document.getElementById('save-bar');
const initial = new FormData(form);
let dirty = false;

const snapshot = () => new URLSearchParams(new FormData(form)).toString();

form.addEventListener('input', () => {
  dirty = snapshot() !== new URLSearchParams(initial).toString();
  saveBar.hidden = !dirty;
});

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const res = await fetch('/api/settings', { method: 'PUT', body: new FormData(form) });
  if (!res.ok) { status.textContent = 'Could not save'; return; }
  dirty = false;
  saveBar.hidden = true;
  status.textContent = 'Saved';
});`)+
          "\n\nCompare serialised values rather than a boolean set on the first keystroke: change a field and change it back, and the save bar must disappear again."
      ),
      step(
        "check",
        "Hand over",
        "Each section is a `<fieldset>` with a `<legend>`, so \"Notifications\" is a real group. Unsaved changes warn on navigation (`beforeunload` only while `dirty`). Two-column label/input layout comes from the form-layout recipe; destructive actions live at the bottom, separated, and confirm."
      ),
    ],
  },
  {
    slug: "pricing-toggle",
    title: "A pricing page with a monthly/yearly toggle",
    category: "projects",
    summary:
      "One price source, a discount applied in code, and a toggle that says what it saves instead of making people calculate.",
    minutes: 24,
    stack: ["JavaScript"],
    steps: [
      step(
        "build",
        "Price from data, label from one place",
        js(`const PLANS = [
  { id: 'pro', monthly: 12_00, yearly: 120_00, name: 'Pro' },
  { id: 'team', monthly: 29_00, yearly: 290_00, name: 'Team' },
];
const money = (cents) => (cents / 100).toLocaleString(undefined, { style: 'currency', currency: 'USD' });

let period = 'monthly';

function render() {
  for (const plan of PLANS) {
    const card = document.querySelector('[data-plan="' + plan.id + '"]');
    const cents = period === 'monthly' ? plan.monthly : plan.yearly;
    card.querySelector('.amount').textContent = money(cents);
    card.querySelector('.period').textContent = period === 'monthly' ? '/ month' : '/ year';
    const saving = plan.monthly * 12 - plan.yearly;
    card.querySelector('.saving').textContent =
      period === 'yearly' ? 'Save ' + money(saving) + ' a year' : '';
  }
  toggle.setAttribute('aria-pressed', String(period === 'yearly'));
}`)
      ),
      step(
        "check",
        "Hand over",
        "Prices live in one array in integer cents; the toggle only changes which number is read. The yearly figure says the saving in money, not a percentage. `aria-pressed` on the toggle plus the visible label (\"Yearly, save 2 months\") means nobody has to compute. The chosen period goes into the signup link so checkout agrees."
      ),
    ],
  },
  {
    slug: "product-landing",
    title: "A product landing page",
    category: "projects",
    summary:
      "Hero, three benefits, social proof, one primary action repeated — assembled from recipes you already have.",
    minutes: 35,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "structure",
        "The order is the product",
        html(`<header class="nav">…</header>
<main>
  <section class="hero">   <!-- h1, sub, primary CTA, product shot --> </section>
  <section class="proof">  <!-- logo row or three stats --> </section>
  <section class="benefits"> <!-- 3 feature cards, icon + text --> </section>
  <section class="how">    <!-- 3 numbered steps --> </section>
  <section class="cta">    <!-- the same primary action, once more --> </section>
</main>
<footer class="footer">…</footer>`)+
          "\n\nReuse the hero, feature-grid, testimonials and footer recipes rather than inventing new CSS; a landing page is an arrangement, not a new vocabulary."
      ),
      step(
        "check",
        "Hand over",
        "- One `<h1>`, then `<h2>` per section — the page outline is the sales argument.\n- The primary CTA appears at least twice (hero and end) and says the same thing in both places.\n- Check at 320 px and with images blocked: the page must still make sense.\n- `og:title`/`og:description`/`og:image`, since this page will be shared as a link before it is ever visited."
      ),
    ],
  },
  {
    slug: "portfolio-filter",
    title: "A portfolio with project filtering",
    category: "projects",
    summary:
      "Category filter buttons that keep the grid stable, animate nothing that hides content, and announce the result count.",
    minutes: 26,
    stack: ["JavaScript", "CSS"],
    steps: [
      step(
        "build",
        "Filter by data attribute, count out loud",
        js(`const buttons = [...document.querySelectorAll('[data-filter]')];
const cards = [...document.querySelectorAll('[data-category]')];

function apply(filter) {
  let shown = 0;
  for (const card of cards) {
    const match = filter === 'all' || card.dataset.category === filter;
    card.hidden = !match;
    if (match) shown += 1;
  }
  for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.filter === filter));
  status.textContent = shown + ' projects';
}

buttons.forEach((b) => b.addEventListener('click', () => apply(b.dataset.filter)));
apply('all');`)
      ),
      step(
        "check",
        "Hand over",
        "`hidden` removes cards from both layout and the tab order — cheaper and more correct than `display: none` toggled by a class. The count lives in an `aria-live=\"polite\"` status. Filtering 3 projects with a 400 ms fade is fine; filtering with a full-page re-render is not."
      ),
    ],
  },
  {
    slug: "docs-layout",
    title: "A documentation layout with sidebar nav",
    category: "projects",
    summary:
      "Three columns, a sidebar that tracks the current page, and a content column that never exceeds a readable measure.",
    minutes: 32,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "build",
        "Nav, content, on-this-page",
        html(`<div class="docs">
  <aside class="docs-nav" aria-label="Documentation">
    <nav><a href="/docs/start" aria-current="page">Getting started</a>…</nav>
  </aside>
  <main class="docs-main"><h1>…</h1></main>
  <aside class="docs-toc" aria-label="On this page"><ol>…</ol></aside>
</div>`)+
          code("css",
            ".docs { display: grid; gap: 32px; grid-template-columns: 220px minmax(0, 1fr) 200px; }",
            ".docs-main { max-width: 72ch; }",
            ".docs-nav, .docs-toc { position: sticky; top: 80px; align-self: start; max-height: calc(100dvh - 100px); overflow-y: auto; }",
            "@media (max-width: 1000px) { .docs { grid-template-columns: 200px minmax(0, 1fr); } .docs-toc { display: none; } }",
            "@media (max-width: 720px) { .docs { grid-template-columns: 1fr; } }",
          )
      ),
      step(
        "check",
        "Hand over",
        "`aria-current=\"page\"` on the active nav link is the only thing a screen reader needs to know where it is. On a phone the nav becomes a `<details>` at the top rather than a 200 px column. Scroll spy, if you add one, uses `IntersectionObserver` on the headings — not a scroll handler."
      ),
    ],
  },
  {
    slug: "dashboard-charts",
    title: "A dashboard with stat cards and a chart",
    category: "projects",
    summary:
      "Four KPIs with deltas, one SVG line chart, and the empty/loading/error states that make it usable on a bad day.",
    minutes: 40,
    stack: ["JavaScript", "SVG"],
    steps: [
      step(
        "kpi",
        "A delta needs a direction and a word",
        html(`<article class="kpi">
  <p class="kpi-label">Weekly active</p>
  <p class="kpi-value">1,284</p>
  <p class="kpi-delta" data-dir="up">▲ 12% vs last week</p>
</article>`)+
          "\n\nColour is not the message: the arrow characters and \"vs last week\" carry it. Use tabular numbers (`font-variant-numeric: tabular-nums`) so values do not jitter as they update."
      ),
      step(
        "chart",
        "Draw from data, with a text fallback",
        js(`function line(points, width = 600, height = 200) {
  const max = Math.max(...points.map((p) => p.value), 1);
  const step = width / Math.max(1, points.length - 1);
  const d = points.map((p, i) =>
    (i === 0 ? 'M' : 'L') + (i * step).toFixed(1) + ' ' +
    (height - (p.value / max) * height).toFixed(1)
  ).join(' ');
  path.setAttribute('d', d);
  path.setAttribute('fill', 'none');
  path.setAttribute('stroke', 'currentColor');
  path.setAttribute('stroke-width', '2');
}`)+
          "\n\n**Check:** an empty range renders \"No data for this period\", not a flat line at zero. The chart is `role=\"img\"` with a summary, and the same numbers are available in a `<details>` table. Hovering a point shows a tooltip that does not follow the cursor off-screen."
      ),
    ],
  },
  {
    slug: "crud-localstorage",
    title: "A CRUD app with localStorage",
    category: "projects",
    summary:
      "Create, read, update and delete the same record — with stable ids, an edit that cancels cleanly, and a versioned key.",
    minutes: 40,
    stack: ["JavaScript", "localStorage"],
    steps: [
      step(
        "store",
        "One record shape, four operations",
        js(`const KEY = 'items:v1';
let items = JSON.parse(localStorage.getItem(KEY) ?? '[]');
let editingId = null;

const save = () => localStorage.setItem(KEY, JSON.stringify(items));

function upsert(values) {
  if (editingId) {
    items = items.map((item) => (item.id === editingId ? { ...item, ...values } : item));
    editingId = null;
  } else {
    items.unshift({ id: crypto.randomUUID(), ...values, createdAt: Date.now() });
  }
  save();
  render();
}

function remove(id) {
  if (!confirm('Delete this item?')) return;
  items = items.filter((item) => item.id !== id);
  save();
  render();
}

function edit(id) {
  editingId = id;
  const item = items.find((i) => i.id === id);
  form.elements.title.value = item.title;
  form.elements.note.value = item.note;
  form.elements.title.focus();
  cancel.hidden = false;
}`)
      ),
      step(
        "check",
        "Hand over",
        "- Editing then cancelling restores the empty form and clears `editingId`, or the next \"create\" silently overwrites.\n- Ids are UUIDs; the list always renders from `items`, never by patching a row in place.\n- Versioned key (`items:v1`) so a future shape change can migrate instead of crashing.\n- `confirm()` is the placeholder; the confirm-dialog recipe is the real thing."
      ),
    ],
  },
  {
    slug: "shopping-cart",
    title: "A shopping cart UI with quantity controls",
    category: "projects",
    summary:
      "Line items keyed by variant, quantity steppers that clamp to stock, and a subtotal computed from the cart every time.",
    minutes: 34,
    stack: ["JavaScript"],
    steps: [
      step(
        "cart",
        "Key by variant, derive every total",
        js(`const cart = new Map();     // variantId -> { qty, price, stock, name }
const money = (cents) => (cents / 100).toLocaleString(undefined, { style: 'currency', currency: 'USD' });

function row(id, line) {
  const li = document.createElement('li');
  const name = document.createElement('span');
  name.textContent = line.name + ' × ' + line.qty;

  const minus = document.createElement('button');
  minus.type = 'button';
  minus.textContent = '−';
  minus.setAttribute('aria-label', 'Decrease quantity of ' + line.name);
  minus.addEventListener('click', () => setQty(id, line.qty - 1));

  const plus = document.createElement('button');
  plus.type = 'button';
  plus.textContent = '+';
  plus.disabled = line.qty >= line.stock;
  plus.setAttribute('aria-label', 'Increase quantity of ' + line.name);
  plus.addEventListener('click', () => setQty(id, line.qty + 1));

  li.append(name, minus, plus);
  return li;
}

function setQty(variantId, qty) {
  const line = cart.get(variantId);
  if (!line) return;
  const next = Math.min(line.stock, Math.max(1, qty));
  if (qty < 1) cart.delete(variantId); else line.qty = next;
  render();
}

function totals() {
  let subtotal = 0;
  for (const line of cart.values()) subtotal += line.price * line.qty;
  return { subtotal, shipping: subtotal > 5000 ? 0 : 499, total: subtotal + (subtotal > 5000 ? 0 : 499) };
}

function render() {
  list.replaceChildren(...[...cart.entries()].map(([id, line]) => row(id, line)));
  const t = totals();
  subtotalEl.textContent = money(t.subtotal);
  shippingEl.textContent = t.shipping === 0 ? 'Free' : money(t.shipping);
  totalEl.textContent = money(t.total);
  empty.hidden = cart.size > 0;
}`)
      ),
      step(
        "check",
        "Hand over",
        "- Quantity 0 removes the line, quantity above stock clamps and the + button disables.\n- Totals are derived on every render; never increment a stored subtotal.\n- The cart survives reload (serialise the Map to an array of entries).\n- Steppers are buttons with labels (\"Increase quantity of Field Notes\"), not just +/- glyphs."
      ),
    ],
  },
  {
    slug: "product-listing",
    title: "A product listing with filters and sorting",
    category: "projects",
    summary:
      "Facet filters, a sort select, and an \"active filters\" row that lets people undo a narrowing they cannot see.",
    minutes: 34,
    stack: ["JavaScript"],
    steps: [
      step(
        "filter",
        "One pipeline: filter, then sort",
        js(`const state = { category: null, maxPrice: 5000, sort: 'relevance' };
const money = (cents) => (cents / 100).toLocaleString(undefined, { style: 'currency', currency: 'USD' });

function chip(label, onRemove) {
  const el = document.createElement('button');
  el.type = 'button';
  el.className = 'chip';
  el.textContent = label + ' ×';
  el.setAttribute('aria-label', 'Remove filter: ' + label);
  el.addEventListener('click', onRemove);
  return el;
}

function visible(products) {
  const filtered = products.filter((p) =>
    (!state.category || p.category === state.category) && p.price <= state.maxPrice
  );
  const sorted = [...filtered];
  if (state.sort === 'price-asc') sorted.sort((a, b) => a.price - b.price);
  if (state.sort === 'price-desc') sorted.sort((a, b) => b.price - a.price);
  if (state.sort === 'new') sorted.sort((a, b) => b.createdAt - a.createdAt);
  return sorted;
}

function renderChips() {
  chips.replaceChildren();
  if (state.category) chips.append(chip('Category: ' + state.category, () => {
    state.category = null; render();
  }));
  if (state.maxPrice < 5000) chips.append(chip('Under ' + money(state.maxPrice), () => {
    state.maxPrice = 5000; render();
  }));
}`)
      ),
      step(
        "check",
        "Hand over",
        "The count (\"24 products\") updates with the list and is announced. Filters are removable chips, so nobody is stuck with an empty grid and no idea why. Sorting is a `<select>` with a label; price is stored in cents so `price-asc` is exact."
      ),
    ],
  },
  {
    slug: "search-results",
    title: "A search results page with pagination",
    category: "projects",
    summary:
      "Query, filters and page in the URL; results that keep their state across a page change; a real empty state.",
    minutes: 32,
    stack: ["JavaScript"],
    steps: [
      step(
        "url",
        "The URL is the state",
        js(`function readState() {
  const p = new URLSearchParams(location.search);
  return {
    q: p.get('q') ?? '',
    page: Math.max(1, Number(p.get('page') ?? 1) || 1),
    sort: p.get('sort') ?? 'relevance',
  };
}

function writeState(next) {
  const p = new URLSearchParams({ ...readState(), ...next });
  if (p.get('page') === '1') p.delete('page');
  history.pushState(next, '', '?' + p.toString());
  render();
}

window.addEventListener('popstate', render);`)+
          "\n\n`pushState` for a new search (Back returns to the previous query), `replaceState` for scrolling within one page."
      ),
      step(
        "check",
        "Hand over",
        "- Reload `?q=css&page=3`: same results, same page, same scroll target.\n- Zero results: \"No matches for *css grid*\" plus the active filters, never a blank page.\n- Back after paging returns to the previous page number, because every change was a `pushState`.\n- The heading includes the query (`Results for “css”`), so the page has a title a screen reader can hear."
      ),
    ],
  },
];
