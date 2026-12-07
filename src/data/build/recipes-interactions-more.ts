// /build — JavaScript Interactions, part two.
import type { BuildRecipe } from "@/data/build-recipes";
import { code, step } from "./shared";

const html = (source: string) => code("html", ...source.split("\n"));
const css = (source: string) => code("css", ...source.split("\n"));
const js = (source: string) => code("javascript", ...source.split("\n"));

export const INTERACTIONS_MORE_RECIPES: BuildRecipe[] = [
  {
    slug: "stopwatch",
    title: "A stopwatch (start, stop, reset, lap)",
    category: "interactions",
    summary:
      "Elapsed time from timestamps rather than tick counts, so it stays accurate when the tab is backgrounded — plus laps.",
    minutes: 16,
    stack: ["JavaScript"],
    steps: [
      step(
        "build",
        "Accumulate elapsed, never count ticks",
        js(`let startedAt = 0;
let elapsed = 0;
let running = false;
let frame = 0;
const laps = [];

const tick = () => {
  const ms = elapsed + (running ? performance.now() - startedAt : 0);
  out.value = format(ms);
  if (running) frame = requestAnimationFrame(tick);
};

function start() {
  if (running) return;
  running = true;
  startedAt = performance.now();
  frame = requestAnimationFrame(tick);
}
function stop() {
  if (!running) return;
  running = false;
  elapsed += performance.now() - startedAt;
  cancelAnimationFrame(frame);
  tick();
}
function reset() {
  running = false; elapsed = 0; laps.length = 0;
  cancelAnimationFrame(frame);
  tick();
}
function lap() {
  if (!running) return;
  const now = elapsed + performance.now() - startedAt;
  laps.unshift(now - (laps[0] ?? 0));
  renderLaps();
}
function format(ms) {
  const t = Math.floor(ms);
  return String(Math.floor(t / 60000)).padStart(2, '0') + ':' +
         String(Math.floor(t / 1000) % 60).padStart(2, '0') + '.' +
         String(t % 1000).padStart(3, '0');
}`)
      ),
      step(
        "check",
        "Check it",
        "- Start, background the tab for 20 s, come back: the time is right (`performance.now()` is not throttled).\n- Reset then start: it begins at 00:00.000, not at the old offset.\n- Lap timestamps are split times, and the list is newest-first; use `<ol>` so the order is announced."
      ),
    ],
  },
  {
    slug: "pomodoro",
    title: "A pomodoro timer",
    category: "interactions",
    summary:
      "A work/break cycle driven by a deadline, with a title countdown, a pause that freezes it, and sound only if the user asked.",
    minutes: 18,
    stack: ["JavaScript"],
    steps: [
      step(
        "build",
        "Deadline-based, with phases",
        js(`const PHASES = { work: 25 * 60_000, short: 5 * 60_000, long: 15 * 60_000 };
let phase = 'work';
let deadline = 0;
let remaining = PHASES.work;
let timer = 0;

const out = document.getElementById('clock');

function render() {
  const ms = Math.max(0, remaining);
  const s = Math.ceil(ms / 1000);
  out.textContent = String(Math.floor(s / 60)).padStart(2, '0') + ':' + String(s % 60).padStart(2, '0');
  document.title = out.textContent + ' · ' + phase;
}

function start() {
  deadline = Date.now() + remaining;
  clearInterval(timer);
  timer = setInterval(() => {
    remaining = deadline - Date.now();
    if (remaining <= 0) { clearInterval(timer); remaining = 0; done(); }
    render();
  }, 250);
}

function pause() {
  clearInterval(timer);
  remaining = Math.max(0, deadline - Date.now());
  render();
}

function done() {
  phase = phase === 'work' ? 'short' : 'work';
  remaining = PHASES[phase];
  render();
  if (Notification.permission === 'granted') new Notification('Break is over');
}`)
      ),
      step(
        "check",
        "Check it",
        "- Start, pause, start: it resumes from where it stopped, not from 25:00.\n- Switch phases: the button label and `aria-live` message follow.\n- No autoplay audio and no permission prompt on load — ask for notifications only after a click."
      ),
    ],
  },
  {
    slug: "memory-match",
    title: "A memory match game",
    category: "interactions",
    summary:
      "Flip two cards, compare, lock the board while comparing, and keep a move counter that cannot be gamed by clicking fast.",
    minutes: 24,
    stack: ["JavaScript"],
    steps: [
      step(
        "build",
        "Deck, flip, lock",
        js(`const symbols = ['🍎', '🍎', '🍌', '🍌', '🍇', '🍇', '🍐', '🍐'];
const deck = symbols.sort(() => Math.random() - 0.5);
let first = null;
let lock = false;
let moves = 0;
let matched = 0;

function makeCard(symbol) {
  const btn = document.createElement('button');
  btn.className = 'card';
  btn.dataset.symbol = symbol;
  btn.setAttribute('aria-label', 'Hidden card');
  btn.addEventListener('click', () => flip(btn));
  return btn;
}

function flip(card) {
  if (lock || card === first || card.classList.contains('is-up')) return;
  card.classList.add('is-up');
  card.textContent = card.dataset.symbol;
  card.setAttribute('aria-label', card.dataset.symbol);

  if (!first) { first = card; return; }
  moves += 1;
  if (first.dataset.symbol === card.dataset.symbol) {
    first.disabled = true; card.disabled = true;
    first = null;
    matched += 1;
    if (matched === symbols.length / 2) win();
    return;
  }
  lock = true;
  const a = first, b = card;
  first = null;
  setTimeout(() => {
    for (const el of [a, b]) {
      el.classList.remove('is-up');
      el.textContent = '';
      el.setAttribute('aria-label', 'Hidden card');
    }
    lock = false;
  }, 800);
}`)
      ),
      step(
        "check",
        "Check it",
        "- Click the same card twice: the second click is ignored (that is the `card === first` guard).\n- Click a third card during the 800 ms pause: nothing happens (`lock`).\n- The board is a `<button>` grid, so it is playable with the keyboard; a match announces its symbol."
      ),
    ],
  },
  {
    slug: "rock-paper-scissors",
    title: "A rock paper scissors game",
    category: "interactions",
    summary:
      "A rules table instead of if-chains, a score that persists, and an outcome sentence that does not rely on colour.",
    minutes: 14,
    stack: ["JavaScript"],
    steps: [
      step(
        "build",
        "Beat-table, then one function",
        js(`const BEATS = { rock: 'scissors', paper: 'rock', scissors: 'paper' };
const choices = Object.keys(BEATS);
const score = { win: 0, loss: 0, draw: 0 };

function play(player) {
  const computer = choices[Math.floor(Math.random() * 3)];
  const result = player === computer ? 'draw'
    : BEATS[player] === computer ? 'win' : 'loss';
  score[result] += 1;
  render(player, computer, result);
}

function render(player, computer, result) {
  output.textContent = 'You ' + player + ', they ' + computer + ' — you ' + result + '.';
  tally.textContent = score.win + ' W / ' + score.draw + ' D / ' + score.loss + ' L';
  localStorage.setItem('rps', JSON.stringify(score));
}

const saved = JSON.parse(localStorage.getItem('rps') ?? 'null');
if (saved) Object.assign(score, saved);`)
      ),
      step(
        "check",
        "Check it",
        "`BEATS[player] === computer` is the whole game: adding a fourth choice means one table entry, not a new branch. The result is text (`You win`), not a green border. Buttons are disabled during a round if you animate the reveal, and the score survives a reload."
      ),
    ],
  },
  {
    slug: "tic-tac-toe",
    title: "A tic-tac-toe game",
    category: "interactions",
    summary:
      "Nine cells, eight winning lines, and a win check that runs after every move instead of on every render.",
    minutes: 20,
    stack: ["JavaScript"],
    steps: [
      step(
        "build",
        "Board array as the truth",
        js(`const LINES = [[0,1,2],[3,4,5],[6,7,8],[0,3,6],[1,4,7],[2,5,8],[0,4,8],[2,4,6]];
let board = Array(9).fill(null);
let turn = 'X';

function winner(cells) {
  for (const [a, b, c] of LINES) {
    if (cells[a] && cells[a] === cells[b] && cells[a] === cells[c]) {
      return { mark: cells[a], line: [a, b, c] };
    }
  }
  return cells.every(Boolean) ? { mark: null } : null;   // null mark = draw
}

function move(index) {
  if (board[index]) return;
  board[index] = turn;
  render();
  const result = winner(board);
  if (result) {
    status.textContent = result.mark ? result.mark + ' wins' : 'Draw';
    for (const i of result.line ?? []) cells[i].classList.add('is-win');
    return;
  }
  turn = turn === 'X' ? 'O' : 'X';
  status.textContent = turn + ' to play';
}`)
      ),
      step(
        "check",
        "Check it",
        "- The centre-is-empty case: clicking a taken cell does nothing and does not change the turn.\n- A full board with no line says Draw, not X wins.\n- Cells are buttons with `aria-label` (\"Row 1, column 2, empty\"); the status is a live region so the game is playable without seeing the grid."
      ),
    ],
  },
  {
    slug: "hangman",
    title: "A hangman game",
    category: "interactions",
    summary:
      "Word state, guessed letters, remaining lives and a keyboard that disables what has been used.",
    minutes: 20,
    stack: ["JavaScript"],
    steps: [
      step(
        "build",
        "Masked word + guesses",
        js(`const WORD = 'compiler';
const guessed = new Set();
let lives = 6;

function masked() {
  return [...WORD].map((ch) => (guessed.has(ch) ? ch : '_')).join(' ');
}
function won() { return [...WORD].every((ch) => guessed.has(ch)); }

function guess(letter) {
  if (!/^[a-z]$/.test(letter) || guessed.has(letter)) return;
  guessed.add(letter);
  if (!WORD.includes(letter)) lives -= 1;

  wordEl.textContent = masked();
  livesEl.textContent = String(lives);
  document.querySelector('[data-letter="' + letter + '"]')?.setAttribute('disabled', 'true');

  if (won()) end('You got it — ' + WORD);
  else if (lives === 0) end('Out of lives — the word was ' + WORD);
}

function end(message) {
  status.textContent = message;
  for (const b of document.querySelectorAll('[data-letter]')) b.disabled = true;
}

document.addEventListener('keydown', (e) => guess(e.key.toLowerCase()));`)
      ),
      step(
        "check",
        "Check it",
        "- Pressing the same letter twice does not cost a second life (`guessed.has`).\n- Losing finishes at 0, not -1. Winning reveals the word.\n- A repeated letter in the word (`compiler` has one `o`… pick `letter` if you want repeats) must show every occurrence — don't stop at `indexOf`."
      ),
    ],
  },
  {
    slug: "typing-test",
    title: "A typing speed test",
    category: "interactions",
    summary:
      "Measure WPM and accuracy from timestamps, with a per-character comparison that does not punish the caret.",
    minutes: 22,
    stack: ["JavaScript"],
    steps: [
      step(
        "build",
        "Compare typed against the prompt",
        js(`const PROMPT = 'The quick brown fox jumps over the lazy dog.';
let startedAt = null;

input.addEventListener('input', () => {
  startedAt ??= performance.now();
  const typed = input.value;
  const correct = [...typed].filter((ch, i) => ch === PROMPT[i]).length;
  const wrong = typed.length - correct;

  hint.textContent = typed.length + ' / ' + PROMPT.length + ' characters';

  if (typed.length === PROMPT.length) finish(typed, correct, wrong);
});

function finish(typed, correct, wrong) {
  const minutes = (performance.now() - startedAt) / 60000;
  const wpm = Math.round((correct / 5) / minutes);
  const accuracy = Math.round((correct / typed.length) * 100);
  result.textContent = wpm + ' wpm, ' + accuracy + '% accuracy';
  input.readOnly = true;
}

function renderPrompt(typed) {
  prompt.innerHTML = '';
  for (const [i, ch] of [...PROMPT].entries()) {
    const span = document.createElement('span');
    span.textContent = ch;
    if (i < typed.length) span.dataset.state = typed[i] === ch ? 'ok' : 'bad';
    prompt.append(span);
  }
}`)
      ),
      step(
        "check",
        "Check it",
        "- WPM is `correct characters / 5 / minutes` — using total characters flatters a careless typist.\n- Accuracy divides by typed length, so an empty input does not produce `NaN`.\n- The prompt is decorative (`aria-hidden`) and the input carries a label; a screen-reader user should not hear 43 spans."
      ),
    ],
  },
  {
    slug: "bmi-calculator",
    title: "A BMI calculator",
    category: "interactions",
    summary:
      "Height and weight in, a category out — with unit handling and the reminder that BMI is a screening number, not a diagnosis.",
    minutes: 12,
    stack: ["JavaScript"],
    steps: [
      step(
        "build",
        "One formula, guarded inputs",
        js(`function bmi(kg, cm) {
  if (!(kg > 0) || !(cm > 0)) return null;
  const m = cm / 100;
  return kg / (m * m);
}

function category(value) {
  if (value === null) return '';
  if (value < 18.5) return 'Underweight';
  if (value < 25) return 'Healthy range';
  if (value < 30) return 'Overweight';
  return 'Obese';
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const kg = Number(form.elements.weight.value);
  const cm = Number(form.elements.height.value);
  const value = bmi(kg, cm);
  result.textContent = value ? value.toFixed(1) + ' — ' + category(value) : 'Enter a height and weight above 0';
  result.dataset.state = value ? 'ok' : 'error';
});`)
      ),
      step(
        "check",
        "Check it",
        "- Weight 0 or a letter: a message, not `Infinity` or `NaN`.\n- Units are labelled (kg, cm) — a mixed-up unit is the only real bug this calculator can have.\n- Show the category as text next to the number, and a note that BMI does not account for muscle or body composition."
      ),
    ],
  },
  {
    slug: "currency-converter",
    title: "A currency converter (static rates)",
    category: "interactions",
    summary:
      "A rates table with a timestamp, a rate lookup that fails loudly, and the round-trip rounding people notice.",
    minutes: 14,
    stack: ["JavaScript"],
    steps: [
      step(
        "build",
        "Rates relative to one base",
        js(`const RATES = { USD: 1, EUR: 0.92, GBP: 0.79, JPY: 156.4, CAD: 1.37 };
const UPDATED = '2026-12-01';

function convert(amount, from, to) {
  if (!(from in RATES) || !(to in RATES)) throw new Error('Unknown currency');
  const usd = amount / RATES[from];
  return usd * RATES[to];
}

form.addEventListener('submit', (e) => {
  e.preventDefault();
  const amount = Number(form.elements.amount.value);
  if (!Number.isFinite(amount) || amount < 0) {
    out.textContent = 'Enter an amount of 0 or more';
    return;
  }
  const value = convert(amount, form.elements.from.value, form.elements.to.value);
  out.textContent = new Intl.NumberFormat(undefined, {
    style: 'currency', currency: form.elements.to.value,
  }).format(value);
  meta.textContent = 'Rates as of ' + UPDATED + ' — not live';
}`)
      ),
      step(
        "check",
        "Check it",
        "- `Intl.NumberFormat` gives the right symbol and decimal places per currency (JPY has none).\n- State the rate date: a static converter that looks live is the actual problem here.\n- Swapping the two selects converts back and forth within a rounding step."
      ),
    ],
  },
  {
    slug: "tip-calculator",
    title: "A tip calculator",
    category: "interactions",
    summary:
      "Bill, percentage preset, split between people — with the total per person rounded once, not per line.",
    minutes: 10,
    stack: ["JavaScript"],
    steps: [
      step(
        "build",
        "Round at the end",
        js(`function split(bill, percent, people) {
  const total = bill * (1 + percent / 100);
  const perPerson = total / Math.max(1, people);
  return {
    tip: bill * (percent / 100),
    total,
    perPerson,
    rounded: Math.ceil(perPerson * 100) / 100,   // never collect less than owed
  };
}

form.addEventListener('input', () => {
  const { tip, total, rounded } = split(
    Number(bill.value) || 0,
    Number(percent.value) || 0,
    Number(people.value) || 1,
  );
  out.textContent = money(rounded) + ' each';
  detail.textContent = 'Tip ' + money(tip) + ' · total ' + money(total);
});`)
      ),
      step(
        "check",
        "Check it",
        "- 3 people, $100, 15%: `$38.33` each (not `$38.33` displayed while the total says `$115`)\n- Empty or negative inputs fall back to 0 and 1 person instead of `NaN`.\n- `type=\"number\"` with `inputmode=\"decimal\"` and `min`, so mobile keyboards show digits."
      ),
    ],
  },
  {
    slug: "password-generator",
    title: "A password generator",
    category: "interactions",
    summary:
      "Generate with `crypto`, not `Math.random`; avoid ambiguous characters; never claim a strength you did not measure.",
    minutes: 15,
    stack: ["JavaScript"],
    steps: [
      step(
        "build",
        "crypto.getRandomValues, rejection-free",
        js(`const SETS = {
  lower: 'abcdefghijkmnopqrstuvwxyz',
  upper: 'ABCDEFGHJKLMNPQRSTUVWXYZ',
  digits: '23456789',
  symbols: '!@#$%^&*-_=+',
};

function generate(length, options) {
  const pool = Object.entries(SETS)
    .filter(([key]) => options[key])
    .map(([, chars]) => chars)
    .join('');
  if (!pool) return '';

  const bytes = new Uint32Array(length);
  crypto.getRandomValues(bytes);
  return [...bytes].map((n) => pool[n % pool.length]).join('');
}

generateBtn.addEventListener('click', () => {
  out.value = generate(Number(length.value), {
    lower: true, upper: true, digits: digitsBox.checked, symbols: symbolsBox.checked,
  });
});`)
      ),
      step(
        "check",
        "Check it",
        "`Math.random()` is predictable and must not generate secrets — `crypto.getRandomValues` is the point of this recipe. Excluding `l/1/I` and `O/0` removes the transcription errors people actually hit. The result is shown in a readonly input (selectable, not editable) with a copy button, and the length control is 12–64."
      ),
    ],
  },
  {
    slug: "qr-generator",
    title: "A QR code generator",
    category: "interactions",
    summary:
      "One dependency (`qrcode`), a canvas render, and the encoding rules that keep a QR code scannable.",
    minutes: 16,
    stack: ["JavaScript", "qrcode"],
    steps: [
      step(
        "install",
        "Install the library",
        code("bash", "pnpm add qrcode") +
          "\n\nDo not hand-roll QR encoding: the spec has four error-correction levels, eight masks and Reed–Solomon blocks. `qrcode` is small and runs in the browser."
      ),
      step(
        "build",
        "Render to a canvas",
        js(`import QRCode from 'qrcode';

form.addEventListener('submit', async (e) => {
  e.preventDefault();
  const text = input.value.trim();
  if (!text) return;

  await QRCode.toCanvas(canvas, text, {
    width: 256,
    margin: 2,
    errorCorrectionLevel: 'M',
    color: { dark: '#111113', light: '#ffffff' },
  });
  download.href = canvas.toDataURL('image/png');
  download.hidden = false;
});`)+
          "\n\n**Check:** scan it with a phone at arm's length — dark modules on a light background only (inverted codes fail on many scanners); keep the quiet margin; 300 characters of text makes a dense code, so shorten URLs first."
      ),
    ],
  },
  {
    slug: "sortable-list",
    title: "A drag-and-drop sortable list",
    category: "interactions",
    summary:
      "Reorder one list with the native drag API, animated with a placeholder, plus keyboard controls so it is not mouse-only.",
    minutes: 22,
    stack: ["JavaScript", "HTML"],
    steps: [
      step(
        "build",
        "Drag, insert, persist",
        html(`<ul id="queue" class="queue">
  <li draggable="true" data-id="a">Write the spec</li>
  <li draggable="true" data-id="b">Review the PR</li>
  <li draggable="true" data-id="c">Ship it</li>
</ul>`)+
          "\n" +
          js(`const list = document.getElementById('queue');
let dragged = null;

list.addEventListener('dragstart', (e) => {
  dragged = e.target.closest('li');
  dragged.classList.add('is-dragging');
  e.dataTransfer.effectAllowed = 'move';
});

list.addEventListener('dragover', (e) => {
  e.preventDefault();
  const over = e.target.closest('li');
  if (!over || over === dragged) return;
  const rect = over.getBoundingClientRect();
  const after = e.clientY > rect.top + rect.height / 2;
  list.insertBefore(dragged, after ? over.nextSibling : over);
});

list.addEventListener('dragend', () => {
  dragged.classList.remove('is-dragging');
  dragged = null;
  persist();
});

function persist() {
  const order = [...list.children].map((li) => li.dataset.id);
  localStorage.setItem('queue-order', JSON.stringify(order));
}`)
      ),
      step(
        "keyboard",
        "Arrows move the item",
        js(`list.addEventListener('keydown', (e) => {
  const item = e.target.closest('li');
  if (!item) return;
  if (e.key === 'ArrowUp' && item.previousElementSibling) {
    e.preventDefault();
    list.insertBefore(item, item.previousElementSibling);
    item.focus();
    persist();
  }
  if (e.key === 'ArrowDown' && item.nextElementSibling) {
    e.preventDefault();
    list.insertBefore(item.nextElementSibling, item);
    item.focus();
    persist();
  }
});`)+
          "\n\n**Check:** items need `tabindex=\"0\"` to be reachable, and a live region announcing \"moved to position 2\" is what makes it usable without a mouse. The visual placeholder during drag needs `prefers-reduced-motion` to switch off."
      ),
    ],
  },
  {
    slug: "lightbox",
    title: "A lightbox gallery",
    category: "interactions",
    summary:
      "Click a thumbnail, get the full image in a native `<dialog>`, with arrows, Escape and the background inert.",
    minutes: 18,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "build",
        "One dialog, many images",
        html(`<dialog id="lightbox">
  <img id="lightbox-img" alt="" />
  <div class="controls">
    <button value="prev" aria-label="Previous image">‹</button>
    <button value="close" aria-label="Close">×</button>
    <button value="next" aria-label="Next image">›</button>
  </div>
</dialog>`)+
          "\n" +
          js(`const dialog = document.getElementById('lightbox');
const img = document.getElementById('lightbox-img');
const thumbs = [...document.querySelectorAll('[data-full]')];
let index = 0;

function show(i) {
  index = (i + thumbs.length) % thumbs.length;
  img.src = thumbs[index].dataset.full;
  img.alt = thumbs[index].querySelector('img').alt;
}

thumbs.forEach((thumb, i) => thumb.addEventListener('click', () => {
  show(i);
  dialog.showModal();
}));

dialog.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowRight') show(index + 1);
  if (e.key === 'ArrowLeft') show(index - 1);
});`)
      ),
      step(
        "check",
        "Check it",
        "- The thumbnail is a `<button>` (or a link to the full image) — a div with a click handler is not focusable.\n- `showModal()` traps focus and stops the page behind scrolling.\n- Reserve the image box (`min-height`) so opening a large photo does not shift the controls; preload the next image with `new Image().src`."
      ),
    ],
  },
  {
    slug: "sortable-table",
    title: "A sortable table (click headers)",
    category: "interactions",
    summary:
      "Sort by any column, keep the numbers numeric, and expose the sort state with `aria-sort`.",
    minutes: 18,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "build",
        "Sort data, re-render rows",
        html(`<table id="t">
  <thead><tr>
    <th scope="col"><button data-key="name" data-type="text">Name</button></th>
    <th scope="col"><button data-key="stars" data-type="number">Stars</button></th>
  </tr></thead>
  <tbody></tbody>
</table>`)+
          "\n" +
          js(`const rows = [{ name: 'B', stars: 120 }, { name: 'A', stars: 9 }];
let key = 'name';
let dir = 1;

function render() {
  const sorted = [...rows].sort((a, b) => {
    const x = a[key], y = b[key];
    return (typeof x === 'number' ? x - y : String(x).localeCompare(String(y))) * dir;
  });
  body.replaceChildren(...sorted.map((row) => {
    const tr = document.createElement('tr');
    for (const value of [row.name, row.stars]) {
      const td = document.createElement('td');
      td.textContent = String(value);
      tr.append(td);
    }
    return tr;
  }));
  for (const th of table.querySelectorAll('th')) {
    th.setAttribute('aria-sort',
      th.querySelector('button').dataset.key === key ? (dir === 1 ? 'ascending' : 'descending') : 'none');
  }
}

table.addEventListener('click', (e) => {
  const btn = e.target.closest('[data-key]');
  if (!btn) return;
  if (btn.dataset.key === key) dir *= -1;
  else { key = btn.dataset.key; dir = 1; }
  render();
});`)
      ),
      step(
        "check",
        "Check it",
        "- `9` sorts before `120`: `localeCompare` on numbers stringifies them and is the classic bug — check `typeof`.\n- `aria-sort=\"ascending\"` on the `<th>`, not the button, is what assistive tech reads.\n- Sorting 10 000 rows in the DOM: sort the data, render once, do not re-sort nodes."
      ),
    ],
  },
  {
    slug: "char-counter",
    title: "A character counter for a textarea",
    category: "interactions",
    summary:
      "Count graphemes (not UTF-16 units), warn before the limit, and announce the remaining count only near the limit.",
    minutes: 10,
    stack: ["JavaScript"],
    steps: [
      step(
        "build",
        "Grapheme-aware counting",
        js(`const MAX = 280;
const count = () => [...new Intl.Segmenter().segment(textarea.value)].length;

function update() {
  const used = count();
  out.textContent = used + ' / ' + MAX;
  out.dataset.state = used > MAX ? 'over' : used > MAX - 20 ? 'near' : 'ok';
  submit.disabled = used > MAX || used === 0;
}

textarea.addEventListener('input', update);
update();`)
      ),
      step(
        "check",
        "Check it",
        "- Paste an emoji: it counts as one, not two (`textarea.value.length` counts UTF-16 units).\n- Over the limit the text turns red **and** says \"12 over\", not just coloured.\n- Do not set `maxlength`: users cannot see what was cut. Show the overage and block submit instead — the server still enforces the limit."
      ),
    ],
  },
  {
    slug: "markdown-preview",
    title: "A live markdown preview",
    category: "interactions",
    summary:
      "Type markdown, see HTML — with the sanitising step that keeps a shared note from running script.",
    minutes: 20,
    stack: ["JavaScript", "marked", "DOMPurify"],
    steps: [
      step(
        "install",
        "Two libraries, one reason",
        code("bash", "pnpm add marked dompurify") +
          "\n\n`marked` converts; `DOMPurify` removes anything executable. Rendering user markdown with `innerHTML` and no sanitiser is a stored-XSS hole."
      ),
      step(
        "build",
        "Debounce, converts, sanitise, render",
        js(`import { marked } from 'marked';
import DOMPurify from 'dompurify';

marked.setOptions({ breaks: true, gfm: true });

let timer;
editor.addEventListener('input', () => {
  clearTimeout(timer);
  timer = setTimeout(() => {
    const html = marked.parse(editor.value);
    preview.innerHTML = DOMPurify.sanitize(html, {
      FORBID_TAGS: ['style', 'iframe', 'form'],
      FORBID_ATTR: ['onerror', 'onload'],
    });
  }, 150);
});`)+
          "\n\n**Check:** paste `<img src=x onerror=alert(1)>` — the preview shows text, no alert. A fenced code block keeps its newlines (`breaks: true` fixes single-line breaks). Links in the preview get `rel=\"noopener noreferrer\"` and `target` only if you add it yourself."
      ),
    ],
  },
  {
    slug: "copy-code",
    title: "A copy button for code blocks",
    category: "interactions",
    summary:
      "One delegated listener for every `<pre>` on the page, added by script so the markup stays plain markdown.",
    minutes: 12,
    stack: ["JavaScript"],
    steps: [
      step(
        "build",
        "Enhance every pre at load",
        js(`for (const pre of document.querySelectorAll('pre')) {
  const btn = document.createElement('button');
  btn.type = 'button';
  btn.className = 'copy-code';
  btn.textContent = 'Copy';
  btn.setAttribute('aria-label', 'Copy code');

  btn.addEventListener('click', async () => {
    const code = pre.querySelector('code')?.innerText ?? pre.innerText;
    try { await navigator.clipboard.writeText(code); } catch { return; }
    btn.textContent = 'Copied';
    setTimeout(() => { btn.textContent = 'Copy'; }, 1500);
  });

  pre.append(btn);
}`)+
          "\n" +
          css(`pre { position: relative; }
.copy-code { position: absolute; top: 8px; right: 8px; padding: 4px 8px;
  border-radius: 6px; border: 1px solid #3f3f46; background: #18181b;
  color: #e4e4e7; font-size: 11px; cursor: pointer; }
.copy-code:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }`)
      ),
      step(
        "check",
        "Check it",
        "- Copy a block with indentation: `innerText` preserves it; `textContent` would too, but `innerText` respects the visible line breaks.\n- The button must not appear in the copied text — it is appended to `<pre>`, so copy from `<code>` when it exists.\n- Adding the button with JS means it never appears in the HTML source (or in a feed reader) and costs nothing without JS."
      ),
    ],
  },
  {
    slug: "flashcards",
    title: "A flashcard app",
    category: "interactions",
    summary:
      "Deck, flip, known/again, and a schedule that only resets cards you actually missed.",
    minutes: 22,
    stack: ["JavaScript"],
    steps: [
      step(
        "build",
        "Deck in storage, one card at a time",
        js(`const KEY = 'cards';
let cards = JSON.parse(localStorage.getItem(KEY) ?? '[]');
let queue = [];
let current = null;

function start() {
  queue = cards.filter((c) => !c.known);
  next();
}

function next() {
  current = queue.shift() ?? null;
  if (!current) {
    face.textContent = 'All caught up.';
    actions.hidden = true;
    return;
  }
  face.textContent = current.front;
  back.hidden = true;
  actions.hidden = true;
}

flip.addEventListener('click', () => {
  face.textContent = current.back;
  back.hidden = false;
  actions.hidden = false;
});

answer.addEventListener('click', (e) => {
  const known = e.target.dataset.known === 'true';
  current.known = known;
  if (!known) queue.push(current);          // see it again this session
  localStorage.setItem(KEY, JSON.stringify(cards));
  next();
});`)
      ),
      step(
        "check",
        "Check it",
        "`queue.push` for a missed card re-asks it later in the same session without reshuffling everything. The flip is a button, so Space flips too, and the back is only revealed after a click. Marking known removes it from the next session's queue; a \"reset progress\" button is the only way to bring them back."
      ),
    ],
  },
  {
    slug: "habit-tracker",
    title: "A habit tracker",
    category: "interactions",
    summary:
      "Seven days per habit, stored by date (not by index), so the grid stays correct when a day is missed.",
    minutes: 24,
    stack: ["JavaScript", "localStorage"],
    steps: [
      step(
        "build",
        "Dates as keys",
        js(`const KEY = 'habits';
const habits = JSON.parse(localStorage.getItem(KEY) ?? '[]');   // [{ id, name, days: { '2026-12-07': true } }]

const today = new Date().toISOString().slice(0, 10);

function lastSeven() {
  return Array.from({ length: 7 }, (_, i) => {
    const d = new Date();
    d.setDate(d.getDate() - (6 - i));
    return d.toISOString().slice(0, 10);
  });
}

function toggle(habit, date) {
  habit.days[date] = !habit.days[date];
  if (!habit.days[date]) delete habit.days[date];
  localStorage.setItem(KEY, JSON.stringify(habits));
  render();
}

function streak(habit) {
  let count = 0;
  const days = Object.keys(habit.days).sort().reverse();
  let cursor = today;
  for (const day of days) {
    if (day !== cursor) break;
    count += 1;
    const d = new Date(cursor); d.setDate(d.getDate() - 1);
    cursor = d.toISOString().slice(0, 10);
  }
  return count;
}`)
      ),
      step(
        "check",
        "Check it",
        "- Miss a day and come back: yesterday's ticks are still in the right columns (that is why the key is a date, not `dayIndex`).\n- `toISOString()` is UTC — for a local-day grid, build the key from `getFullYear/getMonth/getDate` instead, or users near midnight tick the wrong day.\n- The streak counts backwards from today, so it drops to 0 the moment a day is skipped."
      ),
    ],
  },
];
