/**
 * The "Web" playground mode: three source files rendered together in a preview
 * iframe, the way CodePen works.
 *
 * The playground store still holds a single `code` string, so a web project is
 * serialised to JSON and stored there. That keeps Save / Update / shared
 * snippets working without a schema change: opening such a snippet again sees
 * the marker and restores the three editors.
 */

export type WebFiles = { html: string; css: string; js: string };

const WEB_FORMAT = "codevit-web";

export const WEB_STARTER: WebFiles = {
  html: `<div class="card">
  <h1>Hello, web 👋</h1>
  <p>Edit HTML, CSS and JS — the preview updates as you type.</p>
  <button id="ping">Click me</button>
  <p id="count">Clicked 0 times</p>
</div>`,
  css: `body {
  margin: 0;
  min-height: 100vh;
  display: grid;
  place-items: center;
  background: #0b0c0f;
  color: #e8e8ec;
  font-family: ui-sans-serif, system-ui, "Segoe UI", sans-serif;
}

.card {
  max-width: 360px;
  padding: 28px 32px;
  border: 1px solid #26262c;
  border-radius: 16px;
  background: #14151a;
  text-align: center;
}

h1 {
  margin: 0 0 8px;
  font-size: 20px;
}

p {
  margin: 0 0 16px;
  color: #a1a1ab;
  font-size: 14px;
  line-height: 1.6;
}

button {
  padding: 8px 16px;
  border: 1px solid #34343a;
  border-radius: 10px;
  background: #1d1e24;
  color: #fff;
  font: inherit;
  cursor: pointer;
}

button:hover {
  background: #24252c;
}

#count {
  margin: 14px 0 0;
  font-variant-numeric: tabular-nums;
}`,
  js: `let count = 0;
const out = document.getElementById("count");

document.getElementById("ping").addEventListener("click", () => {
  count += 1;
  out.textContent = \`Clicked \${count} time\${count === 1 ? "" : "s"}\`;
});`,
};

/** The store's `code` value for a web project. */
export function serializeWeb(files: WebFiles): string {
  return JSON.stringify({
    format: WEB_FORMAT,
    html: files.html,
    css: files.css,
    js: files.js,
  });
}

/** Read a web project back out of the store, or `null` for any other code. */
export function parseWeb(code: string | null | undefined): WebFiles | null {
  if (!code) return null;
  try {
    const parsed = JSON.parse(code) as unknown;
    if (!parsed || typeof parsed !== "object") return null;
    const project = parsed as Record<string, unknown>;
    if (project.format !== WEB_FORMAT) return null;
    if (
      typeof project.html !== "string" ||
      typeof project.css !== "string" ||
      typeof project.js !== "string"
    ) {
      return null;
    }
    return { html: project.html, css: project.css, js: project.js };
  } catch {
    return null;
  }
}

/** Preview document for the sandboxed iframe. */
export function webDocument(files: WebFiles): string {
  const css = files.css.trim();
  // `</script` may only appear inside a string in valid JS, where this escape is
  // identical — but it stops the user's string from closing the module early.
  const js = files.js.replace(/<\/script/gi, "<\\/script");
  const style = css ? `<style>\n${css}\n</style>` : "";
  const script = files.js.trim() ? `<script>\n${js}\n</script>` : "";
  const markup = files.html;

  // A full document keeps its own <head>/<body>; we only slot the extra files in.
  if (/<html[\s>]/i.test(markup)) {
    let doc = markup;
    if (style) {
      if (/<\/head>/i.test(doc)) {
        doc = doc.replace(/<\/head>/i, `${style}\n</head>`);
      } else if (/<body[\s>]/i.test(doc)) {
        doc = doc.replace(/<body([^>]*)>/i, `<head>\n${style}\n</head>\n<body$1>`);
      } else {
        doc = `${style}\n${doc}`;
      }
    }
    if (script) {
      doc = /<\/body>/i.test(doc)
        ? doc.replace(/<\/body>/i, `${script}\n</body>`)
        : `${doc}\n${script}`;
    }
    return doc;
  }

  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
${style}
</head>
<body>
${markup}
${script}
</body>
</html>`;
}

/** Total lines across the three files, for the playground footer. */
export function webLineCount(files: WebFiles): number {
  return (
    files.html.split("\n").length +
    files.css.split("\n").length +
    files.js.split("\n").length
  );
}
