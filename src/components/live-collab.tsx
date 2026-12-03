"use client";

import { useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Circle,
  Download,
  Eraser,
  Image as ImageIcon,
  Maximize2,
  Minus,
  Minimize2,
  MousePointer2,
  Pencil,
  Redo2,
  Square,
  Trash2,
  Type,
  Undo2,
} from "lucide-react";

// ─── collaborative code buffer ──────────────────────────────────────────────

/**
 * Collaborative code buffer for a live room.
 * Local edits push to the room; remote signals replace the textarea.
 * Uses onEdit(fromRemote) so the owner can throttle server pushes.
 */
export function LiveCodeEditor({
  code,
  lang,
  onEdit,
  label,
}: {
  code: string;
  lang: string | null;
  onEdit: (text: string) => void;
  label?: string;
}) {
  const [value, setValue] = useState(code);
  const remoteRef = useRef(code);

  useEffect(() => {
    if (code !== remoteRef.current) {
      remoteRef.current = code;
      setValue(code);
    }
  }, [code]);

  const change = (v: string) => {
    remoteRef.current = v;
    setValue(v);
    onEdit(v);
  };

  return (
    <div>
      <div className="mb-1.5 flex items-center justify-between text-xs text-muted-foreground">
        <span>{label ?? "Shared code"}</span>
        <span>{lang ?? "plain"}</span>
      </div>
      <textarea
        value={value}
        onChange={(e) => change(e.target.value)}
        spellCheck={false}
        className="h-[420px] w-full resize-none rounded-xl border bg-slate-950 p-4 font-mono text-[13px] leading-relaxed text-slate-200"
        placeholder="Write code here — both sides share this buffer."
      />
    </div>
  );
}

// ─── board model ────────────────────────────────────────────────────────────
// Coordinates are normalised (0…1) so the board looks identical at any size,
// including the 1920×1080 export.

export type Pt = { x: number; y: number };
export type BoardTool =
  | "pen"
  | "eraser"
  | "line"
  | "arrow"
  | "rect"
  | "ellipse"
  | "text"
  | "select";

export type PathElement = {
  id: string;
  kind: "path";
  points: Pt[];
  color: string;
  size: number;
  erase?: boolean;
};
export type ShapeElement = {
  id: string;
  kind: "line" | "arrow" | "rect" | "ellipse";
  from: Pt;
  to: Pt;
  color: string;
  size: number;
};
export type TextElement = {
  id: string;
  kind: "text";
  at: Pt;
  text: string;
  color: string;
  size: number;
};
export type ImageElement = {
  id: string;
  kind: "image";
  from: Pt;
  to: Pt;
  /** downscaled data URL — pasted screenshots and diagrams */
  src: string;
  color: string;
  size: number;
};
export type BoardElement = PathElement | ShapeElement | TextElement | ImageElement;

export type BoardOp =
  | { op: "add"; el: BoardElement }
  | { op: "update"; el: BoardElement }
  | { op: "remove"; id: string }
  | { op: "clear" }
  | { op: "set"; elements: BoardElement[] }
  | { op: "batch"; ops: BoardOp[] };

/** one local action: the board before it and after it */
type BoardStep = { before: BoardElement[]; after: BoardElement[] };

const isNum = (n: unknown): n is number => typeof n === "number" && Number.isFinite(n);
const isPt = (p: unknown): p is Pt => !!p && isNum((p as Pt).x) && isNum((p as Pt).y);

/**
 * Remote elements arrive as parsed JSON from the signal table, which can hold a
 * row written by an older client or a payload trimmed in flight. Validate every
 * field before it reaches the canvas.
 */
export function isBoardElement(value: unknown): value is BoardElement {
  if (!value || typeof value !== "object") return false;
  const el = value as Partial<BoardElement> & { kind?: string };
  if (typeof el.id !== "string" || typeof el.color !== "string" || !isNum(el.size)) return false;
  if (el.kind === "path") return Array.isArray(el.points) && el.points.every(isPt);
  if (el.kind === "line" || el.kind === "arrow" || el.kind === "rect" || el.kind === "ellipse") {
    return isPt(el.from) && isPt(el.to);
  }
  if (el.kind === "text") return isPt(el.at) && typeof el.text === "string";
  if (el.kind === "image") {
    if (!isPt(el.from) || !isPt(el.to) || typeof el.src !== "string") return false;
    // pictures are stored as Media rows and referenced by URL: that is what
    // keeps a board with two screenshots inside the 200 kB snapshot budget
    if (BOARD_IMAGE_SRC.test(el.src)) return true;
    // boards drawn before that still carry their image inline
    return el.src.startsWith("data:image/") && el.src.length <= 160_000;
  }
  return false;
}

export function applyBoardOp(elements: BoardElement[], op: BoardOp): BoardElement[] {
  switch (op.op) {
    case "add":
      return elements.some((e) => e.id === op.el.id) ? elements : [...elements, op.el];
    case "update":
      return elements.map((e) => (e.id === op.el.id ? op.el : e));
    case "remove":
      return elements.filter((e) => e.id !== op.id);
    case "clear":
      return [];
    case "set":
      return op.elements;
    case "batch":
      return op.ops.reduce(applyBoardOp, elements);
  }
}

/** one signal → one op, including a batch of removes/adds from the eraser */
function isBatch(op: unknown): op is BoardOp[] {
  return Array.isArray(op) && op.every((o) => !!o && typeof (o as BoardOp).op === "string");
}

