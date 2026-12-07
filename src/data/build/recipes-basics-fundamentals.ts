// /build — HTML & CSS Basics, part three: the fundamentals that are easy to
// get almost right (tooltips, truncation, print, RTL, images) but that fall
// apart on a second look.
import type { BuildRecipe } from "@/data/build-recipes";
import { code, step } from "./shared";

const html = (source: string) => code("html", ...source.split("\n"));
const css = (source: string) => code("css", ...source.split("\n"));
const js = (source: string) => code("javascript", ...source.split("\n"));

export const BASICS_FUNDAMENTALS_RECIPES: BuildRecipe[] = [
  {
    slug: "css-tooltip-only",
    title: "A CSS-only tooltip on hover",
    category: "basics",
    summary:
      "One attribute, two pseudo-elements, no JavaScript — plus the part most versions skip: what a screen reader hears, and what happens at the edge of the screen.",
    minutes: 9,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "build",
        "The text lives in an attribute",
        html(`<button type="button" class="tip" data-tip="Copies a shareable link">Share</button>`) +
          "\n" +
          css(`.tip { position: relative; }

.tip::after {
  content: attr(data-tip);
  position: absolute;
  bottom: calc(100% + 8px);
  left: 50%;
  translate: -50% 0;
  width: max-content;
  max-width: 220px;
  padding: 6px 9px;
  border-radius: 6px;
  background: #18181b;
  color: #fafafa;
  font-size: 12px;
  line-height: 1.35;
  text-align: center;
  opacity: 0;
  visibility: hidden;
  transition: opacity 120ms ease, visibility 120ms;
}

.tip::before {
  content: "";
  position: absolute;
  bottom: calc(100% + 3px);
  left: 50%;
  translate: -50% 0;
  border: 5px solid transparent;
  border-top-color: #18181b;
  opacity: 0;
  transition: opacity 120ms ease;
}

.tip:hover::after,
.tip:focus-visible::after,
.tip:hover::before,
.tip:focus-visible::before { opacity: 1; visibility: visible; }

@media (prefers-reduced-motion: reduce) {
  .tip::after, .tip::before { transition: none; }
}`) +
          "\n\n`attr()` means one rule serves every tooltip on the page: the text sits next to the element it describes. `width: max-content` with `max-width` stops a long hint from wrapping into a one-word-per-line column, and `visibility` keeps the transition working while the panel is un-hittable."
      ),
      step(
        "check",
        "Check the two things CSS cannot do",
        "- **Hover, then Tab.** `:focus-visible` shows it for keyboard users; `:hover` alone leaves half your users with an invisible hint.\n- **A hint at the right edge.** The tooltip is centred on its button and does not know about the viewport, so it clips. Add a modifier that pins it (`.tip--end::after { left: auto; right: 0; translate: 0; }`) and use it deliberately.\n- **Screen readers.** Pseudo-element content is not reliably announced. If the hint is the only place a piece of information exists, also put it in the markup: `<span id=\"share-help\" class=\"sr-only\">Copies a shareable link</span>` and `aria-describedby=\"share-help\"` on the button.\n- **Touch.** There is no hover on a phone; a hint that must be seen needs a tap affordance, not this recipe.\n\n**Done when:** the tooltip appears on hover and on keyboard focus, never covers the button, and has a plan for narrow screens."
      ),
    ],
  },
  {
    slug: "fluid-typography",
    title: "Fluid typography with clamp()",
    category: "basics",
    summary:
      "One font size that grows with the viewport, stops at both ends, and still respects the reader's zoom — with the maths that makes it predictable.",
    minutes: 10,
    stack: ["CSS"],
    steps: [
      step(
        "build",
        "Three values per step: min, preferred, max",
        css(`:root {
  /* clamp(min, preferred, max) — each step has a floor and a ceiling */
  --step-0: clamp(1rem, 0.95rem + 0.25vw, 1.125rem);   /* body */
  --step-1: clamp(1.25rem, 1.15rem + 0.5vw, 1.5rem);   /* h3 */
  --step-2: clamp(1.5rem, 1.3rem + 1vw, 2rem);         /* h2 */
  --step-3: clamp(2rem, 1.6rem + 2vw, 3rem);           /* h1 */
}

body { font-size: var(--step-0); line-height: 1.6; }
h1 { font-size: var(--step-3); line-height: 1.1; text-wrap: balance; }
h2 { font-size: var(--step-2); line-height: 1.2; }
h3 { font-size: var(--step-1); line-height: 1.3; }`) +
          "\n\nThe middle value does the growing: `1.3rem + 1vw` is a fixed base plus a slice of the viewport, so at 1200 px the heading sits around 34 px and stops climbing at the 2rem ceiling. `rem` in the min and max means a reader who sets a larger default font still gets a larger page — a `px`-only scale would ignore that."
      ),
      step(
        "check",
        "Check it",
        "- Resize 320 px → 1600 px: the h1 shrinks and grows but never below 32 px or above 48 px.\n- Zoom the browser to 200%: text still scales, because the clamp bounds are in `rem`, not `vw`.\n- Never use `font-size: 4vw` on its own — at 320 px it is 12.8 px, which is unreadable, and it ignores the reader's font size.\n- Line height stays unitless (`1.6`, not `16px`) so it follows the font size.\n- `text-wrap: balance` improves headline line breaks; browsers without it just wrap normally, so nothing breaks.\n\n**Done when:** no font size in the file is a bare pixel value and every heading looks the same relative size at 360 px and at 1440 px."
      ),
    ],
  },
  {
    slug: "text-truncation",
    title: "Truncate text with an ellipsis",
    category: "basics",
    summary:
      "One line or several, with the two layout traps that silently disable truncation: a flex child that will not shrink, and a grid column that grows to fit.",
    minutes: 8,
    stack: ["CSS"],
    steps: [
      step(
        "build",
        "Two different problems, two different rules",
        css(`/* one line: clipped with an ellipsis */
.one-line {
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

/* several lines: clamp the box, not the string */
.two-lines {
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  overflow: hidden;
}

/* the fix when truncation "does nothing" inside a flex row */
.row { display: flex; gap: 12px; }
.row > .title { min-width: 0; }        /* flex items refuse to shrink by default */

/* and inside a grid column */
.columns { display: grid; grid-template-columns: minmax(0, 1fr) auto; }`) +
          "\n\n`text-overflow` needs all three of `overflow: hidden`, `white-space: nowrap` and a box genuinely narrower than the text. If the parent lets the box grow, there is nothing to truncate — which is why `min-width: 0` and `minmax(0, 1fr)` appear in so many fixes."
      ),
      step(
        "check",
        "Check it",
        "- Paste a 200-character unbroken URL: it clips with an ellipsis instead of pushing the row wider or causing a horizontal scrollbar.\n- The full value is still available — put it in `title` for a mouse user, and if the text is essential, link to a detail view instead of hiding it.\n- Do not clamp inside a `<button>` label; the accessible name is the full string, so a screen reader hears what the screen hides — acceptable, but confusing if the visible part is the point.\n- `-webkit-line-clamp` is the vendor-prefixed spelling every browser still needs; keep `line-clamp` next to it.\n\n**Done when:** a long title in a narrow card truncates, and the same markup works when the card is a flex child."
      ),
    ],
  },
  {
    slug: "avatar-group",
    title: "An avatar group with overflow",
    category: "basics",
    summary:
      "Overlapping faces with a cutout ring and a honest \"+7\" — a list, not a pile of divs, so the count and the names survive a screen reader.",
    minutes: 8,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "build",
        "A list with negative margin and a border",
        html(`<ul class="avatars" aria-label="Collaborators">
  <li><img src="/u/ana.jpg" alt="Ana Ruiz" width="32" height="32" /></li>
  <li><img src="/u/ben.jpg" alt="Ben Okafor" width="32" height="32" /></li>
  <li><img src="/u/cy.jpg" alt="Cy Lin" width="32" height="32" /></li>
  <li class="avatars-more">+7</li>
</ul>`) +
          "\n" +
          css(`.avatars {
  display: flex;
  margin: 0;
  padding: 0;
  list-style: none;
}

.avatars li + li { margin-left: -8px; }

.avatars img,
.avatars-more {
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  border-radius: 50%;
  border: 2px solid #fff;          /* the cutout between faces */
  background: #e4e4e7;
  color: #3f3f46;
  font-size: 11px;
  font-weight: 600;
  object-fit: cover;
  box-sizing: content-box;         /* so the ring does not shrink the face */
}

.avatars-more { background: #f4f4f5; }`) +
          "\n\nThe overlap is one negative margin; the ring is the avatar's own border in the page background colour. No wrapper, no absolutely positioned clones."
      ),
      step(
        "check",
        "Check it",
        "- The `+7` is text, not an image, so it is read and translated. Its `aria-label` (or the list's) should state the total: \"Collaborators, 10 people\".\n- Alt text is each person's name — an avatar is meaningful here, unlike in a testimonial where the caption already names them.\n- Hover a face: if you raise it (`li:hover { position: relative; z-index: 1; }`), the ring stays clean; without that the next avatar covers it.\n- At 200% zoom the row still fits, or wraps with `flex-wrap: wrap` and `margin-left: 0` per line.\n\n**Done when:** the stack overlaps evenly, the ring separates every face, and the count matches the people not shown."
      ),
    ],
  },
  {
    slug: "callout-box",
    title: "A callout / alert box",
    category: "basics",
    summary:
      "Info, success, warning, error — one component, one variable, plus the semantics that decide whether it interrupts a screen reader or waits.",
    minutes: 8,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "build",
        "One accent variable, four variants",
        html(`<div class="callout callout--warn" role="note">
  <span class="callout-icon" aria-hidden="true">!</span>
  <p><strong>Heads up.</strong> Your trial ends in 2 days.</p>
</div>`) +
          "\n" +
          css(`.callout {
  --accent: #2563eb;
  --tint: #eff6ff;
  display: flex;
  gap: 10px;
  padding: 12px 14px;
  border: 1px solid color-mix(in srgb, var(--accent) 30%, transparent);
  border-left: 3px solid var(--accent);
  border-radius: 8px;
  background: var(--tint);
  font-size: 14px;
}

.callout p { margin: 0; }
.callout a { color: inherit; font-weight: 600; }

.callout-icon {
  flex: none;
  display: grid;
  place-items: center;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: var(--accent);
  color: #fff;
  font-size: 11px;
  font-weight: 700;
}

.callout--success { --accent: #15803d; --tint: #f0fdf4; }
.callout--warn { --accent: #b45309; --tint: #fffbeb; }
.callout--error { --accent: #b91c1c; --tint: #fef2f2; }`) +
          "\n\nA single `--accent` recolours the border, the icon and (through `color-mix`) the border's tint, so a new variant is one line."
      ),
      step(
        "check",
        "Check it",
        "- **Tone is not colour alone.** The icon and the words carry it; a colour-blind reader and a forced-colours user still get the meaning.\n- **`role` matters.** Use `role=\"note\"` (or plain markup) for static guidance. Use `role=\"alert\"` only for an error that appears *after* the page loaded — it interrupts whatever the screen reader was reading, which is right once and infuriating when repeated.\n- Long copy wraps: the icon has `flex: none`, so it stays square while the text grows tall.\n- A link inside keeps the accent colour and underlines on hover (`text-decoration-thickness: 1px`).\n\n**Done when:** all four variants look like one family, and the warning is still obvious in Windows High Contrast mode."
      ),
    ],
  },
  {
    slug: "stat-cards",
    title: "A row of stat cards",
    category: "basics",
    summary:
      "Label, big number, delta — marked up as a description list so the relationship survives, with tabular figures so updates do not jitter.",
    minutes: 9,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "build",
        "A description list, auto-fit columns",
        html(`<dl class="stats">
  <div class="stat">
    <dt>Active users</dt>
    <dd>12,480 <span class="delta delta--up">+8.2%</span></dd>
  </div>
  <div class="stat">
    <dt>Error rate</dt>
    <dd>0.4% <span class="delta delta--down">-1.1%</span></dd>
  </div>
  <div class="stat">
    <dt>Median load</dt>
    <dd>184 ms</dd>
  </div>
</dl>`) +
          "\n" +
          css(`.stats {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 16px;
  margin: 0;
}

.stat {
  padding: 16px 18px;
  border: 1px solid #e4e4e7;
  border-radius: 12px;
  background: #fff;
}

.stat dt {
  font-size: 12px;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  color: #71717a;
}

.stat dd {
  margin: 6px 0 0;
  font-size: 28px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;   /* digits share one width */
  line-height: 1.2;
}

.delta { font-size: 12px; font-weight: 600; white-space: nowrap; }
.delta--up { color: #15803d; }
.delta--down { color: #b91c1c; }`) +
          "\n\n`<dl>` with one `div` per pair is valid HTML and gives assistive tech the label/value link; a stack of `div`s does not. `tabular-nums` is what stops the number twitching when a live figure changes from 1,111 to 9,999."
      ),
      step(
        "check",
        "Check it",
        "- 320 px wide: one card per row, and the number does not overflow — test with `12,480,912` before shipping.\n- A delta is a number *and* a direction (`+8.2%`), not an arrow and a colour: up is good for users and bad for errors, so the words have to say which.\n- The delta is not a link; if it goes somewhere, make it one with an `aria-label` that names the comparison (\"8.2% more active users than last week\").\n- Update the number in place (a test with `textContent`) and watch that the card does not change width.\n\n**Done when:** the row fills the width at any size, the labels line up, and no card is taller than its neighbours."
      ),
    ],
  },
  {
    slug: "print-styles",
    title: "A print stylesheet",
    category: "basics",
    summary:
      "Hide the chrome, print the links, stop figures splitting across pages — the ten rules that make Ctrl+P produce something worth handing over.",
    minutes: 11,
    stack: ["CSS", "HTML"],
    steps: [
      step(
        "build",
        "One media query, a handful of decisions",
        css(`@media print {
  /* 1. Chrome that only works with a mouse */
  .site-nav, .site-footer, .no-print, video, iframe, form { display: none; }

  /* 2. Ink, not brand */
  body { background: #fff; color: #000; font-size: 11pt; line-height: 1.45; }
  a { color: #000; text-decoration: underline; }

  /* 3. A printed link cannot be clicked — print the address */
  a[href^="http"]::after {
    content: " (" attr(href) ")";
    font-size: 9pt;
    word-break: break-all;
  }

  /* 4. Keep blocks whole, keep headings with their text */
  h1, h2, h3 { break-after: avoid; }
  figure, table, blockquote, .card { break-inside: avoid; }
  thead { display: table-header-group; }   /* repeat headers on every page */

  @page { margin: 18mm; }
}`) +
          "\n\n`break-inside: avoid` is the rule people notice: a screenshot or a short table split across a page fold looks broken. `display: table-header-group` on `<thead>` is what makes a long table repeat its header on page two."
      ),
      step(
        "check",
        "Check it",
        "- Ctrl+P and look at the preview, not the page: no navigation, no footer, no cookie banner, black text on white.\n- Print a page with three external links — each one shows its URL in brackets, and none of them overflow the margin.\n- Print a long table: the header repeats at the top of each page.\n- A dark theme must not print a black page. Under `@media print`, reset your surface and ink variables to white and black rather than hiding the theme.\n- Keep colour only when it carries meaning (a chart legend): `print-color-adjust: exact` on that element, and nothing else.\n- Do not print the `sr-only` utility's text: it is already visually hidden, but `display: none` in print is clearer than relying on the clip.\n\n**Done when:** the printed page reads as an article, and the screen version is unchanged."
      ),
    ],
  },
  {
    slug: "logical-properties",
    title: "Logical properties for RTL and vertical text",
    category: "basics",
    summary:
      "Write `margin-inline-start` instead of `margin-left` once and the same stylesheet works for Arabic, Hebrew and vertical writing modes.",
    minutes: 9,
    stack: ["CSS"],
    steps: [
      step(
        "build",
        "Swap the physical side for the logical one",
        css(`/* before: hard-coded to left-to-right */
.card {
  margin-left: 16px;
  padding-right: 12px;
  border-left: 3px solid #2563eb;
  text-align: left;
}

/* after: the same design, mirrored automatically */
.card {
  margin-inline-start: 16px;
  padding-inline-end: 12px;
  border-inline-start: 3px solid #2563eb;
  text-align: start;
  max-inline-size: 60ch;
}

/* a few more, with the physical version they replace */
.badge { inset-inline: 0; }              /* left: 0; right: 0; */
.box   { margin-block: 12px; }           /* margin-top/bottom */
.panel { inline-size: 320px; }           /* width */
.fill  { min-block-size: 100%; }         /* min-height */`) +
          "\n\nOne declaration serves both directions: with `<html dir=\"rtl\">` the start side becomes the right, the border flips and the text aligns right. Physical properties stay necessary only where the direction genuinely should not flip — a `<` icon, a transform, a background position."
      ),
      step(
        "check",
        "Check it",
        "- Add `dir=\"rtl\"` to `<html>`: the card's spacing and border move to the other side and nothing overlaps.\n- Icons that imply a direction (arrows, chevrons) need a rule of their own: `[dir=\"rtl\"] .chevron { transform: scaleX(-1); }`.\n- `text-align: start` replaces both `left` and `right`; keep `center` where you mean centred.\n- `max-inline-size` on prose holds the measure in either direction; `max-width` would too, but the pair reads consistently.\n- Do not mix: one `margin-left` left in an RTL layout is a gap on the wrong side.\n\n**Done when:** flipping `dir` mirrors the layout and leaves no stray physical margins behind."
      ),
    ],
  },
  {
    slug: "announcement-bar",
    title: "A dismissible announcement bar",
    category: "basics",
    summary:
      "A promo strip that stays dismissed, cannot hide itself from someone who cleared storage by accident forever, and does not cover the sticky header.",
    minutes: 9,
    stack: ["HTML", "CSS", "JavaScript"],
    steps: [
      step(
        "build",
        "Normal flow, a real close button, a versioned key",
        html(`<aside class="promo" id="promo" aria-label="Announcement">
  <p>New: the CSS layout track is out. <a href="/learn/css">Take a look</a></p>
  <button type="button" class="promo-close" aria-label="Dismiss announcement">&times;</button>
</aside>`) +
          "\n" +
          css(`.promo {
  display: flex;
  align-items: center;
  justify-content: center;
  gap: 16px;
  padding: 10px 40px 10px 16px;
  position: relative;
  background: #18181b;
  color: #fafafa;
  font-size: 13px;
}

.promo p { margin: 0; }
.promo a { color: inherit; }

.promo-close {
  position: absolute;
  inset-block-start: 50%;
  inset-inline-end: 12px;
  translate: 0 -50%;
  width: 28px;
  height: 28px;
  display: grid;
  place-items: center;
  border: 0;
  border-radius: 6px;
  background: transparent;
  color: inherit;
  font-size: 18px;
  line-height: 1;
  cursor: pointer;
}

.promo-close:hover { background: rgb(255 255 255 / 0.12); }
.promo-close:focus-visible { outline: 2px solid currentColor; outline-offset: 2px; }`) +
          "\n" +
          js(`const promo = document.getElementById('promo');
const KEY = 'promo-dismissed-v3';   // bump the version for the next promo

if (localStorage.getItem(KEY)) promo.hidden = true;

promo.querySelector('.promo-close').addEventListener('click', () => {
  promo.hidden = true;
  localStorage.setItem(KEY, '1');
});`) +
          "\n\nThe bar sits in normal flow, above the header, so it pushes content down instead of covering it. The versioned key is the detail that stops one dismissal from hiding every future announcement."
      ),
      step(
        "check",
        "Check it",
        "- Dismiss it, reload: gone. Clear the key, reload: back.\n- `&times;` is a real button with an `aria-label`, reachable with Tab and Enter, and its target is at least 28 px.\n- The bar is short and its link has an obvious destination; a promo that cannot be dismissed is a dark pattern, and one that occupies half the viewport on a phone is a bug.\n- If the header is `position: sticky; top: 0`, the bar scrolls away and the header then sticks to the top — check the two together, since a bar left in flow above a sticky header is where the overlap appears.\n- With JavaScript disabled the bar shows and cannot be closed: acceptable for a link, not for an alert.\n\n**Done when:** the bar appears once, dismisses for good, and never covers the page behind it."
      ),
    ],
  },
  {
    slug: "empty-state",
    title: "An empty state",
    category: "basics",
    summary:
      "\"Nothing here yet\" is a design, not a missing feature: say what would be here, why it is not, and the one thing to do next.",
    minutes: 8,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "build",
        "Centred, short, one action",
        html(`<section class="empty">
  <svg viewBox="0 0 24 24" width="36" height="36" aria-hidden="true" fill="none"
       stroke="currentColor" stroke-width="1.5">
    <path d="M3 7h18v12H3z" /><path d="M3 7l9 6 9-6" />
  </svg>
  <h2>No projects yet</h2>
  <p>Projects you create are listed here, newest first.</p>
  <a class="empty-action" href="/projects/new">Create a project</a>
</section>`) +
          "\n" +
          css(`.empty {
  display: grid;
  justify-items: center;
  gap: 10px;
  max-width: 380px;
  margin: 48px auto;
  padding: 28px 20px;
  border: 1px dashed #d4d4d8;
  border-radius: 14px;
  text-align: center;
  color: #52525b;
}

.empty h2 { margin: 0; font-size: 16px; color: #18181b; }
.empty p { margin: 0; font-size: 14px; line-height: 1.5; }

.empty-action {
  margin-top: 4px;
  padding: 8px 16px;
  border-radius: 8px;
  background: #18181b;
  color: #fff;
  font-size: 14px;
  font-weight: 600;
  text-decoration: none;
}

.empty-action:hover { background: #27272a; }
.empty-action:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }`) +
          "\n\nA dashed border and a muted illustration say \"placeholder\" without pretending something failed. The heading names the state, the sentence explains it and the button is the way out."
      ),
      step(
        "check",
        "Check it",
        "- **Three different empty states**, not one: first run (\"No projects yet\" + Create), a filter that matched nothing (\"No matches for *alpha*\" + Clear filters), and an error (\"Could not load projects\" + Try again). Same component, different copy and action.\n- **Never show it while loading.** An empty state that flashes before the data arrives teaches users the page is broken; render a skeleton until the request settles.\n- **Do not put the only navigation inside it.** If the user dismisses or scrolls past, the page still needs a header and a way back.\n- **In a live region** when it replaces a list after a filter: `<p role=\"status\">No matches for alpha</p>` is announced; a silently emptied list is not.\n\n**Done when:** a new account, an impossible filter and a failed request each show a sentence that names the situation and one working action."
      ),
    ],
  },
  {
    slug: "responsive-images",
    title: "Responsive images with srcset",
    category: "basics",
    summary:
      "Serve a phone a phone-sized file: `srcset` with `w` descriptors, a `sizes` list that matches your layout, and the width/height attributes that stop the page jumping.",
    minutes: 12,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "build",
        "Candidates, a layout hint, and real dimensions",
        html(`<img
  src="/photos/room-800.jpg"
  srcset="
    /photos/room-400.jpg   400w,
    /photos/room-800.jpg   800w,
    /photos/room-1600.jpg 1600w"
  sizes="(min-width: 900px) 50vw, 100vw"
  width="1600"
  height="1000"
  alt="A quiet reading room with tall windows"
  loading="lazy"
  decoding="async"
/>`) +
          "\n" +
          css(`img {
  display: block;
  max-width: 100%;
  height: auto;   /* height attribute + this = the aspect ratio, no layout shift */
}`) +
          "\n\nWith `w` descriptors the browser divides each file's real width by the slot width from `sizes`, multiplies by the device pixel ratio, and downloads the smallest candidate that is sharp enough. `src` is the fallback for browsers that ignore `srcset` — it should be the same image, not a different one."
      ),
      step(
        "check",
        "Check it",
        "- In the Network panel at 375 px wide: a 400w or 800w file, never the 1600w one. At 1440 px, the 1600w.\n- Simulate a 2× screen (device toolbar): the browser picks the next size up, because 50vw at 2× needs twice the pixels.\n- `sizes` must describe your CSS, not your hopes: `(min-width: 900px) 50vw` is only right if the image really takes half the width above 900 px. A wrong `sizes` is the most common cause of oversized downloads.\n- No layout shift while the image loads: `width`/`height` attributes plus `height: auto`.\n- Newer formats without changing the markup elsewhere: wrap the `<img>` in `<picture>` with `<source type=\"image/avif\" srcset=\"…\">` and keep the same `<img>` as the last child.\n- `loading=\"lazy\"` below the fold only — the hero image should load immediately.\n\n**Done when:** a phone downloads a small file, a retina desktop a big one, and nothing on the page moves while they arrive."
      ),
    ],
  },
  {
    slug: "code-block",
    title: "Style a code block",
    category: "basics",
    summary:
      "`<pre><code>` with a filename, a horizontal scroll that stays inside the block, and a monospace stack that does not look like 2009.",
    minutes: 9,
    stack: ["HTML", "CSS"],
    steps: [
      step(
        "build",
        "Figure, caption, pre, code",
        html(`<figure class="code">
  <figcaption>app.css</figcaption>
  <pre><code>.card {
  display: grid;
  gap: 12px;
}</code></pre>
</figure>`) +
          "\n" +
          css(`.code {
  margin: 0;
  border: 1px solid #27272a;
  border-radius: 10px;
  background: #18181b;
  color: #e4e4e7;
  overflow: hidden;
  color-scheme: dark;          /* dark scrollbar and selection inside */
}

.code figcaption {
  padding: 8px 14px;
  border-bottom: 1px solid #27272a;
  font: 12px/1.4 ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  color: #a1a1aa;
}

.code pre {
  margin: 0;
  padding: 14px 16px;
  overflow-x: auto;            /* the scroll lives here, not on the page */
}

.code code {
  font-family: ui-monospace, SFMono-Regular, Menlo, Consolas, monospace;
  font-size: 13px;
  line-height: 1.6;
  tab-size: 2;
  white-space: pre;            /* preserve indentation, let pre scroll */
}

@media (prefers-reduced-motion: no-preference) {
  .code { scroll-behavior: smooth; }
}`) +
          "\n\n`<pre>` keeps the whitespace and `<code>` says \"this is code\" — together they survive copy/paste with indentation intact and tell a screen reader what it is reading. The scroll goes on the `<pre>` so a long line never widens the page."
      ),
      step(
        "check",
        "Check it",
        "- Paste a 120-character line: it scrolls inside the block and the page itself does not gain a horizontal scrollbar.\n- Select the text and copy it: indentation and line breaks are preserved; no line-number gutters or copy buttons end up in the selection.\n- At 320 px the block keeps its padding and the scrollbar is visible enough to notice (a trackpad user with overlay scrollbars needs a fade or an explicit \"scroll\" hint).\n- `tab-size: 2` matches the file's real indentation; without it, a tab-indented sample renders eight columns wide.\n- Contrast: `#e4e4e7` on `#18181b` is far above 4.5:1 — syntax colours are the usual place where this fails.\n\n**Done when:** long lines scroll in place, copied code keeps its shape, and the block reads well on a phone."
      ),
    ],
  },
];
