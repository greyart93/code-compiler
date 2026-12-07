// CSS track: the cascade, layout, and the parts of styling that survive real content.
import type { SectionSeed } from "./course-types";

const css = (code: string) => "```css\n" + code + "\n```";

export const CSS_CORE: SectionSeed = {
  id: "css-core",
  title: "The cascade and the box",
  lessons: [
    {
      id: "css-1",
      title: "The cascade: why your rule loses",
      minutes: 10,
      md: `When two declarations target the same property, the winner is decided in this order — and only then for still-ties, source order.

1. **Origin & importance** — user-agent < user < author; \`!important\` reverses the author/user order.
2. **Specificity** — a three-part score: \`(ids, classes/attributes/pseudo-classes, elements/pseudo-elements)\`.
3. **Source order** — later wins, and \`@layer\` and imports change what "later" means.

${css(`p { color: black; }                 /* (0,0,1) */
.note { color: blue; }               /* (0,1,0) — wins over p */
#intro { color: red; }               /* (1,0,0) — wins over .note */
.note.note { color: green; }         /* (0,2,0) — beats (0,1,0) */`)}

### The rules people actually need

- **Specificity is a tiebreak, not a weapon.** When you find yourself writing \`#app .card .title\`, the real fix is usually a smaller selector plus a class.
- **\`!important\` is a smell** — it exists for user stylesheets and third-party overrides. Every one you add makes the next override harder.
- **\`@layer\` makes order explicit.** Unlayered styles beat layered ones; layers beat each other in declaration order:

${css(`@layer reset, base, components, utilities;

@layer base { h1 { font-size: 2rem; } }
@layer utilities { .h1 { font-size: 3rem; } }  /* wins: later layer */`)}

- **\`inherit\` vs \`initial\` vs \`unset\`** — inherit takes the parent's computed value (fonts, colour), initial resets to the spec default, unset picks whichever of those applies to the property.

**Debugging trick:** DevTools shows the winner and strikes through the losers. If the rule is missing entirely, it is a selector problem; if it is struck through, it is the cascade.`,

      exercises: [
        {
          type: "mcq",
          prompt: "Which selector wins: `.nav a` or `a.nav`?",
          options: [
            "`.nav a` — its specificity is (0,1,1), tie with `a.nav`; source order decides",
            "`a.nav` wins because the class is attached to the element",
            "`a.nav` — it is more specific at (0,1,1) and shorter",
          ],
          answer: 0,
          explanation:
            "Both are (0,1,1): one class, one element. Specificity ties are broken by source order, which is why 'the second one wins' surprises people in stylesheets split across files.",
        },
      ],
    },
    {
      id: "css-2",
      title: "The box model, and the one line that fixes it",
      minutes: 9,
      md: `Every element is a box with four regions: **content → padding → border → margin**. By default \`width\` sets only the content box, so padding and border *add* to the visual width.

${css(`.card {
  width: 300px;   /* content */
  padding: 20px;  /* +40 px */
  border: 1px solid; /* +2 px  → rendered width 342 px */
}`)}

That arithmetic is the source of every "my 300 px card does not fit three-across" bug. The fix is one declaration, applied globally:

${css(`*, *::before, *::after { box-sizing: border-box; }`)}

Now \`width: 300px\` is the *total* width and padding eats into it.

### Margin collapsing

Adjacent vertical margins collapse to the larger one — that is why a paragraph's \`margin-bottom\` seems to disappear against the next paragraph's \`margin-top\`.

${css(`p { margin: 16px 0; }   /* gap between paragraphs is 16 px, not 32 */`)}

Collapsing only happens in normal flow, vertically. Flex and grid children never collapse their margins, and neither do elements with padding or a border between them.

### \`display\` decides what the box is

${css(`.inline  { display: inline; }   /* flows with text; width/height ignored */
.block   { display: block; }    /* full width, starts on a new line */
.inline-block { display: inline-block; } /* inline, but respects width */
.none    { display: none; }     /* removed from layout and accessibility tree */`)}

\`display: none\` vs \`visibility: hidden\`: the first removes the box and its space, the second hides it but keeps the space. For "remove the space too" you want the first — and for hide-from-screen-readers-only, \`display: none\` is correct, while \`opacity: 0\` keeps it focusable and announced.`,

      exercises: [
        {
          type: "fill-blank",
          prompt: "Make width include padding and border on every element.",
          template: `*, *::before, *::after { ___: border-box; }`,
          blanks: [{ options: ["box-sizing", "box-model", "sizing"], answer: "box-sizing" }],
          explanation:
            "`box-sizing: border-box` makes the declared width the border box, so padding and border no longer inflate the element.",
        },
      ],
    },
    {
      id: "css-3",
      title: "Units, sizing and readable measures",
      minutes: 9,
      md: `Units fall into two families: **absolute** (\`px\`, \`cm\`) and **relative** (\`rem\`, \`em\`, \`%\`, \`vw\`, \`vh\`, \`ch\`, \`lh\`).

${css(`html { font-size: 100%; }         /* 16 px, but respects the user's setting */
h1   { font-size: 2rem; }          /* 2 × root size, always */
.card { padding: 1em; }            /* relative to THIS element's font size */
.prose { max-width: 65ch; }        /* ~65 characters per line */`)}

### Rules that prevent real bugs

- **Use \`rem\` for type and spacing.** \`px\` ignores the user's browser font-size preference; rem scales with it. (Set \`html { font-size: 100% }\` — never a px value, which overrides the preference.)
- **\`em\` compounds.** Nested elements with \`1.2em\` padding grow at every level; \`rem\` does not. Use \`em\` deliberately, for things that should scale with their own text (a button's padding).
- **Line length is a design decision.** \`max-width: 65ch\` is the difference between a readable article and a wall of text; \`ch\` is the width of "0" in the current font.
- **\`vh\` lies on mobile.** The URL bar makes \`100vh\` taller than the visible area. Use \`100dvh\` (dynamic viewport height), or \`min-height: 100vh\` with a fallback.

${css(`.hero { min-height: 100svh; }  /* svh = small viewport; dvh changes as bars move */`)}

### \`clamp()\` for fluid type without media queries

${css(`h1 { font-size: clamp(2rem, 4vw + 1rem, 4.5rem); }`)}

Read it as: never below 2rem, never above 4.5rem, otherwise \`4vw + 1rem\`. The middle value must include a relative unit, or it cannot scale.`,

      exercises: [
        {
          type: "mcq",
          prompt: "Why prefer `rem` over `px` for base font size?",
          options: [
            "`rem` follows the user's browser font-size preference; `px` ignores it",
            "`rem` renders faster",
            "`px` is not supported in modern browsers",
          ],
          answer: 0,
          explanation:
            "A user who sets 20px as their default expects every page to scale. Rem-based sizing honours that; fixed px silently overrides an accessibility setting.",
        },
      ],
    },
    {
      id: "css-4",
      title: "Flexbox: axis, growth and the min-width trap",
      minutes: 11,
      md: `Flexbox lays children out along one axis. \`flex-direction: row\` (default) is the **main** axis; the perpendicular one is the **cross** axis. Every alignment property refers to those.

${css(`.row {
  display: flex;
  flex-direction: row;        /* main = horizontal */
  justify-content: space-between; /* along the main axis */
  align-items: center;        /* along the cross axis */
  gap: 16px;
}`)}

### The \`flex\` shorthand

${css(`.item { flex: 1 1 0; }  /* grow | shrink | basis */`)}

- \`flex-grow\` — share of *extra* space.
- \`flex-shrink\` — willingness to shrink below basis.
- \`flex-basis\` — starting size before growing/shrinking (\`0\` vs \`auto\` matters a lot).

\`flex: 1\` means \`1 1 0\`, so all items start at zero and split the space **equally**, regardless of content. \`flex: auto\` (\`1 1 auto\`) distributes *extra* space on top of content size, so wider content stays wider.

### The trap: children refuse to shrink

A flex item's automatic minimum size is its content. Long unbreakable text or a wide image makes the item refuse to shrink, and the row overflows.

${css(`.row > * { min-width: 0; }         /* allow shrinking below content */
.row > * { overflow-wrap: anywhere; } /* break long words */`)}

\`min-width: 0\` (or \`min-height: 0\` in a column) is the fix behind most "flexbox overflow" questions.

### When flex is the wrong tool

Flex distributes along one axis. Two-dimensional layout with aligned rows and columns is grid's job — trying to fake it with \`flex-wrap\` produces uneven rows and mismatched gaps.`,

      exercises: [
        {
          type: "mcq",
          prompt: "Three flex items with `flex: 1` and different text lengths. How wide are they?",
          options: [
            "Equal — `flex: 1` means basis 0, so content size is ignored in the split",
            "Proportional to their content",
            "The first item takes the space it needs, the rest share what is left",
          ],
          answer: 0,
          explanation:
            "`flex: 1` = `1 1 0`, so every item starts from zero and gets an equal share. Use `flex: auto` to let content size influence the result.",
        },
      ],
    },
    {
      id: "css-5",
      title: "Grid: tracks, areas and auto-fit",
      minutes: 12,
      md: `Grid gives you two axes at once: columns and rows you define, plus placement by line or area.

${css(`.layout {
  display: grid;
  grid-template-columns: 240px 1fr;
  grid-template-rows: auto 1fr auto;
  grid-template-areas:
    "sidebar header"
    "sidebar main"
    "sidebar footer";
  gap: 16px;
}

.header { grid-area: header; }
.main   { grid-area: main; }`)}

Named areas make the layout readable at a glance, and a media query can re-declare them entirely for narrow screens:

${css(`@media (max-width: 700px) {
  .layout {
    grid-template-columns: 1fr;
    grid-template-areas: "header" "main" "footer" "sidebar";
  }
}`)}

### Responsive cards without a media query

${css(`.cards {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 16px;
}`)}

\`auto-fit\` fits as many 260 px tracks as the container allows, then \`1fr\` stretches them to fill the row. \`auto-fill\` would keep empty tracks and leave gaps — the difference to remember.

### Alignment shorthand

${css(`.center { display: grid; place-items: center; }  /* items inside cells */
.space  { place-content: space-between; }           /* the tracks themselves */`)}

- \`place-items\` → \`align-items\` + \`justify-items\` (items within their cells).
- \`place-content\` → \`align-content\` + \`justify-content\` (the track grid within the container).

Getting these two confused produces "centered but the container is still full width".`,

      exercises: [
        {
          type: "fill-blank",
          prompt: "A card grid that fits as many 260 px columns as possible and stretches them.",
          template: `grid-template-columns: repeat(___, minmax(260px, 1fr));`,
          blanks: [{ options: ["auto-fit", "auto-fill", "fit-content"], answer: "auto-fit" }],
          explanation:
            "`auto-fit` collapses empty tracks and lets the remaining ones stretch; `auto-fill` keeps them, which leaves gaps at the end of a row.",
        },
      ],
    },
  ],
};