/** turn a room signal into a board op; legacy `stroke` rows become `add` */
export function boardOpFromSignal(type: string, payload: any): BoardOp | null {
  if (type === "clear") return { op: "clear" };
  if (type === "stroke") {
    return isBoardElement(payload?.stroke) ? { op: "add", el: payload.stroke } : null;
  }
  if (type === "board") {
    const op = payload?.op;
    if (op === "clear") return { op: "clear" };
    if (op === "add" && isBoardElement(payload.el)) return { op: "add", el: payload.el };
    if (op === "update" && isBoardElement(payload.el)) return { op: "update", el: payload.el };
    if (op === "remove" && typeof payload.id === "string") return { op: "remove", id: payload.id };
    if (op === "set" && Array.isArray(payload.elements)) {
      return { op: "set", elements: payload.elements.filter(isBoardElement) };
    }
    if (op === "batch") {
      if (!isBatch(payload.ops)) return null;
      const ops: BoardOp[] = [];
      for (const raw of payload.ops as BoardOp[]) {
        if (raw.op === "add" && isBoardElement(raw.el)) ops.push({ op: "add", el: raw.el });
        else if (raw.op === "remove" && typeof raw.id === "string") ops.push({ op: "remove", id: raw.id });
        else if (raw.op === "clear") ops.push({ op: "clear" });
        else if (raw.op === "update" && isBoardElement(raw.el)) ops.push({ op: "update", el: raw.el });
      }
      return ops.length ? { op: "batch", ops } : null;
    }
  }
  return null;
}

// ─── geometry & painting ────────────────────────────────────────────────────

const COLORS = [
  "#111827",
  "#ef4444",
  "#f97316",
  "#eab308",
  "#22c55e",
  "#3b82f6",
  "#8b5cf6",
  "#ec4899",
];

const SIZES = [
  { value: 2, label: "Thin" },
  { value: 4, label: "Medium" },
  { value: 8, label: "Thick" },
];

const TOOLS: { id: BoardTool; label: string; icon: typeof Pencil; hint: string }[] = [
  { id: "pen", label: "Pen", icon: Pencil, hint: "P" },
  { id: "eraser", label: "Eraser", icon: Eraser, hint: "E" },
  { id: "line", label: "Line", icon: Minus, hint: "L" },
  { id: "arrow", label: "Arrow", icon: ArrowUpRight, hint: "A" },
  { id: "rect", label: "Rectangle", icon: Square, hint: "R" },
  { id: "ellipse", label: "Ellipse", icon: Circle, hint: "O" },
  { id: "text", label: "Text", icon: Type, hint: "T" },
  { id: "select", label: "Select", icon: MousePointer2, hint: "V" },
];

const SHORTCUTS: Record<string, BoardTool> = {
  p: "pen",
  e: "eraser",
  l: "line",
  a: "arrow",
  r: "rect",
  o: "ellipse",
  t: "text",
  v: "select",
};

function lineWidth(size: number, w: number) {
  return Math.max(1, (size * w) / 900);
}

function bboxOf(el: BoardElement) {
  if (el.kind === "path") {
    const xs = el.points.map((p) => p.x);
    const ys = el.points.map((p) => p.y);
    return { x0: Math.min(...xs), y0: Math.min(...ys), x1: Math.max(...xs), y1: Math.max(...ys) };
  }
  if (el.kind === "text") {
    return { x0: el.at.x, y0: el.at.y - 0.01, x1: el.at.x + Math.max(0.02, el.text.length * 0.012), y1: el.at.y + 0.03 };
  }
  return {
    x0: Math.min(el.from.x, el.to.x),
    y0: Math.min(el.from.y, el.to.y),
    x1: Math.max(el.from.x, el.to.x),
    y1: Math.max(el.from.y, el.to.y),
  };
}

function hitTest(el: BoardElement, p: Pt, w: number, h: number): boolean {
  const b = bboxOf(el);
  const pad = 12 / w;
  const inside =
    p.x >= b.x0 - pad && p.x <= b.x1 + pad && p.y >= b.y0 - pad / (w / h) && p.y <= b.y1 + pad / (w / h);
  if (!inside) return false;
  if (el.kind === "text") return true;
  // for strokes, require the pointer to be near the ink rather than the bbox
  if (el.kind === "path") {
    const tol = Math.max(10 / w, (el.size * 1.4) / 900);
    for (let i = 1; i < el.points.length; i++) {
      if (distToSegment(p, el.points[i - 1], el.points[i]) <= tol) return true;
    }
    return el.points.length === 1 && Math.hypot(p.x - el.points[0].x, p.y - el.points[0].y) <= tol;
  }
  return true;
}

/**
 * Eraser hit test, in pixels: an element is erased when the pointer passes
 * within `r` px of its ink (outline for shapes, box for text).
 */
function eraseHit(el: BoardElement, p: Pt, w: number, h: number, r: number): boolean {
  const px = p.x * w;
  const py = p.y * h;
  const d = (a: Pt, b: Pt) => distToSegmentPx({ x: px, y: py }, { x: a.x * w, y: a.y * h }, { x: b.x * w, y: b.y * h });

  if (el.kind === "path") {
    if (el.points.length === 1) return Math.hypot(px - el.points[0].x * w, py - el.points[0].y * h) <= r;
    for (let i = 1; i < el.points.length; i++) if (d(el.points[i - 1], el.points[i]) <= r) return true;
    return false;
  }
  if (el.kind === "text" || el.kind === "image") {
    const b = bboxOf(el);
    return px >= b.x0 * w - r && px <= b.x1 * w + r && py >= b.y0 * h - r && py <= b.y1 * h + r;
  }
  if (el.kind === "line" || el.kind === "arrow") return d(el.from, el.to) <= r;
  if (el.kind === "rect") {
    const x0 = Math.min(el.from.x, el.to.x) * w;
    const y0 = Math.min(el.from.y, el.to.y) * h;
    const x1 = Math.max(el.from.x, el.to.x) * w;
    const y1 = Math.max(el.from.y, el.to.y) * h;
    const edges: [Pt, Pt][] = [
      [{ x: x0, y: y0 }, { x: x1, y: y0 }],
      [{ x: x1, y: y0 }, { x: x1, y: y1 }],
      [{ x: x1, y: y1 }, { x: x0, y: y1 }],
      [{ x: x0, y: y1 }, { x: x0, y: y0 }],
    ];
    return edges.some(([a, b]) => distToSegmentPx({ x: px, y: py }, a, b) <= r);
  }
  // ellipse: sample the outline and test the segments
  const cx = ((el.from.x + el.to.x) / 2) * w;
  const cy = ((el.from.y + el.to.y) / 2) * h;
  const rx = Math.abs(el.to.x - el.from.x) * w * 0.5;
  const ry = Math.abs(el.to.y - el.from.y) * h * 0.5;
  let prev: Pt = { x: cx + rx, y: cy };
  for (let i = 1; i <= 48; i++) {
    const a = (i / 48) * Math.PI * 2;
    const next = { x: cx + Math.cos(a) * rx, y: cy + Math.sin(a) * ry };
    if (distToSegmentPx({ x: px, y: py }, prev, next) <= r) return true;
    prev = next;
  }
  return false;
}

