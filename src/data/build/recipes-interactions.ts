// /build — JavaScript Interactions.
import type { BuildRecipe } from "@/data/build-recipes";
import { code, step } from "./shared";

const html = (source: string) => code("html", ...source.split("\n"));
const js = (source: string) => code("javascript", ...source.split("\n"));
const css = (source: string) => code("css", ...source.split("\n"));

export const INTERACTIONS_RECIPES: BuildRecipe[] = [
  {
    slug: "counter",
    title: "A counter (increment / decrement)",
    category: "interactions",
    summary:
      "The first stateful widget: one number, two buttons, a bounds rule and a live region — plus why rendering from state beats patching text.",
    minutes: 8,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "state",
        "One source of truth",
        "Keep the count in a variable and render from it. Reading the number back out of the DOM works until two things update it in the same tick.",
        html(`<div class="counter">
  <button type="button" data-step="-1" aria-label="Decrease">−</button>
  <output id="count" aria-live="polite">0</output>
  <button type="button" data-step="1" aria-label="Increase">+</button>
</div>`)+
          "\n" +
          js(`let count = 0;
const MIN = 0;
const MAX = 10;
const out = document.getElementById('count');

function render() {
  out.value = String(count);
  document.querySelector('[data-step="-1"]').disabled = count <= MIN;
  document.querySelector('[data-step="1"]').disabled = count >= MAX;
}

document.querySelector('.counter').addEventListener('click', (e) => {
  const btn = e.target.closest('[data-step]');
  if (!btn) return;
  count = Math.min(MAX, Math.max(MIN, count + Number(btn.dataset.step)));
  render();
});

render();`)
      ),
      step(
        "check",
        "Check it",
        "- `<output>` with `aria-live=\"polite\"` announces the new value without interrupting.\n- Disabled buttons at the bounds are clearer than clicks that do nothing.\n- Hold Enter on a focused button: it repeats — that is expected for a stepper, but cap it (`MAX`).\n- With JavaScript off, the page still shows `0`; the buttons do nothing, which is honest."
      ),
    ],
  },
  {
    slug: "todo-list",
    title: "A todo list (add, complete, delete)",
    category: "interactions",
    summary:
      "Create, read, update and delete on one list, persisted to `localStorage`, with the DOM built from data instead of patched by hand.",
    minutes: 20,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "state",
        "Model first, DOM second",
        "A list of `{ id, text, done }` is the whole app. Every change mutates the array, saves it, then re-renders. No element is edited in place.",
        js(`const KEY = 'todos';
let todos = JSON.parse(localStorage.getItem(KEY) ?? '[]');

const list = document.getElementById('todos');
const form = document.getElementById('new-todo');

function save() { localStorage.setItem(KEY, JSON.stringify(todos)); }

function render() {
  list.replaceChildren(...todos.map((todo) => {
    const li = document.createElement('li');
    const label = document.createElement('label');
    const box = document.createElement('input');
    box.type = 'checkbox';
    box.checked = todo.done;
    box.addEventListener('change', () => {
      todo.done = box.checked; save(); render();
    });

    const text = document.createElement('span');
    text.textContent = todo.text;
    if (todo.done) text.style.textDecoration = 'line-through';

    const del = document.createElement('button');
    del.textContent = 'Delete';
    del.addEventListener('click', () => {
      todos = todos.filter((t) => t.id !== todo.id); save(); render();
    });

    label.append(box, text);
    li.append(label, del);
    return li;
  }));
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const input = form.elements.text;
  const text = input.value.trim();
  if (!text) return;                       // never store empty rows
  todos.unshift({ id: crypto.randomUUID(), text, done: false });
  input.value = '';
  save(); render();
});`)
      ),
      step(
        "details",
        "The details that make it real",
        "- **Stable ids:** `crypto.randomUUID()` — never the array index, which shifts when you delete.\n- **Persistence:** write on every mutation; a `beforeunload` save loses the last edit on a crash.\n- **XSS:** use `textContent`, never `innerHTML` with user input. A todo called `<img onerror=…>` must stay text.\n- **Empty state:** render \"Nothing yet\" instead of an empty `<ul>`.",
        css(`#todos { list-style: none; padding: 0; display: grid; gap: 8px; }
#todos li { display: flex; justify-content: space-between; gap: 12px; align-items: center;
  padding: 8px 12px; border: 1px solid #e4e4e7; border-radius: 10px; }
#todos label { display: flex; gap: 8px; align-items: center; }`)+
          "\n\n**Check:** add five items, reload — all five are there. Delete the middle one: the others keep their state. Paste `<b>hi</b>` as text: it renders literally."
      ),
    ],
  },
  {
    slug: "calculator",
    title: "A simple calculator",
    category: "interactions",
    summary:
      "Buttons, a display and a tiny expression state machine — plus why `eval` is the wrong tool even for a calculator you wrote.",
    minutes: 20,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "grid",
        "Pad layout first",
        "A calculator is a CSS grid of buttons; get the touch targets. 44 px minimum, and the digits in a familiar order.",
        html(`<div class="calc">
  <output id="display" aria-live="polite">0</output>
  <div class="keys">
    <button data-key="7">7</button><button data-key="8">8</button><button data-key="9">9</button>
    <button data-key="/" aria-label="Divide">÷</button>
    <button data-key="C">C</button>
    <button data-key="=">=</button>
  </div>
</div>`)
      ),
      step(
        "logic",
        "Parse, do not eval",
        "`eval('2+3')` works until someone types `alert(1)`. Implement the four operations with a number/operator state, or tokenise priority first.",
        js(`let current = '0';
let stored = null;
let op = null;
let fresh = false;                  // next digit starts a new number

const display = document.getElementById('display');

function apply(a, b, operator) {
  switch (operator) {
    case '+': return a + b;
    case '-': return a - b;
    case '*': return a * b;
    case '/': return b === 0 ? NaN : a / b;
    default: return b;
  }
}

function press(key) {
  if (key === 'C') { current = '0'; stored = null; op = null; fresh = false; }
  else if (/^[0-9]$/.test(key)) {
    current = fresh ? key : current === '0' ? key : current + key;
    fresh = false;
  } else if (key === '.') {
    if (!current.includes('.')) current += '.';
  } else if (key === '=') {
    if (op !== null && stored !== null) {
      const result = apply(Number(stored), Number(current), op);
      current = Number.isFinite(result) ? String(result) : 'Error';
      stored = null; op = null; fresh = true;
    }
  } else {                          // an operator
    if (op !== null && !fresh) current = String(apply(Number(stored), Number(current), op));
    stored = current; op = key; fresh = true;
  }
  display.value = current;
}`)+
          "\n\n**Check:** `5 ÷ 0` shows Error, not Infinity; `2 + 3 =` then `× 4 =` continues from 5; clicking `C` resets everything."
      ),
    ],
  },
  {
    slug: "client-validation",
    title: "A form with client-side validation",
    category: "interactions",
    summary:
      "Validate on submit, show messages next to the field, move focus to the first error, and never trust the client anyway.",
    minutes: 18,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "rules",
        "One table of rules",
        "Each field declares how to validate and what to say. One function walks the table; adding a field does not add a code path.",
        js(`const rules = {
  email: (v) => /^[^@\\s]+@[^@\\s]+\\.[^@\\s]+$/.test(v) || 'Enter a valid email',
  password: (v) => v.length >= 8 || 'At least 8 characters',
  confirm: (v, all) => v === all.password || 'Passwords do not match',
};

function validate(form) {
  const errors = {};
  const values = Object.fromEntries(new FormData(form));
  for (const [name, check] of Object.entries(rules)) {
    const result = check(values[name] ?? '', values);
    if (result !== true) errors[name] = result;
  }
  return errors;
}`)
      ),
      step(
        "render",
        "Mark the field, set the message, move focus",
        "A visitor who submits an invalid form should hear the first error. Write the message into an element the field points at with `aria-describedby`.",
        js(`form.addEventListener('submit', (e) => {
  e.preventDefault();
  const errors = validate(form);

  for (const field of form.elements) {
    if (!field.name) continue;
    const msg = form.querySelector('[data-error="' + field.name + '"]');
    const error = errors[field.name];
    field.setAttribute('aria-invalid', error ? 'true' : 'false');
    if (msg) msg.textContent = error ?? '';
  }

  const first = Object.keys(errors)[0];
  if (first) {
    form.elements[first].focus();
    return;                       // do not send
  }
  form.submit();
});

// clearing the error as the user fixes it
form.addEventListener('input', (e) => {
  const field = e.target;
  if (field.getAttribute('aria-invalid') !== 'true') return;
  const error = validate(form)[field.name];
  field.setAttribute('aria-invalid', error ? 'true' : 'false');
  form.querySelector('[data-error="' + field.name + '"]').textContent = error ?? '';
});`)+
          "\n\n**Check:** submit empty — focus lands on the first bad field and its message is announced. Fix it — the message clears as you type. The server still validates: this is a convenience, not a security boundary."
      ),
    ],
  },
  {
    slug: "search-filter",
    title: "A search / filter list",
    category: "interactions",
    summary:
      "Filter in memory, match across fields, debounce the input, and keep an empty state that says what was searched for.",
    minutes: 14,
    stack: ["JavaScript"],
    steps: [
      step(
        "filter",
        "Normalise once, match many fields",
        "Lower-case and trim the query once; test each item against a precomputed search string so the filter stays cheap at a few hundred rows.",
        js(`const items = [...document.querySelectorAll('[data-item]')].map((el) => ({
  el,
  haystack: el.textContent.toLowerCase(),
}));

const input = document.getElementById('filter');

function apply(query) {
  const q = query.trim().toLowerCase();
  let shown = 0;
  for (const { el, haystack } of items) {
    const hit = !q || haystack.includes(q);
    el.hidden = !hit;
    if (hit) shown += 1;
  }
  document.getElementById('count').textContent = shown + ' results';
  document.getElementById('empty').hidden = shown > 0;
}`)
      ),
      step(
        "input",
        "Debounce, and keep the empty state honest",
        "Filtering 500 rows is fast, but a filter that also fetches is not — debounce at 200–300 ms and never re-render while the user is typing on a slow device.",
        js(`let timer;
input.addEventListener('input', () => {
  clearTimeout(timer);
  timer = setTimeout(() => apply(input.value), 200);
});

// Escape clears, like every search box people already use
input.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') { input.value = ''; apply(''); }
});`)+
          "\n\n**Check:** filter with a capital letter (matches), with surrounding spaces (matches), and to nothing (empty state names the query). Clear it: all rows return and hidden ones are announced normally."
      ),
    ],
  },
  {
    slug: "back-to-top",
    title: "A \"back to top\" button",
    category: "interactions",
    summary:
      "Appears after one screen, scrolls smoothly, respects reduced motion, and never covers the footer's last link.",
    minutes: 9,
    stack: ["JavaScript", "CSS"],
    steps: [
      step(
        "button",
        "A real button, positioned not fixed in the flow",
        "Put it in the DOM at the end; `position: fixed` is fine, but keep it out of the tab order until it is visible — a hidden button that steals focus is worse than no button.",
        html(`<button id="to-top" class="to-top" hidden>Back to top</button>`)+
          "\n" +
          css(`.to-top { position: fixed; right: 20px; bottom: 20px; z-index: 50;
  padding: 10px 16px; border-radius: 999px; border: 1px solid #d4d4d8;
  background: #fff; font: inherit; cursor: pointer; }
.to-top[hidden] { display: none; }`)
      ),
      step(
        "scroll",
        "Show after a screen, respect motion",
        "Reading `scrollY` on every scroll event is cheap enough here, but throttle it; the smooth behaviour must follow the user's motion preference.",
        js(`const btn = document.getElementById('to-top');
const reduced = matchMedia('(prefers-reduced-motion: reduce)');

const sync = () => { btn.hidden = window.scrollY < window.innerHeight; };
window.addEventListener('scroll', sync, { passive: true });
sync();

btn.addEventListener('click', () => {
  window.scrollTo({ top: 0, behavior: reduced.matches ? 'auto' : 'smooth' });
  document.querySelector('h1')?.focus({ preventScroll: true });   // keep the keyboard user oriented
});`)+
          "\n\n**Check:** it appears after one viewport, never traps focus, and pressing it with a keyboard keeps focus at the top of the document rather than on a now-hidden button."
      ),
    ],
  },
  {
    slug: "countdown-timer",
    title: "A countdown timer",
    category: "interactions",
    summary:
      "A timer that stays correct when the tab is backgrounded, the tab title updates, and zero is a state — not a bug.",
    minutes: 15,
    stack: ["JavaScript"],
    steps: [
      step(
        "deadline",
        "Count from a timestamp, not from ticks",
        "`setInterval(fn, 1000)` drifts and pauses in background tabs. Store the end time and subtract `Date.now()` on every tick, so a late tick shows the right value.",
        js(`const end = Date.now() + 90_000;          // 90 seconds from now

function remaining() { return Math.max(0, end - Date.now()); }

function render() {
  const ms = remaining();
  const s = Math.ceil(ms / 1000);
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  display.value = mm + ':' + ss;
  document.title = ms > 0 ? mm + ':' + ss + ' · Timer' : 'Time is up · Timer';

  if (ms === 0) {
    clearInterval(id);
    display.setAttribute('aria-live', 'assertive');
  }
}

const id = setInterval(render, 250);       // 250 ms: the display never looks stuck
render();`)
      ),
      step(
        "check",
        "Check it",
        "- Switch tabs for 30 s and come back: the number is correct, not 30 s behind.\n- The interval is cleared at zero, or it runs forever.\n- Announce completion once (`aria-live=\"assertive\"`), not every tick.\n- A `visibilitychange` handler is a nice extra: render immediately when the tab becomes visible."
      ),
    ],
  },
  {
    slug: "quote-generator",
    title: "A random quote generator",
    category: "interactions",
    summary:
      "Pick without repeating, load a remote API with a loading and error state, and share the result as a link.",
    minutes: 12,
    stack: ["JavaScript"],
    steps: [
      step(
        "pick",
        "Random without immediate repeats",
        "Pure `Math.random()` can repeat the same quote twice, which looks broken. Track the last index and re-roll.",
        js(`const quotes = [
  { text: 'Simplicity is prerequisite for reliability.', author: 'Edsger Dijkstra' },
  { text: 'Make it work, make it right, make it fast.', author: 'Kent Beck' },
  { text: 'Programs must be written for people to read.', author: 'Harold Abelson' },
];

let last = -1;

function pick() {
  if (quotes.length < 2) return quotes[0];
  let i = Math.floor(Math.random() * quotes.length);
  while (i === last) i = Math.floor(Math.random() * quotes.length);
  last = i;
  return quotes[i];
}`)
      ),
      step(
        "remote",
        "When the data comes from an API",
        "Network states are the actual work: loading, error with retry, and a timeout. A frozen button with no feedback is the common failure.",
        js(`async function fetchQuote() {
  button.disabled = true;
  status.textContent = 'Loading…';
  try {
    const res = await fetch('/api/quote', { signal: AbortSignal.timeout(5000) });
    if (!res.ok) throw new Error(res.status);
    const { text, author } = await res.json();
    render(text, author);
    status.textContent = '';
  } catch {
    status.textContent = 'Could not load a quote.';
    retry.hidden = false;
  } finally {
    button.disabled = false;
  }
}`)+
          "\n\n**Check:** press the button twice — no identical quote in a row. Kill the network: an error with a retry appears, and the old quote stays on screen."
      ),
    ],
  },
  {
    slug: "fetch-render",
    title: "Fetch data from an API and render it",
    category: "interactions",
    summary:
      "The full loop: loading, success, empty, error, retry and abort — the five states every list on the internet has.",
    minutes: 20,
    stack: ["JavaScript"],
    steps: [
      step(
        "states",
        "Five states, one render function",
        "Keep the state in one object and render from it. Conditionals sprinkled through callbacks is how a double-click ends up rendering twice.",
        js(`const state = { status: 'idle', items: [], error: null };

function render() {
  if (state.status === 'loading') return show('loading');
  if (state.status === 'error') return show('error', state.error);
  if (state.items.length === 0) return show('empty');
  show('list', state.items);
}

async function load() {
  state.status = 'loading'; render();
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 8000);
  try {
    const res = await fetch('/api/items', { signal: controller.signal });
    if (!res.ok) throw new Error('HTTP ' + res.status);
    state.items = await res.json();
    state.status = 'ready';
  } catch (error) {
    state.status = 'error';
    state.error = error.name === 'AbortError' ? 'Timed out' : 'Could not load';
  } finally {
    clearTimeout(timeout);
    render();
  }
}`)
      ),
      step(
        "dom",
        "Build nodes, do not concatenate HTML",
        "Template strings with API data are an injection hole. `textContent` per field is the safe default.",
        js(`function renderList(items) {
  list.replaceChildren(...items.map((item) => {
    const li = document.createElement('li');
    const title = document.createElement('h3');
    title.textContent = item.title;
    const meta = document.createElement('p');
    meta.textContent = item.owner;
    li.append(title, meta);
    return li;
  }));
}`)+
          "\n\n**Check:** stop the request in DevTools — the error state with a working retry shows. Send an empty array — the empty state shows, not a blank box. Click retry twice quickly — only one request wins."
      ),
    ],
  },
];
