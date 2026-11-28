"use client";

import dynamic from "next/dynamic";
import { Fragment, useEffect, useImperativeHandle, useRef, useState, type CSSProperties, type PointerEvent as ReactPointerEvent, type Ref } from "react";
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  ExternalLink,
  Eye,
  EyeOff,
  Maximize2,
  Minimize2,
  RotateCw,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { webDocument, type WebFiles } from "@/lib/web-playground";

const AceEditor = dynamic(() => import("@/app/_editor/(AceEditor)/page"), {
  ssr: false,
  loading: () => (
    <div className="flex h-full items-center justify-center text-sm text-muted-foreground">
      Loading editor…
    </div>
  ),
});

type Placement = "left" | "right" | "top" | "bottom";
type PaneKey = "html" | "css" | "js";
type Drag = { kind: "main" } | { kind: "pane"; index: 0 | 1 };

const PANES: { key: PaneKey; label: string; file: string; mode: string }[] = [
  { key: "html", label: "HTML", file: "index.html", mode: "html" },
  { key: "css", label: "CSS", file: "styles.css", mode: "css" },
  { key: "js", label: "JS", file: "script.js", mode: "javascript" },
];

const PLACEMENTS: { value: Placement; label: string; Icon: typeof ArrowLeft }[] = [
  { value: "left", label: "Preview on the left", Icon: ArrowLeft },
  { value: "right", label: "Preview on the right", Icon: ArrowRight },
  { value: "top", label: "Preview on top", Icon: ArrowUp },
  { value: "bottom", label: "Preview at the bottom", Icon: ArrowDown },
];

const LAYOUT_KEY = "pg-web-layout";
const MIN_SPLIT = 22;
const MAX_SPLIT = 82;
const MIN_PANE = 12;

export type WebWorkspaceHandle = { run: () => void };