function distToSegmentPx(p: Pt, a: Pt, b: Pt) {
  return distToSegment(p, { x: a.x, y: a.y }, { x: b.x, y: b.y });
}

function distToSegment(p: Pt, a: Pt, b: Pt) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = dx * dx + dy * dy;
  const t = len === 0 ? 0 : Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / len));
  return Math.hypot(p.x - (a.x + t * dx), p.y - (a.y + t * dy));
}

function translate(el: BoardElement, dx: number, dy: number): BoardElement {
  if (el.kind === "path") {
    return { ...el, points: el.points.map((p) => ({ x: p.x + dx, y: p.y + dy })) };
  }
  if (el.kind === "text") return { ...el, at: { x: el.at.x + dx, y: el.at.y + dy } };
  return {
    ...el,
    from: { x: el.from.x + dx, y: el.from.y + dy },
    to: { x: el.to.x + dx, y: el.to.y + dy },
  };
}

function drawElement(ctx: CanvasRenderingContext2D, el: BoardElement, w: number, h: number) {
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.lineWidth = lineWidth(el.size, w);
  const erasing = el.kind === "path" && el.erase;
  ctx.strokeStyle = erasing ? "#ffffff" : el.color;
  ctx.fillStyle = erasing ? "#ffffff" : el.color;

  if (el.kind === "path") {
    if (el.points.length === 1) {
      ctx.beginPath();
      ctx.arc(el.points[0].x * w, el.points[0].y * h, ctx.lineWidth / 2, 0, Math.PI * 2);
      ctx.fill();
    } else {
      ctx.beginPath();
      el.points.forEach((p, i) => (i === 0 ? ctx.moveTo(p.x * w, p.y * h) : ctx.lineTo(p.x * w, p.y * h)));
      ctx.stroke();
    }
  } else if (el.kind === "line" || el.kind === "arrow") {
    const x1 = el.from.x * w;
    const y1 = el.from.y * h;
    const x2 = el.to.x * w;
    const y2 = el.to.y * h;
    ctx.beginPath();
    ctx.moveTo(x1, y1);
    ctx.lineTo(x2, y2);
    ctx.stroke();
    if (el.kind === "arrow") {
      const angle = Math.atan2(y2 - y1, x2 - x1);
      const head = Math.max(10, ctx.lineWidth * 3.2);
      ctx.beginPath();
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - head * Math.cos(angle - Math.PI / 7), y2 - head * Math.sin(angle - Math.PI / 7));
      ctx.moveTo(x2, y2);
      ctx.lineTo(x2 - head * Math.cos(angle + Math.PI / 7), y2 - head * Math.sin(angle + Math.PI / 7));
      ctx.stroke();
    }
  } else if (el.kind === "rect") {
    const x = Math.min(el.from.x, el.to.x) * w;
    const y = Math.min(el.from.y, el.to.y) * h;
    const rw = Math.abs(el.to.x - el.from.x) * w;
    const rh = Math.abs(el.to.y - el.from.y) * h;
    ctx.beginPath();
    const radius = Math.min(10, rw / 2, rh / 2);
    ctx.roundRect(x, y, rw, rh, radius);
    ctx.stroke();
  } else if (el.kind === "ellipse") {
    const cx = ((el.from.x + el.to.x) / 2) * w;
    const cy = ((el.from.y + el.to.y) / 2) * h;
    const rx = Math.abs(el.to.x - el.from.x) * w * 0.5;
    const ry = Math.abs(el.to.y - el.from.y) * h * 0.5;
    ctx.beginPath();
    ctx.ellipse(cx, cy, rx, ry, 0, 0, Math.PI * 2);
    ctx.stroke();
  } else if (el.kind === "image") {
    const img = imageFor(el.src);
    if (img.complete && img.naturalWidth) {
      const x = Math.min(el.from.x, el.to.x) * w;
      const y = Math.min(el.from.y, el.to.y) * h;
      const rw = Math.abs(el.to.x - el.from.x) * w;
      const rh = Math.abs(el.to.y - el.from.y) * h;
      ctx.drawImage(img, x, y, rw, rh);
    }
  } else if (el.kind === "text") {
    const px = Math.max(14, (el.size * w) / 90);
    ctx.font = `600 ${px}px ui-sans-serif, system-ui, -apple-system, "Segoe UI", sans-serif`;
    ctx.textBaseline = "top";
    el.text.split("\n").forEach((line, i) => {
      ctx.fillText(line, el.at.x * w, el.at.y * h + i * px * 1.25);
    });
  }
  ctx.restore();
}

/** a board picture that lives in Media, addressed by its serving route */
const BOARD_IMAGE_SRC = /^\/api\/uploads\/[a-z0-9]+$/i;

/**
 * Put the picture in Media and return its URL. The board snapshot then holds a
 * ~30-character URL instead of ~100 kB of base64, which is the difference
 * between two screenshots and "board too large to save".
 *
 * Returns null when it cannot be stored (signed out, offline, rejected) — the
 * caller falls back to the inline data URL so nobody loses a drawing.
 */
