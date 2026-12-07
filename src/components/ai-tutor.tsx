"use client";

import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  ArrowLeft,
  ArrowUp,
  Bot,
  History,
  ImagePlus,
  Loader2,
  Maximize2,
  Minimize2,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  Sparkles,
  Trash2,
  TriangleAlert,
  X,
} from "lucide-react";
import { ASK_AI_EVENT, type AskAiDetail } from "@/lib/ask-ai";
import { cn } from "@/lib/utils";

/**
 * Floating AI tutor ("ask about your doubts").
 *
 * Talks to /api/tutor, which reuses the app's OpenAI-compatible adapter
 * (src/lib/ai.ts). The widget is mounted once in the root layout so every
 * page can open it, and the current path is sent along so the tutor knows
 * which lesson the learner is reading.
 *
 * Chats are threads, like any chat app: signed-in conversations are appended
 * to the database by /api/tutor (src/lib/tutor-chat.ts) and listed in the
 * sidebar of the full screen view (or the "Saved chats" drawer in the compact
 * card). "New chat" starts a fresh thread without losing the old one.
 *
 * Images (screenshots of code, errors, output) can be attached, pasted in or
 * dropped on the box. They are downscaled in the browser first so a phone
 * screenshot does not turn into a multi-megabyte request.
 */

type Msg = { role: "user" | "assistant"; content: string; images?: string[] };

type ChatSummary = {
  id: string;
  title: string;
  page: string | null;
  updatedAt: string;
  messageCount: number;
  /** the matching line, when a search hit inside the thread rather than the title */
  snippet?: string;
};

type TutorError = { code: string; detail?: string };
type FailedTurn = { text: string; images: string[] };

const SUGGESTIONS = [
  "Explain recursion with a small example",
  "Why is my loop printing the wrong value?",
  "What is the difference between a stack and a queue?",
  "Help me read this error message",
];

const MAX_IMAGES = 2;
const MAX_DIMENSION = 1200;

/** Which thread to reopen when the panel comes back (close, reload, new tab). */
const ACTIVE_CHAT_KEY = "codevit:tutor-chat";

/** Where the floating button was last parked, so it stays there next visit. */
const FAB_POSITION_KEY = "codevit:tutor-fab";
const FAB_MARGIN = 8;
const DRAG_THRESHOLD = 4;

/** Keep the button fully on screen after a drag, a resize or a rotation. */
function clampFab(x: number, y: number, width: number, height: number) {
  const maxX = Math.max(FAB_MARGIN, window.innerWidth - width - FAB_MARGIN);
  const maxY = Math.max(FAB_MARGIN, window.innerHeight - height - FAB_MARGIN);
  return {
    x: Math.min(maxX, Math.max(FAB_MARGIN, x)),
    y: Math.min(maxY, Math.max(FAB_MARGIN, y)),
  };
}

/** The button is remembered by corner, not by pixel: a spot that was fine in one
 *  window size (or on the centred login card) must not park it over the middle
 *  of the next page. */
type FabCorner = "tl" | "tr" | "bl" | "br";

function fabCornerPoint(corner: FabCorner, width: number, height: number) {
  const right = Math.max(FAB_MARGIN, window.innerWidth - width - FAB_MARGIN * 2);
  const bottom = Math.max(FAB_MARGIN, window.innerHeight - height - FAB_MARGIN * 2);
  return {
    x: corner === "tl" || corner === "bl" ? FAB_MARGIN : right,
    y: corner === "tl" || corner === "tr" ? FAB_MARGIN : bottom,
  };
}

/** Which corner the button's centre is closest to. */
function nearestFabCorner(x: number, y: number, width: number, height: number): FabCorner {
  const left = x + width / 2 < window.innerWidth / 2;
  const top = y + height / 2 < window.innerHeight / 2;
  return (top ? "t" : "b") + (left ? "l" : "r") as FabCorner;
}

function readFabCorner(value: unknown): FabCorner | null {
  if (!value || typeof value !== "object") return null;
  const corner = (value as { corner?: unknown }).corner;
  return corner === "tl" || corner === "tr" || corner === "bl" || corner === "br"
    ? corner
    : null;
}

/**
 * What went wrong, where it lives, and what actually fixes it. Codes come from
 * /api/tutor (AI_*) or from the widget itself (NETWORK, ATTACH, LOAD).
 */
const ERROR_COPY: Record<string, { title: string; body: string }> = {
  AI_NOT_CONFIGURED: {
    title: "The tutor has no AI key",
    body: "The server has no OPENAI_API_KEY (or GROQ_API_KEY), so it cannot generate an answer. Add a free key from console.groq.com to .env.local as OPENAI_API_KEY, then restart the dev server.",
  },
  AI_AUTH: {
    title: "The AI provider rejected the key",
    body: "The key was sent but the provider did not accept it: it may be expired, revoked, or belong to a different provider than OPENAI_BASE_URL. Groq keys start with gsk_ — check .env.local, then restart the dev server.",
  },
  AI_RATE_LIMIT: {
    title: "The AI provider is rate limiting this key",
    body: "Free tiers cap requests per minute and per day. Wait a few seconds and try again, or point OPENAI_MODEL at a smaller model on the same key.",
  },
  AI_MODEL: {
    title: "The configured model does not exist for this key",
    body: "OPENAI_MODEL names a model the provider no longer serves, or one this key cannot use. Copy a current id from the provider's model list into OPENAI_MODEL (and OPENAI_VISION_MODEL for screenshots), then restart.",
  },
  AI_NETWORK: {
    title: "CodeVit could not reach the AI provider",
    body: "The request timed out or the connection failed. Check this machine's connection and try again — the rest of CodeVit keeps working without the tutor.",
  },
  AI_PROVIDER: {
    title: "The AI provider failed while answering",
    body: "The key and model were accepted, but the request errored upstream. Send it again in a moment; if it keeps failing, check the provider's status page or switch models.",
  },
  NETWORK: {
    title: "The question never reached CodeVit",
    body: "The browser could not reach this site's own API, so nothing was answered or saved. Check your connection, then use “Try again”.",
  },
  ATTACH: {
    title: "That image could not be read",
    body: "Attach a PNG, JPEG, WebP or GIF. Large screenshots are downscaled automatically; if one still fails, crop it or re-save it as PNG.",
  },
  LOAD: {
    title: "That chat could not be opened",
    body: "It may have been deleted, or the database is unreachable. Pick another chat from the list, or start a new one.",
  },
  AI_UNKNOWN: {
    title: "The answer did not come back",
    body: "The server replied without an answer. Try again; if it persists, the dev server log has a “tutor” line for that request.",
  },
};

