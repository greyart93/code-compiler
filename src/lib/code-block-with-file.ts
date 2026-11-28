import CodeBlockLowlight from "@tiptap/extension-code-block-lowlight";

/**
 * Code blocks with an optional file name.
 *
 * The writer types a path in the editor toolbar ("app/api/chat/route.ts") and
 * it is stored as `data-file` on the `<pre>`, so the reader can show it above
 * the code. `RichContent` and the CSS in globals.css read it; the code text
 * itself is untouched.
 */
export const CodeBlockWithFile = CodeBlockLowlight.extend({
  addAttributes() {
    return {
      ...this.parent?.(),
      file: {
        default: null,
        parseHTML: (element: HTMLElement) => element.getAttribute("data-file"),
        renderHTML: (attributes: Record<string, unknown>) =>
          attributes.file ? { "data-file": attributes.file } : {},
      },
    };
  },
});