async function storeBoardImage(dataUrl: string): Promise<string | null> {
  try {
    const res = await fetch("/api/uploads", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ dataUrl }),
    });
    if (!res.ok) return null;
    const body = (await res.json()) as { url?: unknown };
    return typeof body.url === "string" && BOARD_IMAGE_SRC.test(body.url) ? body.url : null;
  } catch {
    return null;
  }
}

/** decoded images, keyed by their src (data URL or storage URL) */
const imageCache = new Map<string, HTMLImageElement>();

function imageFor(src: string): HTMLImageElement {
  const cached = imageCache.get(src);
  if (cached) return cached;
  const img = new Image();
  img.src = src;
  imageCache.set(src, img);
  return img;
}

/**
 * Keep a stroke readable without keeping every pointer sample: a long drag
 * could otherwise fill the board's 200 kB budget on its own.
 */
export function simplifyPath(points: Pt[], tolerance = 0.0025): Pt[] {
  if (points.length <= 2) return points;
  const out: Pt[] = [points[0]];
  for (let i = 1; i < points.length - 1; i++) {
    const p = points[i];
    const last = out[out.length - 1];
    if (Math.hypot(p.x - last.x, p.y - last.y) >= tolerance) out.push(p);
  }
  out.push(points[points.length - 1]);
  return out;
}

/** cheap content hash of a board, used to notice a tab that missed signals */
export function boardFingerprint(elements: BoardElement[]): string {
  let hash = 0;
  for (const el of elements) {
    const text = JSON.stringify(el);
    for (let i = 0; i < text.length; i++) hash = (hash * 31 + text.charCodeAt(i)) | 0;
  }
  return `${elements.length}:${hash}`;
}

