// /build — CSS-Only Challenges: interactive UI with no JavaScript at all.
import type { BuildRecipe } from "@/data/build-recipes";
import { code, step } from "./shared";

const html = (source: string) => code("html", ...source.split("\n"));
const css = (source: string) => code("css", ...source.split("\n"));

export const CSS_ONLY_RECIPES: BuildRecipe[] = [
  {
    slug: "css-dropdown",
    title: "A CSS-only dropdown menu",
    category: "css-only",
    summary:
      "`:focus-within` on a wrapper opens a real menu on click or keyboard — no script, and focus stays where it should.",
    minutes: 12,
    stack: ["CSS"],
    steps: [
      step(
        "build",
        ":focus-within, not :hover",
        html(`<div class="menu">
  <button type="button">Actions</button>
  <ul>
    <li><a href="/a">Duplicate</a></li>
    <li><a href="/b">Rename</a></li>
  </ul>
</div>`)+
          "\n" +
          css(`.menu { position: relative; display: inline-block; }
.menu > ul {
  position: absolute; top: calc(100% + 6px); left: 0; min-width: 180px;
  margin: 0; padding: 6px; list-style: none;
  background: #fff; border: 1px solid #e4e4e7; border-radius: 10px;
  opacity: 0; visibility: hidden; transform: translateY(-4px);
  transition: opacity 120ms ease, transform 120ms ease, visibility 120ms;
}
.menu:focus-within > ul { opacity: 1; visibility: visible; transform: none; }`)+
          "\n\n`:hover` alone would make the menu unreachable by keyboard. `:focus-within` covers click (the button keeps focus), Tab and touch."
      ),
      step(
        "check",
        "Check it",
        "Tab to the button, press Enter: nothing happens visually until you Tab again — the menu opens on *focus*, so it is already open. Move focus to the second link and out: the menu closes on its own. The one thing this cannot do is close on Escape; if that matters, use the JavaScript dropdown recipe."
      ),
    ],
  },
  {
    slug: "css-modal-target",
    title: "A CSS-only modal with :target",
    category: "css-only",
    summary:
      "A link opens a dialog by changing the URL hash; the close button is a link back. No JS, and the URL reflects the state.",
    minutes: 12,
    stack: ["CSS", "HTML"],
    steps: [
      step(
        "build",
        "Target the overlay by id",
        html(`<a class="button" href="#subscribe">Subscribe</a>

<div class="overlay" id="subscribe" role="dialog" aria-modal="true" aria-labelledby="sub-title">
  <div class="dialog">
    <h2 id="sub-title">Weekly digest</h2>
    <p>One email, every Friday.</p>
    <a href="#!" class="button">Close</a>
  </div>
</div>`)+
          "\n" +
          css(`.overlay {
  position: fixed; inset: 0; display: grid; place-items: center; padding: 24px;
  background: rgb(0 0 0 / 0.5);
  opacity: 0; visibility: hidden; transition: opacity 150ms ease, visibility 150ms;
}
.overlay:target { opacity: 1; visibility: visible; }
.dialog { background: #fff; border-radius: 14px; padding: 24px; max-width: 420px; }`)
      ),
      step(
        "check",
        "Check it",
        "The browser scrolls to the overlay, so `position: fixed` is doing the work of keeping it on screen. Trade-offs to state plainly: focus is not trapped, Escape does nothing, and a reload with `#subscribe` reopens it — which is a feature for a shareable modal and a bug for a one-time one. `visibility` keeps the links inside out of the tab order while closed."
      ),
    ],
  },
  {
    slug: "css-tabs-radios",
    title: "CSS-only tabs (the radio hack)",
    category: "css-only",
    summary:
      "Hidden radios drive `:checked` siblings to show panels — real keyboard support comes free from the radio group.",
    minutes: 14,
    stack: ["CSS", "HTML"],
    steps: [
      step(
        "build",
        "Inputs first, then labels, then panels",
        html(`<div class="tabs">
  <input type="radio" name="tab" id="t1" checked />
  <input type="radio" name="tab" id="t2" />
  <label for="t1">Steps</label>
  <label for="t2">Notes</label>
  <section class="panel" id="p1">Steps…</section>
  <section class="panel" id="p2">Notes…</section>
</div>`)+
          "\n" +
          css(`.tabs { display: grid; grid-template-columns: 1fr 1fr; }
.tabs input { position: absolute; opacity: 0; }
.tabs label { padding: 8px; border-bottom: 2px solid #e4e4e7; cursor: pointer; text-align: center; }
.panel { grid-column: 1 / -1; display: none; }

#t1:checked ~ label[for="t1"],
#t2:checked ~ label[for="t2"] { border-color: #2563eb; color: #2563eb; }
#t1:checked ~ #p1,
#t2:checked ~ #p2 { display: block; }
.tabs input:focus-visible ~ label[for] { outline: 2px solid #2563eb; }`)
      ),
      step(
        "check",
        "Check it",
        "- Arrow keys switch tabs natively — that is why radios are the right control, not checkboxes.\n- The inputs must come *before* the labels and panels in the DOM, or `~` cannot reach them.\n- Focus ring lives on the label (`input:focus-visible ~ label`) because the input is invisible.\n- A screen reader reads the panels in DOM order even when only one is visible; keep them short."
      ),
    ],
  },
  {
    slug: "css-toggle-switch",
    title: "A CSS-only toggle switch",
    category: "css-only",
    summary:
      "A checkbox styled as a switch with `appearance: none` — keyboard, form value and screen-reader state all intact.",
    minutes: 9,
    stack: ["CSS"],
    steps: [
      step(
        "build",
        "The checkbox *is* the switch",
        css(`input[type="checkbox"].switch {
  appearance: none;
  width: 44px; height: 26px; border-radius: 999px;
  background: #d4d4d8; position: relative; cursor: pointer;
  transition: background 150ms ease;
}
input[type="checkbox"].switch::before {
  content: ""; position: absolute; top: 3px; left: 3px;
  width: 20px; height: 20px; border-radius: 50%; background: #fff;
  box-shadow: 0 1px 2px rgb(0 0 0 / 0.2);
  transition: transform 150ms ease;
}
input[type="checkbox"].switch:checked { background: #2563eb; }
input[type="checkbox"].switch:checked::before { transform: translateX(18px); }
input[type="checkbox"].switch:focus-visible { outline: 2px solid #2563eb; outline-offset: 2px; }
@media (prefers-reduced-motion: reduce) {
  .switch, .switch::before { transition: none; }
}`)
      ),
      step(
        "check",
        "Check it",
        "Space toggles it, the form submits `on` when checked, and a screen reader says \"switch, on\" if you add `role=\"switch\"`. Wrap it in a `<label>` so clicking the text works — the visible label must not be on the other side of the switch, or people toggle the wrong row."
      ),
    ],
  },
  {
    slug: "css-hamburger",
    title: "A CSS-only hamburger menu",
    category: "css-only",
    summary:
      "A hidden checkbox (or `<details>`) opens the panel, and two transforms turn the bars into an X.",
    minutes: 14,
    stack: ["CSS", "HTML"],
    steps: [
      step(
        "build",
        "Checkbox + label + panel",
        html(`<nav class="burger">
  <input type="checkbox" id="nav-toggle" />
  <label for="nav-toggle" aria-label="Menu"><span></span><span></span><span></span></label>
  <ul><li><a href="/learn">Learn</a></li><li><a href="/build">Build</a></li></ul>
</nav>`)+
          "\n" +
          css(`.burger label { display: grid; gap: 5px; width: 24px; cursor: pointer; }
.burger label span { height: 2px; background: currentColor; border-radius: 2px;
  transition: transform 200ms ease, opacity 150ms ease; }
.burger input { position: absolute; opacity: 0; }
.burger ul { display: none; list-style: none; padding: 12px 0; margin: 0; }
.burger input:checked ~ ul { display: block; }

.burger input:checked ~ label span:nth-child(1) { transform: translateY(7px) rotate(45deg); }
.burger input:checked ~ label span:nth-child(2) { opacity: 0; }
.burger input:checked ~ label span:nth-child(3) { transform: translateY(-7px) rotate(-45deg); }

.burger input:focus-visible ~ label { outline: 2px solid #2563eb; outline-offset: 4px; }`)
      ),
      step(
        "check",
        "Check it",
        "The label must be a 44 px target, and the checkbox must stay focusable (`opacity: 0`, never `display: none`) so Space opens the menu. This version cannot close on Escape or on link click — on desktop you also need the panel always visible (`input:checked ~ ul, ul { display: block }` inside the breakpoint)."
      ),
    ],
  },
  {
    slug: "css-carousel",
    title: "A CSS-only carousel",
    category: "css-only",
    summary:
      "Scroll snap for the motion and anchor links for the dots — the controls are links to slides, which is honest and accessible.",
    minutes: 14,
    stack: ["CSS", "HTML"],
    steps: [
      step(
        "build",
        "Slides are targets, dots are links",
        html(`<div class="deck">
  <article class="slide" id="s1"><h2>One</h2></article>
  <article class="slide" id="s2"><h2>Two</h2></article>
  <article class="slide" id="s3"><h2>Three</h2></article>
</div>
<nav class="dots">
  <a href="#s1" aria-label="Slide 1"></a>
  <a href="#s2" aria-label="Slide 2"></a>
  <a href="#s3" aria-label="Slide 3"></a>
</nav>`)+
          "\n" +
          css(`.deck { display: flex; gap: 16px; overflow-x: auto; scroll-snap-type: x mandatory;
  scroll-behavior: smooth; }
.slide { flex: 0 0 100%; scroll-snap-align: center; }
@media (prefers-reduced-motion: reduce) { .deck { scroll-behavior: auto; } }`)+
          "\n\nAnchors jump the scroll container to the target because the slides are its children — no JavaScript, no `scrollIntoView`."
      ),
      step(
        "check",
        "Check it",
        "Swipe works (native scroll), the dots work (anchor links), and keyboard focus inside a slide scrolls it into view. There is no autoplay and no \"next\" button that loops — accepted trade-offs of a CSS-only carousel. Leave `scroll-behavior` out under reduced motion."
      ),
    ],
  },
  {
    slug: "css-spinner",
    title: "A CSS-only loading spinner",
    category: "css-only",
    summary:
      "A rotating arc, reduced-motion fallback and an accessible label — the loader you can paste anywhere.",
    minutes: 7,
    stack: ["CSS"],
    steps: [
      step(
        "build",
        "border + border-top, rotated",
        html(`<span class="spinner" role="status"><span class="sr-only">Loading</span></span>`)+
          "\n" +
          css(`.spinner {
  display: inline-block; width: 20px; height: 20px;
  border: 2px solid currentColor; border-top-color: transparent;
  border-radius: 50%;
  animation: spin 700ms linear infinite;
}
@keyframes spin { to { transform: rotate(360deg); } }

@media (prefers-reduced-motion: reduce) {
  .spinner { animation-duration: 2s; }   /* slower, still a spinner */
}`)
      ),
      step(
        "check",
        "Check it",
        "`role=\"status\"` with visually hidden text is announced once — a spinner with no text tells a screen-reader user nothing. Under reduced motion, do not freeze it completely (it then looks broken); slow it down. `currentColor` inherits the button's text colour, so one class works on light and dark."
      ),
    ],
  },
  {
    slug: "css-read-more",
    title: "A CSS-only read more expander",
    category: "css-only",
    summary:
      "A checkbox plus `:checked ~` clamps and unclamps text — no script, and the trigger is still a real control.",
    minutes: 10,
    stack: ["CSS", "HTML"],
    steps: [
      step(
        "build",
        "Checkbox before the text, label after it",
        html(`<input type="checkbox" id="more" class="more-toggle" />
<p class="clamp">Long text…</p>
<label for="more" class="more-label" data-open="Read less" data-closed="Read more">Read more</label>`) +
          "\n" +
          css(`.clamp { display: -webkit-box; -webkit-box-orient: vertical;
  -webkit-line-clamp: 3; line-clamp: 3; overflow: hidden; }
.more-toggle:checked ~ .clamp { display: block; -webkit-line-clamp: unset; }

.more-toggle { position: absolute; opacity: 0; }
.more-label { color: #2563eb; cursor: pointer; font-size: 14px; }
.more-label::after { content: attr(data-closed); }
.more-toggle:checked ~ .more-label::after { content: attr(data-open); }
.more-toggle:focus-visible ~ .more-label { outline: 2px solid #2563eb; outline-offset: 2px; }`)
      ),
      step(
        "check",
        "Check it",
        "The checkbox must come before the paragraph and the label in the DOM, or `~` cannot reach them. Space toggles it when the (invisible) checkbox has focus, and the label text changes with the state. The label cannot hide itself when the text is short — that is the one thing this version cannot do; add the `hidden` attribute from a tiny script, or accept an always-visible control."
      ),
    ],
  },
];
