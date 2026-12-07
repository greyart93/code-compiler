import { marked } from "marked";

/**
 * Decides how a stored body is rendered: TipTap HTML as-is, old markdown parsed.
 *
 * Code is stripped before deciding. A markdown guide that shows `<h1>Hello</h1>`
 * inside a fence is still markdown, and treating it as HTML dumps every fence,
 * backtick and asterisk onto the page as literal text — which is exactly what
 * happened to the React roadmap guide.
 *
 * Kept out of the component so the decision can be tested without a DOM.
 */
export function richContentHtml(input: string) {
  const prose = input
    .replace(/^```[^\n]*\n[\s\S]*?^```[^\n]*$/gm, "")
    .replace(/`[^`\n]*`/g, "")
    .replace(/^ {4}\S.*$/gm, "");
  if (/<(p|h[1-6]|ul|ol|li|blockquote|pre|figure|table|div|section)\b[^>]*>/i.test(prose)) {
    return input;
  }
  return marked.parse(input) as string;
}
