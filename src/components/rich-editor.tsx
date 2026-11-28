"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { EditorContent, useEditor } from "@tiptap/react";
import { Check } from "lucide-react";
import StarterKit from "@tiptap/starter-kit";
import { CodeBlockWithFile } from "@/lib/code-block-with-file";
import Image from "@tiptap/extension-image";
import { TableKit } from "@tiptap/extension-table";
import { BlogEditorToolbar, CODE_LANGS } from "@/components/blog-editor-toolbar";
import { lowlight } from "@/lib/highlight";
import { ImageDialog } from "@/components/editor-image";
import { SlashCommandMenu } from "@/components/editor-slash";
import { CodeLangTag, codeLangLabel } from "@/lib/code-lang-tag";

type LangMenu = { pos: number; top: number; left: number; current: string };

/**
 * The essay editor's writing surface, minus the essay.
 *
 * A guide section is body content only — no title, cover, topic or focus mode —
 * so this reuses the blog's toolbar, slash menu, image dialog and prose
 * extensions, and leaves the essay-only parts out of the strip. Everything it
 * saves is TipTap HTML, which is exactly what `RichContent` renders on the
 * guide page.
 *
 * `value` is only read once, as the starting document: the parent stores what
 * `onChange` hands back, and echoing that back into the editor would fight the
 * cursor.
 */
