// /build — Accessibility & Best Practices: the checks that make a component usable.
import type { BuildRecipe } from "@/data/build-recipes";
import { code, step } from "./shared";

const html = (source: string) => code("html", ...source.split("\n"));
const css = (source: string) => code("css", ...source.split("\n"));
const js = (source: string) => code("javascript", ...source.split("\n"));

export const A11Y_RECIPES: BuildRecipe[] = [
  {
    slug: "skip-link",
    title: "A skip-to-content link",
    category: "a11y",
    summary:
      "The first tab stop on the page: invisible until focused, jumps past the nav, and moves focus — not just scroll.",
    minutes: 8,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "build",
        "First in the DOM, hidden until focus",
        html(`<a class="skip" href="#main">Skip to content</a>
<header>…nav…</header>
<main id="main" tabindex="-1">…</main>`)+
          "\n" +
          css(`.skip {
  position: absolute; left: 8px; top: -48px;
  padding: 10px 14px; border-radius: 8px;
  background: #111; color: #fafafa; text-decoration: none;
  transition: top 120ms ease;
}
.skip:focus { top: 8px; z-index: 100; }`)+
          "\n\n`tabindex=\"-1\"` on `<main>` is what lets the link move focus into the content. Without it the browser scrolls and leaves focus on the link, so the next Tab returns to the navigation."
      ),
      step(
        "check",
        "Check it",
        "Press Tab once on load: the link appears at the top-left. Press Enter: focus lands in `<main>` and the next Tab reaches the first link inside. Test it at 200% zoom — a negative `top` in `rem` can leave a sliver visible."
      ),
    ],
  },
  {
    slug: "focus-visible",
    title: "A focus-visible style for interactive elements",
    category: "a11y",
    summary:
      "One ring that shows for keyboards and not for mouse clicks, applied where it never gets clipped.",
    minutes: 9,
    stack: ["CSS"],
    steps: [
      step(
        "build",
        "One rule, `outline` only",
        css(`:focus-visible {
  outline: 2px solid #2563eb;
  outline-offset: 2px;
  border-radius: 2px;
}

/* never remove the ring — replace it */
:focus:not(:focus-visible) { outline: none; }`)+
          "\n\n`outline` follows border-radius in modern browsers, costs no layout, and is not clipped by `overflow: hidden` the way a `box-shadow` ring is. If a component clips its outline, put the ring on the wrapper with `:focus-within`."
      ),
      step(
        "check",
        "Check it",
        "- Tab through the page: every link, button, input and custom control shows a ring.\n- Click the same controls: no ring (`:focus-visible` is keyboard-only by design).\n- Check against the background at 3:1 contrast — a 1 px grey ring fails.\n- Windows high-contrast mode: keep `outline`, it is preserved; `box-shadow` is not."
      ),
    ],
  },
  {
    slug: "carousel-pause",
    title: "A carousel with pause and play controls",
    category: "a11y",
    summary:
      "Auto-advancing content needs a real pause button, hover/focus pause, and no motion at all when the user asked for none.",
    minutes: 16,
    stack: ["JavaScript"],
    steps: [
      step(
        "build",
        "A button that owns the state",
        js(`const track = document.querySelector('.track');
let playing = !matchMedia('(prefers-reduced-motion: reduce)').matches;
let timer = 0;

function advance() {
  const width = track.clientWidth;
  const next = track.scrollLeft + width >= track.scrollWidth - 4 ? 0 : track.scrollLeft + width;
  track.scrollTo({ left: next, behavior: 'smooth' });
}

function sync() {
  clearInterval(timer);
  if (playing) timer = setInterval(advance, 6000);
  toggle.textContent = playing ? 'Pause' : 'Play';
  toggle.setAttribute('aria-pressed', String(!playing));
}

toggle.addEventListener('click', () => { playing = !playing; sync(); });
track.addEventListener('pointerenter', () => clearInterval(timer));
track.addEventListener('pointerleave', sync);
track.addEventListener('focusin', () => clearInterval(timer));
track.addEventListener('focusout', sync);
sync();`)
      ),
      step(
        "check",
        "Check it",
        "- WCAG 2.2.2: any motion longer than 5 s must be pausable — the button plus hover/focus pause satisfies it.\n- Under `prefers-reduced-motion` the carousel starts paused and the button says Play.\n- Advancing every 6 s is slow enough to read a headline; 2 s is a slideshow nobody can use."
      ),
    ],
  },
  {
    slug: "reduced-motion",
    title: "A reduced-motion friendly animation",
    category: "a11y",
    summary:
      "The media query people forget, applied so content still appears — motion is removed, visibility is not.",
    minutes: 10,
    stack: ["CSS"],
    steps: [
      step(
        "build",
        "Neutralise, do not disable",
        css(`@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    animation-iteration-count: 1 !important;
    transition-duration: 0.01ms !important;
    scroll-behavior: auto !important;
  }
}`)+
          "\n\nThe blanket rule is a good default. It keeps end states (an element fading in ends at `opacity: 1`), unlike `animation: none`, which leaves some entrance animations stuck at their first frame."
      ),
      step(
        "opt-in",
        "Where motion is the content",
        css(`@media (prefers-reduced-motion: no-preference) {
  .card:hover { transform: translateY(-2px); }
  .card { transition: transform 150ms ease; }
}`)+
          "\n\n**Check:** flip the OS setting (macOS Reduce motion, Windows Show animations) and reload: nothing slides, nothing bounces, and every element is visible. Parallax and autoplay must stop, not just slow down. A spinner is exempt — it is a progress indicator, so slow it instead."
      ),
    ],
  },
  {
    slug: "high-contrast-toggle",
    title: "A high-contrast mode toggle",
    category: "a11y",
    summary:
      "A second theme built from the same variables, with `forced-colors` handled separately and the choice persisted.",
    minutes: 14,
    stack: ["CSS", "JavaScript"],
    steps: [
      step(
        "build",
        "Same variables, stronger values",
        css(`:root { --bg: #ffffff; --fg: #27272a; --border: #d4d4d8; --accent: #2563eb; }

[data-contrast="high"] {
  --bg: #ffffff; --fg: #000000; --border: #000000; --accent: #0b3ea8;
}

[data-contrast="high"] * { text-decoration-thickness: 2px; }
[data-contrast="high"] :focus-visible { outline-width: 3px; }

@media (forced-colors: active) {
  /* the OS palette wins; use system colours instead of overriding */
  .card { border: 1px solid CanvasText; }
}`)+
          "\n\nHigh contrast is not dark mode: it raises the contrast ratio (7:1 for body text) and thickens borders. `forced-colors` is a separate thing — Windows high-contrast mode replaces your colours, so do not fight it."
      ),
      step(
        "check",
        "Persist and check",
        js(`const KEY = 'contrast';
const apply = (value) => {
  document.documentElement.dataset.contrast = value;
  toggle.setAttribute('aria-pressed', String(value === 'high'));
  localStorage.setItem(KEY, value);
};
apply(localStorage.getItem(KEY) ?? 'normal');
toggle.addEventListener('click', () => {
  apply(document.documentElement.dataset.contrast === 'high' ? 'normal' : 'high');
});`)+
          "\n\nMeasure it, do not eyeball it: body text must hit 7:1 against the background, buttons 4.5:1. The toggle itself needs a label and `aria-pressed`, and the choice must survive reload without a flash."
      ),
    ],
  },
  {
    slug: "icon-button",
    title: "A screen-reader-friendly icon button",
    category: "a11y",
    summary:
      "An icon with an accessible name, a 44 px target, and a tooltip that does not become the only label.",
    minutes: 8,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "build",
        "Three ways to name it, one right one",
        html(`<!-- best: visible text stays for everyone -->
<button type="button" class="icon-btn">
  <svg aria-hidden="true" viewBox="0 0 24 24">…</svg>
  <span class="sr-only">Delete note</span>
</button>

<!-- acceptable when space is tight -->
<button type="button" class="icon-btn" aria-label="Delete note" title="Delete note">
  <svg aria-hidden="true" viewBox="0 0 24 24">…</svg>
</button>`)+
          "\n" +
          css(`.icon-btn { display: inline-grid; place-items: center;
  min-width: 44px; min-height: 44px; border-radius: 8px;
  border: 1px solid #e4e4e7; background: #fff; cursor: pointer; }
.icon-btn svg { width: 20px; height: 20px; fill: none; stroke: currentColor; }`)
      ),
      step(
        "check",
        "Check it",
        "The SVG is `aria-hidden` — otherwise its `<title>` and `innerHTML` collide with the button's name. Never label with `title` alone: it is not announced by all screen readers and is unreachable on touch. Destructive icons should also be confirmed, and the visible focus ring is mandatory."
      ),
    ],
  },
];