export function WebWorkspace({
  files,
  onChange,
  fullscreen = false,
  onToggleFullscreen,
  ref,
}: {
  files: WebFiles;
  onChange: (files: WebFiles) => void;
  /** The page owns this so it can also hide the site header and lock scrolling. */
  fullscreen?: boolean;
  onToggleFullscreen?: () => void;
  ref?: Ref<WebWorkspaceHandle>;
}) {
  const [placement, setPlacement] = useState<Placement>("right");
  const [split, setSplit] = useState(58);
  // Editor sizes as a share of the code area, along whichever axis it is laid out.
  const [sizes, setSizes] = useState<[number, number, number]>([40, 28, 32]);
  // Double-clicking a pane's header expands that editor and folds the others
  // down to their headers; double-clicking again restores the previous sizes.
  const [maximized, setMaximized] = useState<PaneKey | null>(null);
  const toggleMaximized = (key: PaneKey) =>
    setMaximized((current) => (current === key ? null : key));
  const [preview, setPreview] = useState(() => webDocument(files));
  // Bumped by Run so the iframe reloads even when the document is unchanged.
  const [reloads, setReloads] = useState(0);
  // The preview alone can fill the screen to check the UI, or be folded away
  // to give the editors the whole slab. Neither choice is remembered.
  const [previewFullscreen, setPreviewFullscreen] = useState(false);
  const [previewHidden, setPreviewHidden] = useState(false);

  // Escape leaves preview fullscreen first; stopping the capture-phase event
  // keeps the page's own fullscreen handler from closing the whole workspace.
  useEffect(() => {
    if (!previewFullscreen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      event.stopPropagation();
      setPreviewFullscreen(false);
    };
    window.addEventListener("keydown", onKey, true);
    return () => window.removeEventListener("keydown", onKey, true);
  }, [previewFullscreen]);

  const areaRef = useRef<HTMLDivElement | null>(null);
  const codeRef = useRef<HTMLDivElement | null>(null);
  const dragRef = useRef<Drag | null>(null);
  const restoredRef = useRef(false);

  // Live-ish preview: a short debounce keeps typing smooth in large documents.
  useEffect(() => {
    const timer = window.setTimeout(() => setPreview(webDocument(files)), 350);
    return () => window.clearTimeout(timer);
  }, [files]);

  const run = () => {
    setPreview(webDocument(files));
    setReloads((value) => value + 1);
  };

  // A blob URL shows the rendered page on its own, without the editor.
  const openInNewTab = () => {
    const url = URL.createObjectURL(new Blob([webDocument(files)], { type: "text/html" }));
    window.open(url, "_blank", "noopener,noreferrer");
    window.setTimeout(() => URL.revokeObjectURL(url), 60_000);
  };

  useImperativeHandle(ref, () => ({ run }), [files]);

  // ── layout, remembered between visits ──────────────────────────────────
  useEffect(() => {
    try {
      const saved = JSON.parse(window.localStorage.getItem(LAYOUT_KEY) ?? "null") as
        | { placement?: Placement; split?: number; sizes?: number[] }
        | null;
      if (saved?.placement && PLACEMENTS.some((entry) => entry.value === saved.placement)) {
        setPlacement(saved.placement);
      }
      if (typeof saved?.split === "number") {
        setSplit(Math.min(MAX_SPLIT, Math.max(MIN_SPLIT, saved.split)));
      }
      if (Array.isArray(saved?.sizes) && saved.sizes.length === 3) {
        const [a, b, c] = saved.sizes;
        if ([a, b, c].every((value) => typeof value === "number")) {
          setSizes([a, b, c] as [number, number, number]);
        }
      }
    } catch {
      // a corrupt layout is not worth an error — the defaults are fine
    }
    restoredRef.current = true;
  }, []);

  useEffect(() => {
    if (!restoredRef.current) return;
    window.localStorage.setItem(LAYOUT_KEY, JSON.stringify({ placement, split, sizes }));
  }, [placement, split, sizes]);

  // ── drag to resize ─────────────────────────────────────────────────────
  const beginDrag = (drag: Drag) => (event: ReactPointerEvent<HTMLDivElement>) => {
    event.preventDefault();
    dragRef.current = drag;
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const onDragMove = (event: ReactPointerEvent<HTMLDivElement>) => {
    const drag = dragRef.current;
    const area = areaRef.current;
    if (!drag || !area) return;

    // The divider's own shape tells us the axis, including at breakpoints where
    // the layout switches between a row and a column.
    const divider = event.currentTarget.getBoundingClientRect();
    const horizontal = divider.height >= divider.width;
    const rect = area.getBoundingClientRect();

    if (drag.kind === "main") {
      const codeFirst = placement === "right" || placement === "top";
      const ratio = horizontal
        ? codeFirst
          ? (event.clientX - rect.left) / rect.width
          : (rect.right - event.clientX) / rect.width
        : codeFirst
          ? (event.clientY - rect.top) / rect.height
          : (rect.bottom - event.clientY) / rect.height;
      setSplit(Math.min(MAX_SPLIT, Math.max(MIN_SPLIT, ratio * 100)));
      return;
    }

    const code = codeRef.current;
    if (!code) return;
    const codeRect = code.getBoundingClientRect();
    const position = horizontal
      ? ((event.clientX - codeRect.left) / codeRect.width) * 100
      : ((event.clientY - codeRect.top) / codeRect.height) * 100;

    const index = drag.index;
    setSizes((previous) => {
      const start = index === 0 ? 0 : previous[0];
      const pair = previous[index] + previous[index + 1];
      const next = Math.min(pair - MIN_PANE, Math.max(MIN_PANE, position - start));
      const updated: [number, number, number] = [...previous];
      updated[index] = next;
      updated[index + 1] = pair - next;
      return updated;
    });
  };

  const endDrag = (event: ReactPointerEvent<HTMLDivElement>) => {
    dragRef.current = null;
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
  };

  // Editors stack in a column unless the preview sits above/below them.
  const sidePreview = placement === "left" || placement === "right";

  return (
    <div
      className={cn(
        "flex min-h-0 flex-1 flex-col overflow-hidden bg-[#0b0c0f]",
        fullscreen
          ? "fixed inset-0 z-40 rounded-none border-0 shadow-none"
          : "rounded-2xl border border-border shadow-[0_24px_70px_-45px_rgba(0,0,0,0.55)]"
      )}
    >
      {/* ── layout bar ─────────────────────────────────────────────── */}
      <div className="flex h-10 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-white/[0.03] px-3">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex items-center gap-1.5" aria-hidden>
            <span className="size-2 rounded-full bg-[#ff5f57]/80" />
            <span className="size-2 rounded-full bg-[#febc2e]/80" />
            <span className="size-2 rounded-full bg-[#28c840]/80" />
          </span>
          <span className="ml-1 hidden truncate font-mono text-[11px] text-white/45 sm:block">
            HTML · CSS · JS
          </span>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span className="mono-label hidden !text-[8.5px] !text-white/25 sm:inline">preview</span>
          {PLACEMENTS.map(({ value, label, Icon }) => (
            <button
              key={value}
              type="button"
              onClick={() => setPlacement(value)}
              aria-label={label}
              aria-pressed={placement === value}
              title={label}
              className={cn(
                "grid size-7 place-items-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/30",
                placement === value
                  ? "bg-white/[0.09] text-white"
                  : "text-white/35 hover:bg-white/10 hover:text-white/80"
              )}
            >
              <Icon className="size-3.5" />
            </button>
          ))}
          <span className="mx-0.5 h-3.5 w-px bg-white/10" />
          <button
            type="button"
            onClick={() => {
              setPreviewFullscreen(false);
              setPreviewHidden((value) => !value);
            }}
            aria-label={previewHidden ? "Show preview" : "Hide preview"}
            aria-pressed={!previewHidden}
            title={previewHidden ? "Show preview" : "Hide preview"}
            className={cn(
              "grid size-7 place-items-center rounded-md transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/30",
              previewHidden
                ? "text-white/35 hover:bg-white/10 hover:text-white"
                : "bg-white/[0.09] text-white"
            )}
          >
            {previewHidden ? <Eye className="size-3.5" /> : <EyeOff className="size-3.5" />}
          </button>
          <button
            type="button"
            onClick={() => {
              setPreviewHidden(false);
              run();
            }}
            aria-label="Reload preview"
            title="Reload preview"
            className="grid size-7 place-items-center rounded-md text-white/35 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/30"
          >
            <RotateCw className="size-3.5" />
          </button>
          {onToggleFullscreen && (
            <>
              <span className="mx-0.5 h-3.5 w-px bg-white/10" />
              <button
                type="button"
                onClick={onToggleFullscreen}
                aria-label={fullscreen ? "Exit fullscreen" : "Fullscreen"}
                title={fullscreen ? "Exit fullscreen (Esc)" : "Fullscreen"}
                className="grid size-7 place-items-center rounded-md text-white/35 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/30"
              >
                {fullscreen ? <Minimize2 className="size-3.5" /> : <Maximize2 className="size-3.5" />}
              </button>
            </>
          )}
        </div>
      </div>

      <div
        ref={areaRef}
        className={cn(
          "flex min-h-0 flex-1",
          placement === "right"
            ? "flex-col lg:flex-row"
            : placement === "left"
              ? "flex-col lg:flex-row-reverse"
              : placement === "top"
                ? "flex-col"
                : "flex-col-reverse"
        )}
      >
        {/* ── the three editors ───────────────────────────────────── */}
        <div
          ref={codeRef}
          className={cn("flex min-h-0 min-w-0", sidePreview ? "flex-col" : "flex-col lg:flex-row")}
          style={
            previewHidden
              ? { flex: "1 1 100%" }
              : ({ flex: `0 0 ${split}%`, flexBasis: `${split}%` } as CSSProperties)
          }
        >
          {PANES.map((pane, index) => {
            const expanded = maximized === pane.key;
            const collapsed = maximized !== null && !expanded;
            return (
            <Fragment key={pane.key}>
              <section
                className="flex min-h-0 min-w-0 flex-col"
                style={
                  (expanded
                    ? { flex: "1 1 auto" }
                    : collapsed
                      ? { flex: "0 0 auto" }
                      : { flex: `0 0 ${sizes[index]}%`, flexBasis: `${sizes[index]}%` }) as CSSProperties
                }
              >
                <div
                  onDoubleClick={() => toggleMaximized(pane.key)}
                  className={cn(
                    "group/head flex h-8 shrink-0 select-none items-center justify-between gap-2 border-b border-white/10 px-2.5 transition-colors",
                    expanded ? "bg-white/[0.07]" : "bg-white/[0.02] hover:bg-white/[0.05]"
                  )}
                >
                  <span
                    className={cn(
                      "truncate font-mono text-[10.5px]",
                      expanded ? "text-white/70" : collapsed ? "text-white/35" : "text-white/50"
                    )}
                  >
                    {pane.file}
                  </span>
                  <span className="flex shrink-0 items-center gap-1.5">
                    <span className="mono-label !text-[8px] !text-white/25">{pane.label}</span>
                    <button
                      type="button"
                      onClick={(event) => {
                        // A fast double click on the button must not toggle twice.
                        if (event.detail > 1) return;
                        toggleMaximized(pane.key);
                      }}
                      aria-expanded={expanded}
                      aria-label={
                        expanded ? `Collapse ${pane.file}` : `Expand ${pane.file}`
                      }
                      title={expanded ? "Collapse this editor" : "Expand this editor"}
                      className={cn(
                        "grid size-5 place-items-center rounded text-white/40 transition-[color,background-color,opacity] hover:bg-white/10 hover:text-white focus-visible:opacity-100 focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/30",
                        !expanded && "opacity-0 group-hover/head:opacity-100 group-focus-within/head:opacity-100"
                      )}
                    >
                      {expanded ? <Minimize2 className="size-3" /> : <Maximize2 className="size-3" />}
                    </button>
                  </span>
                </div>
                {!collapsed && (
                <div className="relative min-h-0 flex-1">
                  <div className="absolute inset-0 overflow-hidden">
                    <AceEditor
                      language={pane.mode}
                      theme="monokai"
                      scode={files[pane.key]}
                      onValueChange={(value) => onChange({ ...files, [pane.key]: value })}
                      onRun={run}
                      height="100%"
                      fontSize={13}
                    />
                  </div>
                </div>
                )}
              </section>

              {index < PANES.length - 1 && !maximized && (
                <div
                  role="separator"
                  aria-orientation={sidePreview ? "horizontal" : "vertical"}
                  title="Drag to resize"
                  onPointerDown={beginDrag({ kind: "pane", index: index as 0 | 1 })}
                  onPointerMove={onDragMove}
                  onPointerUp={endDrag}
                  onPointerCancel={endDrag}
                  className={cn(
                    "group relative flex shrink-0 touch-none items-center justify-center",
                    sidePreview
                      ? "h-1.5 w-full cursor-row-resize"
                      : "h-1.5 w-full cursor-row-resize lg:h-auto lg:w-1.5 lg:cursor-col-resize"
                  )}
                >
                  <span
                    className={cn(
                      "bg-white/10 transition-colors group-hover:bg-primary/60",
                      sidePreview ? "h-px w-full" : "h-px w-full lg:h-full lg:w-px"
                    )}
                  />
                </div>
              )}
            </Fragment>
            );
          })}
        </div>

        {/* ── divider between code and preview ────────────────────── */}
        {!previewHidden && (
        <div
          role="separator"
          aria-orientation={sidePreview ? "vertical" : "horizontal"}
          title="Drag to resize"
          onPointerDown={beginDrag({ kind: "main" })}
          onPointerMove={onDragMove}
          onPointerUp={endDrag}
          onPointerCancel={endDrag}
          className={cn(
            "group relative flex shrink-0 touch-none items-center justify-center",
            sidePreview
              ? "h-1.5 w-full cursor-row-resize lg:h-auto lg:w-1.5 lg:cursor-col-resize"
              : "h-1.5 w-full cursor-row-resize"
          )}
        >
          <span
            className={cn(
              "bg-white/10 transition-colors group-hover:bg-primary/60",
              sidePreview ? "h-px w-full lg:h-full lg:w-px" : "h-px w-full"
            )}
          />
        </div>
        )}

        {/* ── preview ────────────────────────────────────────────── */}
        {!previewHidden && (
        <section
          className={cn(
            "flex min-h-0 min-w-0 flex-col overflow-hidden",
            previewFullscreen ? "fixed inset-0 z-50 border-0" : "flex-1"
          )}
        >
          <div className="flex h-8 shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#0b0c0f] px-2.5">
            <span className="mono-label !text-[8px] !text-white/25">preview</span>
            <span className="flex items-center gap-0.5">
              <button
                type="button"
                onClick={run}
                aria-label="Reload preview"
                title="Reload preview"
                className="grid size-6 place-items-center rounded text-white/35 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/30"
              >
                <RotateCw className="size-3" />
              </button>
              <button
                type="button"
                onClick={openInNewTab}
                aria-label="Open preview in a new tab"
                title="Open preview in a new tab"
                className="grid size-6 place-items-center rounded text-white/35 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/30"
              >
                <ExternalLink className="size-3" />
              </button>
              <button
                type="button"
                onClick={() => setPreviewFullscreen((value) => !value)}
                aria-pressed={previewFullscreen}
                aria-label={previewFullscreen ? "Exit preview fullscreen" : "Fullscreen preview"}
                title={previewFullscreen ? "Exit preview fullscreen (Esc)" : "Fullscreen preview"}
                className={cn(
                  "grid size-6 place-items-center rounded transition-colors focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/30",
                  previewFullscreen
                    ? "bg-white/[0.09] text-white"
                    : "text-white/35 hover:bg-white/10 hover:text-white"
                )}
              >
                {previewFullscreen ? (
                  <Minimize2 className="size-3" />
                ) : (
                  <Maximize2 className="size-3" />
                )}
              </button>
              <button
                type="button"
                onClick={() => {
                  setPreviewFullscreen(false);
                  setPreviewHidden(true);
                }}
                aria-label="Hide preview"
                title="Hide preview"
                className="grid size-6 place-items-center rounded text-white/35 transition-colors hover:bg-white/10 hover:text-white focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-white/30"
              >
                <EyeOff className="size-3" />
              </button>
            </span>
          </div>
          <div className="min-h-0 flex-1 bg-white">
            <iframe
              key={reloads}
              title="Web preview"
              srcDoc={preview}
              sandbox="allow-scripts allow-forms allow-modals allow-popups"
              className="h-full w-full border-0"
            />
          </div>
        </section>
        )}
      </div>
    </div>
  );
}
