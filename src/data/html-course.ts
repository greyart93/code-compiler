// HTML track: what the markup means, and the parts browsers actually act on.
import type { SectionSeed } from "./course-types";

const html = (code: string) => "```html\n" + code + "\n```";
const js = (code: string) => "```javascript\n" + code + "\n```";

export const HTML_CORE: SectionSeed = {
  id: "html-core",
  title: "The document",
  lessons: [
    {
      id: "ht-1",
      title: "What HTML is (and what the browser does with it)",
      minutes: 8,
      md: `HTML is a **description of structure**, not of appearance. You write elements that say what a thing *is* — a heading, a list, a form — and the browser turns them into a tree of nodes (the DOM) that CSS styles and JavaScript can query.

${html(`<h1>Notes</h1>
<p>Three things to remember:</p>
<ul>
  <li>Structure is semantic.</li>
  <li>Whitespace collapses.</li>
  <li>Browsers repair mistakes.</li>
</ul>`)}

### Three consequences worth internalising

1. **Whitespace collapses.** Ten spaces and three newlines render as one space. Layout comes from CSS boxes, never from spacing in the source.
2. **The browser never gives up.** Unclosed tags, a \`<p>\` inside a \`<p>\` — the parser fixes it with a documented algorithm. Your page "works" while being a tree you did not intend, which is why \`document.querySelectorAll\` sometimes surprises you.
3. **The DOM is the truth.** "View source" shows what you sent; DevTools' Elements panel shows what the browser built. When debugging, always read the second one.

### The shape of every page

${html(`<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <title>Notes</title>
  </head>
  <body>
    <main>
      <h1>Notes</h1>
    </main>
  </body>
</html>`)}

\`<head>\` is for the document's *metadata* — nothing in it is painted. \`<body>\` holds everything the reader sees.`,

      exercises: [
        {
          type: "mcq",
          prompt: "Why does the browser show a page even when a tag is unclosed?",
          options: [
            "The HTML parser has a repair algorithm and builds a best-effort DOM",
            "CSS ignores malformed elements",
            "The server pre-parses and fixes the HTML before sending it",
          ],
          answer: 0,
          explanation:
            "Parsing always produces a tree: the spec defines error recovery, so malformed markup is repaired rather than rejected. That is why 'it renders' is never proof the markup is correct.",
        },
      ],
    },
    {
      id: "ht-2",
      title: "The document skeleton and the metadata that matters",
      minutes: 7,
      md: `Five tags do the work in \`<head>\`, and getting them wrong has real consequences on phones and in search results.

${html(`<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<title>Page title — site name</title>
<meta name="description" content="One sentence that earns the click." />
<link rel="icon" href="/favicon.ico" />`)}

- **\`<meta charset>\`** must come in the first 1024 bytes. Without it, an em dash can render as garbage.
- **\`<meta name="viewport">\`** is the difference between a readable page and a desktop layout shrunk to 4 px text. \`width=device-width, initial-scale=1\` is the only value you need. Never add \`maximum-scale=1\`: it blocks pinch-zoom.
- **\`<title>\`** is the tab label, the bookmark name and the search-result headline. Put the specific thing first: "Center a div — CodeVit", not "CodeVit — Center a div".
- **\`description\`** is not a ranking factor but it is the snippet people read.
- **\`lang\`** on \`<html>\` drives screen-reader pronunciation and hyphenation.

${html(`<html lang="en-GB">`)}

A missing or wrong \`lang\` is one of the most common accessibility failures, and it is a one-word fix.`,

      exercises: [
        {
          type: "fill-blank",
          prompt: "Make the layout fit the phone's width instead of zooming out a desktop page.",
          template: `<meta name="viewport" content="___, initial-scale=1" />`,
          blanks: [{ options: ["width=device-width", "width=100%", "width=viewport"], answer: "width=device-width" }],
          explanation:
            "`width=device-width` makes the layout viewport match the device's CSS pixels; without it mobile browsers assume ~980 px and scale the result down.",
        },
      ],
    },
    {
      id: "ht-3",
      title: "Elements, attributes and the DOM you actually get",
      minutes: 9,
      md: `An element is an opening tag, content and a closing tag. Some elements are **void** — they cannot have children, so they have no closing tag: \`img\`, \`br\`, \`hr\`, \`input\`, \`meta\`, \`link\`.

${html(`<img src="/cat.jpg" alt="A cat asleep on a keyboard" />
<input type="text" required maxlength="40" />`)}

### Attributes: three rules

1. **Boolean attributes** are true by presence, not by value. \`disabled="false"\` still disables the control; write \`disabled\`.
2. **Quote every value.** Unquoted values break on the first space, and a stray \`"\` is a silent parse change.
3. **\`id\` is unique and global; \`class\` is a reusable list.**

${html(`<button class="btn btn-primary" data-action="save">Save</button>`)}

\`data-*\` attributes are the standard way to attach data to an element: valid in HTML, available as \`element.dataset.action\`.

### What the DOM looks like

${js(`const button = document.querySelector('[data-action="save"]');
button.dataset.action;   // "save"
button.tagName;          // "BUTTON" — upper case
button.childNodes;       // text nodes included, whitespace and all
button.children;         // element children only`)}

\`childNodes\` includes text nodes (the newline you typed counts), \`children\` does not. Using the wrong one is the usual cause of "my loop hits undefined".`,

      exercises: [
        {
          type: "mcq",
          prompt: 'A control has `disabled="false"`. What does the browser do?',
          options: [
            "Disables it — a boolean attribute is true whenever it is present",
            "Leaves it enabled, because the value is false",
            "Throws a validation error and ignores the attribute",
          ],
          answer: 0,
          explanation:
            "HTML boolean attributes are presence-based. The only way to express false is to omit the attribute entirely.",
        },
      ],
    },
    {
      id: "ht-4",
      title: "Semantic structure and landmarks",
      minutes: 10,
      md: `Semantic elements do two jobs: they describe the content to a human reading the source, and they create **landmarks** that assistive tech can jump between.

${html(`<body>
  <header>Site name, primary nav</header>
  <nav aria-label="Main">…</nav>
  <main>
    <article>
      <h1>Post title</h1>
      <section aria-labelledby="comments-heading">
        <h2 id="comments-heading">Comments</h2>
      </section>
    </article>
    <aside>Related posts</aside>
  </main>
  <footer>Legal, contact</footer>
</body>`)}

### The rules that matter

- **One \`<main>\` per page.** It is where the page-specific content starts.
- **One \`<h1>\`.** Heading levels are an outline, not a font size: never skip from \`h2\` to \`h4\` to look smaller.
- **\`<section>\` needs a heading.** A section without one is just a \`<div>\` with extra steps.
- **\`<article>\` means "would make sense on its own"** — a post, a comment, a card. \`<div>\` is fine when no element describes the content; semantics are not a scoring game.

### Why this is not just etiquette

A screen-reader user navigates by landmark and heading. A page built from nested \`<div>\`s has no navigation: every jump list is empty, and the only strategy left is reading everything linearly.

${html(`<div class="header"><div class="nav">…</div></div>
<div class="content"><div class="title">Post</div></div>`)}

The fix costs nothing at build time and changes who can use the page.`,

      exercises: [
        {
          type: "mcq",
          prompt: "Which statement about headings is correct?",
          options: [
            "They form the document outline, so levels must not skip",
            "They may skip levels as long as the visual size looks right",
            "Each section must start again at h1",
          ],
          answer: 0,
          explanation:
            "Heading levels are structure. Pick the level by nesting depth and style it with CSS; skipping levels breaks heading navigation in screen readers.",
        },
      ],
    },
    {
      id: "ht-5",
      title: "Lists, figures and tables that stay readable",
      minutes: 9,
      md: `### Lists

Three kinds, three meanings:

${html(`<ul>
  <li>unordered — a set of things</li>
</ul>

<ol>
  <li>ordered — steps, with real sequence</li>
</ol>

<dl>
  <dt>Term</dt>
  <dd>The definition of that term.</dd>
</dl>`)}

Use \`<ol>\` for procedures. Screen readers announce "list, 3 items" and the position, which is exactly what a recipe needs and exactly what a bulleted list loses.

### Figures

\`<figure>\` groups a self-contained illustration with its caption.

${html(`<figure>
  <img src="/cascade.png" alt="Three columns: origin, specificity, source order" />
  <figcaption>The cascade evaluates these in order.</figcaption>
</figure>`)}

Caption belongs in \`<figcaption>\`, not in the \`alt\`. The \`alt\` describes the image; the caption adds context for everyone.

### Tables are for data

${html(`<table>
  <caption>Storage per plan</caption>
  <thead>
    <tr><th scope="col">Plan</th><th scope="col">Storage</th></tr>
  </thead>
  <tbody>
    <tr><th scope="row">Free</th><td>1 GB</td></tr>
    <tr><th scope="row">Pro</th><td>100 GB</td></tr>
  </tbody>
</table>`)}

\`<caption>\` is read before the table; \`scope\` tells a screen reader whether a header covers a column or a row. A table without headers is a grid of unexplained numbers.

**Never use a table for layout.** Grid and flex do that job; a layout table lies to every assistive technology that reads it.`,

      exercises: [
        {
          type: "fill-blank",
          prompt: "Mark the header cell as covering its column.",
          template: `<th ___="col">Storage</th>`,
          blanks: [{ options: ["scope", "role", "headers"], answer: "scope" }],
          explanation:
            "`scope=\"col\"` associates the header with its column, which is how screen readers announce \"Storage: 100 GB\" for a data cell.",
        },
      ],
    },
  ],
};

