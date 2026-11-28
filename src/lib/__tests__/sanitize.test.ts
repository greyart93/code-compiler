import { describe, expect, it } from "vitest";
import { sanitizeMarkdown, sanitizeRichHtml } from "../sanitize";

describe("sanitizeRichHtml", () => {
  it("keeps the prose the editor actually produces", () => {
    const input =
      '<h2>Loan</h2><p>Use <strong>bold</strong>, <em>italics</em> and <a href="https://example.com">a link</a>.</p><ul><li>one</li></ul>';
    expect(sanitizeRichHtml(input)).toBe(
      '<h2>Loan</h2><p>Use <strong>bold</strong>, <em>italics</em> and <a href="https://example.com" target="_blank" rel="nofollow noopener noreferrer">a link</a>.</p><ul><li>one</li></ul>'
    );
  });

  it("keeps images, tables and language-tagged code blocks", () => {
    const html =
      '<img src="https://example.com/a.png" alt="a"><table><tbody><tr><th colspan="2">h</th></tr><tr><td>c</td></tr></tbody></table><pre><code class="language-dockerfile">FROM node</code></pre>';
    const out = sanitizeRichHtml(html);
    expect(out).toContain('src="https://example.com/a.png"');
    expect(out).toContain("<table>");
    expect(out).toContain('class="language-dockerfile"');
  });

  it("keeps the writer-typed file name on a code block", () => {
    const out = sanitizeRichHtml(
      '<pre data-file="app/api/chat/route.ts"><code class="language-typescript">x</code></pre>'
    );
    expect(out).toContain('data-file="app/api/chat/route.ts"');
  });

  it("strips scripts, handlers and javascript: urls", () => {
    const out = sanitizeRichHtml(
      '<p onclick="steal()">hi</p><script>alert(1)</script><img src=x onerror="alert(2)"><a href="javascript:alert(3)">x</a>'
    );
    expect(out).not.toMatch(/onclick|onerror|<script|javascript:/i);
    expect(out).toContain("hi");
  });

  it("drops iframes and style tags", () => {
    const out = sanitizeRichHtml('<iframe src="https://evil.test"></iframe><style>body{}</style><p>ok</p>');
    expect(out).toBe("<p>ok</p>");
  });
});

describe("sanitizeMarkdown", () => {
  it("leaves ordinary markdown alone", () => {
    const md = "## Title\n\nSome `code` and a [link](https://example.com).\n\n```python\nprint(1)\n```";
    expect(sanitizeMarkdown(md)).toBe(md);
  });

  it("removes embedded html attacks but keeps the prose", () => {
    const out = sanitizeMarkdown(
      "<img src=x onerror=\"alert(1)\">hello <b>world</b><script>alert(2)</script>"
    );
    expect(out).not.toMatch(/onerror|<img|<script/i);
    expect(out).toContain("hello");
    expect(out).toContain("<b>world</b>");
  });
});
