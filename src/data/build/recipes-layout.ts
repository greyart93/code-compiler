// /build — Layout & Responsive Design.
import type { BuildRecipe } from "@/data/build-recipes";
import { code, step } from "./shared";

const html = (source: string) => code("html", ...source.split("\n"));
const css = (source: string) => code("css", ...source.split("\n"));

export const LAYOUT_RECIPES: BuildRecipe[] = [
  {
    slug: "two-column-layout",
    title: "A two-column layout (sidebar + main)",
    category: "layout",
    summary:
      "Sidebar and content that never overflow, with the sidebar stacking above the main column on a phone.",
    minutes: 10,
    stack: ["CSS"],
    steps: [
      step(
        "grid",
        "Grid with a minmax main column",
        "`1fr` alone lets the main column shrink below its content and overflow. `minmax(0, 1fr)` is the fix.",
        css(`.shell {
  display: grid;
  grid-template-columns: 240px minmax(0, 1fr);
  gap: 32px;
  max-width: 1200px;
  margin-inline: auto;
  padding: 24px;
}

@media (max-width: 800px) {
  .shell { grid-template-columns: 1fr; }
  .sidebar { order: 2; }       /* content first on a phone */
}`)
      ),
      step(
        "sidebar",
        "Make the sidebar sticky, and stop it overflowing",
        "The sidebar is a normal block that sticks while the main column scrolls. Long nav lists scroll inside it, not with the page.",
        css(`.sidebar { align-self: start; position: sticky; top: 72px;
  max-height: calc(100dvh - 96px); overflow-y: auto; }

/* a sticky child needs no overflow:hidden ancestor */
.shell { overflow: visible; }`)+
          "\n\n**Check:** a long main column scrolls while the sidebar stays; short pages do not leave a gap. At 375 px the sidebar sits under the content and the page has one scrollbar."
      ),
    ],
  },
  {
    slug: "holy-grail",
    title: "The holy grail layout",
    category: "layout",
    summary:
      "Header, footer and three columns — the classic that used to need negative margins and now needs nine lines of grid.",
    minutes: 9,
    stack: ["CSS"],
    steps: [
      step(
        "areas",
        "Name the areas",
        "`grid-template-areas` is a picture of the layout. Re-declare it at a breakpoint and the page rearranges itself.",
        css(`.grail {
  display: grid;
  min-height: 100dvh;
  grid-template-columns: 200px minmax(0, 1fr) 200px;
  grid-template-rows: auto 1fr auto;
  grid-template-areas:
    "header header header"
    "left   main   right"
    "footer footer footer";
  gap: 16px;
}

.grail > header { grid-area: header; }
.grail > .left  { grid-area: left; }
.grail > main   { grid-area: main; }
.grail > .right { grid-area: right; }
.grail > footer { grid-area: footer; }`)
      ),
      step(
        "responsive",
        "Collapse in one place",
        "One media query replaces the whole picture; every child keeps its `grid-area`, so nothing else changes.",
        css(`@media (max-width: 900px) {
  .grail {
    grid-template-columns: minmax(0, 1fr);
    grid-template-rows: auto;
    grid-template-areas: "header" "main" "left" "right" "footer";
  }
}`)+
          "\n\n**Check:** `1fr` on the middle row is what pushes the footer down on short pages; remove it and the footer floats up mid-screen."
      ),
    ],
  },
  {
    slug: "responsive-gallery",
    title: "A responsive image gallery",
    category: "layout",
    summary:
      "Uniform thumbnails from mixed-size photos, lazy loading, and a lightbox-free click target that still works with a keyboard.",
    minutes: 11,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "grid",
        "Fixed-ratio cells",
        "`aspect-ratio` plus `object-fit: cover` makes every photo the same shape without distortion or a fixed pixel height.",
        css(`.gallery {
  display: grid;
  gap: 8px;
  grid-template-columns: repeat(auto-fit, minmax(160px, 1fr));
}

.gallery img {
  width: 100%;
  aspect-ratio: 4 / 3;
  object-fit: cover;
  border-radius: 10px;
  display: block;
}`)
      ),
      step(
        "markup",
        "Links, alt text and loading hints",
        "Every image is inside a link to the full size. The first row loads eagerly; everything below it is lazy.",
        html(`<a class="shot" href="/photos/one.jpg">
  <img src="/photos/one-thumb.jpg" alt="Sunset over the harbour"
       width="800" height="600" loading="lazy" decoding="async" />
</a>`)+
          "\n\n`width`/`height` keep the aspect ratio before the file arrives, so the grid does not jump. `loading=\"lazy\"` on the first image would delay the only thing the page is for."
      ),
      step(
        "check",
        "Check it",
        "- Add a portrait photo (600×1200): the cell stays 4:3 and the image is cropped, not squashed.\n- Throttle to Slow 3G: the grid holds its shape while images stream in.\n- Tab through: each photo is one link with a visible ring."
      ),
    ],
  },
  {
    slug: "sticky-sidebar",
    title: "A sticky sidebar",
    category: "layout",
    summary:
      "The three reasons `position: sticky` silently does nothing, and the layout that keeps a long menu usable.",
    minutes: 9,
    stack: ["CSS"],
    steps: [
      step(
        "sticky",
        "The rule and its two requirements",
        "Sticky needs an offset (`top`), and it needs a scrolling ancestor that is not the element itself.",
        css(`.sidebar {
  position: sticky;
  top: 24px;            /* required, or it never sticks */
  align-self: start;    /* in a grid/flex parent, without this the item is stretched */
  max-height: calc(100dvh - 48px);
  overflow-y: auto;
}`)
      ),
      step(
        "gotcha",
        "The overflow trap",
        "Any ancestor with `overflow: hidden`, `auto` or `scroll` becomes the sticky container. If that ancestor is as tall as the element, there is nothing to stick within and the effect vanishes.",
        css(`/* breaks sticky: the scroll container is the wrapper itself */
.wrapper { overflow: hidden; }

/* fix: clip only what needs clipping */
.wrapper { overflow: clip; }        /* OR remove it and clip the child */
.card-media { overflow: hidden; }   /* clip the image, not the layout */`)+
          "\n\n**Check:** scroll a 3000 px article: the sidebar pins 24 px below the top, stops at the end of its column, and disappears on a phone (`position: static` under the breakpoint)."
      ),
    ],
  },
  {
    slug: "hamburger-menu",
    title: "A responsive hamburger menu",
    category: "layout",
    summary:
      "A designed menu button (three lines that become an X), a panel that animates, and the four ways it must close.",
    minutes: 14,
    stack: ["HTML", "CSS", "JavaScript"],
    steps: [
      step(
        "button",
        "A button that looks like a button",
        "Use spans for the bars inside a real `<button>` with a label. The bars rotate into an X with two transforms.",
        html(`<button class="menu-btn" aria-expanded="false" aria-controls="menu-panel">
  <span class="bars" aria-hidden="true"><i></i><i></i><i></i></span>
  <span class="sr-only">Menu</span>
</button>`) +
          "\n" +
          css(`.menu-btn { display: inline-grid; place-items: center; width: 44px; height: 44px;
  background: none; border: 0; cursor: pointer; }
.bars { display: grid; gap: 5px; width: 22px; }
.bars i { display: block; height: 2px; background: currentColor; border-radius: 2px;
  transition: transform 200ms ease, opacity 150ms ease; }

[aria-expanded="true"] .bars i:nth-child(1) { transform: translateY(7px) rotate(45deg); }
[aria-expanded="true"] .bars i:nth-child(2) { opacity: 0; }
[aria-expanded="true"] .bars i:nth-child(3) { transform: translateY(-7px) rotate(-45deg); }`)
      ),
      step(
        "panel",
        "The panel, and closing it everywhere",
        "A slide-down panel is cheap; the accessibility work is closing it on Escape, on a link, on a click outside, and on resize.",
        code("js",
          "const btn = document.querySelector('.menu-btn');",
          "const panel = document.getElementById('menu-panel');",
          "",
          "const setOpen = (open) => {",
          "  btn.setAttribute('aria-expanded', String(open));",
          "  panel.hidden = !open;",
          "};",
          "",
          "btn.addEventListener('click', () => setOpen(btn.getAttribute('aria-expanded') !== 'true'));",
          "panel.addEventListener('click', (e) => { if (e.target.closest('a')) setOpen(false); });",
          "document.addEventListener('keydown', (e) => { if (e.key === 'Escape') setOpen(false); });",
          "document.addEventListener('pointerdown', (e) => {",
          "  if (!panel.contains(e.target) && !btn.contains(e.target)) setOpen(false);",
          "});")+
          "\n\n**Check:** 44×44 px target on a phone, the icon becomes an X, and the panel is under the header rather than pushing it."
      ),
    ],
  },
  {
    slug: "dashboard-grid",
    title: "A dashboard layout with CSS Grid",
    category: "layout",
    summary:
      "A stats row, a wide chart, a side card and a table — placed by line numbers so a new card does not reflow the page.",
    minutes: 13,
    stack: ["CSS"],
    steps: [
      step(
        "columns",
        "Twelve columns, explicit spans",
        "A 12-column grid is the familiar mental model: each card says how many columns it occupies, and the browser places the rest.",
        css(`.dash {
  display: grid;
  gap: 16px;
  grid-template-columns: repeat(12, minmax(0, 1fr));
}

.kpi   { grid-column: span 3; }   /* four per row */
.chart { grid-column: span 8; }
.side  { grid-column: span 4; }
.table { grid-column: 1 / -1; }

@media (max-width: 900px) {
  .kpi { grid-column: span 6; }   /* two per row */
  .chart, .side { grid-column: 1 / -1; }
}`)
      ),
      step(
        "polish",
        "Make the cards align",
        "Dashboard cards usually disagree about padding and height; a shared class plus `min-height` stops the ragged look.",
        css(`.panel {
  background: #fff;
  border: 1px solid #e4e4e7;
  border-radius: 14px;
  padding: 16px;
  min-height: 140px;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.panel > .grow { flex: 1; }`)+
          "\n\n**Check:** add a fifth KPI — it wraps to the next row without shrinking the chart; at 375 px everything is one column and the table scrolls inside its card, not the page."
      ),
    ],
  },
  {
    slug: "flex-alignment",
    title: "Align a row with Flexbox",
    category: "layout",
    summary:
      "The four properties people mix up — justify-content, align-items, align-content, gap — each demonstrated on one axis.",
    minutes: 9,
    stack: ["CSS"],
    steps: [
      step(
        "axes",
        "Main vs cross",
        "`justify-content` works along the main axis; `align-items` across it. Change `flex-direction` and both swap meaning.",
        css(`.row   { display: flex; flex-direction: row;    gap: 12px;
         justify-content: space-between; align-items: center; }
.column{ display: flex; flex-direction: column; gap: 12px;
         align-items: flex-start; }`)
      ),
      step(
        "tricks",
        "Four things worth memorising",
        "- `margin-left: auto` on one child pushes it (and everything after) to the end.\n- `align-self` overrides `align-items` for one item.\n- `flex-wrap: wrap` plus `gap` is a one-dimensional alternative to grid, but rows will not align.\n- `flex: 1` on all children gives equal widths; `flex: auto` respects content width first.",
        css(`.toolbar { display: flex; align-items: center; gap: 8px; }
.toolbar .spacer { margin-left: auto; }

.tags { display: flex; flex-wrap: wrap; gap: 6px; }`)+
          "\n\n**Check:** make one label very long — with `flex: 1` the row stays even; with `flex: auto` it takes more space. Neither may overflow: add `min-width: 0`."
      ),
    ],
  },
  {
    slug: "fullscreen-section",
    title: "A full-screen landing section",
    category: "layout",
    summary:
      "100% viewport height without the mobile jump, content that fits on a laptop, and a scroll cue that is not a lie.",
    minutes: 8,
    stack: ["CSS"],
    steps: [
      step(
        "height",
        "Use dvh/svh, not vh",
        "`100vh` is taller than the visible area when a phone's URL bar is showing. `100svh` fits the *small* viewport; `100dvh` follows the bar as it moves.",
        css(`.hero {
  min-height: 100svh;          /* short viewport: never taller than the screen */
  display: grid;
  place-items: center;
  padding: 96px 24px 64px;     /* room for a fixed header */
  text-align: center;
}

@supports (height: 100dvh) {
  .hero { min-height: 100dvh; }
}`)
      ),
      step(
        "content",
        "Do not let it overflow",
        "A 100 vh section with a 900 px headline is a broken page on a 667 px phone. Clamp the type and allow the section to grow.",
        css(`.hero h1 { font-size: clamp(2rem, 6vw + 1rem, 4rem); line-height: 1.05; }
.hero { align-content: center; }`)+
          "\n\n**Check:** open it on a short window (800×600): the CTA is still visible, or the section scrolls — it must not clip. Then check the URL bar on a real phone: no jump as it hides."
      ),
    ],
  },
  {
    slug: "responsive-table",
    title: "A responsive table (stacks on mobile)",
    category: "layout",
    summary:
      "Keep the semantic table on desktop, turn each row into a labelled card on a phone — without duplicating the markup.",
    minutes: 14,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "markup",
        "Put the labels in the markup once",
        "The trick is `data-label` on each cell: the same text a header shows, available to the stacked layout instead of a second copy of the table.",
        html(`<table class="data">
  <caption>Plans</caption>
  <thead>
    <tr><th scope="col">Plan</th><th scope="col">Storage</th><th scope="col">Price</th></tr>
  </thead>
  <tbody>
    <tr>
      <th scope="row">Free</th>
      <td data-label="Storage">1 GB</td>
      <td data-label="Price">$0</td>
    </tr>
    <tr>
      <th scope="row">Pro</th>
      <td data-label="Storage">100 GB</td>
      <td data-label="Price">$12</td>
    </tr>
  </tbody>
</table>`)
      ),
      step(
        "stack",
        "One media query, cells become blocks",
        "Hide the header row, make every element block, and prefix each cell with its label.",
        css(`@media (max-width: 640px) {
  .data thead { display: none; }
  .data, .data tbody, .data tr, .data th, .data td { display: block; width: 100%; }

  .data tr { border: 1px solid #e4e4e7; border-radius: 12px; padding: 12px; margin-bottom: 12px; }
  .data th[scope="row"] { font-size: 1rem; margin-bottom: 6px; }

  .data td { padding: 4px 0; }
  .data td::before {
    content: attr(data-label) ": ";
    font-weight: 600;
    color: #52525b;
  }
}`)+
          "\n\n**Check:** screen readers still read it as a table because the DOM is untouched; visually at 375 px each row is a labelled card."
      ),
    ],
  },
  {
    slug: "masonry-layout",
    title: "A masonry-style layout",
    category: "layout",
    summary:
      "Columns of unequal height without a JavaScript library — its two CSS options, and the one real trade-off each makes.",
    minutes: 12,
    stack: ["CSS"],
    steps: [
      step(
        "columns",
        "CSS multi-column: one line, order flows down",
        "`columns` packs items into vertical columns. Perfect for text-ish cards; wrong when reading order matters, because items fill column by column.",
        css(`.masonry {
  columns: 3 260px;
  column-gap: 16px;
}
.masonry > * {
  break-inside: avoid;
  margin-bottom: 16px;
  display: block;
}`)
      ),
      step(
        "grid",
        "Grid rows with a span, when order matters",
        "Grid cannot measure content, so the pragmatic version uses a dense auto-placement grid and accepts aligned-ish rows.",
        css(`.masonry-grid {
  display: grid;
  gap: 16px;
  grid-template-columns: repeat(auto-fill, minmax(240px, 1fr));
  grid-auto-rows: 8px;            /* the unit both cards span */
  align-items: start;
}
.masonry-grid > :nth-child(3n)   { grid-row: span 40; }
.masonry-grid > :nth-child(3n+1) { grid-row: span 32; }
.masonry-grid > :nth-child(3n+2) { grid-row: span 36; }`)+
          "\n\n**Check:** with 12 items and images of different ratios, columns balance and no card is split across two columns (`break-inside: avoid`)."
      ),
    ],
  },
];
