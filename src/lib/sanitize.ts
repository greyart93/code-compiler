import sanitizeHtml from "sanitize-html";

/**
 * Every body a reader sees from another user runs through here on write:
 * essays, guide sections, questions, answers, replies and notes.
 *
 * The editors produce TipTap HTML, but the API accepts any string, and
 * `RichContent` renders it with `dangerouslySetInnerHTML`. Without this, a
 * signed-in user could publish `<img src=x onerror="…">` and run code in every
 * visitor's session. Allow by name — never block by name.
 */
const RICH: sanitizeHtml.IOptions = {
  allowedTags: [
    "p",
    "br",
    "hr",
    "h1",
    "h2",
    "h3",
    "h4",
    "h5",
    "h6",
    "ul",
    "ol",
    "li",
    "blockquote",
    "pre",
    "code",
    "span",
    "strong",
    "b",
    "em",
    "i",
    "u",
    "s",
    "a",
    "img",
    "figure",
    "figcaption",
    "table",
    "thead",
    "tbody",
    "tfoot",
    "tr",
    "th",
    "td",
    "div",
    "details",
    "summary",
  ],
  allowedAttributes: {
    a: ["href", "title", "target", "rel"],
    img: ["src", "alt", "title", "width", "height"],
    th: ["colspan", "rowspan", "scope"],
    td: ["colspan", "rowspan"],
    ol: ["start"],
    details: ["open"],
    code: ["class"],
    // data-file is the writer-typed name shown above a code block
    pre: ["class", "data-file"],
    span: ["class"],
    div: ["class"],
    figure: ["class"],
  },
  // `language-*` is TipTap's fence tag, `hljs-*` is highlight.js output.
  allowedClasses: {
    code: ["language-*"],
    pre: ["language-*"],
    span: ["hljs-*"],
    figure: ["zoom-figure"],
    div: ["code-block"],
  },
  allowedSchemes: ["http", "https", "mailto"],
  allowedSchemesByTag: { img: ["http", "https"], a: ["http", "https", "mailto"] },
  allowProtocolRelative: false,
  // Links open in a new tab without handing the opener to the target.
  transformTags: {
    a: (tagName, attribs) => ({
      tagName,
      attribs: { ...attribs, target: "_blank", rel: "nofollow noopener noreferrer" },
    }),
  },
};

export function sanitizeRichHtml(html: string): string {
  return sanitizeHtml(html, RICH);
}

/**
 * Markdown bodies hold the text plus a little inline HTML (a `<br>`, a
 * `<details>`). Keep that shape, drop scripts, event handlers and javascript:
 * URLs, so `marked` later renders something inert.
 */
const MARKDOWN: sanitizeHtml.IOptions = {
  allowedTags: [
    "p",
    "br",
    "b",
    "i",
    "em",
    "strong",
    "s",
    "u",
    "sub",
    "sup",
    "code",
    "pre",
    "blockquote",
    "ul",
    "ol",
    "li",
    "a",
    "details",
    "summary",
    "hr",
  ],
  allowedAttributes: {
    a: ["href", "title"],
    details: ["open"],
    code: ["class"],
    pre: ["class"],
  },
  allowedClasses: { code: ["language-*"], pre: ["language-*"] },
  allowedSchemes: ["http", "https", "mailto"],
  allowProtocolRelative: false,
};

export function sanitizeMarkdown(markdown: string): string {
  return sanitizeHtml(markdown, MARKDOWN);
}