function paintBoard(
  ctx: CanvasRenderingContext2D,
  elements: BoardElement[],
  w: number,
  h: number,
  options: { grid?: boolean; view?: { x: number; y: number; k: number } } = {}
) {
  const view = options.view ?? { x: 0, y: 0, k: 1 };
  // clear in device space, then paint the board in its own space so a zoomed
  // or panned canvas never leaves stripes of the previous frame behind
  ctx.save();
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, ctx.canvas.width, ctx.canvas.height);
  ctx.restore();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, w, h);

  ctx.save();
  ctx.translate(view.x, view.y);
  ctx.scale(view.k, view.k);

  if (options.grid) {
    ctx.fillStyle = "rgba(17, 24, 39, 0.10)";
    const gap = 26;
    for (let x = gap; x < w; x += gap) {
      for (let y = gap; y < h; y += gap) {
        ctx.beginPath();
        ctx.arc(x, y, 1, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  for (const el of elements) drawElement(ctx, el, w, h);
  ctx.restore();
}

/** shrink a pasted picture before it becomes a board element */
async function downscaleImage(file: Blob, max = 640): Promise<string | null> {
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image();
      image.onload = () => resolve(image);
      image.onerror = reject;
      image.src = url;
    });
    const scale = Math.min(1, max / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const canvas = document.createElement("canvas");
    canvas.width = w;
    canvas.height = h;
    const ctx = canvas.getContext("2d");
    if (!ctx) return null;
    ctx.drawImage(img, 0, 0, w, h);
    return canvas.toDataURL("image/jpeg", 0.7);
  } catch {
    return null;
  } finally {
    URL.revokeObjectURL(url);
  }
}

const newId = () => `e_${Math.random().toString(36).slice(2, 9)}${Date.now().toString(36).slice(-4)}`;

// ─── the board ──────────────────────────────────────────────────────────────

/**
 * Shared whiteboard. Every element is normalised so both sides (and the PNG
 * export) agree on the layout. Local edits go through `onOp`, which the parent
 * applies and broadcasts; remote ops arrive through the same reducer.
 */
export function LiveWhiteboard({
  elements,
  onOp,
  isHost,
  boardError,
}: {
  elements: BoardElement[];
  onOp: (op: BoardOp) => void;
  isHost: boolean;
  /** set when the board could not be persisted (too large / offline) */
  boardError?: string | null;
}) {
  const wrapRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [tool, setTool] = useState<BoardTool>("pen");
  const [color, setColor] = useState(COLORS[0]);
  const [size, setSize] = useState(3);
  const [draft, setDraft] = useState<BoardElement | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [canvasSize, setCanvasSize] = useState({ w: 0, h: 0 });
  /**
   * Undo/redo keeps one entry per local action: the board just before and just
   * after it. `at` is the last applied action (-1 = none). Stepping only
   * revisits the elements that action touched, so the other person's newer
   * drawings are never reverted.
   */
  const [history, setHistory] = useState<{ steps: BoardStep[]; at: number }>({
    steps: [],
    at: -1,
  });
  const drag = useRef<{ id: string; last: Pt; moved: BoardElement | null; before: BoardElement[] } | null>(
    null
  );
  const drawing = useRef(false);
  /** current eraser swipe: the board as it was, and as it is after removals */
  const erase = useRef<{ before: BoardElement[]; working: BoardElement[] } | null>(null);
  const lastErase = useRef<Pt | null>(null);
  /** pan/zoom of the board canvas: `k` is zoom, `x`/`y` are screen offsets */
  const [view, setView] = useState({ x: 0, y: 0, k: 1 });
  const [expanded, setExpanded] = useState(false);
  const pan = useRef<{ x: number; y: number; vx: number; vy: number } | null>(null);
  const spaceHeld = useRef(false);
  /** inline text editor: new text at a point, or an existing element */
  const [textAt, setTextAt] = useState<{ at: Pt; id: string | null; value: string } | null>(null);
  const textClosing = useRef(false);
  /** bumps when a board image finishes decoding so the canvas repaints */
  const [imgTick, setImgTick] = useState(0);
  const imageInput = useRef<HTMLInputElement>(null);

  // track the canvas box so strokes stay crisp on resize / zoom
  useEffect(() => {
    const wrap = wrapRef.current;
    const canvas = canvasRef.current;
    if (!wrap || !canvas) return;
    const measure = () => {
      const rect = wrap.getBoundingClientRect();
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.max(1, Math.round(rect.width * dpr));
      canvas.height = Math.max(1, Math.round(rect.height * dpr));
      setCanvasSize({ w: rect.width, h: rect.height });
    };
    measure();
    const ro = new ResizeObserver(measure);
    ro.observe(wrap);
    return () => ro.disconnect();
  }, []);

  // repaint whenever the board, the draft, the selection or the size changes
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas || !canvasSize.w) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    paintBoard(ctx, draft ? [...elements, draft] : elements, canvasSize.w, canvasSize.h, {
      grid: true,
      view,
    });

    if (selected) {
      const el = elements.find((e) => e.id === selected);
      if (el) {
        const b = bboxOf(el);
        const pad = 6;
        ctx.save();
        ctx.translate(view.x, view.y);
        ctx.scale(view.k, view.k);
        ctx.setLineDash([5, 4]);
        ctx.lineWidth = 1.5;
        ctx.strokeStyle = "#6366f1";
        ctx.strokeRect(
          b.x0 * canvasSize.w - pad,
          b.y0 * canvasSize.h - pad,
          Math.max(6, (b.x1 - b.x0) * canvasSize.w + pad * 2),
          Math.max(6, (b.y1 - b.y0) * canvasSize.h + pad * 2)
        );
        ctx.restore();
      }
    }
  }, [elements, draft, selected, canvasSize, view, imgTick]);

  // decode any board picture once, then repaint so it appears without a redraw
  useEffect(() => {
    let alive = true;
    for (const el of elements) {
      if (el.kind !== "image") continue;
      const img = imageFor(el.src);
      if (!img.complete) {
        img.addEventListener("load", () => alive && setImgTick((n) => n + 1), { once: true });
      }
    }
    return () => {
      alive = false;
    };
  }, [elements]);

  /** zoom about a screen point, so the ink under the pointer stays put */
  const zoomAt = (clientX: number, clientY: number, factor: number) => {
    const canvas = canvasRef.current;
    if (!canvas) return;
    const rect = canvas.getBoundingClientRect();
    const cx = clientX - rect.left;
    const cy = clientY - rect.top;
    setView((v) => {
      const k = Math.min(4, Math.max(0.5, v.k * factor));
      const scale = k / v.k;
      return { k, x: cx - (cx - v.x) * scale, y: cy - (cy - v.y) * scale };
    });
  };

  useEffect(() => {
    const wrap = wrapRef.current;
    if (!wrap) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      zoomAt(e.clientX, e.clientY, Math.exp(-e.deltaY / 400));
    };
    wrap.addEventListener("wheel", onWheel, { passive: false });
    return () => wrap.removeEventListener("wheel", onWheel);
  });

  const canUndo = history.at >= 0;
  const canRedo = history.at < history.steps.length - 1;

  /** remember one local action on the timeline (drops any redo branch) */
  const record = (before: BoardElement[], after: BoardElement[]) => {
    setHistory((h) => {
      const steps = [...h.steps.slice(0, h.at + 1), { before, after }].slice(-60);
      return { steps, at: steps.length - 1 };
    });
  };

  /** apply a local op, send it to the other side, and make it undoable */
  const commit = (op: BoardOp) => {
    const after = applyBoardOp(elements, op);
    onOp(op);
    record(elements, after);
    return after;
  };

  const toXY = (e: { clientX: number; clientY: number }): Pt => {
    const rect = canvasRef.current!.getBoundingClientRect();
    const cssX = (e.clientX - rect.left - view.x) / view.k;
    const cssY = (e.clientY - rect.top - view.y) / view.k;
    return {
      x: Math.min(1, Math.max(0, cssX / rect.width)),
      y: Math.min(1, Math.max(0, cssY / rect.height)),
    };
  };

  /** turn a picture (paste, drop or file picker) into a board element */
  const addImage = async (file: Blob) => {
    const inline = await downscaleImage(file);
    if (!inline) return;
    const src = (await storeBoardImage(inline)) ?? inline;
    const width = 0.34;
    const height = 0.34 * (canvasSize.w && canvasSize.h ? canvasSize.h / canvasSize.w : 0.5);
    addElement({
      id: newId(),
      kind: "image",
      from: { x: 0.5 - width / 2, y: 0.45 - height / 2 },
      to: { x: 0.5 + width / 2, y: 0.45 + height / 2 },
      src,
      color: "#111827",
      size: 1,
    });
  };

  /** finish the inline text editor: add, update, or delete an emptied label */
  const commitText = () => {
    if (textClosing.current) return;
    textClosing.current = true;
    const pending = textAt;
    setTextAt(null);
    setTimeout(() => {
      textClosing.current = false;
    }, 0);
    if (!pending) return;
    const value = pending.value.trim();
    if (pending.id) {
      const existing = elements.find((el) => el.id === pending.id);
      if (!value) {
        if (existing) commit({ op: "remove", id: pending.id });
        return;
      }
      if (existing && existing.kind === "text") {
        commit({ op: "update", el: { ...existing, text: value.slice(0, 200) } });
      }
      return;
    }
    if (!value) return;
    addElement({
      id: newId(),
      kind: "text",
      at: pending.at,
      text: value.slice(0, 200),
      color,
      size: size + 2,
    });
  };

  const addElement = (el: BoardElement) => commit({ op: "add", el });

  /** eraser radius in pixels, grown from the selected stroke weight */
  const eraserRadius = 8 + size * 2.5;

  /** delete whatever element the eraser is touching, at this point */
  const eraseAt = (p: Pt) => {
    const swipe = erase.current;
    if (!swipe || !canvasSize.w) return;
    const hits = swipe.working.filter((el) =>
      eraseHit(el, p, canvasSize.w, canvasSize.h, eraserRadius / view.k)
    );
    for (const el of hits) {
      swipe.working = swipe.working.filter((other) => other.id !== el.id);
      if (selected === el.id) setSelected(null);
      onOp({ op: "remove", id: el.id }); // live for the other participant
    }
  };

  const removeSelected = () => {
    if (!selected) return;
    commit({ op: "remove", id: selected });
    setSelected(null);
  };

  const start = (e: React.PointerEvent) => {
    // middle drag or space+drag pans a zoomed board
    if (e.button === 1 || (e.button === 0 && spaceHeld.current)) {
      pan.current = { x: e.clientX, y: e.clientY, vx: view.x, vy: view.y };
      return;
    }
    if (e.button !== 0) return;
    const p = toXY(e);
    try {
      (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      /* synthetic or already-released pointer */
    }
    drawing.current = true;

    if (tool === "select") {
      const found = [...elements].reverse().find((el) => hitTest(el, p, canvasSize.w, canvasSize.h));
      setSelected(found?.id ?? null);
      drag.current = found ? { id: found.id, last: p, moved: null, before: elements } : null;
      return;
    }

    if (tool === "text") {
      drawing.current = false;
      setTextAt({ at: p, id: null, value: "" });
      return;
    }

    if (tool === "eraser") {
      erase.current = { before: elements, working: elements };
      lastErase.current = p;
      eraseAt(p);
      return;
    }

    if (tool === "pen") {
      setDraft({ id: newId(), kind: "path", points: [p], color, size });
      return;
    }

    setDraft({ id: newId(), kind: tool, from: p, to: p, color, size });
  };

  const move = (e: React.PointerEvent) => {
    if (pan.current) {
      const start = pan.current;
      setView((v) => ({
        ...v,
        x: start.vx + (e.clientX - start.x),
        y: start.vy + (e.clientY - start.y),
      }));
      return;
    }
    if (!drawing.current) return;
    const p = toXY(e);

    if (tool === "eraser" && erase.current) {
      // sample along the drag so a quick swipe does not skip thin strokes
      const last = lastErase.current ?? p;
      const distPx = Math.hypot(
        (p.x - last.x) * canvasSize.w,
        (p.y - last.y) * canvasSize.h
      );
      const steps = Math.max(1, Math.min(60, Math.ceil(distPx / Math.max(4, eraserRadius / 2))));
      for (let i = 1; i <= steps; i++) {
        eraseAt({
          x: last.x + (p.x - last.x) * (i / steps),
          y: last.y + (p.y - last.y) * (i / steps),
        });
      }
      lastErase.current = p;
      return;
    }

    if (tool === "select" && drag.current) {
      const { id, last } = drag.current;
      const dx = p.x - last.x;
      const dy = p.y - last.y;
      if (dx === 0 && dy === 0) return;
      drag.current.last = p;
      const base = drag.current.moved ?? elements.find((el) => el.id === id);
      if (!base) return;
      const next = translate(base, dx, dy);
      drag.current.moved = next;
      onOp({ op: "update", el: next });
      return;
    }

    setDraft((d) => {
      if (!d) return d;
      if (d.kind === "path") return { ...d, points: [...d.points, p] };
      if (d.kind === "text") return d;
      return { ...d, to: p };
    });
  };

  const up = () => {
    if (pan.current) {
      pan.current = null;
      return;
    }
    if (!drawing.current) return;
    drawing.current = false;

    if (tool === "eraser" && erase.current) {
      const { before, working } = erase.current;
      erase.current = null;
      lastErase.current = null;
      // the whole swipe is one undo step
      if (working.length !== before.length) record(before, working);
      return;
    }

    if (tool === "select" && drag.current) {
      const { moved, before } = drag.current;
      drag.current = null;
      // moves are broadcast live; history only needs the final position
      if (moved) record(before, applyBoardOp(before, { op: "update", el: moved }));
      return;
    }

    const finished = draft;
    setDraft(null);
    if (!finished) return;

    if (finished.kind === "path") {
      if (finished.points.length === 0) return;
      // drop samples the eye cannot see: a long drag would otherwise fill the
      // board's size budget by itself
      if (finished.points.length > 2) {
        addElement({ ...finished, points: simplifyPath(finished.points) });
        return;
      }
    } else if (finished.kind !== "text") {
      const dx = Math.abs(finished.to.x - finished.from.x);
      const dy = Math.abs(finished.to.y - finished.from.y);
      if (dx < 0.004 && dy < 0.004) return; // a tap is not a shape
    }
    addElement(finished);
  };

  /**
   * The ids one action changed, with that action's before/after versions.
   * Untouched elements are left out, which is what keeps undo local.
   */
  const changesOf = (step: BoardStep) => {
    const before = new Map(step.before.map((el) => [el.id, el]));
    const after = new Map(step.after.map((el) => [el.id, el]));
    const ids = new Set<string>();
    for (const [id, el] of before) if (after.get(id) !== el) ids.add(id);
    for (const id of after.keys()) if (!before.has(id)) ids.add(id);
    return { ids, before, after };
  };

  /**
   * Step the timeline by one action. Only the elements that action changed are
   * rewritten, so undoing my last stroke cannot clobber what was drawn since.
   */
  const stepTo = (step: BoardStep | undefined, at: number, reverse: boolean) => {
    if (!step) return;
    const { ids, before, after } = changesOf(step);
    const target = reverse ? before : after;
    const current = new Map(elements.map((el) => [el.id, el]));
    const ops: BoardOp[] = [];
    for (const id of ids) {
      const want = target.get(id);
      const have = current.get(id);
      if (want && !have) ops.push({ op: "add", el: want });
      else if (!want && have) ops.push({ op: "remove", id });
      else if (want && have && want !== have) ops.push({ op: "update", el: want });
    }
    setHistory((h) => ({ ...h, at }));
    setSelected(null);
    if (ops.length === 1) onOp(ops[0]);
    else if (ops.length > 1) onOp({ op: "batch", ops });
  };

  const undo = () => {
    if (canUndo) stepTo(history.steps[history.at], history.at - 1, true);
  };

  const redo = () => {
    if (canRedo) stepTo(history.steps[history.at + 1], history.at + 1, false);
  };

  const clear = () => {
    if (elements.length === 0) return;
    commit({ op: "clear" });
    setSelected(null);
  };

  const download = () => {
    const out = document.createElement("canvas");
    out.width = 1920;
    out.height = 1080;
    const ctx = out.getContext("2d");
    if (!ctx) return;
    paintBoard(ctx, elements, out.width, out.height);
    const link = document.createElement("a");
    link.href = out.toDataURL("image/png");
    link.download = `whiteboard-${new Date().toISOString().slice(0, 19).replace(/[:T]/g, "-")}.png`;
    link.click();
  };

  // shortcuts, skipped while typing anywhere — chat, notes, or the shared code
  // editor (Ace keeps focus in a hidden textarea inside `.ace_editor`)
  useEffect(() => {
    const isTyping = (node: EventTarget | null) => {
      const el = node as HTMLElement | null;
      if (!el || typeof el.tagName !== "string") return false;
      if (el.isContentEditable) return true;
      if (/^(input|textarea|select)$/i.test(el.tagName)) return true;
      return !!el.closest?.(
        "[contenteditable='true'], [role='textbox'], .ace_editor, .monaco-editor, .cm-editor"
      );
    };

    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e.target) || isTyping(document.activeElement)) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === "z") {
        e.preventDefault();
        if (e.shiftKey) redo();
        else undo();
        return;
      }
      if (e.key === "Delete" || e.key === "Backspace") {
        if (selected) {
          e.preventDefault();
          removeSelected();
        }
        return;
      }
      if (e.key === "Escape") {
        setSelected(null);
        setDraft(null);
        setExpanded(false);
        return;
      }
      if (e.key === " ") {
        spaceHeld.current = true;
        return;
      }
      const next = SHORTCUTS[e.key.toLowerCase()];
      if (next) setTool(next);
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.key === " ") spaceHeld.current = false;
    };
    window.addEventListener("keydown", onKey);
    window.addEventListener("keyup", onKeyUp);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("keyup", onKeyUp);
    };
  });

  const empty = elements.length === 0 && !draft;

  return (
    <div
      className={
        expanded
          ? "fixed inset-0 z-[70] flex h-screen flex-col gap-2 bg-background p-3"
          : "flex h-full min-h-0 flex-col gap-2"
      }
    >
      <div
        ref={wrapRef}
        tabIndex={0}
        onPaste={(e) => {
          const file = Array.from(e.clipboardData.files).find((f) => f.type.startsWith("image/"));
          if (!file) return;
          e.preventDefault();
          void addImage(file);
        }}
        onDragOver={(e) => {
          if (e.dataTransfer.types.includes("Files")) e.preventDefault();
        }}
        onDrop={(e) => {
          const file = Array.from(e.dataTransfer.files).find((f) => f.type.startsWith("image/"));
          if (!file) return;
          e.preventDefault();
          void addImage(file);
        }}
        className={`relative min-h-0 flex-1 overflow-hidden ${
          expanded ? "rounded-none border-0" : "rounded-xl border border-border"
        } bg-white shadow-[inset_0_1px_2px_rgba(15,18,25,0.06)]`}
      >
        <canvas
          ref={canvasRef}
          onPointerDown={start}
          onPointerMove={move}
          onPointerUp={up}
          onPointerLeave={up}
          onDoubleClick={() => {
            if (tool !== "select" || !selected) return;
            const el = elements.find((e) => e.id === selected);
            if (!el || el.kind !== "text") return;
            setTextAt({ at: el.at, id: el.id, value: el.text });
          }}
          className={`size-full touch-none ${
            tool === "select" ? "cursor-default" : tool === "text" ? "cursor-text" : "cursor-crosshair"
          }`}
        />

        {textAt && (
          <textarea
            autoFocus
            value={textAt.value}
            onChange={(e) => setTextAt((t) => (t ? { ...t, value: e.target.value } : t))}
            onBlur={commitText}
            onKeyDown={(e) => {
              if (e.key === "Enter" && !e.shiftKey) {
                e.preventDefault();
                commitText();
              }
              if (e.key === "Escape") {
                e.preventDefault();
                textClosing.current = true;
                setTextAt(null);
                setTimeout(() => {
                  textClosing.current = false;
                }, 0);
              }
            }}
            spellCheck={false}
            placeholder="Type here…"
            aria-label="Board text"
            className="absolute z-10 min-h-9 w-56 resize-none rounded-md border border-primary/60 bg-white/95 p-1.5 text-[13px] text-neutral-900 shadow-lg outline-none"
            style={{
              left: textAt.at.x * canvasSize.w * view.k + view.x,
              top: textAt.at.y * canvasSize.h * view.k + view.y,
            }}
          />
        )}

        {empty && (
          <div className="pointer-events-none absolute inset-0 grid place-items-center">
            <div className="text-center">
              <p className="text-[13px] font-medium text-neutral-500">Draw something</p>
              <p className="mt-1 text-[11.5px] text-neutral-400">
                Pen, shapes and text sync live · everyone can draw
              </p>
            </div>
          </div>
        )}

        {selected && (
          <div className="absolute right-2.5 top-2.5 flex items-center gap-1 rounded-full border border-neutral-200 bg-white/95 p-1 shadow-sm">
            <button
              type="button"
              onClick={removeSelected}
              title="Delete selection (Del)"
              className="inline-flex h-7 items-center gap-1 rounded-full px-2.5 text-[11.5px] font-medium text-red-600 transition-colors hover:bg-red-50"
            >
              <Trash2 className="size-3.5" /> Delete
            </button>
          </div>
        )}
      </div>

      {/* floating toolbar */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-border bg-card/95 px-2 py-1.5 shadow-sm backdrop-blur">
        <div className="flex items-center gap-0.5">
          {TOOLS.map((t) => (
            <button
              key={t.id}
              type="button"
              onClick={() => setTool(t.id)}
              title={`${t.label} (${t.hint})`}
              aria-label={t.label}
              aria-pressed={tool === t.id}
              className={`grid size-8 place-items-center rounded-lg transition-colors ${
                tool === t.id
                  ? "bg-primary text-primary-foreground"
                  : "text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <t.icon className="size-4" />
            </button>
          ))}
        </div>

        <span className="mx-1 h-6 w-px bg-border" />

        <div className="flex items-center gap-1">
          {COLORS.map((c) => (
            <button
              key={c}
              type="button"
              onClick={() => {
                setColor(c);
                if (tool === "eraser") setTool("pen");
              }}
              title={c}
              aria-label={`Colour ${c}`}
              className={`size-5 rounded-full border transition-transform ${
                color === c && tool !== "eraser"
                  ? "scale-110 border-foreground/40 ring-2 ring-offset-1 ring-offset-card"
                  : "border-black/10 hover:scale-105"
              }`}
              style={{ backgroundColor: c }}
            />
          ))}
          <label
            title="Custom colour"
            className="relative grid size-5 cursor-pointer place-items-center overflow-hidden rounded-full border border-black/10"
            style={{ background: "conic-gradient(#ef4444,#eab308,#22c55e,#3b82f6,#8b5cf6,#ef4444)" }}
          >
            <input
              type="color"
              value={color}
              onChange={(e) => {
                setColor(e.target.value);
                if (tool === "eraser") setTool("pen");
              }}
              className="absolute inset-0 cursor-pointer opacity-0"
              aria-label="Custom colour"
            />
          </label>
        </div>

        <span className="mx-1 h-6 w-px bg-border" />

        <div className="flex items-center gap-0.5">
          {SIZES.map((s) => (
            <button
              key={s.value}
              type="button"
              onClick={() => setSize(s.value)}
              title={s.label}
              aria-label={`${s.label} stroke`}
              aria-pressed={size === s.value}
              className={`grid size-8 place-items-center rounded-lg transition-colors ${
                size === s.value
                  ? "bg-muted text-foreground"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              }`}
            >
              <span
                className="rounded-full bg-current"
                style={{ width: 3 + s.value, height: 3 + s.value }}
              />
            </button>
          ))}
        </div>

        <span className="mx-1 hidden h-6 w-px bg-border sm:block" />

        <div className="ml-auto flex items-center gap-0.5">
          <button
            type="button"
            onClick={() => imageInput.current?.click()}
            title="Add an image (or paste / drop one)"
            aria-label="Add image"
            className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <ImageIcon className="size-4" />
          </button>
          <input
            ref={imageInput}
            type="file"
            accept="image/*"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) void addImage(file);
              e.target.value = "";
            }}
          />
          {/* reachable after a pan too: at 100% zoom a dragged board could
              otherwise end up off-screen with no way back */}
          {(view.k !== 1 || view.x !== 0 || view.y !== 0) && (
            <button
              type="button"
              onClick={() => setView({ x: 0, y: 0, k: 1 })}
              title="Reset view"
              aria-label="Reset view"
              className="h-8 rounded-lg px-2 text-[11px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
            >
              {view.k === 1 ? "Reset" : `${Math.round(view.k * 100)}%`}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setExpanded((v) => !v);
              setView({ x: 0, y: 0, k: 1 });
            }}
            title={expanded ? "Exit full screen (Esc)" : "Full screen board"}
            aria-label={expanded ? "Exit full screen" : "Full screen"}
            className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            {expanded ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
          </button>
          <span className="mx-1 h-6 w-px bg-border" />
          <button
            type="button"
            onClick={undo}
            disabled={!canUndo}
            title="Undo (Ctrl+Z)"
            aria-label="Undo"
            className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40"
          >
            <Undo2 className="size-4" />
          </button>
          <button
            type="button"
            onClick={redo}
            disabled={!canRedo}
            title="Redo (Ctrl+Shift+Z)"
            aria-label="Redo"
            className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40"
          >
            <Redo2 className="size-4" />
          </button>
          <button
            type="button"
            onClick={clear}
            disabled={elements.length === 0}
            title="Clear the board for everyone"
            aria-label="Clear board"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11.5px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40"
          >
            <Trash2 className="size-3.5" />
            <span className="hidden sm:inline">Clear</span>
          </button>
          <button
            type="button"
            onClick={download}
            title="Download as PNG (1920×1080)"
            aria-label="Download board as PNG"
            className="inline-flex h-8 items-center gap-1.5 rounded-lg px-2.5 text-[11.5px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
          >
            <Download className="size-3.5" />
            <span className="hidden sm:inline">PNG</span>
          </button>
        </div>
      </div>

      {boardError && (
        <p className="rounded-lg bg-destructive/10 px-2.5 py-1.5 text-[11px] text-destructive">
          {boardError}
        </p>
      )}

      <p className="px-0.5 text-[10.5px] leading-relaxed text-muted-foreground">
        {isHost ? "You both can draw." : "You both can draw."} The eraser deletes strokes it touches.
        Shortcuts: P pen · E eraser · L line · A arrow · R rectangle · O ellipse · T text · V select · Del
        removes a selection.
      </p>
    </div>
  );
}

/**
 * Read-only board for the interview recap: the same paint code as the live
 * canvas at a fixed 16:9 size, with no tools, history or interaction.
 */
export function BoardPreview({
  elements,
  className,
}: {
  elements: BoardElement[];
  className?: string;
}) {
  const ref = useRef<HTMLCanvasElement>(null);
  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    for (const el of elements) {
      if (el.kind !== "image") continue;
      const img = imageFor(el.src);
      if (!img.complete) {
        img.addEventListener("load", () => alive && setTick((n) => n + 1), { once: true });
      }
    }
    return () => {
      alive = false;
    };
  }, [elements]);

  useEffect(() => {
    const canvas = ref.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;
    paintBoard(ctx, elements, canvas.width, canvas.height, { grid: true });
  }, [elements, tick]);

  return <canvas ref={ref} width={1280} height={720} className={className} />;
}
