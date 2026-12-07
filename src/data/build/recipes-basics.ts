// /build — HTML & CSS Basics. The smallest useful things, done properly.
import type { BuildRecipe } from "@/data/build-recipes";
import { code, step } from "./shared";

const html = (code_: string) => code("html", ...code_.split("\n"));
const css = (code_: string) => code("css", ...code_.split("\n"));

export const BASICS_RECIPES: BuildRecipe[] = [
  {
    slug: "hero-section",
    title: "A hero section with a background image",
    category: "basics",
    summary:
      "A full-width banner that stays readable over any photo: image layer, contrast scrim, centred content and a real call to action.",
    minutes: 12,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "markup",
        "Mark up the content before the decoration",
        "A hero is a heading, a sentence and one button. Write that first; the background is a layer you add behind it.",
        html(`<section class="hero">
  <div class="hero-inner">
    <p class="hero-eyebrow">Build lab</p>
    <h1>Ship the thing, not the tutorial</h1>
    <p class="hero-sub">Ten-minute recipes that end with working code.</p>
    <a class="hero-cta" href="/build">Browse recipes</a>
  </div>
</section>`)
      ),
      step(
        "background",
        "Paint the image without breaking the text",
        "Never put text directly on a photo: contrast fails on a bright image and changes with every photo. Use a fixed dark layer over the image.",
        css(`.hero {
  position: relative;
  isolation: isolate;           /* keeps the layers local */
  min-height: 68vh;
  display: grid;
  place-items: center;
  padding: 96px 24px;
  color: white;
  background-image: url("/hero.jpg");
  background-size: cover;
  background-position: center;
}

.hero::before {
  content: "";
  position: absolute;
  inset: 0;
  z-index: -1;
  background: linear-gradient(180deg, rgb(0 0 0 / 0.35), rgb(0 0 0 / 0.75));
}

.hero-inner { max-width: 640px; text-align: center; }
.hero-cta { display: inline-block; margin-top: 20px; padding: 12px 20px;
  background: white; color: #111; border-radius: 999px; font-weight: 600; }`)
      ),
      step(
        "check",
        "Check it like a visitor",
        "- Put a **white** photo behind it: the text must still pass 4.5:1 against the scrim.\n- Block images in DevTools: the section must stay readable (the scrim is the fallback, not the photo).\n- At 375 px the heading wraps, the CTA stays above the fold, and nothing overflows sideways.\n- `min-height` rather than `height`, so a long translation or a large font does not clip the content."
      ),
    ],
  },
  {
    slug: "card-component",
    title: "A card component",
    category: "basics",
    summary:
      "Image, title, text and a button — with the three details that make a card hold up: one link target, clamped text and a visible focus ring.",
    minutes: 12,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "markup",
        "One card, semantic markup",
        "A card is an `<article>` when it stands alone (a product, a post). The whole thing should be clickable, but only one element should be the link.",
        html(`<article class="card">
  <img class="card-img" src="/course.jpg" alt="" width="640" height="360" />
  <div class="card-body">
    <h3 class="card-title"><a href="/learn/css">CSS, from the cascade down</a></h3>
    <p class="card-text">Ten lessons on layout, colour and motion.</p>
    <a class="btn" href="/learn/css">Start the track</a>
  </div>
</article>`)
      ),
      step(
        "style",
        "Clamp, stretch, and a focus ring",
        "Two lines of description is the whole trick: clamp it, then make the card stretch so a grid of cards has equal heights.",
        css(`.card { display: flex; flex-direction: column; height: 100%;
  border: 1px solid #e4e4e7; border-radius: 16px; overflow: hidden; background: #fff; }

.card-img { width: 100%; height: auto; aspect-ratio: 16 / 9; object-fit: cover; }
.card-body { display: flex; flex-direction: column; gap: 8px; padding: 16px; flex: 1; }
.card-title { margin: 0; font-size: 1.125rem; }
.card-title a { color: inherit; text-decoration: none; }
.card-text { margin: 0; color: #52525b; display: -webkit-box; -webkit-box-orient: vertical;
  -webkit-line-clamp: 2; line-clamp: 2; overflow: hidden; }
.card .btn { margin-top: auto; align-self: flex-start; }

.card:focus-within { outline: 2px solid #2563eb; outline-offset: 2px; }`)
      ),
      step(
        "check",
        "Check it",
        "- Tab into the card: exactly one visible focus ring, on the first link.\n- Paste a 300-character description: two lines, ellipsis, no layout shift.\n- Set the image to `alt=\"\"` when the title already says the same thing (decorative), otherwise write a real alt.\n- Cards in a row must be equal height — that is what `height: 100%` plus the grid/flex parent gives you."
      ),
    ],
  },
  {
    slug: "card-grid",
    title: "A responsive grid of cards",
    category: "basics",
    summary:
      "One CSS declaration gives you 1–4 columns that fill the width, with no media queries and no empty trailing gaps.",
    minutes: 8,
    stack: ["CSS"],
    steps: [
      step(
        "grid",
        "auto-fit + minmax",
        "The number of columns should be a consequence of the available width, not a breakpoint you maintain by hand.",
        css(`.card-grid {
  display: grid;
  gap: 16px;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
}`)+
          "\n\n`auto-fit` collapses empty tracks so two cards stretch across a wide row; `auto-fill` would leave blank tracks at the end."
      ),
      step(
        "cards",
        "Make the children size themselves",
        "Cards need `min-width: 0` inside a grid item if they contain long unbreakable text, and equal heights come from the grid row.",
        css(`.card-grid > * { min-width: 0; }
.card-grid > .card { height: 100%; }`)+
          "\n\n**Check:** at 320 px you get one column; at 1024 px you get three or four; resize slowly — the layout must never overflow horizontally."
      ),
      step(
        "container",
        "When the grid lives in a narrow column",
        "A grid inside a sidebar should respond to the sidebar, not the window: make the wrapper a container.",
        css(`.card-grid-wrap { container-type: inline-size; }

@container (min-width: 480px) {
  .card-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); }
}`)
      ),
    ],
  },
  {
    slug: "form-styling",
    title: "Style a form",
    category: "basics",
    summary:
      "Inputs, labels, buttons and the four validation states — with a focus style that is actually visible and an error that is not colour-only.",
    minutes: 14,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "markup",
        "Labels, ids and a field wrapper",
        "Style starts at the markup: every control has a label, and each field is wrapped so the message can sit under it.",
        html(`<form class="form">
  <div class="field">
    <label for="email">Email</label>
    <input id="email" name="email" type="email" autocomplete="email"
           aria-describedby="email-hint" required />
    <p id="email-hint" class="hint">We only use this for receipts.</p>
  </div>
  <button class="btn" type="submit">Save</button>
</form>`)
      ),
      step(
        "states",
        "The four states",
        "Default, hover, focus and invalid. The focus ring must come from `:focus-visible`, or every mouse click leaves a ring behind.",
        css(`.field { display: grid; gap: 6px; margin-bottom: 16px; }
label { font-weight: 600; font-size: 0.875rem; }

input, select, textarea {
  padding: 10px 12px; border: 1px solid #d4d4d8; border-radius: 8px;
  font: inherit; background: #fff; color: inherit;
  transition: border-color 120ms ease, box-shadow 120ms ease;
}
input:hover { border-color: #a1a1aa; }
input:focus-visible { outline: none; border-color: #2563eb;
  box-shadow: 0 0 0 3px rgb(37 99 235 / 0.25); }

input[aria-invalid="true"] { border-color: #dc2626; }
input[aria-invalid="true"]:focus-visible { box-shadow: 0 0 0 3px rgb(220 38 38 / 0.25); }

.hint { margin: 0; font-size: 0.8125rem; color: #52525b; }
.error { margin: 0; font-size: 0.8125rem; color: #dc2626; }`)
      ),
      step(
        "validation",
        "Show the error as text, and wire it up",
        "A red border is not a message. Give the message an id, point the input at it with `aria-describedby`, and set `aria-invalid`.",
        html(`<input id="email" aria-invalid="true" aria-describedby="email-error" />
<p id="email-error" class="error">Enter an email like you@example.com</p>`)+
          "\n\n**Check:** tab through the form — every control shows a ring, the error text is announced when focus lands on the field, and the button is reachable last."
      ),
    ],
  },
  {
    slug: "footer-columns",
    title: "A footer with multiple columns",
    category: "basics",
    summary:
      "Four link columns that collapse to two and then one, with the focus and wrapping details that usually get skipped.",
    minutes: 10,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "markup",
        "Group links by heading",
        "A footer is navigation, so each column is a list under a heading. `<nav>` per column with an `aria-label` is what makes it navigable.",
        html(`<footer class="footer">
  <div class="footer-grid">
    <nav aria-label="Product">
      <h2 class="footer-head">Product</h2>
      <ul><li><a href="/learn">Courses</a></li><li><a href="/build">Build</a></li></ul>
    </nav>
    <nav aria-label="Company"><h2 class="footer-head">Company</h2><ul>…</ul></nav>
    <nav aria-label="Resources"><h2 class="footer-head">Resources</h2><ul>…</ul></nav>
    <nav aria-label="Legal"><h2 class="footer-head">Legal</h2><ul>…</ul></nav>
  </div>
  <p class="footer-fine">© 2026 CodeVit</p>
</footer>`)
      ),
      step(
        "layout",
        "Auto-fitting equal columns",
        "Grid with a minimum column width and a maximum content width: columns drop evenly instead of leaving one orphan.",
        css(`.footer { border-top: 1px solid #e4e4e7; padding: 40px 24px 24px; }
.footer-grid {
  display: grid; gap: 32px;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
  max-width: 1080px; margin-inline: auto;
}
.footer-head { margin: 0 0 10px; font-size: 0.8125rem; text-transform: uppercase;
  letter-spacing: 0.06em; color: #71717a; }
.footer ul { list-style: none; margin: 0; padding: 0; display: grid; gap: 8px; }
.footer a { color: inherit; text-decoration: none; }
.footer a:hover { text-decoration: underline; }`)
      ),
      step(
        "check",
        "Check it",
        "- At 320 px the four columns become one and nothing touches the edges (`padding` on the footer, not just the grid).\n- Tab order follows the visual order: column by column.\n- Links are real `<a href>`s, not `<span onclick>`.\n- Look at a long link: it wraps, it does not overflow the column."
      ),
    ],
  },
  {
    slug: "button-states",
    title: "A button with hover, active and focus states",
    category: "basics",
    summary:
      "Five states, one visible ring, and the difference between a disabled button and a button that is currently working.",
    minutes: 8,
    stack: ["CSS"],
    steps: [
      step(
        "base",
        "Start from the base, not the hover",
        "Write the resting state, then let each state change one thing — otherwise the cascade turns into guesswork.",
        css(`.btn {
  display: inline-flex; align-items: center; gap: 8px;
  padding: 10px 18px; border-radius: 999px; border: 1px solid transparent;
  background: #111113; color: #fafafa; font: inherit; font-weight: 600;
  cursor: pointer; transition: transform 120ms ease, background 120ms ease;
}

.btn:hover { background: #27272a; }
.btn:active { transform: translateY(1px); }
.btn:focus-visible { outline: 3px solid #2563eb; outline-offset: 2px; }
.btn[disabled], .btn[aria-busy="true"] { opacity: 0.6; cursor: not-allowed; }`)
      ),
      step(
        "details",
        "The three details people notice",
        "1. **`transition` on the base rule**, not on `:hover` — otherwise the transition runs on enter and snaps on leave.\n2. **`outline`, not `border`,** for focus: an outline does not shift layout and works on rounded corners.\n3. **`aria-busy` for in-flight work:** a disabled button cannot be focused, so a keyboard user loses their place. Keep it focusable, mark it busy, ignore the click:",
        code("js",
          "button.addEventListener('click', async () => {",
          "  if (button.getAttribute('aria-busy') === 'true') return;",
          "  button.setAttribute('aria-busy', 'true');",
          "  button.textContent = 'Saving…';",
          "  try { await save(); }",
          "  finally { button.removeAttribute('aria-busy'); button.textContent = 'Save'; }",
          "});")+
          "\n\n**Check:** hover with the mouse, click and hold (it moves 1 px), then Tab to it — ring visible, no ring after a mouse click."
      ),
    ],
  },
  {
    slug: "badge-tag",
    title: "A badge or tag component",
    category: "basics",
    summary:
      "Pills that stay readable at any length, do not rely on colour alone, and wrap instead of overflowing.",
    minutes: 6,
    stack: ["CSS"],
    steps: [
      step(
        "css",
        "One class, four tones",
        "A badge is a small inline block with a tinted background and a matching text colour. Keep the text colour darker than the background for contrast.",
        css(`.badge {
  display: inline-flex; align-items: center; gap: 4px;
  padding: 2px 8px; border-radius: 999px;
  font-size: 0.75rem; font-weight: 600; line-height: 1.6;
  border: 1px solid transparent; white-space: nowrap;
}
.badge--neutral { background: #f4f4f5; color: #3f3f46; border-color: #e4e4e7; }
.badge--success { background: #ecfdf5; color: #047857; border-color: #a7f3d0; }
.badge--warn    { background: #fffbeb; color: #b45309; border-color: #fde68a; }
.badge--danger  { background: #fef2f2; color: #b91c1c; border-color: #fecaca; }`)
      ),
      step(
        "states",
        "Status badges need a word, not just a colour",
        "Green vs red is invisible to roughly 1 in 12 men. Ship the word *and* the colour, and use `role=\"status\"` only when the value changes live.",
        html(`<span class="badge badge--success">Ready</span>
<span class="badge badge--warn">Processing</span>
<span class="badge badge--danger">Failed</span>`)+
          "\n\n**Check:** zoom to 200% — the pill grows, the text does not clip; put fifteen tags in a row — they wrap if their container allows it (`flex-wrap: wrap; gap: 6px`)."
      ),
    ],
  },
  {
    slug: "breadcrumbs",
    title: "Breadcrumb navigation",
    category: "basics",
    summary:
      "A `<nav>` with an ordered list, separators that are decorative, and the current page marked rather than linked.",
    minutes: 7,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "markup",
        "A list, not a row of spans",
        "Breadcrumbs are a hierarchy, so they are a list inside a labelled `<nav>`. The last item is the current page: plain text with `aria-current`.",
        html(`<nav class="crumbs" aria-label="Breadcrumb">
  <ol>
    <li><a href="/">Home</a></li>
    <li><a href="/build">Build</a></li>
    <li aria-current="page">Breadcrumbs</li>
  </ol>
</nav>`)
      ),
      step(
        "style",
        "Separators via CSS, truncation via CSS",
        "Draw the separator with a pseudo-element so it is never read aloud, and truncate the middle item on narrow screens.",
        css(`.crumbs ol { display: flex; flex-wrap: wrap; align-items: center;
  gap: 8px; list-style: none; margin: 0; padding: 0; font-size: 0.8125rem; }

.crumbs li + li::before { content: "/"; margin-right: 8px; color: #a1a1aa; }
.crumbs a { color: #52525b; text-decoration: none; }
.crumbs a:hover { color: #111; text-decoration: underline; }
.crumbs [aria-current="page"] { color: #111; font-weight: 600; }

@media (max-width: 480px) {
  .crumbs li:not(:first-child):not(:last-child) { display: none; }
}`)+
          "\n\n**Check:** a screen reader announces the nav once and the current page as text; on a phone, only Home / Current remain."
      ),
    ],
  },
];
