// /build — Animation & Transitions, with the accessibility switch built in.
import type { BuildRecipe } from "@/data/build-recipes";
import { code, step } from "./shared";

const html = (source: string) => code("html", ...source.split("\n"));
const css = (source: string) => code("css", ...source.split("\n"));
const js = (source: string) => code("javascript", ...source.split("\n"));

export const ANIMATION_RECIPES: BuildRecipe[] = [
  {
    slug: "fade-in-scroll",
    title: "A fade-in on scroll",
    category: "animation",
    summary:
      "One `IntersectionObserver`, a class you add once, and content that stays visible if the observer never runs.",
    minutes: 12,
    stack: ["CSS", "JavaScript"],
    steps: [
      step(
        "build",
        "Animate from a class, not from JS styles",
        css(`.reveal { opacity: 0; transform: translateY(12px);
  transition: opacity 400ms ease, transform 400ms ease; }
.reveal.is-visible { opacity: 1; transform: none; }

@media (prefers-reduced-motion: reduce) {
  .reveal { opacity: 1; transform: none; transition: none; }
}`)+
          "\n" +
          js(`const io = new IntersectionObserver((entries) => {
  for (const entry of entries) {
    if (!entry.isIntersecting) continue;
    entry.target.classList.add('is-visible');
    io.unobserve(entry.target);          // one-way: never animate back
  }
}, { rootMargin: '0px 0px -10% 0px' });

for (const el of document.querySelectorAll('.reveal')) io.observe(el);`)
      ),
      step(
        "check",
        "Check it",
        "- With JavaScript disabled the content must still be visible: add `.reveal` from JS, or ship `is-visible` in the HTML for no-JS. Hiding content in CSS and revealing it in JS is the classic way to break a page.\n- `unobserve` after the first reveal, or scrolling up and down re-triggers everything.\n- Reduced motion shows the content immediately."
      ),
    ],
  },
  {
    slug: "stagger-list",
    title: "A staggered list animation",
    category: "animation",
    summary:
      "One animation, per-item delay from an index — with a cap so item 40 does not wait four seconds.",
    minutes: 10,
    stack: ["CSS", "JavaScript"],
    steps: [
      step(
        "build",
        "Delay capped at ~300 ms",
        css(`.list li { animation: rise 320ms ease both; animation-delay: calc(var(--i) * 40ms); }
@keyframes rise { from { opacity: 0; transform: translateY(8px); } to { opacity: 1; transform: none; } }

@media (prefers-reduced-motion: reduce) {
  .list li { animation: none; }
}`)+
          "\n" +
          js(`for (const [i, li] of [...document.querySelectorAll('.list li')].entries()) {
  li.style.setProperty('--i', String(Math.min(i, 8)));   // cap the delay
}`)+
          "\n\n`animation-fill-mode: both` (`both` in the shorthand) is what keeps the item invisible before its delay instead of flashing in then jumping."
      ),
      step(
        "check",
        "Check it",
        "Twenty items: the last starts ~320 ms after the first, not 800. New items appended later get their own `--i` (re-index after any insert). In a virtualised list, delays must be relative to what is mounted, not the absolute index."
      ),
    ],
  },
  {
    slug: "hover-lift",
    title: "A hover lift effect on cards",
    category: "animation",
    summary:
      "Transform and shadow only — compositor-friendly — plus the focus state so keyboard users see the same affordance.",
    minutes: 8,
    stack: ["CSS"],
    steps: [
      step(
        "build",
        "Transform, never top/left",
        css(`.card {
  transition: transform 160ms ease, box-shadow 160ms ease;
  will-change: transform;
}
.card:hover, .card:focus-within {
  transform: translateY(-3px);
  box-shadow: 0 12px 28px rgb(0 0 0 / 0.12);
}

@media (hover: none) {
  .card:hover { transform: none; box-shadow: none; }   /* touch devices have no hover */
}
@media (prefers-reduced-motion: reduce) {
  .card { transition: none; }
}`)
      ),
      step(
        "check",
        "Check it",
        "`top`/`margin` would relayout the whole grid on every frame; `transform` does not. Cards must not move the ones around them — a lift with a scale on the same element can overlap neighbours, so keep it 2–4 px. Do not lift the whole list on hover (`:hover` on a parent applies to the pointer, not the item)."
      ),
    ],
  },
  {
    slug: "shake-error",
    title: "A shake animation for errors",
    category: "animation",
    summary:
      "A short keyframe on an invalid field, triggered by adding a class — and skipped entirely for reduced motion.",
    minutes: 8,
    stack: ["CSS", "JavaScript"],
    steps: [
      step(
        "build",
        "Trigger, then remove",
        css(`.shake { animation: shake 320ms ease; }
@keyframes shake {
  10%, 90% { transform: translateX(-1px); }
  20%, 80% { transform: translateX(2px); }
  30%, 50%, 70% { transform: translateX(-3px); }
  40%, 60% { transform: translateX(3px); }
}
@media (prefers-reduced-motion: reduce) { .shake { animation: none; } }`)+
          "\n" +
          js(`function shake(el) {
  el.classList.remove('shake');
  void el.offsetWidth;          // force reflow so the animation can restart
  el.classList.add('shake');
  el.addEventListener('animationend', () => el.classList.remove('shake'), { once: true });
}`)
      ),
      step(
        "check",
        "Check it",
        "Submit twice: the second shake plays (the reflow line is what makes it restartable). The shake never replaces the message — motion plus text, and the message is linked with `aria-describedby`. A reduced-motion user gets the message with no movement, which is the correct experience."
      ),
    ],
  },
  {
    slug: "parallax-hero",
    title: "A parallax hero section",
    category: "animation",
    summary:
      "Background offset from scroll position, one rAF-throttled listener, and an opt-out for reduced motion and touch.",
    minutes: 16,
    stack: ["CSS", "JavaScript"],
    steps: [
      step(
        "build",
        "Transform the layer, read scroll once per frame",
        css(`.hero { position: relative; overflow: hidden; min-height: 70svh; }
.hero-bg { position: absolute; inset: -10% 0; background: url("/hero.jpg") center / cover; }`)+
          "\n" +
          js(`const bg = document.querySelector('.hero-bg');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
let frame = 0;

function update() {
  frame = 0;
  if (reduce.matches) { bg.style.transform = ''; return; }
  const y = Math.min(window.scrollY, innerHeight);
  bg.style.transform = 'translateY(' + y * 0.25 + 'px)';
}

addEventListener('scroll', () => {
  if (!frame) frame = requestAnimationFrame(update);
}, { passive: true });

reduce.addEventListener('change', update);
update();`)
      ),
      step(
        "check",
        "Check it",
        "`passive: true` keeps scrolling smooth, and the rAF guard means one style write per frame. `inset: -10% 0` gives the layer room to move without revealing an edge. Turn it off under `prefers-reduced-motion` and on touch — 0.25 is already strong; 0.8 makes people queasy. Anything scroll-linked must not hide content that only appears on scroll."
      ),
    ],
  },
  {
    slug: "typewriter",
    title: "A typewriter effect",
    category: "animation",
    summary:
      "Characters revealed over time with a caret, laying out at final width from the start so nothing reflows.",
    minutes: 14,
    stack: ["CSS", "JavaScript"],
    steps: [
      step(
        "build",
        "Reserve the space, animate a clip",
        html(`<h1 class="type">
  <span class="type-text" data-text="Build the thing, not the tutorial.">Build the thing, not the tutorial.</span>
</h1>`)+
          "\n" +
          css(`.type-text { display: inline-block; white-space: pre-wrap;
  animation: typing 2.4s steps(30, end) both; }
.type-text::after { content: ""; display: inline-block; width: 2px; height: 1em;
  margin-left: 2px; background: currentColor; vertical-align: -0.1em;
  animation: blink 1s steps(2, start) infinite; }

@keyframes typing { from { clip-path: inset(0 100% 0 0); } to { clip-path: inset(0 0 0 0); } }
@keyframes blink { to { visibility: hidden; } }

@media (prefers-reduced-motion: reduce) {
  .type-text, .type-text::after { animation: none; }
}`)
      ),
      step(
        "check",
        "Check it",
        "Because the full text is in the DOM and only clipped, the layout is final from frame one and the heading is selectable and copyable. Screen readers read the whole sentence, not the animation — which is why this is done with `clip-path` and not by appending characters. Drop the caret entirely under reduced motion; a blinking bar is a vestibular trigger for some readers."
      ),
    ],
  },
];
