// /build — Components & UI Patterns, part two.
import type { BuildRecipe } from "@/data/build-recipes";
import { code, step } from "./shared";

const html = (source: string) => code("html", ...source.split("\n"));
const css = (source: string) => code("css", ...source.split("\n"));
const js = (source: string) => code("javascript", ...source.split("\n"));

export const COMPONENTS_MORE_RECIPES: BuildRecipe[] = [
  {
    slug: "chip-input",
    title: "A chip input (add and remove tags)",
    category: "components",
    summary:
      "Type, press Enter, get a chip; Backspace removes the last; the value arrives as one hidden field so a form can submit it.",
    minutes: 16,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "build",
        "Chips plus one input",
        html(`<div class="chips" id="chips">
  <span class="chip">react <button type="button" aria-label="Remove react">×</button></span>
  <input id="chip-input" placeholder="Add a tag…" aria-label="Add a tag" />
  <input type="hidden" name="tags" id="tags-value" />
</div>`)+
          "\n" +
          js(`const wrap = document.getElementById('chips');
const input = document.getElementById('chip-input');
const hidden = document.getElementById('tags-value');
const tags = [];

function render() {
  for (const old of wrap.querySelectorAll('.chip')) old.remove();
  for (const tag of tags) {
    const chip = document.createElement('span');
    chip.className = 'chip';
    chip.textContent = tag;
    const x = document.createElement('button');
    x.type = 'button';
    x.textContent = '×';
    x.setAttribute('aria-label', 'Remove ' + tag);
    x.addEventListener('click', () => { remove(tag); input.focus(); });
    chip.append(' ', x);
    wrap.prepend(chip);
  }
  hidden.value = tags.join(',');
}

function add(raw) {
  const tag = raw.trim().replace(/,/g, '');
  if (!tag || tags.includes(tag)) return;
  tags.push(tag); render();
}
function remove(tag) { tags.splice(tags.indexOf(tag), 1); render(); }

input.addEventListener('keydown', (e) => {
  if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); add(input.value); input.value = ''; }
  if (e.key === 'Backspace' && !input.value) remove(tags.at(-1));
});
render();`)
      ),
      step(
        "check",
        "Check it",
        "- Duplicates are ignored, pasted `a, b, c` becomes three chips (split on comma in a `change`/paste handler).\n- The hidden input means an ordinary form submit carries the tags.\n- Each remove button has a name that includes the tag; focus returns to the input so the keyboard flow continues."
      ),
    ],
  },
  {
    slug: "stepper",
    title: "A stepper / wizard indicator",
    category: "components",
    summary:
      "The progress header for a wizard: numbered steps, a completed state, and `aria-current` for the one you are on.",
    minutes: 10,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "build",
        "An ordered list, marked up as progress",
        html(`<ol class="stepper" aria-label="Checkout progress">
  <li data-state="done"><span>1</span> Cart</li>
  <li data-state="current" aria-current="step"><span>2</span> Delivery</li>
  <li><span>3</span> Payment</li>
</ol>`)+
          "\n" +
          css(`.stepper { display: flex; gap: 8px; list-style: none; margin: 0; padding: 0; }
.stepper li { display: flex; align-items: center; gap: 8px; flex: 1;
  font-size: 13px; color: #71717a; }
.stepper li + li::before { content: ""; flex: 1; height: 1px; background: #e4e4e7; }
.stepper span { display: grid; place-items: center; width: 24px; height: 24px;
  border-radius: 50%; border: 1px solid #d4d4d8; font-size: 12px; font-variant-numeric: tabular-nums; }
.stepper [data-state="done"] span { background: #2563eb; border-color: #2563eb; color: #fff; }
.stepper [data-state="current"] { color: #111; font-weight: 600; }
.stepper [data-state="current"] span { border-color: #2563eb; color: #2563eb; }

@media (max-width: 560px) { .stepper { font-size: 11px; } }`)
      ),
      step(
        "check",
        "Check it",
        "- The numbers are text, not icons, so screen readers read a sensible label; `aria-current=\"step\"` marks position.\n- Change `data-state` from the wizard's own state — never derive \"current\" from the DOM.\n- On a phone the connector lines shrink before the labels do."
      ),
    ],
  },
  {
    slug: "notification-bell",
    title: "A notification bell with dropdown",
    category: "components",
    summary:
      "A bell with an unread count, a panel that closes on Escape, and a count that is announced once rather than on every render.",
    minutes: 14,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "build",
        "Badge on the button, list in the panel",
        html(`<div class="bell-wrap">
  <button id="bell" aria-expanded="false" aria-controls="notifications" aria-label="Notifications, 3 unread">
    🔔<span class="badge">3</span>
  </button>
  <div id="notifications" class="panel" hidden>
    <ul><li>Ana mentioned you</li><li>Build finished</li><li>New reply</li></ul>
    <button type="button" id="mark-all">Mark all read</button>
  </div>
</div>`)+
          "\n" +
          js(`const bell = document.getElementById('bell');
const panel = document.getElementById('notifications');

function setOpen(open) {
  panel.hidden = !open;
  bell.setAttribute('aria-expanded', String(open));
}

bell.addEventListener('click', () => setOpen(panel.hidden));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
document.addEventListener('pointerdown', (e) => {
  if (!panel.contains(e.target) && !bell.contains(e.target)) setOpen(false);
});

document.getElementById('mark-all').addEventListener('click', () => {
  bell.querySelector('.badge').remove();
  bell.setAttribute('aria-label', 'Notifications');
  panel.querySelectorAll('li').forEach((li) => { li.dataset.read = 'true'; });
});`)
      ),
      step(
        "check",
        "Check it",
        "- The unread count lives in the button's `aria-label`, so a keyboard user hears it without opening the panel.\n- Never put `aria-live` on a badge that re-renders — it announces every change twice.\n- The panel scrolls internally (`max-height` + `overflow-y: auto`) instead of growing past the viewport."
      ),
    ],
  },
  {
    slug: "copy-button",
    title: "A copy-to-clipboard button with feedback",
    category: "components",
    summary:
      "`navigator.clipboard`, a fallback for older browsers, and feedback that does not depend on the button's colour.",
    minutes: 10,
    stack: ["JavaScript"],
    steps: [
      step(
        "build",
        "Copy, confirm, reset",
        js(`const btn = document.getElementById('copy');
const source = document.getElementById('snippet');

btn.addEventListener('click', async () => {
  const text = source.textContent.trim();
  try {
    await navigator.clipboard.writeText(text);
  } catch {
    const area = document.createElement('textarea');
    area.value = text;
    document.body.append(area);
    area.select();
    document.execCommand('copy');   // deprecated, but the only fallback left
    area.remove();
  }
  btn.textContent = 'Copied';
  btn.dataset.state = 'done';
  setTimeout(() => {
    btn.textContent = 'Copy';
    delete btn.dataset.state;
  }, 1600);
});`)+
          "\n\nThe `catch` is not optional: `clipboard.writeText` rejects when the document is not focused or the permission is denied, and without a fallback the button silently does nothing."
      ),
      step(
        "check",
        "Check it",
        "- Paste into a text editor: exactly the snippet, no stray indentation from the HTML.\n- The confirmation is text (\"Copied\"), not only a colour change, and reverts after ~1.5 s.\n- An `aria-live=\"polite\"` region next to the button tells screen-reader users it worked."
      ),
    ],
  },
  {
    slug: "load-more",
    title: "A load-more button with a spinner",
    category: "components",
    summary:
      "A button that appends the next page, disables while loading, reports failure, and disappears at the end.",
    minutes: 13,
    stack: ["JavaScript"],
    steps: [
      step(
        "build",
        "Three states on one button",
        js(`const btn = document.getElementById('load-more');
const list = document.getElementById('list');
let page = 1;
let done = false;

btn.addEventListener('click', async () => {
  btn.disabled = true;
  btn.textContent = 'Loading…';
  try {
    const res = await fetch('/api/items?page=' + page);
    if (!res.ok) throw new Error(String(res.status));
    const { items, total } = await res.json();
    for (const item of items) {
      const li = document.createElement('li');
      li.textContent = item.title;
      list.append(li);
    }
    page += 1;
    if (list.children.length >= total) {
      btn.remove();
      list.insertAdjacentHTML('afterend', '<p class="end">That is everything.</p>');
      done = true;
    }
  } catch {
    btn.textContent = 'Try again';
  } finally {
    if (!done) { btn.disabled = false; if (btn.textContent !== 'Try again') btn.textContent = 'Load more'; }
  }
});`)
      ),
      step(
        "check",
        "Check it",
        "- Double-click: the `disabled` write happens before the await, so only one request goes out.\n- Failure keeps the loaded items and shows \"Try again\" — never an empty list.\n- `<button>` not `<a href=\"#\">`; the end state is a sentence, not a dead control."
      ),
    ],
  },
  {
    slug: "confirm-dialog",
    title: "A confirm-delete dialog",
    category: "components",
    summary:
      "Native `<dialog>`: focus trap, inert background and Escape for free — plus the destructive action not being the default.",
    minutes: 12,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "build",
        "showModal + a value per button",
        html(`<dialog id="confirm">
  <form method="dialog">
    <h2>Delete this note?</h2>
    <p>This cannot be undone.</p>
    <menu>
      <button value="cancel">Cancel</button>
      <button value="delete" class="danger">Delete</button>
    </menu>
  </form>
</dialog>`)+
          "\n" +
          js(`const dialog = document.getElementById('confirm');

document.getElementById('delete-note').addEventListener('click', () => dialog.showModal());

dialog.addEventListener('close', () => {
  if (dialog.returnValue === 'delete') deleteNote();
});`)+
          "\n\n`showModal()` makes the page behind inert and traps Tab; `method=\"dialog\"` closes on click and sets `returnValue` from the button's `value`."
      ),
      step(
        "check",
        "Check it",
        "- Initial focus must not land on Delete; call `dialog.querySelector('[value=cancel]').focus()` if the first button is the destructive one.\n- Escape cancels and returns focus to the trigger (native `dialog` does this).\n- Style `::backdrop` and keep the destructive button visually distinct from Cancel."
      ),
    ],
  },
  {
    slug: "segmented-control",
    title: "A segmented control (iOS style)",
    category: "components",
    summary:
      "A radio group that looks like a segmented switch, with a sliding highlight that works without JS.",
    minutes: 12,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "build",
        "Radios + labels, one background per state",
        html(`<fieldset class="segmented">
  <legend class="sr-only">Range</legend>
  <label><input type="radio" name="range" value="7d" checked /><span>7 days</span></label>
  <label><input type="radio" name="range" value="30d" /><span>30 days</span></label>
  <label><input type="radio" name="range" value="90d" /><span>90 days</span></label>
</fieldset>`)+
          "\n" +
          css(`.segmented { display: inline-flex; padding: 3px; gap: 2px;
  border: 1px solid #e4e4e7; border-radius: 10px; background: #f4f4f5; }
.segmented label { position: relative; }
.segmented input { position: absolute; opacity: 0; }
.segmented span { display: block; padding: 6px 14px; border-radius: 8px;
  font-size: 13px; font-weight: 500; color: #52525b; cursor: pointer; }
.segmented input:checked + span { background: #fff; color: #111;
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.12); }
.segmented input:focus-visible + span { outline: 2px solid #2563eb; outline-offset: 2px; }`)
      ),
      step(
        "check",
        "Check it",
        "- Arrow keys move the selection (native radio group behaviour), Tab enters it once.\n- Three items on a 320 px screen: allow `flex-wrap` or shorten the labels rather than shrinking the text.\n- The selected state is not colour-only — the raised background plus the radio's own checked state carry it."
      ),
    ],
  },
  {
    slug: "cursor-tooltip",
    title: "A tooltip that follows the cursor",
    category: "components",
    summary:
      "One element moved with `pointermove`, positioned in viewport coordinates, throttled to animation frames.",
    minutes: 12,
    stack: ["JavaScript", "CSS"],
    steps: [
      step(
        "build",
        "Move the tooltip, not the layout",
        js(`const tip = document.getElementById('tip');
let frame = 0;

document.getElementById('chart').addEventListener('pointermove', (e) => {
  cancelAnimationFrame(frame);
  frame = requestAnimationFrame(() => {
    tip.hidden = false;
    tip.style.transform = 'translate(' + (e.clientX + 14) + 'px,' + (e.clientY + 14) + 'px)';
  });
});
document.getElementById('chart').addEventListener('pointerleave', () => {
  cancelAnimationFrame(frame);
  tip.hidden = true;
});`)+
          "\n" +
          css(`#tip { position: fixed; top: 0; left: 0; z-index: 90; pointer-events: none;
  padding: 4px 8px; border-radius: 6px; background: #111; color: #fafafa; font-size: 12px; }`)+
          "\n\n`requestAnimationFrame` is the throttle: `pointermove` fires far more often than the screen repaints. `position: fixed` + `transform` keeps it off the layout path."
      ),
      step(
        "check",
        "Check it",
        "- Near the right edge the tooltip overflows the window: flip the offset when `clientX > innerWidth - 160`.\n- `pointer-events: none`, or the tooltip steals the hover and flickers.\n- Give the same value in text somewhere (an `aria-label` or a table) — a tooltip is not accessible on its own."
      ),
    ],
  },
  {
    slug: "popover-arrow",
    title: "A popover with an arrow",
    category: "components",
    summary:
      "A floating panel anchored to its trigger, with a CSS arrow, Escape to close, and the anchor positioning fallback.",
    minutes: 15,
    stack: ["HTML", "CSS", "JavaScript"],
    steps: [
      step(
        "build",
        "Anchor with absolute positioning",
        css(`.pop-wrap { position: relative; display: inline-block; }
.popover {
  position: absolute; top: calc(100% + 10px); left: 0; width: 260px;
  padding: 12px; border-radius: 10px; border: 1px solid #e4e4e7; background: #fff;
  box-shadow: 0 12px 32px rgb(0 0 0 / 0.12);
}
.popover::before {
  content: ""; position: absolute; top: -6px; left: 22px;
  width: 12px; height: 12px; background: #fff;
  border-left: 1px solid #e4e4e7; border-top: 1px solid #e4e4e7;
  transform: rotate(45deg);
}`)+
          "\n" +
          js(`const trigger = document.querySelector('.pop-wrap > button');
const pop = document.querySelector('.popover');
const setOpen = (open) => {
  pop.hidden = !open;
  trigger.setAttribute('aria-expanded', String(open));
};
trigger.addEventListener('click', () => setOpen(pop.hidden));
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { setOpen(false); trigger.focus(); } });`)
      ),
      step(
        "check",
        "Check it",
        "- The arrow is a rotated square with two borders: it inherits the panel's edge instead of looking pasted on.\n- Near the viewport edge the panel overflows — flip `left` to `right: 0` and move the arrow with a modifier class.\n- `hidden` + `aria-expanded` is the minimum; a focus trap is not needed (it is not modal), but clicking outside must close it."
      ),
    ],
  },
  {
    slug: "command-palette",
    title: "A command palette (Ctrl+K)",
    category: "components",
    summary:
      "A static palette: open with Ctrl/⌘+K, filter as you type, arrow to move, Enter to run, Escape to close.",
    minutes: 18,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "build",
        "A dialog with a listbox inside",
        html(`<dialog id="palette">
  <input id="q" placeholder="Type a command…" aria-controls="results" aria-activedescendant="" />
  <ul id="results" role="listbox"></ul>
</dialog>`)+
          "\n" +
          js(`const dialog = document.getElementById('palette');
const input = document.getElementById('q');
const results = document.getElementById('results');
const commands = [
  { id: 'learn', label: 'Open courses', run: () => location.assign('/learn') },
  { id: 'build', label: 'Open build lab', run: () => location.assign('/build') },
  { id: 'theme', label: 'Toggle theme', run: () => document.documentElement.classList.toggle('dark') },
];
let active = 0;

function render(q = '') {
  const list = commands.filter((c) => c.label.toLowerCase().includes(q.toLowerCase()));
  active = 0;
  results.replaceChildren(...list.map((c, i) => {
    const li = document.createElement('li');
    li.id = 'cmd-' + c.id;
    li.setAttribute('role', 'option');
    li.setAttribute('aria-selected', String(i === 0));
    li.textContent = c.label;
    li.addEventListener('pointerdown', (e) => { e.preventDefault(); choose(list[i]); });
    return li;
  }));
}

function choose(command) { dialog.close(); command?.run(); }

input.addEventListener('input', () => render(input.value));
input.addEventListener('keydown', (e) => {
  const items = [...results.children];
  if (!items.length) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') {
    e.preventDefault();
    active = (active + (e.key === 'ArrowDown' ? 1 : -1) + items.length) % items.length;
    items.forEach((li, i) => li.setAttribute('aria-selected', String(i === active)));
    items[active].scrollIntoView({ block: 'nearest' });
  }
  if (e.key === 'Enter') choose(commands[active]);
});

document.addEventListener('keydown', (e) => {
  if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    render();
    dialog.showModal();
    input.value = '';
    input.focus();
  }
});`)
      ),
      step(
        "check",
        "Check it",
        "- Open with Ctrl+K, type `build`, press Enter: it navigates and closes.\n- Arrows wrap, the highlighted item is `aria-selected`, and `aria-activedescendant` points at it so screen readers follow the highlight.\n- `preventDefault` on Ctrl+K stops the browser's own search bar; never hijack Ctrl+F."
      ),
    ],
  },
  {
    slug: "file-dropzone",
    title: "A file dropzone with a drag-over state",
    category: "components",
    summary:
      "A real file input behind a styled label, plus the `dragenter`/`dragleave` counter that keeps the highlight from flickering.",
    minutes: 16,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "build",
        "Label + input + counter",
        html(`<label class="dz" id="dz">
  <input type="file" multiple class="sr-only" id="files" accept="image/*" />
  <span>Drop images here, or click to choose</span>
</label>`)+
          "\n" +
          js(`const dz = document.getElementById('dz');
const input = document.getElementById('files');
let depth = 0;

for (const type of ['dragenter', 'dragover']) {
  dz.addEventListener(type, (e) => {
    e.preventDefault();
    if (type === 'dragenter') { depth += 1; dz.dataset.over = 'true'; }
  });
}
dz.addEventListener('dragleave', () => {
  depth = Math.max(0, depth - 1);
  if (depth === 0) delete dz.dataset.over;
});
dz.addEventListener('drop', (e) => {
  e.preventDefault();
  depth = 0;
  delete dz.dataset.over;
  input.files = e.dataTransfer.files;      // assign, so the form still has them
  input.dispatchEvent(new Event('change'));
});`)
      ),
      step(
        "check",
        "Check it",
        "- Drag over a child element: the highlight does not flicker (the counter absorbs nested enters).\n- `dragover` must `preventDefault`, or the drop is refused by the browser.\n- Assigning `input.files` keeps the ordinary form submit working; a `<label>` with `sr-only` input keeps the keyboard path."
      ),
    ],
  },
  {
    slug: "multiselect",
    title: "A multi-select dropdown with checkboxes",
    category: "components",
    summary:
      "A button that summarises the selection, a panel of checkboxes, and a listbox role that does not lie about being multi-selectable.",
    minutes: 16,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "build",
        "Checkboxes in a popover",
        html(`<div class="ms">
  <button id="ms-btn" aria-expanded="false" aria-controls="ms-panel">All tags</button>
  <div id="ms-panel" class="panel" hidden>
    <label><input type="checkbox" value="css" /> CSS</label>
    <label><input type="checkbox" value="html" /> HTML</label>
    <label><input type="checkbox" value="js" /> JavaScript</label>
  </div>
</div>`)+
          "\n" +
          js(`const btn = document.getElementById('ms-btn');
const panel = document.getElementById('ms-panel');

btn.addEventListener('click', () => {
  panel.hidden = !panel.hidden;
  btn.setAttribute('aria-expanded', String(!panel.hidden));
});

panel.addEventListener('change', () => {
  const picked = [...panel.querySelectorAll('input:checked')].map((i) => i.nextSibling.textContent.trim());
  btn.textContent = picked.length ? picked.join(', ') : 'All tags';
});
document.addEventListener('pointerdown', (e) => {
  if (!panel.contains(e.target) && e.target !== btn) {
    panel.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
  }
});`)
      ),
      step(
        "check",
        "Check it",
        "- Keep the panel open while ticking (it is not a menu that closes on select).\n- Do not use `role=\"listbox\"` here: checkboxes are not options. A group of real checkboxes is already accessible.\n- Summarise long selections (\"3 selected\") instead of letting the button grow across the header."
      ),
    ],
  },
  {
    slug: "dual-range",
    title: "A range slider with two handles",
    category: "components",
    summary:
      "Two stacked inputs, the overlap problem, and the CSS that makes both thumbs draggable without a library.",
    minutes: 18,
    stack: ["HTML", "CSS", "JavaScript"],
    steps: [
      step(
        "build",
        "Two ranges on one track",
        html(`<div class="dual">
  <output id="low-out">$20</output>
  <div class="dual-track" id="track">
    <input type="range" id="low" min="0" max="500" value="20" step="10" aria-label="Minimum price" />
    <input type="range" id="high" min="0" max="500" value="380" step="10" aria-label="Maximum price" />
  </div>
  <output id="high-out">$380</output>
</div>`)+
          "\n" +
          css(`.dual-track { position: relative; height: 28px; }
.dual-track input {
  position: absolute; inset: 0; width: 100%; margin: 0;
  appearance: none; background: none; pointer-events: none;
}
.dual-track input::-webkit-slider-thumb {
  appearance: none; pointer-events: auto;
  width: 20px; height: 20px; border-radius: 50%;
  background: #fff; border: 2px solid #2563eb; cursor: grab;
}
.dual-track input::-moz-range-thumb {
  pointer-events: auto; width: 20px; height: 20px; border-radius: 50%;
  background: #fff; border: 2px solid #2563eb; cursor: grab;
}`)
      ),
      step(
        "constrain",
        "Keep low under high",
        js(`function sync(source) {
  let lo = Number(low.value);
  let hi = Number(high.value);
  if (source === 'low' && lo > hi) { lo = hi; low.value = String(lo); }
  if (source === 'high' && hi < lo) { hi = lo; high.value = String(hi); }
  lowOut.value = '$' + lo;
  highOut.value = '$' + hi;
  track.style.setProperty('--lo', (lo / 500) * 100 + '%');
  track.style.setProperty('--hi', (hi / 500) * 100 + '%');
}
low.addEventListener('input', () => sync('low'));
high.addEventListener('input', () => sync('high'));
sync();`)+
          "\n\n**Check:** both thumbs drag when they overlap (`pointer-events: auto` on the thumbs, `none` on the input); the low handle cannot pass the high one; arrow keys still work on the focused handle; the track fill uses `--lo`/`--hi` in a gradient."
      ),
    ],
  },
  {
    slug: "color-picker",
    title: "A color picker UI",
    category: "components",
    summary:
      "Native `input[type=color]`, a palette of swatches, hex entry, and a live preview that is not the only output.",
    minutes: 13,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "build",
        "Input, swatches, hex",
        html(`<div class="picker">
  <input type="color" id="color" value="#2563eb" aria-label="Colour" />
  <input type="text" id="hex" value="#2563eb" aria-label="Hex value" maxlength="7" spellcheck="false" />
  <div class="swatches">
    <button type="button" data-color="#2563eb" style="background:#2563eb" aria-label="Blue"></button>
    <button type="button" data-color="#16a34a" style="background:#16a34a" aria-label="Green"></button>
    <button type="button" data-color="#dc2626" style="background:#dc2626" aria-label="Red"></button>
  </div>
</div>`)+
          "\n" +
          js(`const color = document.getElementById('color');
const hex = document.getElementById('hex');

const apply = (value) => {
  color.value = value;
  hex.value = value;
  document.documentElement.style.setProperty('--accent', value);
};

color.addEventListener('input', () => apply(color.value));
hex.addEventListener('input', () => {
  if (/^#[0-9a-f]{6}$/i.test(hex.value)) apply(hex.value);
});
document.querySelectorAll('[data-color]').forEach((b) =>
  b.addEventListener('click', () => apply(b.dataset.color))
);`)
      ),
      step(
        "check",
        "Check it",
        "- Type `#fff` (3 digits) and press Tab: normalise to `#ffffff` instead of silently failing.\n- Swatch buttons need names (a colour alone is not a label); the selected one should also have `aria-pressed`.\n- Never use colour alone to convey meaning — show the hex next to the preview."
      ),
    ],
  },
];
