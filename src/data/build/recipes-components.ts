// /build — Components & UI Patterns.
import type { BuildRecipe } from "@/data/build-recipes";
import { code, step } from "./shared";

const html = (source: string) => code("html", ...source.split("\n"));
const css = (source: string) => code("css", ...source.split("\n"));
const js = (source: string) => code("javascript", ...source.split("\n"));

export const COMPONENTS_RECIPES: BuildRecipe[] = [
  {
    slug: "dropdown-menu",
    title: "A dropdown menu",
    category: "components",
    summary:
      "Open, close, arrow through, Escape out — the menu pattern, including the outside-click check that does not break on a drag.",
    minutes: 15,
    stack: ["HTML", "CSS", "JavaScript"],
    steps: [
      step(
        "markup",
        "A button that owns a listbox",
        "The trigger is a button with `aria-expanded` and `aria-haspopup`; the menu is a list of buttons or links.",
        html(`<div class="menu-wrap">
  <button class="menu-trigger" aria-expanded="false" aria-haspopup="menu" aria-controls="menu">
    Actions
  </button>
  <ul id="menu" class="menu" role="menu" hidden>
    <li role="none"><button role="menuitem">Duplicate</button></li>
    <li role="none"><button role="menuitem">Rename</button></li>
    <li role="none"><button role="menuitem" class="danger">Delete</button></li>
  </ul>
</div>`)
      ),
      step(
        "behaviour",
        "Keyboard and dismissal",
        "Escape closes and returns focus; ArrowDown moves into the menu; Tab closes it (a menu that traps Tab is wrong — that is a dialog).",
        js(`const trigger = document.querySelector('.menu-trigger');
const menu = document.getElementById('menu');
const items = () => [...menu.querySelectorAll('[role="menuitem"]')];

const setOpen = (open) => {
  menu.hidden = !open;
  trigger.setAttribute('aria-expanded', String(open));
};

trigger.addEventListener('click', () => setOpen(menu.hidden));
menu.addEventListener('keydown', (e) => {
  const list = items();
  const i = list.indexOf(document.activeElement);
  if (e.key === 'ArrowDown') { e.preventDefault(); list[(i + 1) % list.length].focus(); }
  if (e.key === 'ArrowUp')   { e.preventDefault(); list[(i - 1 + list.length) % list.length].focus(); }
  if (e.key === 'Escape')    { setOpen(false); trigger.focus(); }
  if (e.key === 'Tab')       setOpen(false);
});
trigger.addEventListener('keydown', (e) => {
  if (e.key === 'ArrowDown') { e.preventDefault(); setOpen(true); items()[0]?.focus(); }
});`)
      ),
      step(
        "outside",
        "Close on outside press — done right",
        "A `click` listener closes the menu before the item click fires, because the menu is gone by then. Use `pointerdown` and check containment.",
        js(`document.addEventListener('pointerdown', (e) => {
  if (menu.hidden) return;
  if (menu.contains(e.target) || trigger.contains(e.target)) return;
  setOpen(false);
});`)+
          "\n\n**Check:** open with the keyboard, arrow to the last item, press Tab — the menu closes and focus continues forward. Open with the mouse and click the page: it closes without the click landing on something behind it."
      ),
    ],
  },
  {
    slug: "accordion",
    title: "An accordion (FAQ style)",
    category: "components",
    summary:
      "Native `<details>` for the cheap version, a controlled one when you need single-open behaviour — and headings that stay navigable.",
    minutes: 12,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "native",
        "Start with details/summary",
        "The browser already gives keyboard support, open/close state and find-in-page behaviour. Style it, do not rebuild it.",
        html(`<details class="faq">
  <summary>Do I need an account?</summary>
  <p>No. Progress is stored in your browser until you sign in.</p>
</details>`)+
          "\n" +
          css(`.faq { border-bottom: 1px solid #e4e4e7; padding: 12px 0; }
.faq summary { cursor: pointer; font-weight: 600; list-style: none; display: flex;
  justify-content: space-between; gap: 12px; }
.faq summary::-webkit-details-marker { display: none; }
.faq summary::after { content: "+"; font-weight: 400; }
.faq[open] summary::after { content: "–"; }`)
      ),
      step(
        "one-open",
        "Single-open without JavaScript: name the group",
        "`name` on `<details>` makes the group mutually exclusive — the browser closes the others for you.",
        html(`<details name="faq" open>…</details>
<details name="faq">…</details>
<details name="faq">…</details>`)
      ),
      step(
        "a11y",
        "Headings and the missing piece",
        "Wrap each `<summary>` in an `<h3>` so the FAQ appears in a screen reader's heading list. If you animate height, remember `details` has no `height: auto` transition — animate `grid-template-rows: 0fr → 1fr` on a wrapper instead.",
        css(`details::details-content { transition: block-size 200ms ease; }
@media (prefers-reduced-motion: reduce) { details::details-content { transition: none; } }`)+
          "\n\n**Check:** type into the page and use Ctrl+F for a hidden answer — the browser opens it. That only works with native `details`."
      ),
    ],
  },
  {
    slug: "tabs",
    title: "A tabbed interface",
    category: "components",
    summary:
      "The ARIA tabs pattern: one tab in the tab order, arrows to move, and panels wired with ids instead of CSS `:target` hacks.",
    minutes: 14,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "markup",
        "Tablist, tabs, panels",
        "Only one tab is in the tab order (`tabindex=\"0\"`); the others are `-1`. Arrow keys move between them.",
        html(`<div class="tabs">
  <div role="tablist" aria-label="Recipe details">
    <button role="tab" id="tab-1" aria-controls="panel-1" aria-selected="true" tabindex="0">Steps</button>
    <button role="tab" id="tab-2" aria-controls="panel-2" aria-selected="false" tabindex="-1">Notes</button>
  </div>
  <div role="tabpanel" id="panel-1" aria-labelledby="tab-1">…</div>
  <div role="tabpanel" id="panel-2" aria-labelledby="tab-2" hidden>…</div>
</div>`)
      ),
      step(
        "keys",
        "Arrow navigation in a dozen lines",
        "Roving `tabindex` is what keeps Tab useful: it moves *out* of the tablist, not through every tab.",
        js(`const list = document.querySelector('[role="tablist"]');
const tabs = [...list.querySelectorAll('[role="tab"]')];

function select(tab) {
  for (const t of tabs) {
    const on = t === tab;
    t.setAttribute('aria-selected', String(on));
    t.tabIndex = on ? 0 : -1;
    document.getElementById(t.getAttribute('aria-controls')).hidden = !on;
  }
  tab.focus();
}

list.addEventListener('keydown', (e) => {
  const i = tabs.indexOf(document.activeElement);
  if (i < 0) return;
  if (e.key === 'ArrowRight') { e.preventDefault(); select(tabs[(i + 1) % tabs.length]); }
  if (e.key === 'ArrowLeft')  { e.preventDefault(); select(tabs[(i - 1 + tabs.length) % tabs.length]); }
  if (e.key === 'Home') { e.preventDefault(); select(tabs[0]); }
  if (e.key === 'End')  { e.preventDefault(); select(tabs.at(-1)); }
});
list.addEventListener('click', (e) => {
  const tab = e.target.closest('[role="tab"]');
  if (tab) select(tab);
});`)+
          "\n\n**Check:** Tab once enters the tablist, arrows switch panels, Tab again leaves the tablist and lands in the visible panel."
      ),
    ],
  },
  {
    slug: "tooltip",
    title: "A tooltip",
    category: "components",
    summary:
      "Hover text that also appears on focus, never traps the mouse, and is described (not duplicated) for screen readers.",
    minutes: 10,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "css",
        "CSS-only, with a delay",
        "`transition-delay` makes a tooltip feel intentional instead of flickery, and `pointer-events: none` stops it from swallowing the hover it depends on.",
        css(`.tip { position: relative; }

.tip::after {
  content: attr(data-tip);
  position: absolute; left: 50%; bottom: calc(100% + 8px);
  transform: translateX(-50%) translateY(4px);
  background: #111; color: #fafafa; font-size: 0.75rem;
  padding: 6px 8px; border-radius: 6px; white-space: nowrap;
  opacity: 0; pointer-events: none;
  transition: opacity 120ms ease, transform 120ms ease;
  transition-delay: 300ms;
}

.tip:hover::after, .tip:focus-visible::after {
  opacity: 1; transform: translateX(-50%) translateY(0);
}`)
      ),
      step(
        "a11y",
        "Keyboard users need it too",
        "A tooltip on a non-focusable element is unavailable to keyboard users. Put it on a `<button>` (or add `tabindex=\"0\"`), and keep the text short — it is a hint, not documentation.",
        html(`<button class="tip" data-tip="Copied to clipboard" aria-label="Copy code">Copy</button>`)+
          "\n\n**Check:** zoom to 200% on a phone-width window — a `nowrap` tooltip can overflow the screen; allow wrapping with `max-width: 18ch` and `white-space: normal`. Tooltips never contain links or buttons."
      ),
    ],
  },
  {
    slug: "carousel",
    title: "A carousel / slider",
    category: "components",
    summary:
      "Scroll-snap for the motion, arrow buttons for control, and the rules that keep a carousel from being a trap.",
    minutes: 16,
    stack: ["HTML", "CSS", "JavaScript"],
    steps: [
      step(
        "snap",
        "Native scrolling with snap points",
        "CSS scroll snap gives touch dragging for free; the arrows are just `scrollBy`.",
        html(`<div class="carousel" tabindex="0" aria-label="Gallery">
  <figure class="slide"><img src="/1.jpg" alt="" /><figcaption>One</figcaption></figure>
  <figure class="slide"><img src="/2.jpg" alt="" /><figcaption>Two</figcaption></figure>
  <figure class="slide"><img src="/3.jpg" alt="" /><figcaption>Three</figcaption></figure>
</div>`)+
          "\n" +
          css(`.carousel {
  display: flex; gap: 16px; overflow-x: auto;
  scroll-snap-type: x mandatory; scroll-behavior: smooth;
  padding-bottom: 8px;
}
.slide { flex: 0 0 min(80%, 520px); scroll-snap-align: center; margin: 0; }
@media (prefers-reduced-motion: reduce) { .carousel { scroll-behavior: auto; } }`)
      ),
      step(
        "arrows",
        "Buttons that scroll, and a disabled state",
        "Each arrow scrolls by one slide width; disable them at the ends rather than hiding them, so the row does not jump.",
        js(`const track = document.querySelector('.carousel');
const step = () => track.querySelector('.slide').getBoundingClientRect().width + 16;

prev.onclick = () => track.scrollBy({ left: -step(), behavior: 'smooth' });
next.onclick = () => track.scrollBy({ left: step(), behavior: 'smooth' });`)+
          "\n\n**Check:** swipe on a phone, scroll with the trackpad, and tab into the track — it is focusable (`tabindex=\"0\"`), so arrow keys scroll it natively."
      ),
      step(
        "rules",
        "The rule that matters",
        "Autoplay that cannot be paused fails WCAG 2.2.2. If you must autoplay: pause on hover/focus, provide a visible pause button, and stop after one loop. If the content is a gallery rather than a story, a plain grid is a better answer than a carousel."
      ),
    ],
  },
  {
    slug: "toast",
    title: "A toast / snackbar notification",
    category: "components",
    summary:
      "A live region that announces without stealing focus, auto-dismiss that pauses on hover, and a close button.",
    minutes: 13,
    stack: ["HTML", "JavaScript"],
    steps: [
      step(
        "region",
        "One live region, always in the DOM",
        "Screen readers only announce changes to a live region that already exists. Create the container once; append messages into it.",
        html(`<div id="toasts" class="toasts" role="status" aria-live="polite" aria-atomic="false"></div>`)+
          "\n" +
          css(`.toasts { position: fixed; right: 16px; bottom: 16px; display: grid; gap: 8px;
  z-index: 100; max-width: min(360px, calc(100vw - 32px)); }
.toast { display: flex; gap: 12px; align-items: center; padding: 12px 14px;
  border-radius: 10px; background: #111; color: #fafafa; font-size: 0.875rem;
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.2); }`)
      ),
      step(
        "lifecycle",
        "Insert, pause, remove",
        "A toast disappears after ~4 s — but a mouse hovering it or a focus inside it should stop the timer, otherwise the message is gone before it is read.",
        js(`function toast(message) {
  const el = document.createElement('div');
  el.className = 'toast';
  el.innerHTML = '<span></span><button aria-label="Dismiss">×</button>';
  el.querySelector('span').textContent = message;

  let timer = setTimeout(() => el.remove(), 4000);
  const pause = () => clearTimeout(timer);
  el.addEventListener('pointerenter', pause);
  el.addEventListener('focusin', pause);
  el.querySelector('button').addEventListener('click', () => el.remove());

  document.getElementById('toasts').append(el);
}`)+
          "\n\n**Check:** trigger it with the keyboard, do not touch the mouse — the message is announced once. Hover it: it stays. Dismiss it: focus stays where it was (toast buttons should not steal focus)."
      ),
    ],
  },
  {
    slug: "progress-bar",
    title: "A progress bar",
    category: "components",
    summary:
      "Determinate and indeterminate versions, the `progress` element, and the one place where a spinner is the honest UI.",
    minutes: 9,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "native",
        "Use the element that already exists",
        "`<progress>` carries semantics and the right role. Styling is inconsistent across browsers, so most apps build it from two divs — but keep the role.",
        html(`<progress value="42" max="100">42%</progress>

<!-- equivalent, fully styleable -->
<div class="bar" role="progressbar" aria-valuenow="42" aria-valuemin="0" aria-valuemax="100" aria-label="Upload">
  <span style="width: 42%"></span>
</div>`)+
          "\n" +
          css(`.bar { height: 8px; border-radius: 999px; background: #e4e4e7; overflow: hidden; }
.bar > span { display: block; height: 100%; background: #2563eb; border-radius: inherit;
  transition: width 200ms ease; }`)
      ),
      step(
        "honesty",
        "Indeterminate means unknown",
        "If you cannot measure it, do not fake a percentage: drop `aria-valuenow` (an indeterminate bar) and animate a stripe. Fake progress that stalls at 90% is worse than a spinner.",
        css(`.bar[data-indeterminate] > span {
  width: 40%;
  animation: slide 1.1s ease-in-out infinite;
}
@keyframes slide { from { transform: translateX(-100%); } to { transform: translateX(350%); } }
@media (prefers-reduced-motion: reduce) { .bar[data-indeterminate] > span { animation: none; width: 100%; opacity: 0.5; } }`)+
          "\n\n**Check:** update `aria-valuenow` from JS — a screen reader announces the new value; without it, nothing is announced. The bar keeps its height when the value is 0."
      ),
    ],
  },
  {
    slug: "skeleton-loader",
    title: "A skeleton loading screen",
    category: "components",
    summary:
      "Blocks that match the real layout, so the page does not jump when data arrives — plus the reduced-motion and slow-network rules.",
    minutes: 10,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "shape",
        "Copy the real geometry",
        "A skeleton is a promise about the layout. If the card is 120 px tall with a 16:9 image, the skeleton must be too, or the page reflows on load (and CLS punishes it).",
        html(`<div class="sk-card" aria-hidden="true">
  <div class="sk sk-img"></div>
  <div class="sk sk-line"></div>
  <div class="sk sk-line short"></div>
</div>`)+
          "\n" +
          css(`.sk { background: #e4e4e7; border-radius: 8px;
  background-image: linear-gradient(90deg, #e4e4e7 0%, #f4f4f5 50%, #e4e4e7 100%);
  background-size: 200% 100%;
  animation: shimmer 1.4s ease-in-out infinite; }
.sk-img { aspect-ratio: 16 / 9; border-radius: 12px 12px 0 0; }
.sk-line { height: 12px; margin: 12px 16px 0; }
.sk-line.short { width: 55%; margin-bottom: 16px; }

@keyframes shimmer { from { background-position: 200% 0; } to { background-position: -200% 0; } }
@media (prefers-reduced-motion: reduce) { .sk { animation: none; } }`)
      ),
      step(
        "a11y",
        "Announce the wait once",
        "Do not leave the region silent: one `role=\"status\"` with \"Loading…\", and the skeleton itself `aria-hidden`. A grid of 12 shimmering boxes should be silent.",
        html(`<div role="status" class="sr-only">Loading playlists…</div>`)+
          "\n\n**Check:** throttle to Slow 3G; the skeleton's box must match the loaded card's height — measure both in DevTools. After ~10 s of loading, a message and reload button beat an endless shimmer."
      ),
    ],
  },
];