export const HTML_FORMS: SectionSeed = {
  id: "html-forms",
  title: "Forms, media and a real page",
  lessons: [
    {
      id: "ht-6",
      title: "Forms: labels, inputs, and the right type",
      minutes: 10,
      md: `A form is the one place where users type into your product, so the details that look cosmetic are the ones that hurt.

${html(`<form action="/subscribe" method="post">
  <label for="email">Email address</label>
  <input id="email" name="email" type="email" autocomplete="email" required />

  <label for="plan">Plan</label>
  <select id="plan" name="plan">
    <option value="free">Free</option>
    <option value="pro">Pro</option>
  </select>

  <button type="submit">Subscribe</button>
</form>`)}

### Four rules

1. **Every control gets a \`<label for="id">\`.** Clicking the label focuses the control, and screen readers announce the name. Placeholder text is *not* a label: it disappears as soon as typing starts.
2. **Pick the right \`type\`.** \`email\`, \`tel\`, \`url\`, \`number\`, \`date\`, \`password\`, \`search\`. Phones change keyboards; browsers validate and autofill.
3. **\`name\` is what gets submitted.** A control without \`name\` is invisible to the server — the most common "my form sends nothing" bug.
4. **\`autocomplete\` is a gift.** \`email\`, \`name\`, \`one-time-code\`, \`current-password\` let password managers work.

### Group related controls

${html(`<fieldset>
  <legend>Notify me about</legend>
  <label><input type="checkbox" name="news" /> News</label>
  <label><input type="checkbox" name="releases" /> Releases</label>
</fieldset>`)}

\`<fieldset>\` + \`<legend>\` gives the group a name that is read with each control inside it — the accessible answer to "which notifications?"`,

      exercises: [
        {
          type: "mcq",
          prompt: "Why is a placeholder not a substitute for a label?",
          options: [
            "It vanishes while typing and is not reliably announced as the control's name",
            "It cannot be styled",
            "It is ignored by screen readers entirely but works for everyone else",
          ],
          answer: 0,
          explanation:
            "Placeholders disappear on input and their use as an accessible name is inconsistent. A `<label>` is persistent and clickable.",
        },
      ],
    },
    {
      id: "ht-7",
      title: "Native validation, and where it ends",
      minutes: 9,
      md: `Browsers validate before submitting and block the request when a constraint fails. Free behaviour, if you use the right attributes.

${html(`<input type="email" name="email" required />
<input type="password" name="password" minlength="8" required />
<input type="number" name="age" min="13" max="120" />
<input type="text" name="handle" pattern="[a-z0-9_]{3,20}" />`)}

- \`required\`, \`minlength\`/\`maxlength\`, \`min\`/\`max\`, \`pattern\`, \`type\`.
- The message and its language come from the browser — which is why native validation reads naturally on a phone and is impossible to style consistently across browsers.

### Controlling the message

${js(`const input = document.querySelector('#handle');

input.addEventListener('input', () => {
  const taken = ['admin', 'root'].includes(input.value);
  input.setCustomValidity(taken ? 'That handle is already taken.' : '');
});`)}

\`setCustomValidity\` must be **cleared** on every change, or the field stays invalid forever. That single omission is behind most "the form will not submit and shows no error" reports.

### Native is not enough on its own

- Server-side validation is mandatory: HTML can be skipped entirely by a scripted client.
- Native messages are terse ("Please match the requested format"). Pair \`pattern\` with visible helper text that says what the format *is*.
- \`novalidate\` on the form turns validation off so you can render your own messages — only do that if you actually implement equivalent checks.

**Rule:** use the attributes for the cheap wins, keep server validation authoritative, and never rely on a red border alone (colour is not a message).`,

      exercises: [
        {
          type: "fill-blank",
          prompt: "Require between 3 and 20 characters of lowercase letters, digits or underscore.",
          template: `<input pattern="___" />`,
          blanks: [
            {
              options: ["[a-z0-9_]{3,20}", "[a-z0-9_]{3,}", "*{3,20}"],
              answer: "[a-z0-9_]{3,20}",
            },
          ],
          explanation:
            "`pattern` is a regular expression matched against the whole value, so the anchors are implicit.",
        },
      ],
    },
    {
      id: "ht-8",
      title: "Images, video and audio without the guesswork",
      minutes: 10,
      md: `### \`alt\` is content, not a checkbox

- **Informative image** → describe what it conveys: \`alt="Bar chart: latency drops 40% after caching"\`.
- **Decorative image** → \`alt=""\` (empty, not missing). Empty tells a screen reader to skip it.
- **Image inside a link** → the alt becomes the link text; describe the destination, not the picture.
- Never start with "Image of" — the role is already announced.

${html(`<img src="/chart.png" alt="Latency by week: 210 ms to 124 ms after caching" width="640" height="360" />`)}

\`width\` and \`height\` are not cosmetic: with them the browser reserves the space, and the page does not jump as images arrive (CLS).

### Responsive images

${html(`<img
  src="/hero-800.jpg"
  srcset="/hero-400.jpg 400w, /hero-800.jpg 800w, /hero-1600.jpg 1600w"
  sizes="(min-width: 900px) 800px, 100vw"
  alt="Dashboard with three charts"
  loading="lazy"
  decoding="async"
/>`)}

The browser picks a candidate from \`srcset\` using \`sizes\`. \`loading="lazy"\` defers off-screen images — but never on the hero image, which is what the page is waiting for.

### Video and audio

${html(`<video controls width="640" poster="/poster.jpg" preload="metadata">
  <source src="/demo.webm" type="video/webm" />
  <source src="/demo.mp4" type="video/mp4" />
  <track kind="captions" src="/demo.en.vtt" srclang="en" label="English" default />
  Your browser cannot play this video.
</video>`)}

\`controls\` and \`<track kind="captions">\` are the two non-negotiables: without captions, the content does not exist for deaf and hard-of-hearing users — and for anyone watching muted.`,

      exercises: [
        {
          type: "mcq",
          prompt: "What is the correct `alt` for a purely decorative divider image?",
          options: [
            'alt="" — an empty alt tells assistive tech to skip it',
            'alt="decorative" — so the user knows',
            "Omit the alt attribute entirely",
          ],
          answer: 0,
          explanation:
            "An empty alt marks the image as decorative. A missing alt makes screen readers fall back to the file name, which is noise.",
        },
      ],
    },
    {
      id: "ht-9",
      title: "Build: one semantic page",
      minutes: 20,
      md: `Put the whole section together. The requirements are the exercise — write the markup, open it in a browser, then check it against the DOM and the accessibility tree.

### What to build

A single article page with:

- a site header containing a named \`<nav>\`
- a \`<main>\` with one \`<h1>\`, an intro paragraph, and a list of steps
- an \`<article>\` with a \`<figure>\` + \`<figcaption>\`
- a sidebar \`<aside>\` with related links
- a comment form: labelled email input, a textarea with a label, a submit button
- a footer

### Requirements

1. Exactly one \`<main>\` and one \`<h1>\`; heading levels never skip.
2. Every form control has an associated \`<label>\`.
3. The image has meaningful \`alt\`, \`width\` and \`height\`.
4. The nav has \`aria-label="Main"\`.
5. No element is used for its default appearance alone — \`<h2>\` because it is a section heading, not because it is large.

### Checking it

- DevTools → Elements: confirm the tree matches what you wrote.
- DevTools → Accessibility (or the Lighthouse a11y audit): every control should have an accessible name.
- Tab through the page: focus should reach the skip target, nav, every control and nothing invisible.`,

      exercises: [
        {
          type: "build",
          prompt: "Write the semantic article page described above.",
          requirements: [
            "One <main>, one <h1>, no skipped heading levels",
            "Header with a <nav aria-label=\"Main\">",
            "An <article> containing a <figure> with <figcaption>",
            "An <aside> of related links and a <footer>",
            "A form whose email input, textarea and submit button are all labelled",
            "Image has alt, width and height attributes",
          ],
          starterCode: `<!doctype html>
<html lang="en">
  <head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1" />
    <title>CSS Grid, explained</title>
  </head>
  <body>
    <!-- header + nav -->

    <!-- main: h1, intro, ordered list of steps -->

    <!-- article: figure + figcaption -->

    <!-- aside: related links -->

    <!-- form: email, textarea, submit -->

    <!-- footer -->
  </body>
</html>`,
          hints: [
            "Start with the landmarks (header, nav, main, aside, footer) and only then fill them in.",
            "The label/control pair is `for=\"id\"` on the label and a matching `id` on the control; wrapping the control inside the label also works.",
            "The figure's caption is visible text in `<figcaption>`, not part of `alt`.",
          ],
          solution: `<body>
  <header>
    <strong>CodeVit</strong>
    <nav aria-label="Main">
      <ul>
        <li><a href="/learn">Learn</a></li>
        <li><a href="/build">Build</a></li>
      </ul>
    </nav>
  </header>

  <main>
    <article>
      <h1>CSS Grid, explained</h1>
      <p>Grid gives you two axes and explicit tracks.</p>

      <h2>Steps</h2>
      <ol>
        <li>Declare <code>display: grid</code>.</li>
        <li>Describe the columns.</li>
        <li>Let the rows size themselves.</li>
      </ol>

      <figure>
        <img
          src="/grid-tracks.png"
          alt="A three-column grid with a gap between tracks"
          width="640"
          height="360"
        />
        <figcaption>Three equal tracks, one gap.</figcaption>
      </figure>

      <section aria-labelledby="comments">
        <h2 id="comments">Comments</h2>
        <form action="/comments" method="post">
          <label for="email">Email</label>
          <input id="email" name="email" type="email" autocomplete="email" required />

          <label for="body">Comment</label>
          <textarea id="body" name="body" rows="4" required></textarea>

          <button type="submit">Post</button>
        </form>
      </section>
    </article>

    <aside aria-label="Related">
      <h2>Related</h2>
      <ul>
        <li><a href="/learn/css">CSS track</a></li>
      </ul>
    </aside>
  </main>

  <footer><p>© CodeVit</p></footer>
</body>`,
        },
      ],
    },
  ],
};
