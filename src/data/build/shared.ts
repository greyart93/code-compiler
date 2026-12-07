/**
 * Small factories shared by the /build recipe modules.
 *
 * `code()` builds a fenced block from plain string literals, so recipe files
 * never need to escape backticks or `${` inside template literals.
 * `step()` joins its parts with a blank line and keeps step ids stable — they
 * are the localStorage keys for "done", so never rename one.
 */
import type { BuildStep } from "@/data/build-recipes";

export const code = (lang: string, ...lines: string[]) =>
  "```" + lang + "\n" + lines.join("\n") + "\n```";

export const step = (id: string, title: string, ...parts: string[]): BuildStep => ({
  id,
  title,
  md: parts.join("\n\n"),
});