export function RichEditor({
  value,
  onChange,
  placeholder = "Write this section… type / for headings, lists, images and tables.",
}: {
  value: string;
  onChange: (html: string) => void;
  placeholder?: string;
}) {
  const [imageOpen, setImageOpen] = useState(false);
  const [langMenu, setLangMenu] = useState<LangMenu | null>(null);
  // the slash menu installs its key handler here (the editor is created once)
  const slashKeyRef = useRef<((view: unknown, event: KeyboardEvent) => boolean) | null>(null);
  const slashOpenRef = useRef(false);

  const onChangeRef = useRef(onChange);
  onChangeRef.current = onChange;

  const editor = useEditor({
    extensions: [
      StarterKit.configure({ codeBlock: false }),
      CodeBlockWithFile.configure({ lowlight, defaultLanguage: "plaintext" }),
      // uploads arrive as URLs from the image dialog, base64 is allowed for pastes
      Image.configure({ inline: false, allowBase64: true }),
      TableKit.configure({ table: { resizable: false } }),
      CodeLangTag,
    ],
    content: value || "<p></p>",
    editorProps: {
      attributes: {
        class: "medium-editor min-h-[260px] max-w-none px-4 py-4 text-[15px] focus:outline-none",
        "data-placeholder": placeholder,
      },
      handleKeyDown: (view, event) => slashKeyRef.current?.(view, event) ?? false,
    },
    immediatelyRender: false,
    onUpdate: ({ editor: instance }) => {
      instance.view.dom.setAttribute("data-empty", String(instance.isEmpty));
      onChangeRef.current(instance.getHTML());
    },
    onCreate: ({ editor: instance }) => {
      instance.view.dom.setAttribute("data-empty", String(instance.isEmpty));
    },
  });

  // Clicking a code block's language tag opens the language menu. Capture +
  // preventDefault keeps ProseMirror from moving the caret to the widget.
  useEffect(() => {
    if (!editor) return;
    const dom = editor.view.dom;
    const onDown = (event: MouseEvent) => {
      const button = (event.target as HTMLElement).closest?.(".code-lang-tag") as HTMLElement | null;
      if (!button) return;
      event.preventDefault();
      event.stopPropagation();

      const pos = Number(button.dataset.codeLangPos);
      if (!Number.isFinite(pos)) return;

      const rect = button.getBoundingClientRect();
      const width = 184;
      const height = Math.min(300, CODE_LANGS.length * 30 + 44);
      const below = window.innerHeight - rect.bottom;
      const top = below < height + 16 ? Math.max(8, rect.top - height - 6) : rect.bottom + 6;
      const left = Math.min(Math.max(8, rect.right - width), window.innerWidth - width - 8);

      setLangMenu({
        pos,
        top,
        left,
        current: codeLangLabel(editor.state.doc.nodeAt(pos)?.attrs.language as string | undefined),
      });
    };

    dom.addEventListener("mousedown", onDown, true);
    return () => dom.removeEventListener("mousedown", onDown, true);
  }, [editor]);

  // dismiss the language menu on an outside click, Escape or any scroll
  useEffect(() => {
    if (!langMenu) return;
    const onDown = (event: MouseEvent) => {
      if ((event.target as HTMLElement).closest?.(".code-lang-menu")) return;
      setLangMenu(null);
    };
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setLangMenu(null);
    };
    const dismiss = () => setLangMenu(null);
    window.addEventListener("mousedown", onDown);
    window.addEventListener("keydown", onKey);
    window.addEventListener("scroll", dismiss, true);
    window.addEventListener("resize", dismiss);
    return () => {
      window.removeEventListener("mousedown", onDown);
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("scroll", dismiss, true);
      window.removeEventListener("resize", dismiss);
    };
  }, [langMenu]);

  const applyCodeLang = (language: string) => {
    if (!langMenu) return;
    editor
      ?.chain()
      .focus()
      .setNodeSelection(langMenu.pos)
      .updateAttributes("codeBlock", { language })
      .run();
    setLangMenu(null);
  };

  if (!editor) {
    return <div aria-hidden className="min-h-[300px] rounded-2xl border border-border bg-card" />;
  }

  return (
    <div className="min-w-0">
      <BlogEditorToolbar
        editor={editor}
        onInsertImage={() => setImageOpen(true)}
        onInsertTable={() =>
          editor.chain().focus().insertTable({ rows: 3, cols: 3, withHeaderRow: true }).run()
        }
      />

      <div className="mt-2 overflow-hidden rounded-2xl border border-border bg-card">
        <EditorContent editor={editor} />
      </div>

      <SlashCommandMenu
        editor={editor}
        enabled
        keyHandlerRef={slashKeyRef}
        openRef={slashOpenRef}
        onInsertImage={() => setImageOpen(true)}
      />

      <ImageDialog
        open={imageOpen}
        onClose={() => setImageOpen(false)}
        onInsert={({ src, alt }) => {
          editor.chain().focus().setImage({ src, alt }).run();
          setImageOpen(false);
        }}
      />

      {langMenu &&
        createPortal(
          <div
            role="listbox"
            aria-label="Code language"
            className="code-lang-menu fixed z-[110] w-[184px] overflow-hidden rounded-xl border border-border bg-popover p-1.5 shadow-xl"
            style={{ top: langMenu.top, left: langMenu.left }}
            onMouseDown={(event) => event.stopPropagation()}
          >
            <p className="px-1.5 pb-1 pt-0.5 text-[10px] font-medium uppercase tracking-[0.12em] text-muted-foreground">
              Code language
            </p>
            <div className="max-h-[266px] overflow-y-auto">
              {CODE_LANGS.map((language) => {
                const active = codeLangLabel(language) === langMenu.current;
                return (
                  <button
                    key={language}
                    type="button"
                    role="option"
                    aria-selected={active}
                    onMouseDown={(event) => {
                      event.preventDefault();
                      applyCodeLang(language);
                    }}
                    className={
                      "flex w-full items-center justify-between gap-2 rounded-lg px-2.5 py-[6px] text-left text-[12.5px] transition-colors " +
                      (active
                        ? "bg-accent text-accent-foreground"
                        : "text-foreground hover:bg-muted")
                    }
                  >
                    <span>{language === "c_cpp" ? "cpp" : language}</span>
                    {active && <Check className="size-3.5 shrink-0" />}
                  </button>
                );
              })}
            </div>
          </div>,
          document.body
        )}
    </div>
  );
}
