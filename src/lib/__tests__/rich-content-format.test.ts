import { describe, expect, it } from "vitest";
import { richContentHtml } from "../rich-content-format";

/** How the decision shows up: HTML is passed through, markdown is parsed. */
const asMarkdown = (input: string) => richContentHtml(input) !== input;

describe("richContentHtml", () => {
  it("treats a guide as markdown when only a fence quotes HTML", () => {
    // The React roadmap case: the section's example is markup, in a fence.
    const guide = [
      "## Your first component",
      "",
      "A component is a function that returns markup:",
      "",
      "```html",
      "<h1>Hello</h1>",
      "```",
      "",
      "Save it and the page reloads.",
    ].join("\n");

    const out = richContentHtml(guide);

    expect(asMarkdown(guide)).toBe(true);
    // the fence became a real code block, and its markup stayed text
    expect(out).toContain("<pre>");
    expect(out).toContain("&lt;h1&gt;Hello&lt;/h1&gt;");
    expect(out).not.toMatch(/<h1>Hello<\/h1>/);
    expect(out).toContain("<h2");
  });

  it("does not leak fences or asterisks into the parsed output", () => {
    const md = "Some **bold** text.\n\n```bash\nnpm run dev\n```\n";
    const out = richContentHtml(md);

    expect(out).not.toContain("```");
    expect(out).toContain("<strong>bold</strong>");
    expect(out).toContain("<pre>");
  });

  it("ignores HTML that only appears in inline code", () => {
    const md = "Use `<p>` to make a paragraph, and `<div>` to group.";
    expect(asMarkdown(md)).toBe(true);
    expect(richContentHtml(md)).toContain("<code>&lt;p&gt;</code>");
  });

  it("ignores HTML that only appears in an indented code block", () => {
    const md = "Example:\n\n    <section>hi</section>\n\nThat is all.";
    expect(asMarkdown(md)).toBe(true);
    expect(richContentHtml(md)).toContain("<pre><code>");
  });

  it("strips an opening fence even when a later fence quotes another language", () => {
    const md = [
      '```md',
      "   <div>indented inside a fence</div>",
      "```",
      "",
      "Then `<span>` inline.",
      "",
      "Done.",
    ].join("\n");
    expect(asMarkdown(md)).toBe(true);
  });

  it("returns editor HTML untouched", () => {
    const html =
      '<h2>Loan</h2><p>Use <strong>bold</strong>.</p><ul><li>one</li></ul><pre><code class="language-ts">const a = 1;</code></pre>';
    expect(richContentHtml(html)).toBe(html);
  });

  it("sees real HTML even when the post also contains a code fence", () => {
    const html =
      '<p>Install it:</p><pre><code class="language-bash">npm i</code></pre><p>Then run it.</p>';
    expect(richContentHtml(html)).toBe(html);
  });

  it("parses markdown that has no HTML at all", () => {
    const md = "# Title\n\n- one\n- two\n";
    const out = richContentHtml(md);
    expect(out).toContain("<h1>Title</h1>");
    expect(out).toContain("<li>one</li>");
  });
});
