// /build — Advanced & Real-World Projects.
import type { BuildRecipe } from "@/data/build-recipes";
import { code, step } from "./shared";

const html = (source: string) => code("html", ...source.split("\n"));
const js = (source: string) => code("javascript", ...source.split("\n"));

export const PROJECT_RECIPES: BuildRecipe[] = [
  {
    slug: "weather-app",
    title: "A weather app with API integration",
    category: "projects",
    summary:
      "Geolocation, a weather API, and the caching and error handling that separate a demo from something you would use.",
    minutes: 35,
    stack: ["JavaScript", "API"],
    steps: [
      step(
        "plan",
        "Decide the request contract first",
        "Pick one endpoint and write down what you need from it (temperature, condition, a 5-day list). Then design the states: idle, locating, loading, ready, permission-denied, offline, error.",
        js(`// shape you keep in memory — independent of the provider's JSON
const state = {
  status: 'idle',        // idle | locating | loading | ready | denied | error
  place: null,           // { name, country }
  now: null,             // { tempC, condition, icon }
  error: null,
};`)
      ),
      step(
        "fetch",
        "Fetch, cache, and let the user retry",
        "Weather changes hourly, not per keystroke: cache the response for 10 minutes and skip the geolocation prompt on the next load.",
        js(`async function load(lat, lon) {
  const key = 'weather:' + lat.toFixed(2) + ',' + lon.toFixed(2);
  const cached = JSON.parse(localStorage.getItem(key) ?? 'null');

  if (cached && Date.now() - cached.at < 10 * 60_000) {
    return cached.data;
  }

  const url = new URL('https://api.open-meteo.com/v1/forecast');
  url.search = new URLSearchParams({
    latitude: lat, longitude: lon,
    current: 'temperature_2m,weather_code',
    timezone: 'auto',
  });

  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error('HTTP ' + res.status);

  const data = await res.json();
  localStorage.setItem(key, JSON.stringify({ at: Date.now(), data }));
  return data;
}`)
      ),
      step(
        "handoff",
        "Ship it with the failure states visible",
        "- **Permission denied:** show a city search input instead of a dead screen.\n- **Offline:** `navigator.onLine` false → say \"showing the last reading\" with the timestamp.\n- **Units:** store Celsius, convert for display — never store both.\n- **Rate limits:** a public API without a key will throttle; surface 429 as a retry, not a blank card."
      ),
    ],
  },
  {
    slug: "movie-search",
    title: "A movie search app",
    category: "projects",
    summary:
      "Search-as-you-type against a movie API: debounce, cancel the previous request, and never render out of order.",
    minutes: 30,
    stack: ["JavaScript", "API"],
    steps: [
      step(
        "search",
        "One in-flight request",
        "The classic bug is a slow early request landing after a fast later one. Keep the latest `AbortController` and abort the previous search.",
        js(`let controller = null;

async function search(query) {
  controller?.abort();
  controller = new AbortController();

  const url = '/api/search?q=' + encodeURIComponent(query);
  const res = await fetch(url, { signal: controller.signal });
  if (res.status === 429) throw new Error('Too many searches, wait a moment');
  if (!res.ok) throw new Error('Search failed');
  return res.json();
}

let timer;
input.addEventListener('input', () => {
  const q = input.value.trim();
  clearTimeout(timer);
  if (q.length < 2) return renderPrompt();
  timer = setTimeout(async () => {
    setStatus('loading');
    try { render(await search(q)); }
    catch (e) { if (e.name !== 'AbortError') renderError(e.message); }
  }, 300);
});`)
      ),
      step(
        "results",
        "Results that survive a slow image",
        "Reserve each poster's space (`aspect-ratio` + `width`) so the grid does not jump, and give every card a heading the screen reader can navigate.",
        html(`<ul class="results" aria-live="polite" aria-busy="false">
  <li class="movie">
    <img src="/poster.jpg" alt="" width="300" height="450" loading="lazy" />
    <h3>Title <span class="year">2024</span></h3>
    <p class="overview">One or two lines…</p>
  </li>
</ul>`)
      ),
      step(
        "details",
        "Detail view without a router",
        "A modal or a `?id=` query string both work; keep the back button working by pushing a history entry instead of just toggling a class."
      ),
    ],
  },
  {
    slug: "quiz-app",
    title: "A quiz app",
    category: "projects",
    summary:
      "Questions, answers, a score and a review screen — with the data shape that makes both the quiz and the review trivial.",
    minutes: 30,
    stack: ["JavaScript"],
    steps: [
      step(
        "data",
        "One question shape",
        "Store the correct answer as an index, plus an explanation you can show on review. The review screen is then a loop over the same array.",
        js(`const quiz = [
  {
    id: 'q1',
    prompt: 'Which property aligns items on the cross axis?',
    options: ['justify-content', 'align-items', 'place-self', 'gap'],
    answer: 1,
    explain: 'align-items works across the main axis, which is vertical in a row.',
  },
  // …
];`)
      ),
      step(
        "flow",
        "State machine: question → answered → done",
        "Disable the options after answering so the score cannot be double-counted, and show the explanation immediately — that is where learning happens.",
        js(`const answers = new Map();     // questionId -> chosen index

function answer(question, index) {
  if (answers.has(question.id)) return;
  answers.set(question.id, index);
  render();                      // shows correct/incorrect + explanation
}

function score() {
  let correct = 0;
  for (const q of quiz) if (answers.get(q.id) === q.answer) correct += 1;
  return correct;
}`)
      ),
      step(
        "review",
        "The screen people actually want",
        "List every question with their answer, the correct one and the explanation, plus a retry that only resets `answers` — never the question order, unless you want a new quiz."
      ),
    ],
  },
  {
    slug: "notes-app",
    title: "A notes app with localStorage",
    category: "projects",
    summary:
      "A list, an editor and autosave — with the three failures that bite: quota, corrupt JSON and two tabs at once.",
    minutes: 35,
    stack: ["JavaScript", "localStorage"],
    steps: [
      step(
        "storage",
        "Read once, write on change, handle the garbage",
        "`localStorage` can contain anything: an old version, a half-written value, or nothing. Wrap the read and never let a parse error blank the app.",
        js(`const KEY = 'notes:v1';

function load() {
  try {
    const raw = localStorage.getItem(KEY);
    const parsed = raw ? JSON.parse(raw) : [];
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    localStorage.setItem(KEY + ':broken', localStorage.getItem(KEY) ?? '');
    return [];
  }
}

function save(notes) {
  try {
    localStorage.setItem(KEY, JSON.stringify(notes));
  } catch (e) {
    if (e.name === 'QuotaExceededError') status.textContent = 'Storage full — delete a note to save.';
    else throw e;
  }
}`)
      ),
      step(
        "autosave",
        "Debounce autosave, keep the last good copy",
        "Saving on every keystroke hits the 5 MB quota and janks the editor. Save 400 ms after typing stops, and keep an in-memory copy so a failed write is not lost.",
        js(`let timer;
editor.addEventListener('input', () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    notes[index].body = editor.value;
    notes[index].updatedAt = Date.now();
    save(notes);
    status.textContent = 'Saved';
  }, 400);
});`)
      ),
      step(
        "tabs",
        "Two tabs, one key",
        "Listen for the `storage` event: it fires in *other* tabs only, which is exactly what you need to reconcile. Ask before overwriting unsaved edits, or reload the list and keep the editor's local text."
      ),
    ],
  },
  {
    slug: "product-page",
    title: "A simple e-commerce product page",
    category: "projects",
    summary:
      "Gallery, variant selection that drives price and stock, quantity, and an add-to-cart that tells the truth about what it did.",
    minutes: 40,
    stack: ["HTML", "CSS", "JavaScript"],
    steps: [
      step(
        "model",
        "Variants are data",
        "Price, image and stock belong to the variant, not the page. One lookup function feeds the whole UI.",
        js(`const product = {
  name: 'Field Notes — A5',
  variants: [
    { id: 'dot', label: 'Dot grid', price: 14_00, stock: 12, image: '/dot.jpg' },
    { id: 'line', label: 'Lined', price: 14_00, stock: 0, image: '/line.jpg' },
    { id: 'plain', label: 'Plain', price: 16_00, stock: 3, image: '/plain.jpg' },
  ],
};

const money = (cents) => '$' + (cents / 100).toFixed(2);

function current() {
  return product.variants.find((v) => v.id === selected) ?? product.variants[0];
}`)
      ),
      step(
        "ui",
        "Out-of-stock is a state, not a bug",
        "Disable the variant button, label it \"Sold out\", and disable the add button when the quantity exceeds stock. Never let the shopper add something you cannot fulfil.",
        html(`<button class="variant" data-id="line" disabled>Lined <small>Sold out</small></button>
<p class="price" aria-live="polite">$14.00</p>
<label for="qty">Quantity</label>
<input id="qty" type="number" min="1" max="12" value="1" />
<button class="add">Add to cart</button>`)
      ),
      step(
        "feedback",
        "Say what happened, and keep the cart honest",
        "On add: update the cart count in the header, show a toast with the item name, and set `aria-live` on the count. If the cart lives in storage, version the key so a shape change does not crash on load."
      ),
    ],
  },
  {
    slug: "chat-ui",
    title: "A chat UI (static)",
    category: "projects",
    summary:
      "Message list, composer, day separators — a static chat that already behaves like one: scrolled, grouped and keyboard-friendly.",
    minutes: 30,
    stack: ["HTML", "CSS", "JavaScript"],
    steps: [
      step(
        "layout",
        "The scroll container is the list",
        "A chat is a column with a fixed composer: `grid-template-rows: 1fr auto` on a `100dvh` shell, and the message list scrolls inside it.",
        html(`<div class="chat">
  <ol class="messages" id="messages" aria-live="polite" aria-relevant="additions">
    <li class="msg msg--them"><p>Did the deploy finish?</p><time datetime="09:41">09:41</time></li>
    <li class="msg msg--me"><p>Green. Shipping now.</p><time datetime="09:42">09:42</time></li>
  </ol>
  <form class="composer"><label class="sr-only" for="say">Message</label><textarea id="say" rows="1"></textarea><button>Send</button></form>
</div>`)
      ),
      step(
        "send",
        "Append, scroll, clear — without stealing scroll",
        "Only auto-scroll when the reader is already at the bottom; otherwise show a \"new messages\" pill. That one rule is the difference between a chat and a hostage situation.",
        js(`const list = document.getElementById('messages');
const nearBottom = () => list.scrollHeight - list.scrollTop - list.clientHeight < 80;

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) return;
  const stick = nearBottom();
  append({ text, mine: true });
  input.value = '';
  input.style.height = 'auto';
  if (stick) list.scrollTo({ top: list.scrollHeight, behavior: 'smooth' });
});`)
      ),
      step(
        "details",
        "Group and label",
        "- Consecutive messages from one sender: one avatar, tighter spacing.\n- A day separator (`<li role=\"separator\">Yesterday</li>`).\n- `textarea` that grows up to ~6 rows, Enter sends, Shift+Enter breaks the line.\n- The composer must stay above the on-screen keyboard: `padding-bottom: env(safe-area-inset-bottom)`."
      ),
    ],
  },
  {
    slug: "kanban-board",
    title: "A Kanban board with drag and drop",
    category: "projects",
    summary:
      "Native HTML drag-and-drop, the `dragenter` counter bug, and a keyboard fallback so the board is not mouse-only.",
    minutes: 45,
    stack: ["JavaScript", "HTML"],
    steps: [
      step(
        "markup",
        "Cards carry their id, columns carry their status",
        "`draggable=\"true\"` on the card, `data-id` on the card, `data-status` on the column. The DOM is the view; an array is the truth.",
        html(`<section class="board">
  <div class="col" data-status="todo">
    <h2>Todo <span class="count">2</span></h2>
    <article class="card" draggable="true" data-id="c1">Write the spec</article>
    <article class="card" draggable="true" data-id="c2">Book the room</article>
  </div>
  <div class="col" data-status="doing"><h2>Doing</h2></div>
  <div class="col" data-status="done"><h2>Done</h2></div>
</section>`)
      ),
      step(
        "drag",
        "The dragenter/leave counter",
        "`dragenter` fires on every child you move over, so a boolean `isOver` flickers. Count enters and decrements on leave.",
        js(`let dragging = null;
let depth = 0;

document.addEventListener('dragstart', (e) => {
  const card = e.target.closest('.card');
  if (!card) return;
  dragging = card;
  e.dataTransfer.effectAllowed = 'move';
  e.dataTransfer.setData('text/plain', card.dataset.id);
  requestAnimationFrame(() => card.classList.add('is-dragging'));
});

for (const col of document.querySelectorAll('.col')) {
  col.addEventListener('dragenter', () => { depth += 1; col.classList.add('is-over'); });
  col.addEventListener('dragleave', () => {
    depth -= 1;
    if (depth === 0) col.classList.remove('is-over');
  });
  col.addEventListener('dragover', (e) => e.preventDefault());   // required to allow drop
  col.addEventListener('drop', (e) => {
    e.preventDefault();
    depth = 0;
    col.classList.remove('is-over');
    if (!dragging) return;
    col.append(dragging);
    dragging.classList.remove('is-dragging');
    dragging = null;
    persist();                       // re-read the DOM into state, save it
  });
}`)
      ),
      step(
        "keyboard",
        "A board you can use without a mouse",
        "Give each card `tabindex=\"0\"` and listen for `[` / `]` (or Alt+ArrowLeft/Right) to move it to the previous/next column. Same `persist()` call, so the two paths cannot drift. Store the board as `{ id, text, status }[]` and render from it on load."
      ),
    ],
  },
  {
    slug: "music-player",
    title: "A music player UI",
    category: "projects",
    summary:
      "Play, pause, seek, next — built on the `<audio>` element with a custom control bar and a scrubber that does not fight the user.",
    minutes: 35,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "audio",
        "The element does the work",
        "`<audio>` gives you buffering, seeking and duration. Build controls around it instead of reimplementing playback.",
        html(`<div class="player">
  <button id="play" aria-label="Play">▶</button>
  <input id="seek" type="range" min="0" max="100" value="0" step="0.1" aria-label="Seek" />
  <span id="time">0:00 / 0:00</span>
  <audio id="audio" src="/track.mp3" preload="metadata"></audio>
</div>`)+
          "\n\n`preload=\"metadata\"` gets the duration without downloading the whole file."
      ),
      step(
        "seek",
        "Do not fight the scrubber",
        "While the user drags, keep updating the range from their input but freeze the timeupdate updates — otherwise the thumb jumps back every 250 ms.",
        js(`let seeking = false;

seek.addEventListener('pointerdown', () => { seeking = true; });
seek.addEventListener('pointerup', () => { seeking = false; });
seek.addEventListener('input', () => {
  if (audio.duration) audio.currentTime = (seek.value / 100) * audio.duration;
});

audio.addEventListener('timeupdate', () => {
  if (seeking) return;
  if (audio.duration) seek.value = String((audio.currentTime / audio.duration) * 100);
  time.textContent = fmt(audio.currentTime) + ' / ' + fmt(audio.duration || 0);
});`)
      ),
      step(
        "polish",
        "The details that make it feel native",
        "- Autoplay is blocked: start muted or require the click, never call `play()` on load.\n- `ended` → advance the queue.\n- Media Session API (`navigator.mediaSession.metadata`) shows the title on lock screens.\n- Space toggles play **only** when focus is not in an input."
      ),
    ],
  },
  {
    slug: "blog-with-comments",
    title: "A blog layout with comments",
    category: "projects",
    summary:
      "An article column that stays readable, a comment thread with nesting, and the rendering rules that stop comment XSS.",
    minutes: 35,
    stack: ["HTML", "CSS", "JavaScript"],
    steps: [
      step(
        "layout",
        "Measure, then supporting columns",
        "A 65–75 character measure is the whole point of an article layout. `ch` units and a float-free sidebar.",
        html(`<article class="post">
  <h1>Shipping with confidence</h1>
  <p class="lede">The one-paragraph version of the article.</p>
  <p>Body copy…</p>
</article>
<aside class="post-aside">Related</aside>`)+
          "\n" +
          "```css\n.post { max-width: 68ch; margin-inline: auto; line-height: 1.65; }\n.post p { margin-block: 1em; }\n```"
      ),
      step(
        "comments",
        "Nesting via a recursive list",
        "Store a flat array with `parentId`, build a tree for rendering, and cap the visual depth — deeply nested threads become unreadable columns on a phone.",
        js(`function tree(comments) {
  const byParent = new Map();
  for (const c of comments) {
    const key = c.parentId ?? null;
    if (!byParent.has(key)) byParent.set(key, []);
    byParent.get(key).push(c);
  }
  const build = (parentId, depth) => (byParent.get(parentId) ?? []).map((c) => ({
    ...c,
    depth,
    children: depth < 4 ? build(c.id, depth + 1) : [],
  }));
  return build(null, 0);
}`)
      ),
      step(
        "safety",
        "Text, never HTML",
        "Comments are the most hostile input on a site. Render every field with `textContent`, keep links as URLs you validate (`https:` only), and never `innerHTML` a comment. A `?` in the URL must not become a query."
      ),
    ],
  },
  {
    slug: "portfolio-site",
    title: "A portfolio site with multiple sections",
    category: "projects",
    summary:
      "Hero, work, writing, about, contact — assembled as a page with real anchors, a working skip link and a sane nav.",
    minutes: 40,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "sections",
        "Semantic landmarks, in order",
        "Each section is a `<section>` with an `id` and an accessible heading; the nav links to those ids. That is the whole structure.",
        html(`<a class="skip" href="#main">Skip to content</a>
<header class="site-head">
  <nav aria-label="Primary">
    <ul><li><a href="#work">Work</a></li><li><a href="#writing">Writing</a></li><li><a href="#contact">Contact</a></li></ul>
  </nav>
</header>
<main id="main">
  <section id="work" aria-labelledby="work-h"><h2 id="work-h">Work</h2>…</section>
</main>`)
      ),
      step(
        "anchor",
        "Anchors must not hide under the header",
        "A sticky header covers the top of the target section. `scroll-margin-top` fixes it in one line — no JavaScript offset math.",
        html(`<style>
  :root { --head: 64px; scroll-behavior: smooth; }
  section[id] { scroll-margin-top: calc(var(--head) + 16px); }
  @media (prefers-reduced-motion: reduce) { :root { scroll-behavior: auto; } }
  .skip { position: absolute; left: -9999px; }
  .skip:focus { left: 12px; top: 12px; z-index: 100; background: #fff; padding: 8px 12px; }
</style>`)
      ),
      step(
        "finish",
        "What makes it a portfolio rather than a template",
        "- Three real case studies with the problem, the decision and the outcome — not just screenshots.\n- Project cards link to a live URL *and* the repo.\n- A contact section with one obvious action (email link), not a form you have to monitor.\n- `og:image` and a favicon. Then check it at 320 px and with JavaScript disabled."
      ),
    ],
  },
];