/** Downscale an image file to a data URL that is small enough to send. */
async function fileToDataUrl(file: File): Promise<string> {
  const bitmap = await createImageBitmap(file);
  const scale = Math.min(1, MAX_DIMENSION / Math.max(bitmap.width, bitmap.height));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(bitmap.width * scale));
  canvas.height = Math.max(1, Math.round(bitmap.height * scale));
  const ctx = canvas.getContext("2d");
  if (!ctx) throw new Error("Canvas unavailable");
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);

  // screenshots of code stay crisp as PNG; fall back to JPEG only when huge
  const png = canvas.toDataURL("image/png");
  return png.length > 1_800_000 ? canvas.toDataURL("image/jpeg", 0.82) : png;
}

/** How much page text one question may carry. The server caps at the same
 *  number, so this is the budget the packer below works to. */
const MAX_CONTEXT_CHARS = 16_000;

/** Text a reader would see, with runs of blank lines collapsed. */
function tidy(text: string): string {
  return text.replace(/[ \t]+\n/g, "\n").replace(/\n{3,}/g, "\n\n").trim();
}

/** The heading the reader has most recently scrolled past — where they are.
 *  On a long guide this is the only part they are actually looking at. */
function headingInView(root: HTMLElement): HTMLElement | null {
  const line = window.innerHeight * 0.35;
  let current: HTMLElement | null = null;
  for (const heading of Array.from(root.querySelectorAll<HTMLElement>("h1, h2, h3"))) {
    if (heading.getBoundingClientRect().top > line) break;
    current = heading;
  }
  return current;
}

/** A paragraph window around the visible part, for pages that are one flow of
 *  prose rather than explicit sections (lesson markdown, blog essays). */
function windowAroundVisible(root: HTMLElement, text: string, budget: number): string {
  const paragraphs = text.split(/\n\n+/);
  const rect = root.getBoundingClientRect();
  const height = Math.max(1, rect.height);
  const progress = Math.min(1, Math.max(0, -rect.top / height));
  const anchor = Math.min(paragraphs.length - 1, Math.floor(progress * paragraphs.length));

  let start = anchor;
  let end = anchor + 1;
  let size = paragraphs[anchor].length;
  // read forward first (what is still coming), then fill in behind it
  while (end < paragraphs.length && size + paragraphs[end].length + 2 <= budget) {
    size += paragraphs[end].length + 2;
    end += 1;
  }
  while (start > 0 && size + paragraphs[start - 1].length + 2 <= budget) {
    size += paragraphs[start - 1].length + 2;
    start -= 1;
  }
  return paragraphs.slice(start, end).join("\n\n");
}

/**
 * Page text for the tutor, ordered around the reader's position.
 *
 * The page marks its readable region with `data-ai-context` (lesson body, blog
 * essay, guide). Long pages used to lose their bottom half to a plain
 * `slice(0, 6000)`, which is exactly where a reader asks from — so the section
 * in view is sent first, then the rest of the page up to the budget, and the
 * reading position is stated up front.
 */
function readPageContext(): string {
  const root = document.querySelector<HTMLElement>("[data-ai-context]");
  if (!root) return "";

  const title = document.querySelector("h1")?.innerText.trim() || document.title;
  const active = headingInView(root);
  const activeLabel = active?.innerText.trim() ?? "";

  const header = [
    `Page: ${title || location.pathname}`,
    `URL: ${location.pathname}`,
    activeLabel ? `Reading position: "${activeLabel}"` : "",
  ]
    .filter(Boolean)
    .join("\n");

  const budget = MAX_CONTEXT_CHARS - header.length - 4;
  // Only top-level sections are the page's structure. Nested <section>s (say,
  // inside an exercise card) are a fragment, and using them as the unit would
  // silently drop the prose around them.
  const sections = Array.from(root.querySelectorAll<HTMLElement>(":scope > section"));
  let body = "";

  if (sections.length > 1) {
    const blocks = sections
      .map((section) => ({ section, text: tidy(section.innerText) }))
      .filter((block) => block.text.length > 0);
    const activeIndex = blocks.findIndex((block) => active && block.section.contains(active));
    // current section first, then the rest in reading order
    const ordered =
      activeIndex > 0
        ? [blocks[activeIndex], ...blocks.slice(0, activeIndex), ...blocks.slice(activeIndex + 1)]
        : blocks;

    const parts: string[] = [];
    let used = 0;
    for (const block of ordered) {
      const room = budget - used;
      if (room <= 200) break;
      parts.push(block.text.length > room ? block.text.slice(0, room) : block.text);
      used += Math.min(block.text.length, room) + 2;
    }
    body = parts.join("\n\n");
  } else {
    const text = tidy(root.innerText);
    body = text.length <= budget ? text : windowAroundVisible(root, text, budget);
  }

  return `${header}\n\n${body}`.trim().slice(0, MAX_CONTEXT_CHARS);
}

/** "3h ago" / "Yesterday" / "24 Nov" for the chat lists. */
function whenLabel(value: string) {
  const minutes = Math.round((Date.now() - new Date(value).getTime()) / 60_000);
  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.round(hours / 24);
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return new Date(value).toLocaleDateString("en-GB", { day: "2-digit", month: "short" });
}