export const CSS_LAYOUT: SectionSeed = {
  id: "css-layout",
  title: "Components and shipping",
  lessons: [
    {
      id: "css-6",
      title: "Positioning and stacking contexts",
      minutes: 10,
      md: `\`position\` decides which coordinate system an element's offsets refer to.

${css(`.relative { position: relative; }  /* stays in flow; offsets move it visually */
.absolute { position: absolute; }  /* out of flow, relative to nearest positioned ancestor */
.fixed    { position: fixed; }     /* relative to the viewport */
.sticky   { position: sticky; top: 16px; } /* normal flow until the threshold */`)}

\`absolute\` without a positioned ancestor escapes all the way to the initial containing block — the classic "my dropdown flies to the corner of the page" bug. The fix is \`position: relative\` on the wrapper.

\`sticky\` has two conditions people miss: it needs a \`top\`/\`bottom\` offset, and **no ancestor may have \`overflow: hidden\`/\`auto\`**, or it has nothing to stick within.

### \`z-index\` is not a global ladder

A \`z-index\` only competes **inside its stacking context**. New contexts are created by \`transform\`, \`filter\`, \`opacity < 1\`, \`position: sticky\`, \`will-change\`, and more.

${css(`.card { transform: translateY(0); }  /* creates a stacking context */
.card .tooltip { z-index: 9999; }   /* still trapped inside .card */`)}

A child with \`z-index: 9999\` cannot rise above a sibling of its ancestor that has \`z-index: 1\`. The fix is to move the element in the DOM (or portal it), not to add more nines.`,

      exercises: [
        {
          type: "mcq",
          prompt: "A tooltip with `z-index: 9999` renders behind a modal with `z-index: 10`. Why?",
          options: [
            "They are in different stacking contexts, so the ancestor's z-index decides between them",
            "z-index 9999 is invalid and ignored",
            "The tooltip needs `position: fixed`",
          ],
          answer: 0,
          explanation:
            "Inside a stacking context, children are painted together; no child can beat a competing context's z-index. Raise the ancestor or move the tooltip out of it.",
        },
      ],
    },
    {
      id: "css-7",
      title: "Responsive design: media and container queries",
      minutes: 11,
      md: `Responsive design is not "one breakpoint at 768 px". It is a layout that adapts where **the content** needs to.

### Mobile-first media queries

${css(`.grid { display: grid; gap: 16px; }          /* smallest screens: one column */

@media (min-width: 640px) { .grid { grid-template-columns: 1fr 1fr; } }
@media (min-width: 1024px) { .grid { grid-template-columns: repeat(3, 1fr); } }`)}

Write the base styles for the narrow case and add complexity with \`min-width\`. The inverse (\`max-width\` overrides) means rewriting everything on the way down and forgetting one is invisible until a phone shows it.

### Container queries: the actual fix

A card must adapt to *its own* width, not the window's — the same card in a sidebar and in a full-width grid needs different layouts. Container queries make that possible.

${css(`.card-wrap { container-type: inline-size; }

@container (min-width: 420px) {
  .card { display: grid; grid-template-columns: 140px 1fr; }
}`)}

\`container-type: inline-size\` makes the wrapper a query container; the rule inside then responds to *it*. This is why design-system components should not carry window breakpoints.

### The viewport tags are not a substitute

Never remove \`<meta name="viewport"\` to "fix" a mobile layout: it shrinks a desktop layout instead of building a responsive one, and it breaks pinch-zoom when combined with \`maximum-scale\`.`,

      exercises: [
        {
          type: "mcq",
          prompt: "When should a card use a container query instead of a media query?",
          options: [
            "When its layout should depend on the space it is placed in, not the window width",
            "Always — container queries replace media queries",
            "Only when the card contains an image",
          ],
          answer: 0,
          explanation:
            "A reusable component appears in sidebars and in full-width grids; only the container tells it how much room it actually has.",
        },
      ],
    },
    {
      id: "css-8",
      title: "Colour, contrast and custom properties",
      minutes: 10,
      md: `### Custom properties are the theming mechanism

${css(`:root {
  --surface: #ffffff;
  --ink: #18181b;
  --brand: oklch(0.62 0.19 255);
}

[data-theme="dark"] {
  --surface: #0b0d12;
  --ink: #f4f4f5;
}

body { background: var(--surface); color: var(--ink); }`)}

- They **cascade and inherit** like any property, so overriding one variable themes a whole subtree.
- They can hold partial values and be composed: \`--ring: 37 99 235;\` then \`box-shadow: 0 0 0 3px rgb(var(--ring) / 0.4);\`.
- Fallbacks: \`color: var(--brand, #2563eb);\`.

### Contrast is a hard requirement

WCAG AA needs **4.5:1** for body text and **3:1** for large text (≥ 24 px, or 19 px bold) — and 3:1 for UI boundaries like input borders.

${css(`/* 4.6:1 on white — fine for body text */`)}

Placeholder text, disabled buttons and text over images are where contrast quietly fails. A disabled control still has to be *perceivable* (WCAG 1.4.3 applies); "it's disabled" is not an exemption.

### Do not encode meaning in colour alone

A red border says "error" only to people who see red. Pair it with text or an icon, and give the field \`aria-invalid="true"\` plus a message tied by \`aria-describedby\`.

\`color-scheme: light dark\` on \`:root\` tells the browser to render scrollbars, form controls and the caret in the matching scheme — one line that removes a class of "my dark mode has a white select box" bugs.`,

      exercises: [
        {
          type: "fill-blank",
          prompt: "Use a themeable colour with a fallback.",
          template: `color: ___(--brand, #2563eb);`,
          blanks: [{ options: ["var", "env", "calc"], answer: "var" }],
          explanation:
            "`var(--name, fallback)` resolves the custom property and uses the fallback when it is not defined.",
        },
      ],
    },
    {
      id: "css-9",
      title: "Transitions, animation and motion preferences",
      minutes: 9,
      md: `### Transition: a property changing between two states

${css(`.button {
  transition: background-color 150ms ease, transform 150ms ease;
}
.button:hover { background-color: #1d4ed8; transform: translateY(-1px); }`)}

- Only **animatable** properties transition (\`opacity\`, \`transform\`, colours, lengths — not \`display\`, not \`height: auto\`).
- Animate \`transform\` and \`opacity\` when you care about smoothness: they can be composited without layout or paint. Animating \`width\`, \`top\` or \`box-shadow\` forces work on every frame.
- \`will-change: transform\` is a hint, not a fix — applied to many elements it costs memory and can make things slower.

### Keyframes: for loops and multi-step motion

${css(`@keyframes spin { to { transform: rotate(360deg); } }
.spinner { animation: spin 900ms linear infinite; }`)}

\`animation\` has two halves: the \`@keyframes\` and the shorthand (duration, timing, delay, iterations, direction, fill-mode). A missing duration (\`0s\`) is why an animation "does nothing".

### Respect the user's setting

${css(`@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: 0.01ms !important;
    transition-duration: 0.01ms !important;
  }
}`)}

Reduced motion is not "no affordances": keep the state change, drop the travel. A 1 px fade is fine; a 400 px slide is not. Do not hide content behind an animation that a reduced-motion user never sees complete.`,

      exercises: [
        {
          type: "mcq",
          prompt: "Which pair can animate without triggering layout or paint?",
          options: [
            "`transform` and `opacity`",
            "`width` and `height`",
            "`top` and `left`",
          ],
          answer: 0,
          explanation:
            "`transform` and `opacity` are compositor-friendly. Animating geometry (width, height, top) forces layout on every frame and shows up as jank on mid-range phones.",
        },
      ],
    },
    {
      id: "css-10",
      title: "Build: a responsive card",
      minutes: 22,
      md: `One component, three constraints: it works at 320 px, it works in a 260 px sidebar, and it works as a wide feature card — with focus styles and reduced motion handled.

### What to build

A \`.card\` with an image, a title, a two-line description and a link. Requirements:

1. **Container-driven layout.** The wrapper is a container; at ≥ 420 px the card becomes image-left/text-right, below that it stacks.
2. **Text truncation.** The description clamps to two lines (\`-webkit-line-clamp\` or \`line-clamp\`), and a long unbroken word does not overflow.
3. **Focus is visible.** The link has a \`:focus-visible\` ring with sufficient contrast, and the whole card is not a giant invisible click target that swallows text selection.
4. **Hover is optional.** Anything that appears on hover also appears on focus and on touch (there is no hover on a phone).
5. **Motion respects the setting.** A 150 ms transform on hover, disabled under \`prefers-reduced-motion\`.

### How to check it

- Resize the wrapper (not the window) with DevTools' container ruler; the layout must switch without a media query.
- Paste a 200-character unbroken string into the description.
- Tab to the link with the mouse elsewhere: the ring must be visible.
- Turn on "Emulate CSS prefers-reduced-motion" and hover: no movement.`,

      exercises: [
        {
          type: "build",
          prompt: "Build the responsive card described above.",
          requirements: [
            "Wrapper declares container-type: inline-size; layout switches at a container query, not a media query",
            "Description clamps to two lines and long words wrap instead of overflowing",
            "Visible :focus-visible ring on the card link",
            "Hover-only affordances are also available on focus/touch",
            "Transition disabled under prefers-reduced-motion",
          ],
          starterCode: `.card-wrap { container-type: inline-size; }

.card {
  display: grid;
  gap: 12px;
}

.card img { width: 100%; height: auto; display: block; }

.card-title { font-size: 1.125rem; margin: 0; }

.card-desc {
  margin: 0;
  /* clamp to two lines */
}

@container (min-width: 420px) {
  /* image-left / text-right */
}`,
          hints: [
            "`-webkit-line-clamp: 2` needs `display: -webkit-box`, `-webkit-box-orient: vertical` and `overflow: hidden` to take effect.",
            "Add `overflow-wrap: anywhere` (or `min-width: 0` on the grid item) so one long token cannot widen the card.",
            "`box-shadow: 0 0 0 3px highlight` on `:focus-visible` is a reliable ring that does not shift layout.",
          ],
          solution: `.card-wrap { container-type: inline-size; }

.card {
  display: grid;
  gap: 12px;
  border: 1px solid var(--border, #e4e4e7);
  border-radius: 16px;
  overflow: hidden;
  background: var(--surface, #fff);
  transition: transform 150ms ease, box-shadow 150ms ease;
}

.card img { width: 100%; height: auto; display: block; }

.card-title { font-size: 1.125rem; margin: 0; }

.card-desc {
  margin: 0;
  display: -webkit-box;
  -webkit-box-orient: vertical;
  -webkit-line-clamp: 2;
  line-clamp: 2;
  overflow: hidden;
  overflow-wrap: anywhere;
}

.card-link {
  display: inline-block;
  margin: 0 12px 12px;
  text-decoration: none;
  font-weight: 600;
}

.card-link:focus-visible {
  outline: none;
  box-shadow: 0 0 0 3px #2563eb;
  border-radius: 6px;
}

.card:hover, .card:focus-within {
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgb(0 0 0 / 0.08);
}

@container (min-width: 420px) {
  .card { grid-template-columns: 160px 1fr; align-items: start; }
  .card img { height: 100%; object-fit: cover; }
  .card-body { padding: 16px 16px 16px 0; }
  .card-link { margin-left: 0; }
}

@media (prefers-reduced-motion: reduce) {
  .card { transition: none; }
  .card:hover, .card:focus-within { transform: none; }
}`,
        },
      ],
    },
  ],
};
