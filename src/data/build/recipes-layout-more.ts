// /build — Layout & Responsive Design, part two.
import type { BuildRecipe } from "@/data/build-recipes";
import { code, step } from "./shared";

const html = (source: string) => code("html", ...source.split("\n"));
const css = (source: string) => code("css", ...source.split("\n"));
const js = (source: string) => code("javascript", ...source.split("\n"));

export const LAYOUT_MORE_RECIPES: BuildRecipe[] = [
  {
    slug: "sidebar-to-icons",
    title: "A sidebar that collapses to icons",
    category: "layout",
    summary:
      "Full labels above 900 px and a 64 px icon rail below, with the accessible name kept when the text is hidden.",
    minutes: 15,
    stack: ["CSS", "HTML"],
    steps: [
      step(
        "build",
        "One nav, a width that changes",
        css(`.layout { display: grid; grid-template-columns: 240px minmax(0, 1fr); min-height: 100svh; }
.sidebar { border-right: 1px solid #e4e4e7; padding: 12px 8px; }
.sidebar a { display: flex; align-items: center; gap: 10px; padding: 8px 10px;
  border-radius: 8px; text-decoration: none; color: inherit; white-space: nowrap; }
.sidebar a:hover { background: #f4f4f5; }

@media (max-width: 900px) {
  .layout { grid-template-columns: 64px minmax(0, 1fr); }
  .sidebar .label { display: none; }
  .sidebar a { justify-content: center; padding: 12px 0; }
}`)+
          "\n\n`white-space: nowrap` stops labels wrapping into a ragged two-line rail during the resize."
      ),
      step(
        "a11y",
        "Hide the label, keep the name",
        html(`<a href="/build">
  <svg aria-hidden="true" viewBox="0 0 24 24">…</svg>
  <span class="label">Build</span>
  <span class="sr-only">Build</span>
</a>`)+
          "\n\n**Check:** at 64 px every icon still has an accessible name, the hit area is ≥44×44, and a `title` or tooltip gives mouse users the label. Do not animate the grid width without a `prefers-reduced-motion` guard."
      ),
    ],
  },
  {
    slug: "navbar-centered-logo",
    title: "A navbar with a centered logo",
    category: "layout",
    summary:
      "Three areas where the middle stays centred no matter how wide the links get: `1fr auto 1fr`.",
    minutes: 9,
    stack: ["CSS"],
    steps: [
      step(
        "build",
        "Equal side columns do the centring",
        css(`.nav { display: grid; grid-template-columns: 1fr auto 1fr;
  align-items: center; gap: 16px; padding: 12px 20px; }
.nav-left  { justify-self: start; display: flex; gap: 16px; }
.nav-logo  { justify-self: center; }
.nav-right { justify-self: end; display: flex; gap: 12px; }

@media (max-width: 760px) {
  .nav { grid-template-columns: auto 1fr auto; }
  .nav-logo { justify-self: start; }
}`)+
          "\n\nFlexbox with `space-between` cannot centre the middle item unless both sides are the same width. Two `1fr` columns absorb the difference."
      ),
      step(
        "check",
        "Check it",
        "- Add a long link to the left: the logo does not move.\n- At 320 px the logo left-aligns and the menu button goes right — a centred logo with no room is worse than an aligned one.\n- One `<header>`, a labelled `<nav>`, and the logo links home."
      ),
    ],
  },
  {
    slug: "sticky-footer",
    title: "A sticky footer layout",
    category: "layout",
    summary:
      "The footer at the bottom of a short page and after the content of a long one: `grid-template-rows: auto 1fr auto`.",
    minutes: 7,
    stack: ["CSS"],
    steps: [
      step(
        "build",
        "Three rows on the body",
        css(`body {
  min-height: 100svh;
  margin: 0;
  display: grid;
  grid-template-rows: auto 1fr auto;
}`)+
          "\n\nThe old answer — `position: fixed; bottom: 0` — covers content on a long page. Grid rows keep the footer in normal flow."
      ),
      step(
        "check",
        "Check it",
        "Empty `main`: the footer sits at the bottom of the window, not the middle. 200 lines of `main`: the footer moves below the fold. With a fixed header, `main` needs `padding-top` — a grid row does not reserve space for fixed elements."
      ),
    ],
  },
  {
    slug: "blog-three-column",
    title: "A responsive 3-column blog layout",
    category: "layout",
    summary:
      "Featured post, latest list, category rail — three columns that collapse in reading order and keep the rail sticky.",
    minutes: 13,
    stack: ["CSS"],
    steps: [
      step(
        "build",
        "Named areas, declared once",
        css(`.blog { display: grid; gap: 24px; max-width: 1200px; margin-inline: auto; padding: 24px;
  grid-template-columns: minmax(0, 2fr) minmax(0, 1fr);
  grid-template-areas: "featured side" "latest side";
  align-items: start; }
.featured { grid-area: featured; }
.latest   { grid-area: latest; }
.side     { grid-area: side; position: sticky; top: 24px; }

@media (max-width: 900px) {
  .blog { grid-template-columns: 1fr;
    grid-template-areas: "featured" "latest" "side"; }
  .side { position: static; }
}`)+
          "\n\nThis is two content columns plus a rail. Three equal text columns at desktop width is unreadable; if you need it, cap each at 34ch."
      ),
      step(
        "check",
        "Check it",
        "- Short sidebar: it stops at its own height (`align-items: start`) while sticking.\n- On mobile the rail comes last, and the DOM order matches the areas order.\n- `minmax(0, …)` so a long title cannot widen a column."
      ),
    ],
  },
  {
    slug: "gallery-spans",
    title: "A grid gallery with varying spans",
    category: "layout",
    summary:
      "A mosaic with one 2×2 photo, a fixed row unit, and `dense` placement so the holes get filled.",
    minutes: 11,
    stack: ["CSS"],
    steps: [
      step(
        "build",
        "Auto-placement with dense packing",
        css(`.mosaic { display: grid; grid-auto-flow: dense;
  grid-template-columns: repeat(auto-fill, minmax(140px, 1fr));
  grid-auto-rows: 140px; gap: 8px; }
.mosaic img { width: 100%; height: 100%; object-fit: cover; border-radius: 10px; display: block; }

.mosaic > .wide { grid-column: span 2; }
.mosaic > .tall { grid-row: span 2; }
.mosaic > .big  { grid-column: span 2; grid-row: span 2; }`)+
          "\n\nA fixed `grid-auto-rows` unit is what makes spans predictable; with `1fr` rows every row is sized by its content and the mosaic looks random."
      ),
      step(
        "check",
        "Check it",
        "- Odd item count: `dense` fills the trailing hole — check the order still reads sensibly.\n- At 375 px a span of 2 exceeds the track count: reset spans in a media query.\n- No `aspect-ratio` needed on the images; the grid fixes the box and `object-fit` crops."
      ),
    ],
  },
  {
    slug: "comparison-table",
    title: "A responsive comparison table",
    category: "layout",
    summary:
      "Features down the side, plans across the top, a scrolling wrapper and a sticky first column.",
    minutes: 13,
    stack: ["CSS", "HTML"],
    steps: [
      step(
        "build",
        "Scroll the wrapper, stick the labels",
        html(`<div class="compare-wrap">
  <table class="compare">
    <caption>Plan comparison</caption>
    <thead><tr><th scope="col">Feature</th><th scope="col">Free</th><th scope="col">Pro</th></tr></thead>
    <tbody>
      <tr><th scope="row">Projects</th><td>3</td><td>Unlimited</td></tr>
      <tr><th scope="row">History</th><td>—</td><td>90 days</td></tr>
    </tbody>
  </table>
</div>`)+
          "\n" +
          css(`.compare-wrap { overflow-x: auto; }
.compare { border-collapse: collapse; min-width: 520px; width: 100%; }
.compare th, .compare td { padding: 10px 14px; border-bottom: 1px solid #e4e4e7; text-align: left; }
.compare th[scope="row"] { position: sticky; left: 0; background: #fff; font-weight: 500; }`)
      ),
      step(
        "check",
        "Check it",
        "The wrapper scrolls, the page does not — a page-wide horizontal scrollbar is the bug. The sticky first column needs a background, or scrolled cells show through it. Keep it a real `<table>` with `scope`; converting to divs to make it \"responsive\" throws away the semantics."
      ),
    ],
  },
  {
    slug: "collapsible-dashboard",
    title: "A dashboard with collapsible panels",
    category: "layout",
    summary:
      "Panels that fold, remember their state, and keep the grid tidy — plus the chart-width trap when a panel reopens.",
    minutes: 15,
    stack: ["HTML", "JavaScript", "CSS"],
    steps: [
      step(
        "build",
        "A button per panel, state in localStorage",
        html(`<section class="panel" data-panel="revenue">
  <button class="panel-head" aria-expanded="true" aria-controls="revenue-body">
    Revenue <span aria-hidden="true">−</span>
  </button>
  <div id="revenue-body" class="panel-body">…</div>
</section>`)+
          "\n" +
          js(`const KEY = 'dash-panels';
const saved = JSON.parse(localStorage.getItem(KEY) ?? '{}');

// A chart built inside a closed panel measures 0 × 0. Register its redraw when
// you create it - onPanelShown(() => chart.resize()) - and it runs once, after
// the panel has a size again.
const redraws = new Set();
const onPanelShown = (redraw) => redraws.add(redraw);

for (const panel of document.querySelectorAll('[data-panel]')) {
  const head = panel.querySelector('.panel-head');
  const body = panel.querySelector('.panel-body');
  const id = panel.dataset.panel;

  const apply = (open) => {
    head.setAttribute('aria-expanded', String(open));
    body.hidden = !open;
    head.querySelector('[aria-hidden]').textContent = open ? '−' : '+';
  };

  apply(saved[id] ?? true);
  head.addEventListener('click', () => {
    const open = head.getAttribute('aria-expanded') !== 'true';
    apply(open);
    saved[id] = open;
    localStorage.setItem(KEY, JSON.stringify(saved));
    if (open) requestAnimationFrame(() => redraws.forEach((redraw) => redraw()));
  });
}`)
      ),
      step(
        "check",
        "Check it",
        "- Collapsing a panel reflows the others instead of leaving a gap.\n- Reload keeps the collapsed panels collapsed.\n- A chart inside a `hidden` panel has zero width: register `onPanelShown(() => chart.resize())` where you create it, and it measures after the panel is visible. A synthetic `resize` event does not reach most chart libraries.\n- If a panel is pure disclosure, `<details>` needs no JavaScript."
      ),
    ],
  },
  {
    slug: "form-layout",
    title: "A form layout: labels beside inputs, then stacked",
    category: "layout",
    summary:
      "Two-column field rows above 640 px, one below, with a shared label width so every input starts at the same x.",
    minutes: 10,
    stack: ["CSS"],
    steps: [
      step(
        "build",
        "A grid on the field wrapper",
        css(`.field { display: grid; grid-template-columns: 180px minmax(0, 1fr);
  align-items: center; gap: 8px 16px; margin-bottom: 16px; }
.field .error { grid-column: 2; }
.field input, .field select, .field textarea { width: 100%; }

@media (max-width: 640px) {
  .field { grid-template-columns: 1fr; }
  .field .error { grid-column: 1; }
}`)+
          "\n\n`align-items: center` suits single-line inputs; use `start` as soon as a field holds a textarea, or the label floats mid-box."
      ),
      step(
        "check",
        "Check it",
        "- Every label ends at the same x, every input starts at the same x.\n- On a phone the label sits above its input and the error stays with the input.\n- At 200% zoom a fixed 180 px label column may truncate: `max-content` with `min-width: 8ch` is safer."
      ),
    ],
  },
  {
    slug: "checkout-two-column",
    title: "A two-column checkout page",
    category: "layout",
    summary:
      "Form on the left, order summary sticky on the right, one column on mobile with the total still first.",
    minutes: 14,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "build",
        "Form first in the DOM, summary sticky",
        css(`.checkout { display: grid; gap: 32px; max-width: 1040px; margin-inline: auto; padding: 24px;
  grid-template-columns: minmax(0, 1.4fr) minmax(280px, 1fr); align-items: start; }
.summary { position: sticky; top: 24px; border: 1px solid #e4e4e7;
  border-radius: 14px; padding: 20px; }

@media (max-width: 860px) {
  .checkout { grid-template-columns: 1fr; }
  .summary { position: static; order: -1; }
}`)
      ),
      step(
        "check",
        "Check it",
        "- DOM order is form then summary; on mobile `order: -1` shows the total first — a deliberate exception, so keep the summary short.\n- A long form: the summary sticks while fields scroll, and stops at the container edge.\n- No `overflow: hidden` on `.checkout`, or sticky dies silently."
      ),
    ],
  },
  {
    slug: "feature-grid",
    title: "A responsive feature grid (icon + text)",
    category: "layout",
    summary:
      "Three or four features on a grid: one icon size, one stroke weight, decorative icons, and no emoji.",
    minutes: 9,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "build",
        "Grid with a fixed icon column",
        html(`<ul class="features">
  <li>
    <svg class="feature-icon" aria-hidden="true" viewBox="0 0 24 24">…</svg>
    <div><h3>Follow along</h3><p>Every step ends with a check you can run.</p></div>
  </li>
</ul>`)+
          "\n" +
          css(`.features { display: grid; gap: 24px; list-style: none; margin: 0; padding: 0;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
.features li { display: grid; grid-template-columns: 32px 1fr; gap: 12px; align-items: start; }
.feature-icon { width: 24px; height: 24px; stroke: currentColor; fill: none; }
.features h3 { margin: 0 0 4px; font-size: 1rem; }
.features p { margin: 0; color: #52525b; font-size: 14px; }`)
      ),
      step(
        "check",
        "Check it",
        "- Every icon shares one size and one `stroke-width`; mixed sizes are what make a feature grid look homemade.\n- `aria-hidden` on decorative icons, and never an emoji as the icon — it renders differently on every OS.\n- Five features in a three-column grid: `auto-fit` fills the row instead of leaving an orphan."
      ),
    ],
  },
  {
    slug: "team-section",
    title: "A responsive team section",
    category: "layout",
    summary:
      "Wrapping member cards with square portraits, names as headings, and icon links that are actually labelled.",
    minutes: 9,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "build",
        "auto-fit cards, square portraits",
        css(`.team { display: grid; gap: 20px; margin: 0; padding: 0; list-style: none;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); }
.member { text-align: center; }
.member img { width: 100%; aspect-ratio: 1; object-fit: cover;
  border-radius: 14px; display: block; }
.member h3 { margin: 10px 0 2px; font-size: 1rem; }
.member p { margin: 0; font-size: 13px; color: #71717a; }
.member a { display: inline-flex; width: 44px; height: 44px;
  align-items: center; justify-content: center; }`)+
          "\n\nSquare crops keep a row of portraits even; mixed landscape photos in round frames is the usual \"team page looks broken\"."
      ),
      step(
        "check",
        "Check it",
        "- 11 members: the last row either fills or centres (`justify-content: center`) — not one card stretched across.\n- `alt=\"\"` when the name is right below, otherwise a real description.\n- Icon links get `aria-label` (\"Ana on GitHub\") and a 44 px target."
      ),
    ],
  },
];