/** Recency groups, like the sidebar of the big chat apps. */
function groupChats(chats: ChatSummary[]) {
  const groups = [
    { label: "Today", chats: [] as ChatSummary[] },
    { label: "Previous 7 days", chats: [] as ChatSummary[] },
    { label: "Older", chats: [] as ChatSummary[] },
  ];
  for (const chat of chats) {
    const age = Date.now() - new Date(chat.updatedAt).getTime();
    if (age < 24 * 60 * 60_000) groups[0].chats.push(chat);
    else if (age < 7 * 24 * 60 * 60_000) groups[1].chats.push(chat);
    else groups[2].chats.push(chat);
  }
  return groups.filter((group) => group.chats.length > 0);
}

// ─── tiny markdown: fenced code, **bold**, `inline code` ────────────────────

function Inline({ text }: { text: string }) {
  return (
    <>
      {text.split(/(\*\*[^*]+\*\*|`[^`\n]+`)/g).map((chunk, i) => {
        if (chunk.startsWith("**") && chunk.endsWith("**")) {
          return <strong key={i}>{chunk.slice(2, -2)}</strong>;
        }
        if (chunk.startsWith("`") && chunk.endsWith("`")) {
          return (
            <code key={i} className="rounded bg-background/70 px-1 py-0.5 font-mono text-[12px]">
              {chunk.slice(1, -1)}
            </code>
          );
        }
        return <span key={i}>{chunk}</span>;
      })}
    </>
  );
}

function Rich({ text }: { text: string }) {
  const parts = text.split("```");
  return (
    <>
      {parts.map((part, i) => {
        if (i % 2 === 1) {
          const body = part.replace(/^[a-zA-Z0-9+#.-]*\n/, "").replace(/\n$/, "");
          return (
            <pre
              key={i}
              className="my-2 overflow-x-auto rounded-lg bg-[#1c1f26] px-3 py-2 font-mono text-[12px] leading-relaxed text-[#adbac7]"
            >
              <code>{body}</code>
            </pre>
          );
        }
        return (
          <p key={i} className="whitespace-pre-wrap">
            <Inline text={part} />
          </p>
        );
      })}
    </>
  );
}

// ─── widget ─────────────────────────────────────────────────────────────────

export function AiTutor() {
  const pathname = usePathname();
  const [open, setOpen] = useState(false);
  const [messages, setMessages] = useState<Msg[]>([]);
  const [input, setInput] = useState("");
  const [images, setImages] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<TutorError | null>(null);
  const [failedTurn, setFailedTurn] = useState<FailedTurn | null>(null);
  const [expanded, setExpanded] = useState(false);
  const [chatId, setChatId] = useState<string | null>(null);
  const [view, setView] = useState<"chat" | "history">("chat");
  const [chats, setChats] = useState<ChatSummary[] | null>(null);
  const [chatsState, setChatsState] = useState<
    "idle" | "loading" | "ready" | "signed-out" | "error"
  >("idle");
  const [openingChat, setOpeningChat] = useState(false);
  const [query, setQuery] = useState("");
  const [renamingId, setRenamingId] = useState<string | null>(null);
  const [renameValue, setRenameValue] = useState("");
  const cancelRename = useRef(false);
  const restoredChat = useRef(false);
  const restoring = useRef(false);
  const pendingAsk = useRef<string | null>(null);
  const sendRef = useRef<(text: string, attach?: string[], base?: Msg[]) => Promise<void>>(
    async () => {}
  );
  const listRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const fileRef = useRef<HTMLInputElement>(null);

  // The floating button can be dragged anywhere on screen and remembers where.
  const fabRef = useRef<HTMLButtonElement>(null);
  const fabPosRef = useRef<{ x: number; y: number } | null>(null);
  const fabDrag = useRef<{
    startX: number;
    startY: number;
    left: number;
    top: number;
    moved: boolean;
  } | null>(null);
  const fabSuppressClick = useRef(false);
  const [fabPos, setFabPos] = useState<{ x: number; y: number } | null>(null);
  const [fabCorner, setFabCorner] = useState<FabCorner>("br");
  const [draggingFab, setDraggingFab] = useState(false);
  const fabPlaced = fabPos !== null;

  /** The puck grows while its label is hovered, so measure it when placing it. */
  const placeFab = useCallback((corner: FabCorner) => {
    const rect = fabRef.current?.getBoundingClientRect();
    const position = fabCornerPoint(corner, rect?.width || 44, rect?.height || 44);
    fabPosRef.current = position;
    setFabCorner(corner);
    setFabPos(position);
  }, []);

  // Restore the saved corner. An older build saved raw pixels, so those are
  // mapped to the nearest corner instead of being trusted outright.
  useEffect(() => {
    let saved: unknown = null;
    try {
      saved = JSON.parse(window.localStorage.getItem(FAB_POSITION_KEY) ?? "null");
    } catch {
      saved = null;
    }
    const corner = readFabCorner(saved);
    const legacy = saved as { x?: unknown; y?: unknown } | null;
    // A timeout, not requestAnimationFrame: a tab loaded in the background never
    // gets an animation frame, and the saved corner would be ignored there.
    const timer = window.setTimeout(() => {
      const rect = fabRef.current?.getBoundingClientRect();
      const width = rect?.width || 44;
      const height = rect?.height || 44;
      if (corner) {
        placeFab(corner);
      } else if (typeof legacy?.x === "number" && typeof legacy?.y === "number") {
        const migrated = nearestFabCorner(legacy.x, legacy.y, width, height);
        placeFab(migrated);
        try {
          // Rewrite the old pixel value in the new shape so this only runs once.
          window.localStorage.setItem(FAB_POSITION_KEY, JSON.stringify({ corner: migrated }));
        } catch {
          // storage disabled — the mapped corner still applies for this visit
        }
      }
    }, 0);
    return () => window.clearTimeout(timer);
  }, [placeFab]);

  // A phone rotation or a window resize re-docks it in the same corner.
  useEffect(() => {
    if (!fabPlaced) return;
    const onResize = () => placeFab(fabCorner);
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, [fabPlaced, fabCorner, placeFab]);



  const startFabDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    if (event.pointerType === "mouse" && event.button !== 0) return;
    const rect = event.currentTarget.getBoundingClientRect();
    fabDrag.current = {
      startX: event.clientX,
      startY: event.clientY,
      left: rect.left,
      top: rect.top,
      moved: false,
    };
    event.currentTarget.setPointerCapture(event.pointerId);
  };

  const moveFabDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = fabDrag.current;
    if (!drag) return;
    const dx = event.clientX - drag.startX;
    const dy = event.clientY - drag.startY;
    // A click is a press that barely moves; only a real drag repositions it.
    if (!drag.moved && Math.hypot(dx, dy) < DRAG_THRESHOLD) return;
    if (!drag.moved) {
      drag.moved = true;
      setDraggingFab(true);
    }
    const rect = event.currentTarget.getBoundingClientRect();
    const position = clampFab(drag.left + dx, drag.top + dy, rect.width, rect.height);
    fabPosRef.current = position;
    setFabPos(position);
  };

  const endFabDrag = (event: ReactPointerEvent<HTMLButtonElement>) => {
    const drag = fabDrag.current;
    fabDrag.current = null;
    setDraggingFab(false);
    if (event.currentTarget.hasPointerCapture(event.pointerId)) {
      event.currentTarget.releasePointerCapture(event.pointerId);
    }
    if (!drag?.moved) return;
    // The drop picks the nearest corner and stores that, so the button always
    // sits neatly against an edge instead of hovering over the page content.
    const rect = event.currentTarget.getBoundingClientRect();
    const dropped = fabPosRef.current;
    const corner = dropped
      ? nearestFabCorner(dropped.x, dropped.y, rect.width, rect.height)
      : "br";
    placeFab(corner);
    try {
      window.localStorage.setItem(FAB_POSITION_KEY, JSON.stringify({ corner }));
    } catch {
      // storage disabled — the button just returns to its corner next visit
    }
    // A pointerup is followed by a click; dropping the button must not open it.
    fabSuppressClick.current = true;
    window.setTimeout(() => {
      fabSuppressClick.current = false;
    }, 250);
  };

  useEffect(() => {
    if (!open) return;
    inputRef.current?.focus();
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key !== "Escape") return;
      // Escape leaves full screen first, and only closes the chat after that.
      if (expanded) setExpanded(false);
      else setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open, expanded]);

  // Closing the panel drops it back to the floating card.
  useEffect(() => {
    if (!open) {
      setExpanded(false);
      setView("chat");
      setQuery("");
      setRenamingId(null);
    }
  }, [open]);

  // Full screen has its own chat list in the sidebar and hides the drawer's
  // toggle, so leaving the compact drawer open would strand the reader there.
  useEffect(() => {
    if (expanded) setView("chat");
  }, [expanded]);

  // Full screen locks the page behind it, like the editor's focus mode.
  useEffect(() => {
    if (!expanded) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.body.style.overflow = previous;
    };
  }, [expanded]);

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [messages, busy, error, open]);

  const loadChats = async (quiet = false, search = query.trim()) => {
    if (!quiet) setChatsState("loading");
    try {
      const res = await fetch(
        search ? `/api/tutor/chats?q=${encodeURIComponent(search)}` : "/api/tutor/chats"
      );
      if (res.status === 401) {
        setChats([]);
        setChatsState("signed-out");
        return;
      }
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { chats?: ChatSummary[] };
      setChats(Array.isArray(data.chats) ? data.chats : []);
      setChatsState("ready");
    } catch {
      if (!quiet) setChatsState("error");
    }
  };

  // The list is only needed when it can be seen: the full screen sidebar or
  // the compact card's drawer. A search refetches after a short pause, since
  // the query also has to look inside message bodies on the server.
  useEffect(() => {
    if (!open) return;
    if (!expanded && view !== "history") return;
    const timer = setTimeout(
      () => void loadChats(false, query.trim()),
      query.trim() ? 250 : 0
    );
    return () => clearTimeout(timer);
  }, [open, expanded, view, query]); // eslint-disable-line react-hooks/exhaustive-deps

  const rememberChat = (id: string | null) => {
    try {
      if (id) window.localStorage.setItem(ACTIVE_CHAT_KEY, id);
      else window.localStorage.removeItem(ACTIVE_CHAT_KEY);
    } catch {
      // storage disabled (private mode): the panel just opens blank
    }
  };

  /** A question asked while the last thread was still loading waits its turn. */
  const flushPendingAsk = () => {
    const question = pendingAsk.current;
    if (!question) return;
    pendingAsk.current = null;
    void sendRef.current(question, []);
  };

  // Reopen the thread the reader was last in. Closing and reopening keeps the
  // component's own state; this covers a reload or a fresh mount, where the
  // remembered id is all we have left.
  useEffect(() => {
    if (!open || restoredChat.current) return;
    restoredChat.current = true;
    if (messages.length || chatId) return;
    const saved = window.localStorage.getItem(ACTIVE_CHAT_KEY);
    if (!saved) return;

    restoring.current = true;
    void openChat(saved, { silent: true }).finally(() => {
      restoring.current = false;
      flushPendingAsk();
    });
  }, [open]); // eslint-disable-line react-hooks/exhaustive-deps

  const addFiles = async (files: FileList | File[]) => {
    const picked = Array.from(files)
      .filter((f) => f.type.startsWith("image/"))
      .slice(0, Math.max(0, MAX_IMAGES - images.length));
    if (!picked.length) return;
    try {
      const urls = await Promise.all(picked.map(fileToDataUrl));
      setImages((prev) => [...prev, ...urls].slice(0, MAX_IMAGES));
    } catch {
      setError({ code: "ATTACH" });
    }
  };

  const send = async (text: string, attach: string[] = images, base: Msg[] = messages) => {
    const question = text.trim();
    if ((!question && !attach.length) || busy) return;

    const next: Msg[] = [
      ...base,
      { role: "user", content: question, ...(attach.length ? { images: attach } : {}) },
    ];
    setMessages(next);
    setInput("");
    setImages([]);
    setBusy(true);
    setError(null);
    setFailedTurn(null);

    try {
      const res = await fetch("/api/tutor", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          messages: next,
          page: pathname,
          chatId,
          context: readPageContext(),
        }),
      });

      const data = (await res.json().catch(() => ({}))) as {
        reply?: string;
        chatId?: string | null;
        code?: string;
        error?: string;
      };

      if (!res.ok) {
        setFailedTurn({ text: question, images: attach });
        setError({
          code: data.code ?? (res.status === 503 ? "AI_NOT_CONFIGURED" : "AI_UNKNOWN"),
          detail: data.error,
        });
        return;
      }
      if (!data.reply) {
        setFailedTurn({ text: question, images: attach });
        setError({ code: "AI_UNKNOWN" });
        return;
      }

      // the first saved turn returns the new chat's id
      if (data.chatId) {
        setChatId(data.chatId);
        rememberChat(data.chatId);
        if (expanded || view === "history") void loadChats(true, query.trim());
      }
      setMessages([...next, { role: "assistant", content: data.reply }]);
    } catch {
      setFailedTurn({ text: question, images: attach });
      setError({ code: "NETWORK" });
    } finally {
      setBusy(false);
    }
  };

  // Keep the event bridge pointed at the latest send (state in its closure).
  useEffect(() => {
    sendRef.current = send;
  });

  // Another part of the page asked something (the lesson's "ask the AI" box):
  // open the tutor and send it once any restore has finished.
  useEffect(() => {
    const onAsk = (event: Event) => {
      const question = (event as CustomEvent<AskAiDetail>).detail?.question?.trim();
      if (!question) return;
      setOpen(true);
      setView("chat");
      if (restoredChat.current && !openingChat && !restoring.current) {
        void sendRef.current(question, []);
      } else {
        pendingAsk.current = question;
      }
    };
    window.addEventListener(ASK_AI_EVENT, onAsk);
    return () => window.removeEventListener(ASK_AI_EVENT, onAsk);
  }, [openingChat]);

  useEffect(() => {
    if (!open || openingChat || restoring.current) return;
    flushPendingAsk();
  }, [open, openingChat]); // eslint-disable-line react-hooks/exhaustive-deps

  /** Resend the turn that failed, without duplicating the user bubble. */
  const retry = () => {
    if (!failedTurn) return;
    void send(failedTurn.text, failedTurn.images, messages.slice(0, -1));
  };

  const openChat = async (id: string, options: { silent?: boolean } = {}) => {
    if (openingChat) return;
    setOpeningChat(true);
    try {
      const res = await fetch(`/api/tutor/chats/${id}`);
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { chat?: { messages?: Msg[] } };
      const saved = data.chat?.messages ?? [];
      if (!saved.length) throw new Error();
      setMessages(
        saved.map((m) => ({
          role: m.role,
          content: m.content,
          ...(m.images?.length ? { images: m.images } : {}),
        }))
      );
      setChatId(id);
      setImages([]);
      setError(null);
      setFailedTurn(null);
      setView("chat");
      rememberChat(id);
    } catch {
      // the remembered chat was deleted (or belongs to another account): drop
      // the pointer and open blank instead of an error card
      rememberChat(null);
      setView("chat");
      if (!options.silent) setError({ code: "LOAD" });
    } finally {
      setOpeningChat(false);
    }
  };

  const removeChat = async (id: string) => {
    setChats((current) => (current ? current.filter((chat) => chat.id !== id) : current));
    if (chatId === id) {
      setChatId(null);
      setMessages([]);
      rememberChat(null);
    }
    await fetch(`/api/tutor/chats/${id}`, { method: "DELETE" }).catch(() => null);
  };

  const startNewChat = () => {
    setMessages([]);
    setImages([]);
    setChatId(null);
    setError(null);
    setFailedTurn(null);
    setView("chat");
    rememberChat(null);
    inputRef.current?.focus();
  };

  const startRename = (chat: ChatSummary) => {
    cancelRename.current = false;
    setRenamingId(chat.id);
    setRenameValue(chat.title);
  };

  /** Save on Enter or blur; Escape drops the edit without writing it. */
  const commitRename = async (id: string) => {
    const title = renameValue.replace(/\s+/g, " ").trim().slice(0, 120);
    const original = chats?.find((chat) => chat.id === id)?.title;
    setRenamingId(null);
    if (!title || original === undefined || title === original) return;

    setChats((current) =>
      current ? current.map((chat) => (chat.id === id ? { ...chat, title } : chat)) : current
    );
    try {
      const res = await fetch(`/api/tutor/chats/${id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title }),
      });
      if (!res.ok) throw new Error();
      const data = (await res.json()) as { chat?: ChatSummary };
      if (data.chat) {
        setChats((current) =>
          current
            ? current.map((chat) => (chat.id === id ? { ...chat, ...data.chat } : chat))
            : current
        );
      }
    } catch {
      setChats((current) =>
        current
          ? current.map((chat) => (chat.id === id ? { ...chat, title: original } : chat))
          : current
      );
    }
  };

  const searchBox = () => (
    <div className="relative">
      <Search className="pointer-events-none absolute left-2 top-1/2 size-3.5 -translate-y-1/2 text-muted-foreground" />
      <input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder="Search chats"
        aria-label="Search chats"
        className="w-full rounded-lg border border-border bg-background py-1.5 pl-7 pr-7 text-[12px] outline-none placeholder:text-muted-foreground focus:border-primary/50"
      />
      {query && (
        <button
          type="button"
          onClick={() => setQuery("")}
          aria-label="Clear search"
          className="absolute right-1 top-1/2 grid size-6 -translate-y-1/2 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
        >
          <X className="size-3" />
        </button>
      )}
    </div>
  );

  const copy = error ? ERROR_COPY[error.code] ?? ERROR_COPY.AI_UNKNOWN : null;
  const canSend = (input.trim().length > 0 || images.length > 0) && !busy;

  // One list renderer for the full screen sidebar and the compact drawer.
  const chatList = (variant: "sidebar" | "drawer") => {
    if (chatsState === "signed-out") {
      return (
        <div className="rounded-xl border border-dashed border-border p-2.5 text-[11.5px] leading-relaxed text-muted-foreground">
          <p className="font-medium text-foreground">Sign in to keep chats</p>
          <p className="mt-1">
            Conversations save to your account so you can reopen them from any page.
          </p>
          <Link
            href="/login"
            className="mt-2 inline-flex h-7 items-center rounded-full bg-[var(--ink)] px-2.5 text-[11.5px] font-medium text-[var(--paper)]"
          >
            Sign in
          </Link>
        </div>
      );
    }

    if (chatsState === "loading" && !chats) {
      return (
        <p className="flex items-center gap-2 px-2 py-1 text-[12px] text-muted-foreground">
          <Loader2 className="size-3.5 animate-spin" /> Loading chats…
        </p>
      );
    }

    if (chatsState === "error") {
      return (
        <div className="px-2 py-1 text-[11.5px] leading-relaxed text-muted-foreground">
          <p>Could not load your chats.</p>
          <button
            type="button"
            onClick={() => void loadChats()}
            className="mt-1 font-medium text-primary hover:underline"
          >
            Try again
          </button>
        </div>
      );
    }

    if (!chats?.length) {
      return (
        <p className="px-2 py-1 text-[11.5px] leading-relaxed text-muted-foreground">
          {query.trim()
            ? `No chats match “${query.trim()}”.`
            : variant === "sidebar"
              ? "No chats yet — ask something and it lands here."
              : "No saved chats yet. Ask a question and the whole conversation shows up here."}
        </p>
      );
    }

    return groupChats(chats).map((group) => (
      <div key={group.label} className="mb-2.5 last:mb-0">
        <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
          {group.label}
        </p>
        <ul className="grid gap-0.5">
          {group.chats.map((chat) => (
            <li key={chat.id} className="group flex min-w-0 items-center gap-0.5">
              {renamingId === chat.id ? (
                <input
                  autoFocus
                  value={renameValue}
                  onChange={(e) => setRenameValue(e.target.value)}
                  onBlur={() => {
                    if (cancelRename.current) {
                      cancelRename.current = false;
                      return;
                    }
                    void commitRename(chat.id);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === "Enter") {
                      e.preventDefault();
                      e.stopPropagation();
                      void commitRename(chat.id);
                    } else if (e.key === "Escape") {
                      // Without this the panel's own Escape handler also fires
                      // and closes the whole tutor.
                      e.preventDefault();
                      e.stopPropagation();
                      cancelRename.current = true;
                      setRenamingId(null);
                    }
                  }}
                  maxLength={120}
                  aria-label={`Rename the chat about ${chat.title}`}
                  className="min-w-0 flex-1 rounded-lg border border-primary/40 bg-background px-2 py-1 text-[12.5px] outline-none"
                />
              ) : (
                <button
                  type="button"
                  onClick={() => void openChat(chat.id)}
                  disabled={openingChat}
                  aria-current={chatId === chat.id ? "true" : undefined}
                  className={cn(
                    "min-w-0 flex-1 rounded-lg px-2.5 py-1.5 text-left transition-colors disabled:opacity-60",
                    chatId === chat.id
                      ? "bg-muted text-foreground"
                      : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                  )}
                >
                  <span className="block truncate text-[12.5px] font-medium">{chat.title}</span>
                  <span className="mt-0.5 block truncate text-[10.5px] text-muted-foreground/80">
                    {whenLabel(chat.updatedAt)} · {chat.messageCount}{" "}
                    {chat.messageCount === 1 ? "message" : "messages"}
                    {variant === "drawer" && chat.page ? ` · ${chat.page}` : ""}
                  </span>
                  {chat.snippet && (
                    <span className="mt-0.5 block truncate text-[10.5px] italic text-muted-foreground/70">
                      {chat.snippet}
                    </span>
                  )}
                </button>
              )}
              {renamingId !== chat.id && (
                <>
                  <button
                    type="button"
                    onClick={() => startRename(chat)}
                    aria-label={`Rename the chat about ${chat.title}`}
                    title="Rename chat"
                    className="grid size-6 shrink-0 place-items-center rounded-full text-muted-foreground/60 transition-colors hover:bg-muted hover:text-foreground sm:opacity-0 sm:group-hover:opacity-100 sm:focus-visible:opacity-100"
                  >
                    <Pencil className="size-3" />
                  </button>
                  <button
                    type="button"
                    onClick={() => void removeChat(chat.id)}
                    aria-label={`Delete the chat about ${chat.title}`}
                    title="Delete chat"
                    className="grid size-6 shrink-0 place-items-center rounded-full text-muted-foreground/60 transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <Trash2 className="size-3" />
                  </button>
                </>
              )}
            </li>
          ))}
        </ul>
      </div>
    ));
  };

  return (
    <>
      {open && (
        <div
          className={cn(
            "fixed z-[75] flex overflow-hidden border border-border bg-card shadow-[0_24px_60px_rgba(10,10,11,0.18)]",
            expanded
              ? "inset-0 h-[100dvh] w-full flex-row rounded-none"
              : "inset-x-3 bottom-3 max-h-[calc(100dvh-6rem)] flex-col rounded-2xl sm:inset-x-auto sm:right-6 sm:bottom-6 sm:w-[390px]"
          )}
          role="dialog"
          aria-label={expanded ? "AI tutor, full screen" : "AI tutor"}
        >
          {/* Full screen is the app-like surface: chats stay visible beside the
              conversation. The compact card folds them into a drawer. */}
          {expanded && (
            <aside className="hidden w-56 shrink-0 flex-col border-r border-border bg-muted/20 sm:flex">
              <div className="p-2">
                <button
                  type="button"
                  onClick={startNewChat}
                  className="flex w-full items-center gap-2 rounded-lg border border-border bg-card px-2.5 py-2 text-[12.5px] font-medium transition-colors hover:border-primary/40 hover:bg-primary/[0.04]"
                >
                  <Plus className="size-3.5 text-primary" /> New chat
                </button>
                <div className="mt-2">{searchBox()}</div>
              </div>
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-2 pb-3">
                <p className="px-2 pb-1 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground/70">
                  Chats
                </p>
                {chatList("sidebar")}
              </div>
            </aside>
          )}

          <div className="flex min-h-0 min-w-0 flex-1 flex-col">
            <div className="border-b border-border px-4 py-3">
              <div className="mx-auto flex w-full max-w-3xl items-center gap-2">
                <span className="grid size-7 place-items-center rounded-full bg-primary/12 text-primary">
                  <Bot className="size-4" />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="text-[13px] font-semibold leading-tight">AI tutor</p>
                  <p className="truncate text-[11px] text-muted-foreground">
                    Ask anything — or send a screenshot
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setView((current) => (current === "history" ? "chat" : "history"))}
                  aria-label={view === "history" ? "Back to the conversation" : "Saved chats"}
                  title={view === "history" ? "Back to the conversation" : "Saved chats"}
                  aria-pressed={view === "history"}
                  className={cn(
                    "grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground",
                    // the sidebar already lists chats on wider full screen views
                    expanded && "sm:hidden"
                  )}
                >
                  {view === "history" ? (
                    <ArrowLeft className="size-4" />
                  ) : (
                    <History className="size-4" />
                  )}
                </button>
                {(messages.length > 0 || chatId) && view === "chat" && (
                  <button
                    type="button"
                    onClick={startNewChat}
                    aria-label="Start a new chat"
                    title="New chat"
                    className="grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                  >
                    <RotateCcw className="size-3.5" />
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => setExpanded((value) => !value)}
                  aria-label={expanded ? "Exit full screen" : "Expand to full screen"}
                  title={expanded ? "Exit full screen" : "Full screen"}
                  className="grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  {expanded ? <Minimize2 className="size-4" /> : <Maximize2 className="size-4" />}
                </button>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label="Close the AI tutor"
                  className="grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>
            </div>

            {view === "history" ? (
              <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4">
                <div className="mx-auto w-full max-w-3xl">
                  <button
                    type="button"
                    onClick={startNewChat}
                    className="mb-3 flex w-full items-center gap-2 rounded-xl border border-border px-3 py-2 text-left text-[12.5px] font-medium transition-colors hover:border-primary/40 hover:bg-primary/[0.04]"
                  >
                    <Plus className="size-3.5 text-primary" /> New chat
                  </button>
                  <div className="mb-3">{searchBox()}</div>
                  <p className="mb-2 text-[13px] font-semibold">Saved chats</p>
                  {chatList("drawer")}
                </div>
              </div>
            ) : (
              <div
                ref={listRef}
                className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4"
              >
                {/* Capped to a reading measure so answers stay readable in full screen. */}
                <div className="mx-auto w-full max-w-3xl space-y-3">
                  {messages.length === 0 && !error && (
                    <div className="space-y-3">
                      <p className="text-[13px] leading-relaxed text-muted-foreground">
                        Hi — I can explain a concept, point at the bug in your code, or read a
                        screenshot of an error. What are you working on?
                      </p>
                      <div className="grid gap-1.5">
                        {SUGGESTIONS.map((s) => (
                          <button
                            key={s}
                            type="button"
                            onClick={() => void send(s, [])}
                            className="flex items-center gap-2 rounded-xl border border-border px-3 py-2 text-left text-[12.5px] transition-colors hover:border-primary/40 hover:bg-primary/[0.04]"
                          >
                            <Sparkles className="size-3.5 shrink-0 text-primary" />
                            {s}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  {messages.map((m, i) => (
                    <div
                      key={i}
                      className={cn(
                        "max-w-[92%] rounded-2xl px-3 py-2 text-[13px] leading-relaxed",
                        m.role === "user"
                          ? "ml-auto bg-[var(--ink)] text-[var(--paper)]"
                          : "bg-muted/60 text-foreground"
                      )}
                    >
                      {m.images?.length ? (
                        <div className="mb-1.5 flex flex-wrap gap-1.5">
                          {m.images.map((src, j) => (
                            <a key={j} href={src} target="_blank" rel="noreferrer">
                              {/* eslint-disable-next-line @next/next/no-img-element */}
                              <img
                                src={src}
                                alt={`Attached screenshot ${j + 1}`}
                                className="max-h-40 rounded-lg border border-white/20 object-cover"
                              />
                            </a>
                          ))}
                        </div>
                      ) : null}
                      {m.role === "user" ? (
                        m.content ? (
                          <p className="whitespace-pre-wrap">{m.content}</p>
                        ) : null
                      ) : (
                        <Rich text={m.content} />
                      )}
                    </div>
                  ))}

                  {busy && (
                    <div className="flex items-center gap-2 rounded-2xl bg-muted/60 px-3 py-2 text-[13px] text-muted-foreground">
                      <Loader2 className="size-3.5 animate-spin" /> Thinking…
                    </div>
                  )}

                  {/* Errors sit in the conversation and say where the problem
                      is; the fix is either "try again" or a fresh thread. */}
                  {copy && (
                    <div className="rounded-xl border border-amber-500/30 bg-amber-500/[0.06] p-3 text-[12.5px] leading-relaxed">
                      <p className="flex items-center gap-1.5 font-medium text-amber-700 dark:text-amber-400">
                        <TriangleAlert className="size-3.5 shrink-0" />
                        {copy.title}
                      </p>
                      <p className="mt-1 text-muted-foreground">{copy.body}</p>
                      <div className="mt-2.5 flex flex-wrap items-center gap-2">
                        {failedTurn && error?.code !== "AI_NOT_CONFIGURED" && (
                          <button
                            type="button"
                            onClick={retry}
                            className="inline-flex h-7 items-center rounded-full bg-[var(--ink)] px-2.5 text-[11.5px] font-medium text-[var(--paper)]"
                          >
                            Try again
                          </button>
                        )}
                        <button
                          type="button"
                          onClick={startNewChat}
                          className="inline-flex h-7 items-center gap-1 rounded-full border border-border px-2.5 text-[11.5px] font-medium text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        >
                          <Plus className="size-3" /> Start a new chat
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}

            {view === "chat" && (
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  void send(input);
                }}
                className="border-t border-border p-3"
              >
                <div className="mx-auto w-full max-w-3xl">
                  {images.length > 0 && (
                    <div className="mb-2 flex flex-wrap gap-1.5">
                      {images.map((src, i) => (
                        <div key={i} className="relative">
                          {/* eslint-disable-next-line @next/next/no-img-element */}
                          <img
                            src={src}
                            alt={`Attachment ${i + 1}`}
                            className="size-14 rounded-lg border border-border object-cover"
                          />
                          <button
                            type="button"
                            onClick={() => setImages((prev) => prev.filter((_, j) => j !== i))}
                            aria-label={`Remove image ${i + 1}`}
                            className="absolute -right-1.5 -top-1.5 grid size-5 place-items-center rounded-full border border-border bg-card text-muted-foreground shadow-sm hover:text-foreground"
                          >
                            <X className="size-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  <div className="flex items-end gap-1.5 rounded-xl border border-border bg-background px-2 py-1.5 focus-within:border-primary/50">
                    <input
                      ref={fileRef}
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={(e) => {
                        if (e.target.files) void addFiles(e.target.files);
                        e.target.value = "";
                      }}
                    />
                    <button
                      type="button"
                      onClick={() => fileRef.current?.click()}
                      disabled={images.length >= MAX_IMAGES}
                      aria-label="Attach an image"
                      title="Attach a screenshot"
                      className="grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground disabled:opacity-40"
                    >
                      <ImagePlus className="size-[18px]" />
                    </button>
                    <textarea
                      ref={inputRef}
                      value={input}
                      onChange={(e) => setInput(e.target.value)}
                      onPaste={(e) => {
                        const files = Array.from(e.clipboardData.files);
                        if (files.length) {
                          e.preventDefault();
                          void addFiles(files);
                        }
                      }}
                      onKeyDown={(e) => {
                        if (e.key === "Enter" && !e.shiftKey) {
                          e.preventDefault();
                          if (canSend) void send(input);
                        }
                      }}
                      rows={1}
                      placeholder={
                        images.length ? "Add a note (optional)…" : "Ask a question or paste a screenshot…"
                      }
                      className="max-h-32 min-h-[26px] flex-1 resize-none bg-transparent py-1 text-[13px] leading-relaxed outline-none placeholder:text-muted-foreground"
                    />
                    <button
                      type="submit"
                      disabled={!canSend}
                      aria-label="Send"
                      className="grid size-8 shrink-0 place-items-center rounded-full bg-[var(--ink)] text-[var(--paper)] transition-opacity disabled:opacity-40"
                    >
                      <ArrowUp className="size-4" />
                    </button>
                  </div>
                  <p className="mt-1.5 text-center text-[10.5px] text-muted-foreground">
                    AI answers can be wrong — verify anything critical.
                  </p>
                </div>
              </form>
            )}
          </div>
        </div>
      )}

      <button
        ref={fabRef}
        type="button"
        onPointerDown={startFabDrag}
        onPointerMove={moveFabDrag}
        onPointerUp={endFabDrag}
        onPointerCancel={endFabDrag}
        onClick={() => {
          if (fabSuppressClick.current) {
            fabSuppressClick.current = false;
            return;
          }
          setOpen((o) => !o);
        }}
        aria-label={open ? "Close the AI tutor" : "Ask the AI tutor"}
        aria-expanded={open}
        title="Click to open · drag to a corner"
        style={
          fabPos ? { left: fabPos.x, top: fabPos.y, right: "auto", bottom: "auto" } : undefined
        }
        className={cn(
          // A 44px icon-only puck, so it can be parked anywhere. The label grows
          // out of it on hover/focus instead of taking that space all the time.
          "group fixed z-[74] inline-flex h-11 touch-none select-none items-center justify-center gap-0 rounded-full bg-[var(--ink)] px-[13px] text-[var(--paper)] shadow-[0_12px_30px_rgba(10,10,11,0.24)] hover:px-3.5",
          draggingFab
            ? "cursor-grabbing shadow-[0_18px_40px_rgba(10,10,11,0.34)]"
            : "cursor-grab transition-[padding,transform,left,top] duration-200 hover:-translate-y-0.5",
          !fabPos && "bottom-4 right-4 sm:bottom-6 sm:right-6",
          open && "hidden"
        )}
      >
        <Bot className="size-[18px] shrink-0" />
        <span className="max-w-0 overflow-hidden whitespace-nowrap text-[13px] font-medium opacity-0 transition-all duration-200 group-hover:ml-2 group-hover:max-w-[72px] group-hover:opacity-100 group-focus-visible:ml-2 group-focus-visible:max-w-[72px] group-focus-visible:opacity-100">
          Ask AI
        </span>
      </button>
    </>
  );
}
