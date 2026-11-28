import { describe, expect, it } from "vitest";
// @tiptap/react re-exports the core helpers; @tiptap/core is not a direct dep
import { getSchema } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import { CodeBlockWithFile } from "../code-block-with-file";
import { lowlight } from "../highlight";

/**
 * The writer's code-block name is a node attribute, so it has to survive the
 * editor schema: without it TipTap drops `data-file` on load and every saved
 * post loses its label.
 */
describe("CodeBlockWithFile", () => {
  const schema = getSchema([
    StarterKit.configure({ codeBlock: false }),
    CodeBlockWithFile.configure({ lowlight, defaultLanguage: "plaintext" }),
  ]);

  it("adds a file attribute without losing the language one", () => {
    const attrs = schema.nodes.codeBlock.spec.attrs ?? {};
    expect(Object.keys(attrs)).toContain("file");
    expect(attrs.file.default).toBeNull();
    expect(Object.keys(attrs)).toContain("language");
  });

  it("keeps the lowlight code block content model", () => {
    expect(schema.nodes.codeBlock.spec.content).toBe("text*");
    expect(schema.nodes.codeBlock.isBlock).toBe(true);
  });
});
