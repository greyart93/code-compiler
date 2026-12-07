// /build — HTML & CSS Basics, part two.
import type { BuildRecipe } from "@/data/build-recipes";
import { code, step } from "./shared";

const html = (source: string) => code("html", ...source.split("\n"));
const css = (source: string) => code("css", ...source.split("\n"));
const js = (source: string) => code("javascript", ...source.split("\n"));

export const BASICS_MORE_RECIPES: BuildRecipe[] = [
  {
    slug: "center-image",
    title: "Center an image in a container",
    category: "basics",
    summary:
      "The three cases — image keeps its size, image fills a fixed box, image must not be squashed — and which rule each one needs.",
    minutes: 7,
    stack: ["CSS"],
    steps: [
      step(
        "build",
        "Pick by intent, not by habit",
        css(`/* image keeps its size, centered in a box */
.frame { display: grid; place-items: center; height: 320px; background: #f4f4f5; }

/* fills the box, cropped, never distorted: the usual answer */
.cover { width: 100%; height: 320px; object-fit: cover; object-position: center; }

/* whole image visible, letterboxed */
.contain { width: 100%; height: 320px; object-fit: contain; background: #f4f4f5; }

/* inline image next to text */
.inline { display: block; margin-inline: auto; }`)+
          "\n\nAn `<img>` is a replaced element: `text-align: center` stops working the moment it is `display: block`, and `place-items` only centers it inside its own box. Grid for layout, `object-fit` for a fixed box."
      ),
      step(
        "check",
        "Check it",
        "- A 3000 px photo in `.cover`: no horizontal scrollbar — add `max-width: 100%`.\n- A portrait photo in a 16:9 box crops from the middle, not the corner (`object-position`).\n- `width`/`height` attributes on the `<img>`, so nothing jumps while loading."
      ),
    ],
  },
  {
    slug: "video-embed-16-9",
    title: "A responsive 16:9 video embed",
    category: "basics",
    summary:
      "Keep any iframe or video at the right ratio at every width: one wrapper, `aspect-ratio`, and no positioned child.",
    minutes: 8,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "build",
        "aspect-ratio on the wrapper",
        html(`<div class="video">
  <iframe src="https://www.youtube-nocookie.com/embed/Tn6-PIqc4UM"
          title="Talk title" loading="lazy" allowfullscreen
          allow="encrypted-media; picture-in-picture"></iframe>
</div>`)+
          "\n" +
          css(`.video { aspect-ratio: 16 / 9; max-width: 100%; border-radius: 12px;
  overflow: hidden; background: #000; }
.video > iframe, .video > video { display: block; width: 100%; height: 100%; border: 0; }`)+
          "\n\nThe legacy `padding-bottom: 56.25%` + absolutely positioned child still works where `aspect-ratio` is unsupported; this version needs no extra element, so nothing inside can escape the box."
      ),
      step(
        "check",
        "Check it",
        "- Resize 1200 px → 320 px: always 16:9, never zero height, never a black band taller than the video.\n- The iframe needs `title` and `allowfullscreen`.\n- `loading=\"lazy\"` below the fold, eager for the hero."
      ),
    ],
  },
  {
    slug: "ribbon-badge",
    title: "A ribbon / corner badge on a card",
    category: "basics",
    summary: 'A diagonal "Popular" strip that clips to the card corner with one absolutely positioned element.',
    minutes: 9,
    stack: ["CSS"],
    steps: [
      step(
        "build",
        "Rotate, then hide the overflow",
        html(`<article class="card">
  <span class="ribbon">Popular</span>
  <!-- card content -->
</article>`)+
          "\n" +
          css(`.card { position: relative; overflow: hidden; border: 1px solid #e4e4e7; border-radius: 14px; }

.ribbon {
  position: absolute; top: 14px; right: -38px;
  width: 140px; padding: 4px 0;
  transform: rotate(45deg);
  background: #2563eb; color: #fff;
  font-size: 11px; font-weight: 700; letter-spacing: 0.06em;
  text-align: center; text-transform: uppercase;
  pointer-events: none;
}`)
      ),
      step(
        "check",
        "Check it",
        "- No `overflow: hidden` on the card and the strip hangs outside the corner — that is the whole trick.\n- Repeat the meaning in text (\"Most popular\" in the heading or the link's `aria-label`): a rotated pill is hard to read and invisible to search.\n- `pointer-events: none`, so the badge never blocks a click on the card."
      ),
    ],
  },
  {
    slug: "pricing-tiers",
    title: "A pricing table with 3 tiers",
    category: "basics",
    summary:
      "Three plans on one row, one recommended without shouting, prices that line up, and a billing period stated in words.",
    minutes: 14,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "build",
        "Grid with a featured modifier",
        html(`<section class="plans">
  <article class="plan">
    <h3>Free</h3><p class="price"><span>$0</span> / month</p>
    <ul><li>3 projects</li><li>Community support</li></ul>
    <a class="btn" href="/signup">Start free</a>
  </article>
  <article class="plan plan--featured">
    <p class="plan-tag">Most popular</p>
    <h3>Pro</h3><p class="price"><span>$12</span> / month</p>
    <ul><li>Unlimited projects</li><li>Priority support</li></ul>
    <a class="btn" href="/signup?plan=pro">Choose Pro</a>
  </article>
  <article class="plan">…</article>
</section>`)+
          "\n" +
          css(`.plans { display: grid; gap: 20px; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
.plan { display: flex; flex-direction: column; gap: 12px; padding: 24px;
  border: 1px solid #e4e4e7; border-radius: 16px; }
.plan ul { margin: 0; padding-left: 18px; display: grid; gap: 6px; }
.plan .btn { margin-top: auto; text-align: center; }
.plan--featured { border-color: #2563eb; box-shadow: 0 0 0 1px #2563eb; }
.plan-tag { margin: 0; font-size: 11px; font-weight: 700; text-transform: uppercase;
  letter-spacing: 0.08em; color: #2563eb; }
.price { margin: 0; font-size: 14px; color: #52525b; }
.price span { font-size: 34px; font-weight: 700; color: inherit; }`)
      ),
      step(
        "check",
        "Check it",
        "- Prices line up across cards (`margin-top: auto` on the button keeps the CTAs level).\n- Say the period and whether tax is included: `$12 / month, billed yearly`.\n- The featured plan is marked in text, not only colour."
      ),
    ],
  },
  {
    slug: "testimonials",
    title: "A testimonial section with avatars",
    category: "basics",
    summary:
      "Quotes marked up as quotes, round avatars with real dimensions, and cards that stay aligned when one quote is long.",
    minutes: 10,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "build",
        "blockquote + figcaption",
        html(`<section class="quotes">
  <figure class="quote">
    <blockquote><p>We shipped the onboarding rewrite in a week.</p></blockquote>
    <figcaption>
      <img src="/people/ana.jpg" alt="" width="48" height="48" loading="lazy" />
      <span><strong>Ana Ruiz</strong><br /><small>Staff engineer, Northwind</small></span>
    </figcaption>
  </figure>
</section>`)+
          "\n" +
          css(`.quotes { display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(260px, 1fr)); }
.quote { margin: 0; padding: 20px; border: 1px solid #e4e4e7; border-radius: 14px;
  display: flex; flex-direction: column; gap: 16px; }
.quote blockquote { margin: 0; font-size: 15px; line-height: 1.6; }
.quote blockquote p { margin: 0; }
.quote figcaption { display: flex; align-items: center; gap: 10px; margin-top: auto; }
.quote img { border-radius: 50%; object-fit: cover; flex: none; }
.quote small { color: #71717a; }`)
      ),
      step(
        "check",
        "Check it",
        "- `alt=\"\"` on the avatar: the caption already names the person.\n- One 400-character quote: the card grows, the caption stays at the bottom of each card.\n- A decorative quote mark is a pseudo-element, never typed into the `<blockquote>` — it would be read aloud."
      ),
    ],
  },
  {
    slug: "timeline",
    title: "A timeline (vertical and horizontal)",
    category: "basics",
    summary:
      "An ordered list with a line drawn by a pseudo-element, plus a horizontal variant that scrolls instead of squeezing.",
    minutes: 12,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "build",
        "The list is the data, the line is decoration",
        html(`<ol class="timeline">
  <li><time datetime="2026-03-04">4 Mar 2026</time><h3>First release</h3><p>v0.1 shipped.</p></li>
  <li><time datetime="2026-06-18">18 Jun 2026</time><h3>Public beta</h3><p>Open signups.</p></li>
</ol>`)+
          "\n" +
          css(`.timeline { list-style: none; margin: 0; padding: 0 0 0 28px; position: relative; }
.timeline::before { content: ""; position: absolute; left: 7px; top: 6px; bottom: 6px;
  width: 2px; background: #e4e4e7; }
.timeline li { position: relative; padding-bottom: 24px; }
.timeline li::before { content: ""; position: absolute; left: -28px; top: 5px;
  width: 12px; height: 12px; border-radius: 50%; background: #2563eb;
  box-shadow: 0 0 0 3px #fff; }
.timeline h3 { margin: 2px 0 4px; font-size: 1rem; }
.timeline time { font-size: 12px; color: #71717a; }`)
      ),
      step(
        "horizontal",
        "Horizontal: scroll, do not compress",
        css(`.timeline--x { display: flex; gap: 32px; overflow-x: auto; padding: 20px 8px;
  scroll-snap-type: x proximity; }
.timeline--x li { flex: 0 0 220px; scroll-snap-align: start; padding: 0 0 24px; }
.timeline--x::before { left: 0; right: 0; top: auto; bottom: 32px; width: auto; height: 2px; }`)+
          "\n\n**Check:** ten items scroll sideways instead of wrapping labels; the vertical dots stay on the line when the font size changes — position them in `em`, not `px`."
      ),
    ],
  },
  {
    slug: "custom-select",
    title: "A styled select dropdown",
    category: "basics",
    summary:
      "Make the native `<select>` look designed — custom arrow, real focus ring — and still open the platform picker on mobile.",
    minutes: 9,
    stack: ["CSS"],
    steps: [
      step(
        "build",
        "appearance: none plus your own arrow",
        css(`.select {
  appearance: none;
  width: 100%;
  padding: 10px 40px 10px 12px;
  border: 1px solid #d4d4d8;
  border-radius: 8px;
  background: #fff url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='12' height='8'%3E%3Cpath d='M1 1l5 5 5-5' stroke='%2352525b' stroke-width='1.5' fill='none'/%3E%3C/svg%3E") no-repeat right 14px center;
  font: inherit;
  cursor: pointer;
}
.select:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }
.select:disabled { opacity: 0.6; cursor: not-allowed; }`)+
          "\n\nWhy keep the native element: on iOS and Android it opens the real picker. A fully custom listbox is a combobox — see the autocomplete recipe."
      ),
      step(
        "check",
        "Check it",
        "- The arrow is an inline SVG data URL: one request, and no icon font.\n- Right padding leaves room for it, or the longest option runs underneath.\n- Every select has a `<label for>`; a bare select is the most common form bug."
      ),
    ],
  },
  {
    slug: "progress-ring",
    title: "A progress ring / circular progress",
    category: "basics",
    summary:
      "Two implementations: a `conic-gradient` ring with no SVG, and an SVG circle with a dash offset for round caps.",
    minutes: 10,
    stack: ["SVG", "CSS"],
    steps: [
      step(
        "build",
        "conic-gradient for the cheap version",
        css(`.ring {
  --p: 65;                       /* percent */
  position: relative;
  width: 96px; aspect-ratio: 1; border-radius: 50%;
  display: grid; place-items: center;
  background: conic-gradient(#2563eb calc(var(--p) * 1%), #e4e4e7 0);
}
.ring::before { content: ""; width: 76px; aspect-ratio: 1; border-radius: 50%; background: #fff; }
.ring > span { position: absolute; font-size: 13px; font-weight: 600; }`)
      ),
      step(
        "svg",
        "SVG when you need caps and a gap",
        html(`<svg viewBox="0 0 100 100" role="img" aria-label="65 percent complete">
  <circle cx="50" cy="50" r="42" fill="none" stroke="#e4e4e7" stroke-width="10" />
  <circle cx="50" cy="50" r="42" fill="none" stroke="#2563eb" stroke-width="10"
          stroke-linecap="round" stroke-dasharray="264" stroke-dashoffset="92"
          transform="rotate(-90 50 50)" />
</svg>`)+
          "\n\nThe circumference is `2πr` = 264 at r=42, and `dashoffset` is `264 × (1 − progress)`. Put the number in `aria-label`; transition `stroke-dashoffset` and drop the transition under `prefers-reduced-motion`."
      ),
    ],
  },
  {
    slug: "cookie-banner",
    title: "A cookie consent banner",
    category: "basics",
    summary:
      "A bottom banner that does not bury content, remembers the answer, and offers reject as clearly as accept.",
    minutes: 12,
    stack: ["HTML", "JavaScript", "CSS"],
    steps: [
      step(
        "build",
        "Fixed, but with room for the page",
        html(`<div class="cookie" id="cookie" role="region" aria-label="Cookie notice" hidden>
  <p>We use one cookie to remember your theme. No analytics.</p>
  <div class="cookie-actions">
    <button type="button" data-choice="reject">Reject</button>
    <button type="button" data-choice="accept" class="primary">Accept</button>
  </div>
</div>`)+
          "\n" +
          css(`.cookie { position: fixed; inset: auto 16px 16px 16px; z-index: 60;
  display: flex; flex-wrap: wrap; gap: 12px; align-items: center; justify-content: space-between;
  padding: 14px 16px; border-radius: 12px; background: #111; color: #fafafa;
  box-shadow: 0 12px 32px rgb(0 0 0 / 0.25); }
.cookie p { margin: 0; font-size: 13px; max-width: 60ch; }
.cookie-actions { display: flex; gap: 8px; }
.cookie button { padding: 8px 14px; border-radius: 8px; border: 1px solid #3f3f46;
  background: transparent; color: inherit; font: inherit; cursor: pointer; }
.cookie .primary { background: #fafafa; color: #111; border-color: #fafafa; }`)
      ),
      step(
        "logic",
        "Store the choice, never re-ask",
        js(`const banner = document.getElementById('cookie');
const KEY = 'cookie-choice';

// The banner is fixed, so it covers the end of the page. Reserve its height
// while it is up, and give that space back when it goes — both in one place.
function showBanner(show) {
  banner.hidden = !show;
  document.body.style.paddingBottom = show ? '96px' : '';
}

showBanner(!localStorage.getItem(KEY));

banner.addEventListener('click', (e) => {
  const choice = e.target.closest('[data-choice]')?.dataset.choice;
  if (!choice) return;
  localStorage.setItem(KEY, choice);
  showBanner(false);
});`)+
          "\n\n**Check:** accept and reject are the same size and equally reachable; while visible, the banner does not cover the last row (the snippet sets and clears the `padding-bottom` that reserves its height); with JS off it never appears — only acceptable if you set no non-essential cookies."
      ),
    ],
  },
  {
    slug: "read-more",
    title: "A read more / read less expander",
    category: "basics",
    summary:
      "Clamp text to three lines, expand in place, and keep the button's label, `aria-expanded` and visibility honest.",
    minutes: 10,
    stack: ["HTML", "CSS", "JavaScript"],
    steps: [
      step(
        "build",
        "Clamp with CSS, toggle one class",
        css(`.clamp { display: -webkit-box; -webkit-box-orient: vertical;
  -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden; }
.clamp.is-open { display: block; -webkit-line-clamp: unset; }`)+
          "\n" +
          html(`<p id="summary" class="clamp">Long text…</p>
<button type="button" id="more" aria-expanded="false" aria-controls="summary">Read more</button>`)+
          "\n" +
          js(`const text = document.getElementById('summary');
const btn = document.getElementById('more');

btn.addEventListener('click', () => {
  const open = text.classList.toggle('is-open');
  btn.setAttribute('aria-expanded', String(open));
  btn.textContent = open ? 'Read less' : 'Read more';
});`)
      ),
      step(
        "check",
        "Check it",
        "- Text shorter than three lines: hide the button at load (`scrollHeight <= clientHeight`), or it expands nothing.\n- `aria-expanded` + `aria-controls` makes the state audible; the label change alone does not.\n- Focus stays on the button after expanding — do not scroll to the top."
      ),
    ],
  },
  {
    slug: "nav-submenus",
    title: "A responsive nav with dropdown submenus",
    category: "basics",
    summary:
      "Hover on desktop, tap on touch, keyboard everywhere — one markup tree, `aria-expanded` on the parent button.",
    minutes: 16,
    stack: ["HTML", "CSS", "JavaScript"],
    steps: [
      step(
        "build",
        "Nested list, button for the group",
        html(`<nav aria-label="Main">
  <ul class="nav">
    <li><a href="/learn">Learn</a></li>
    <li class="has-menu">
      <button type="button" aria-expanded="false" aria-controls="menu-build">Build ▾</button>
      <ul id="menu-build" class="submenu" hidden>
        <li><a href="/build">All recipes</a></li>
        <li><a href="/learn/css">CSS track</a></li>
      </ul>
    </li>
  </ul>
</nav>`)+
          "\n" +
          css(`.nav { display: flex; gap: 8px; list-style: none; margin: 0; padding: 0; }
.has-menu { position: relative; }
.submenu { position: absolute; top: calc(100% + 6px); left: 0; min-width: 200px;
  list-style: none; margin: 0; padding: 6px; background: #fff;
  border: 1px solid #e4e4e7; border-radius: 10px; box-shadow: 0 10px 30px rgb(0 0 0 / 0.08); }
@media (max-width: 760px) {
  .nav { flex-direction: column; }
  .submenu { position: static; box-shadow: none; border: 0; padding-left: 12px; }
}`)
      ),
      step(
        "behaviour",
        "Open on hover or click, close on Escape and outside",
        js(`const group = document.querySelector('.has-menu');
const trigger = group.querySelector('button');
const menu = group.querySelector('.submenu');
const setOpen = (open) => {
  menu.hidden = !open;
  trigger.setAttribute('aria-expanded', String(open));
};

trigger.addEventListener('click', () => setOpen(menu.hidden));
group.addEventListener('pointerenter', (e) => { if (e.pointerType === 'mouse') setOpen(true); });
group.addEventListener('pointerleave', (e) => { if (e.pointerType === 'mouse') setOpen(false); });
document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });
document.addEventListener('pointerdown', (e) => { if (!group.contains(e.target)) setOpen(false); });`)+
          "\n\n**Check:** on a phone the submenu sits inline and does not overflow; `pointerType` stops hover opening it on touch; Escape closes; every item is reachable with Tab."
      ),
    ],
  },
  {
    slug: "sticky-table-header",
    title: "A sticky table header",
    category: "basics",
    summary:
      "A header row that stays while the body scrolls — including the `border-collapse` trap that eats its border.",
    minutes: 8,
    stack: ["CSS"],
    steps: [
      step(
        "build",
        "sticky on th, inside a scrolling wrapper",
        css(`.table-wrap { max-height: 420px; overflow: auto; }

.table-wrap thead th {
  position: sticky;
  top: 0;
  z-index: 1;
  background: #fff;
  box-shadow: inset 0 -1px 0 #e4e4e7;   /* collapse removes real borders here */
}

.table-wrap table { border-collapse: separate; border-spacing: 0; }`)+
          "\n\nA `<th>` sticks relative to its nearest scrolling ancestor, so the wrapper (not the table) must scroll. Sticky on `<thead>` itself is not reliable — style the cells."
      ),
      step(
        "check",
        "Check it",
        "- 100 rows: the header stays and the row borders do not vanish under it (use `box-shadow`).\n- At 320 px the wrapper scrolls sideways and the header scrolls with it.\n- Add `<caption>`, `scope=\"col\"` and `<th scope=\"row\">` — sticky is visual only."
      ),
    ],
  },
  {
    slug: "split-screen",
    title: "A split-screen layout (50/50)",
    category: "basics",
    summary:
      "Two equal halves that stay equal, a full-bleed image side that does not stretch the text side, and a clean stack on mobile.",
    minutes: 9,
    stack: ["CSS"],
    steps: [
      step(
        "build",
        "Two minmax columns",
        css(`.split { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr));
  min-height: 100svh; }
.split > * { min-width: 0; }
.split-media { position: relative; }
.split-media img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: cover; }
.split-body { display: grid; align-content: center; gap: 16px;
  padding: 48px; max-width: 560px; justify-self: center; }

@media (max-width: 820px) {
  .split { grid-template-columns: 1fr; min-height: auto; }
  .split-media { aspect-ratio: 16 / 9; }
  .split-media img { position: static; height: 100%; }
}`)
      ),
      step(
        "check",
        "Check it",
        "`minmax(0, 1fr)` keeps the halves equal when one side holds a long word or a code block; plain `1fr` does not. On mobile the media needs `aspect-ratio`, or an absolutely positioned image in a zero-height row disappears. `min-height`, never `height`, so long copy scrolls."
      ),
    ],
  },
  {
    slug: "scroll-snap-page",
    title: "A full-page scroll-snap layout",
    category: "basics",
    summary:
      "Sections that lock to the viewport — with the `mandatory`/`proximity` decision that keeps content readable.",
    minutes: 12,
    stack: ["CSS", "HTML"],
    steps: [
      step(
        "build",
        "snap on the container, align on the sections",
        css(`.deck { height: 100svh; overflow-y: auto;
  scroll-snap-type: y mandatory; scroll-behavior: smooth; }
.deck > section { min-height: 100svh; scroll-snap-align: start;
  display: grid; align-content: center; padding: 64px 24px; }

@media (prefers-reduced-motion: reduce) {
  .deck { scroll-behavior: auto; scroll-snap-type: y proximity; }
}`)+
          "\n\nA section taller than the viewport is the failure case: `mandatory` snaps past text that cannot be read. Use `proximity`, or drop snapping for text-heavy sections."
      ),
      step(
        "check",
        "Check it",
        "- Every section fits a 600 px window, or switch to `proximity`.\n- Tab through the page: focus still scrolls the right section into view.\n- `100svh`, not `100vh`, or the phone's address bar hides the last line."
      ),
    ],
  },
  {
    slug: "hover-card",
    title: "A hover card that reveals details",
    category: "basics",
    summary:
      "Extra detail on hover *and* on keyboard focus, with `visibility` so the links inside stay unreachable while hidden.",
    minutes: 10,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "build",
        "Panel appears on :hover and :focus-within",
        html(`<div class="hover-card">
  <button type="button">Ana Ruiz</button>
  <div class="hover-card-panel">
    <p>Staff engineer at Northwind. Wrote the layout guide.</p>
    <a href="/u/ana">Profile</a>
  </div>
</div>`)+
          "\n" +
          css(`.hover-card { position: relative; display: inline-block; }
.hover-card-panel {
  position: absolute; top: calc(100% + 8px); left: 0; width: 260px;
  padding: 12px; border-radius: 10px; border: 1px solid #e4e4e7; background: #fff;
  box-shadow: 0 10px 30px rgb(0 0 0 / 0.1);
  opacity: 0; visibility: hidden; transform: translateY(-4px);
  transition: opacity 120ms ease, transform 120ms ease, visibility 120ms;
}
.hover-card:hover .hover-card-panel,
.hover-card:focus-within .hover-card-panel { opacity: 1; visibility: visible; transform: none; }`)
      ),
      step(
        "check",
        "Check it",
        "`visibility: hidden` — not `display: none` — lets it transition and keeps the link out of the tab order while hidden. `:focus-within` makes it keyboard-reachable; once focus moves inside, it stays open. On touch there is no hover: the trigger must go somewhere on its own."
      ),
    ],
  },
];
