"use client";

import {
  useEffect,
  useRef,
  useState,
  ViewTransition,
  type PointerEvent as ReactPointerEvent,
} from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ArrowUpRight,
  ChevronDown,
  GripVertical,
  Heart,
  Loader2,
  Pencil,
  PanelLeftClose,
  PanelLeftOpen,
  Share2,
  Trash2,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/site-header";
import { RichContent } from "@/components/rich-content";
import { Avatar, Tag } from "@/components/ui/primitives";
import { toast } from "@/components/ui/toaster";
import { useMe } from "@/lib/use-me";
import { getCachedTutorial } from "@/lib/blog-cache";
import { loadImage } from "@/lib/blog-navigation";
import { finishRouteProgress } from "@/lib/route-progress";
import { cn } from "@/lib/utils";

/** The Navigation API is not in this TypeScript's DOM lib; only what we use. */
type TraverseEvent = {
  navigationType: string;
  canIntercept?: boolean;
  destination?: { url?: string };
  preventDefault: () => void;
};

type Tutorial = {
  id: string;
  title: string;
  content: string;
  language: string | null;
  coverImage: string | null;
  createdAt: string;
  _count?: { likes: number };
  user: { id: string; username: string; name: string | null; image?: string | null };
};

/** strip tags so word count reflects prose, not markup */
function readableLength(html: string): number {
  const text = html
    .replace(/<pre[\s\S]*?<\/pre>/g, " ")
    .replace(/<[^>]+>/g, " ")
    .replace(/&[a-z]+;/gi, " ")
    .trim();
  return text ? text.split(/\s+/).length : 0;
}

/** 200 words per minute, always at least 1 */
function readTime(html: string): number {
  return Math.max(1, Math.round(readableLength(html) / 200));
}

function longDate(value: string) {
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

/* Reading preferences. "large" is the default — the size the essay reference
   reads at — and the choice is remembered across posts. */
const READER_SIZES = [
  { id: "small", label: "Small text", sample: 11 },
  { id: "standard", label: "Standard text", sample: 13 },
  { id: "large", label: "Large text", sample: 15 },
] as const;

type ReaderSize = (typeof READER_SIZES)[number]["id"];

const READER_SIZE_KEY = "codevit:blog-reader-size";
const CONTENTS_POS_KEY = "codevit:blog-contents-position";
const CONTENTS_CARD_WIDTH = 216;

/** Keep the floating contents card inside the viewport. */
function clampContents(x: number, y: number) {
  return {
    x: Math.min(Math.max(8, x), Math.max(8, window.innerWidth - CONTENTS_CARD_WIDTH - 8)),
    y: Math.min(Math.max(8, y), Math.max(8, window.innerHeight - 72)),
  };
}

type Heading = { id: string; text: string; level: 2 | 3 };

/** stable anchor for a heading, e.g. "Why the animation feels smooth" */
function headingSlug(text: string): string {
  return (
    text
      .toLowerCase()
      .replace(/[^a-z0-9\s-]/g, "")
      .trim()
      .replace(/\s+/g, "-")
      .slice(0, 48) || "section"
  );
}

export default function TutorialPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { me } = useMe();
  // the index caches the posts it already fetched, so a navigation can paint
  // the same cover in the same commit and the shared element can morph
  const [tutorial, setTutorial] = useState<Tutorial | null>(() =>
    getCachedTutorial(id) ?? null
  );
  const [notFound, setNotFound] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [showDetails, setShowDetails] = useState(false);
  const [liked, setLiked] = useState(false);
  const [likeCount, setLikeCount] = useState(0);
  const [liking, setLiking] = useState(false);
  const [headerHidden, setHeaderHidden] = useState(false);
  const [progress, setProgress] = useState(0);
  const [readerSize, setReaderSize] = useState<ReaderSize>("large");
  const [headings, setHeadings] = useState<Heading[]>([]);
  const [activeHeading, setActiveHeading] = useState<string | null>(null);
  // The contents card floats over the page and can be dragged anywhere; its
  // position is remembered for the next essay.
  const [contentsPos, setContentsPos] = useState<{ x: number; y: number } | null>(null);
  const [contentsDragging, setContentsDragging] = useState(false);
  // Collapsed, the contents are a rail of ticks; hovering it opens the list.
  const [contentsOpen, setContentsOpen] = useState(false);
  const contentsCloseTimer = useRef<number | null>(null);
  const contentsDraggingRef = useRef(false);
  const contentsDragEndedAt = useRef(0);
  // Once the reader moves the card, its spot is theirs; until then it keeps to
  // the right-hand gutter as the window is resized.
  const contentsMoved = useRef(false);
  const articleRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!id) return;
    fetch(`/api/tutorials?id=${id}`)
      .then(async (r) => {
        if (!r.ok) throw new Error();
        return r.json();
      })
      .then((d) => {
        setTutorial(d.tutorial);
        setLiked(Boolean(d.likedByMe));
        setLikeCount(Number(d.tutorial?._count?.likes) || 0);
      })
      .catch(() => setNotFound(true));
  }, [id]);

  // The card click preloads the cover, but the page-opening bar should only
  // finish once that cover is decoded and painted on the article.
  useEffect(() => {
    if (!tutorial) return;
    let cancelled = false;
    const done = () => {
      if (!cancelled) finishRouteProgress();
    };
    if (tutorial.coverImage) {
      void loadImage(tutorial.coverImage).then(done);
    } else {
      done();
    }
    return () => {
      cancelled = true;
    };
  }, [tutorial]);

  useEffect(() => {
    if (notFound) finishRouteProgress();
  }, [notFound]);

  useEffect(() => {
    // Reading room: the bar slides away as you head down the essay and comes
    // back the moment you scroll up, so the artwork gets the whole viewport.
    let lastY = window.scrollY;
    const onScroll = () => {
      const el = document.documentElement;
      const max = el.scrollHeight - el.clientHeight;
      const y = el.scrollTop;
      setProgress(max > 0 ? Math.min(100, (y / max) * 100) : 0);

      const delta = y - lastY;
      if (y < 80) {
        setHeaderHidden(false);
      } else if (delta > 6) {
        setHeaderHidden(true);
      } else if (delta < -6) {
        setHeaderHidden(false);
      }
      lastY = y;
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [tutorial]);

  // restore the reader's text-size choice
  useEffect(() => {
    try {
      const stored = localStorage.getItem(READER_SIZE_KEY);
      if (stored === "small" || stored === "standard" || stored === "large") {
        setReaderSize(stored);
      }
    } catch {
      // storage blocked — the default size still applies
    }
  }, []);

  const chooseReaderSize = (size: ReaderSize) => {
    setReaderSize(size);
    try {
      localStorage.setItem(READER_SIZE_KEY, size);
    } catch {
      // ignore
    }
  };

  // Build the travelling contents from what actually rendered, so headings
  // written in the editor, pasted HTML and old markdown posts all get anchors.
  useEffect(() => {
    const root = articleRef.current;
    if (!root) return;
    const nodes = Array.from(root.querySelectorAll<HTMLElement>("h2, h3"));
    const used = new Set<string>();
    const next: Heading[] = [];
    for (const node of nodes) {
      const text = (node.textContent ?? "").replace(/\s+/g, " ").trim();
      if (!text) continue;
      const base = node.id || headingSlug(text);
      let id = base;
      let n = 2;
      while (used.has(id)) id = `${base}-${n++}`;
      used.add(id);
      node.id = id;
      next.push({ id, text, level: node.tagName === "H3" ? 3 : 2 });
    }
    setHeadings(next);
    setActiveHeading((current) =>
      current && next.some((h) => h.id === current) ? current : next[0]?.id ?? null
    );
  }, [tutorial?.content]);

  // Scroll spy: the last heading that has passed the top of the viewport is
  // the section being read.
  useEffect(() => {
    if (headings.length === 0) return;
    let frame = 0;
    const measure = () => {
      frame = 0;
      const doc = document.documentElement;
      // a short essay never scrolls its later headings past the top, so at the
      // end of the page the last section is the one being read
      if (
        doc.scrollHeight > window.innerHeight + 8 &&
        window.innerHeight + window.scrollY >= doc.scrollHeight - 8
      ) {
        setActiveHeading(headings[headings.length - 1].id);
        return;
      }
      let current = headings[0].id;
      for (const heading of headings) {
        const el = document.getElementById(heading.id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= 140) current = heading.id;
        else break;
      }
      setActiveHeading(current);
    };
    const onScroll = () => {
      if (frame) return;
      frame = requestAnimationFrame(measure);
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
      if (frame) cancelAnimationFrame(frame);
    };
  }, [headings]);

  // Place the card in the right-hand gutter the first time, then reuse wherever
  // the reader dragged it to.
  useEffect(() => {
    let saved: { x: number; y: number } | null = null;
    try {
      const raw = localStorage.getItem(CONTENTS_POS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as { x?: unknown; y?: unknown };
        if (typeof parsed.x === "number" && typeof parsed.y === "number") {
          saved = { x: parsed.x, y: parsed.y };
        }
      }
    } catch {
      // storage blocked — the default spot still works
    }
    contentsMoved.current = Boolean(saved);
    const fallback = { x: window.innerWidth - CONTENTS_CARD_WIDTH - 16, y: 104 };
    setContentsPos(clampContents(saved?.x ?? fallback.x, saved?.y ?? fallback.y));
  }, []);

  useEffect(() => {
    const onResize = () => {
      if (!contentsMoved.current) {
        setContentsPos(
          clampContents(window.innerWidth - CONTENTS_CARD_WIDTH - 16, 104)
        );
        return;
      }
      setContentsPos((position) =>
        position ? clampContents(position.x, position.y) : position
      );
    };
    window.addEventListener("resize", onResize);
    return () => window.removeEventListener("resize", onResize);
  }, []);

  const openContents = () => {
    if (contentsCloseTimer.current) window.clearTimeout(contentsCloseTimer.current);
    setContentsOpen(true);
  };

  /** Let the pointer travel between the rail and the card before closing. */
  const closeContentsSoon = () => {
    // Moving the card out from under the pointer fires a leave of its own; ignore
    // that one so a drag does not close the list the reader just placed.
    if (Date.now() - contentsDragEndedAt.current < 400) return;
    if (contentsCloseTimer.current) window.clearTimeout(contentsCloseTimer.current);
    contentsCloseTimer.current = window.setTimeout(() => {
      if (!contentsDraggingRef.current) setContentsOpen(false);
    }, 160);
  };

  useEffect(
    () => () => {
      if (contentsCloseTimer.current) window.clearTimeout(contentsCloseTimer.current);
    },
    []
  );

  useEffect(() => {
    if (!contentsOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") setContentsOpen(false);
    };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [contentsOpen]);

  const beginContentsDrag = (event: ReactPointerEvent<HTMLElement>) => {
    if (event.button !== 0 || !contentsPos) return;
    event.preventDefault();

    const startX = event.clientX;
    const startY = event.clientY;
    const from = contentsPos;
    let latest = from;
    contentsMoved.current = true;
    contentsDraggingRef.current = true;
    setContentsDragging(true);

    const onMove = (move: PointerEvent) => {
      latest = clampContents(
        from.x + move.clientX - startX,
        from.y + move.clientY - startY
      );
      setContentsPos(latest);
    };
    const onUp = () => {
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      contentsDraggingRef.current = false;
      setContentsDragging(false);
      // A drag can move the card out from under the pointer, which fires a
      // mouseleave; keep the list open after the reader lets go.
      if (contentsCloseTimer.current) window.clearTimeout(contentsCloseTimer.current);
      contentsDragEndedAt.current = Date.now();
      setContentsOpen(true);
      try {
        localStorage.setItem(CONTENTS_POS_KEY, JSON.stringify(latest));
      } catch {
        // storage blocked — the position just is not remembered
      }
    };

    window.addEventListener("pointermove", onMove);
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
  };

  const goToHeading = (id: string) => {
    const el = document.getElementById(id);
    if (!el) return;
    el.scrollIntoView({ behavior: "smooth", block: "start" });
    setActiveHeading(id);
    setContentsOpen(false);
  };

  // The browser's back button restores the previous route outside any tagged
  // navigation, so React never starts a view transition and the cover snaps
  // back into its card. Re-issue the traversal as an in-app replace carrying
  // `blog-back` so the shared-element morph plays; the replace also rewrites
  // this history entry, so no duplicate /blog entry is created.
  useEffect(() => {
    if (typeof window === "undefined" || !("startViewTransition" in document)) return;
    const nav = (window as unknown as {
      navigation?: {
        addEventListener: (type: string, listener: (event: TraverseEvent) => void) => void;
        removeEventListener: (type: string, listener: (event: TraverseEvent) => void) => void;
      };
    }).navigation;
    if (!nav) return;

    const onNavigate = (event: TraverseEvent) => {
      if (event.navigationType !== "traverse" || event.canIntercept === false) return;
      const target = event.destination?.url ? new URL(event.destination.url) : null;
      if (!target || target.origin !== location.origin || target.pathname !== "/blog") return;
      event.preventDefault();
      router.replace("/blog", { transitionTypes: ["blog-back"] });
    };

    nav.addEventListener("navigate", onNavigate);
    return () => nav.removeEventListener("navigate", onNavigate);
  }, [router]);

  const handleShare = async () => {
    const url = window.location.href;
    try {
      if (navigator.share) {
        await navigator.share({ title: tutorial?.title, url });
        return;
      }
      await navigator.clipboard.writeText(url);
      toast("Link copied", { variant: "success" });
    } catch {
      // user cancelled the share sheet — no toast needed
    }
  };

  const handleLike = async () => {
    if (!tutorial) return;
    if (!me) {
      toast("Login to like essays", {
        description: "Sign in and this heart keeps your place on the ones you loved.",
        variant: "error",
        actionLabel: "Sign in",
        actionHref: "/login",
      });
      return;
    }
    if (liking) return;

    // Optimistic: the heart answers the click immediately, then the server's
    // count replaces the guess (or the guess is rolled back on failure).
    const wasLiked = liked;
    setLiked(!wasLiked);
    setLikeCount((n) => Math.max(0, n + (wasLiked ? -1 : 1)));
    setLiking(true);
    try {
      const res = await fetch("/api/tutorials/like", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ tutorialId: tutorial.id }),
      });
      if (!res.ok) throw new Error();
      const d = await res.json();
      setLiked(Boolean(d.liked));
      setLikeCount(Number(d.count) || 0);
    } catch {
      setLiked(wasLiked);
      setLikeCount((n) => Math.max(0, n + (wasLiked ? 1 : -1)));
      toast("Could not save that like", { description: "Try again in a moment.", variant: "error" });
    } finally {
      setLiking(false);
    }
  };

  const handleDelete = async () => {
    if (!confirming) {
      setConfirming(true);
      setTimeout(() => setConfirming(false), 4000);
      return;
    }
    setDeleting(true);
    try {
      const res = await fetch(`/api/tutorials?id=${id}`, { method: "DELETE" });
      if (res.ok) {
        router.push("/blog");
      } else {
        setConfirming(false);
        setDeleting(false);
      }
    } catch {
      setConfirming(false);
      setDeleting(false);
    }
  };

  if (notFound) {
    return (
      <div className="app-shell">
        <SiteHeader />
        <main className="page-wrap py-24">
          <div className="mx-auto max-w-lg rounded-3xl border border-border bg-card p-10 text-center">
            <p className="mono-label">404 · essay</p>
            <h1 className="display mt-4 text-[42px]">That page is blank.</h1>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              The essay may have been unpublished or the link is wrong.
            </p>
            <div className="mt-6 flex justify-center gap-2">
              <Link
                href="/blog"
                transitionTypes={["blog-back"]}
                className="btn btn-ink"
              >
                <ArrowLeft className="size-4" /> The blog
              </Link>
              <Link href="/explore" className="btn btn-outline">
                Explore code
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  if (!tutorial) {
    return (
      <div className="app-shell">
        <SiteHeader />
        <div className="page-wrap grid place-items-center py-32">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      </div>
    );
  }

  const isAuthor = me?.id === tutorial.user.id;
  const minutes = readTime(tutorial.content);
  const authorName = tutorial.user.name ?? tutorial.user.username;

  // Reader text size: three steps, remembered for the next essay.
  const readerControl = (
    <div
      role="group"
      aria-label="Reading text size"
      className="flex w-fit items-center gap-0.5 rounded-full border border-border bg-card/80 p-0.5 backdrop-blur"
    >
      {READER_SIZES.map((size) => (
        <button
          key={size.id}
          type="button"
          onClick={() => chooseReaderSize(size.id)}
          aria-pressed={readerSize === size.id}
          aria-label={size.label}
          title={size.label}
          className={cn(
            "grid size-7 place-items-center rounded-full font-semibold leading-none transition-colors",
            readerSize === size.id
              ? "bg-[var(--ink)] text-[var(--paper)]"
              : "text-muted-foreground hover:bg-muted hover:text-foreground"
          )}
          style={{ fontSize: size.sample }}
        >
          A
        </button>
      ))}
    </div>
  );

  // One tightly-set line per section — no gap between rows — with the current
  // section marked by a dot, so the whole contents reads like a sentence.
  const contentsList = () => (
    <ul className="grid">
      {headings.map((heading) => {
        const active = activeHeading === heading.id;
        return (
          <li key={heading.id} className="min-w-0">
            <a
              href={`#${heading.id}`}
              onClick={(e) => {
                e.preventDefault();
                goToHeading(heading.id);
              }}
              title={heading.text}
              aria-current={active ? "location" : undefined}
              className={cn(
                "flex min-w-0 items-center gap-2 rounded-md px-2 py-[3px] text-[12px] leading-[1.35] transition-colors",
                heading.level === 3 && "pl-5",
                active
                  ? "font-medium text-primary"
                  : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
              )}
            >
              <span
                aria-hidden
                className={cn(
                  "size-1.5 shrink-0 rounded-full transition-colors",
                  active ? "bg-primary" : "bg-transparent"
                )}
              />
              <span className="min-w-0 flex-1 truncate">{heading.text}</span>
            </a>
          </li>
        );
      })}
    </ul>
  );

  // Medium-style contents: collapsed to a rail of ticks in the right gutter,
  // opening into the section list on hover. The open card's header is a grip,
  // so it can be dragged off the text; the last spot is remembered.
  const contentsCard = headings.length > 1 && contentsPos && (
    <div
      style={{ left: contentsPos.x, top: contentsPos.y }}
      className="fixed z-50 hidden w-[216px] xl:block"
    >
      {!contentsOpen ? (
        <button
          type="button"
          onMouseEnter={openContents}
          onFocus={openContents}
          onClick={openContents}
          aria-label="Open article contents"
          aria-haspopup="dialog"
          className="absolute right-0 top-0 flex max-h-[calc(100vh-12rem)] w-7 flex-col items-end gap-[5px] overflow-hidden py-2 pl-2"
        >
          {headings.map((heading) => (
            <span
              key={heading.id}
              aria-hidden
              className={cn(
                "block h-[2px] rounded-full transition-all duration-200",
                heading.level === 3 ? "w-3" : "w-4",
                activeHeading === heading.id ? "w-6 bg-primary" : "bg-border"
              )}
            />
          ))}
        </button>
      ) : (
        <aside
          aria-label="Article contents"
          onMouseEnter={openContents}
          onMouseLeave={closeContentsSoon}
          className="overflow-hidden rounded-xl border border-border bg-card/95 shadow-[0_18px_50px_-24px_rgba(0,0,0,0.45)] backdrop-blur"
        >
          <div
            onPointerDown={beginContentsDrag}
            title="Drag to move the contents"
            className={cn(
              "flex touch-none select-none items-center justify-between gap-2 border-b border-border px-2.5 py-1.5",
              contentsDragging ? "cursor-grabbing" : "cursor-grab"
            )}
          >
            <span className="mono-label !text-[8px] text-muted-foreground">Contents</span>
            <GripVertical className="size-3.5 text-muted-foreground/60" />
          </div>
          <nav className="max-h-[62vh] overflow-y-auto p-1">{contentsList()}</nav>
        </aside>
      )}
    </div>
  );

  // Narrow screens have no gutter, so the same list folds into a disclosure
  // above the essay.
  const contentsMobile = headings.length > 1 && (
    <details className="mb-1 overflow-hidden rounded-2xl border border-border bg-card/80 backdrop-blur xl:hidden">
      <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
        <span className="mono-label !text-[9px]">On this page</span>
        <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
          {headings.length} sections
          <ChevronDown className="size-3.5" />
        </span>
      </summary>
      <div className="max-h-[45vh] overflow-y-auto border-t border-border p-1.5">
        {contentsList()}
      </div>
    </details>
  );

  // Back and details sit in the empty gutter beside the column (fixed), so the
  // essay opens straight on the artwork instead of a toolbar row.
  const controls = (vertical: boolean) => (
    <div
      className={
        vertical ? "flex flex-col items-start gap-2.5" : "flex flex-wrap items-center gap-2"
      }
    >
      <Link
        href="/blog"
        transitionTypes={["blog-back"]}
        className="group inline-flex items-center gap-2 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground"
      >
        <span className="grid size-7 place-items-center rounded-full border border-border transition-colors group-hover:border-foreground/30">
          <ArrowLeft className="size-3.5" />
        </span>
        The blog
      </Link>

      <Button
        variant="ghost"
        size="sm"
        onClick={() => setShowDetails((open) => !open)}
        aria-pressed={showDetails}
        title={showDetails ? "Hide essay details" : "Show essay details"}
        className="gap-1.5 text-muted-foreground hover:text-foreground"
      >
        {showDetails ? (
          <PanelLeftClose className="size-3.5" />
        ) : (
          <PanelLeftOpen className="size-3.5" />
        )}
        <span className="hidden sm:inline">
          {showDetails ? "Hide details" : "Show details"}
        </span>
      </Button>

      {readerControl}

      {isAuthor && (
        <div className="flex items-center gap-1.5">
          <Button variant="outline" size="sm" asChild className="gap-1.5">
            <Link href={`/blog/${id}/edit`}>
              <Pencil className="size-3.5" /> Edit
            </Link>
          </Button>
          <Button
            variant={confirming ? "destructive" : "ghost"}
            size="sm"
            onClick={handleDelete}
            disabled={deleting}
            className="gap-1.5 text-destructive hover:text-destructive"
          >
            {deleting ? (
              <Loader2 className="size-3.5 animate-spin" />
            ) : (
              <Trash2 className="size-3.5" />
            )}
            {confirming ? "Confirm delete" : "Delete"}
          </Button>
        </div>
      )}
    </div>
  );

  // Details open in the left gutter, under the reader controls, collapsing out
  // of a 0fr grid row like the old sidebar did, so the same 300ms reveal plays.
  const detailsPanel = (
    <div className="rounded-2xl border border-border bg-card/80 p-4 backdrop-blur">
      <p className="mono-label !text-[9px]">Essay details</p>
      <dl className="mt-3 space-y-2 text-[12.5px]">
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted-foreground">Topic</dt>
          <dd>
            <Tag tone="accent">{tutorial.language ?? "general"}</Tag>
          </dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted-foreground">Reading time</dt>
          <dd className="font-medium">{minutes} min</dd>
        </div>
        <div className="flex items-center justify-between gap-3">
          <dt className="text-muted-foreground">Published</dt>
          <dd className="font-medium">{longDate(tutorial.createdAt)}</dd>
        </div>
      </dl>
      <Link
        href={`/u/${tutorial.user.username}`}
        className="group mt-3 flex items-center gap-2.5 border-t border-border pt-3"
      >
        <Avatar name={authorName} image={tutorial.user.image} size={28} />
        <div className="min-w-0">
          <span className="block truncate text-[12.5px] font-semibold transition-colors group-hover:text-primary">
            {authorName}
          </span>
          <span className="mono-label block !text-[9px]">@{tutorial.user.username}</span>
        </div>
        <ArrowUpRight className="ml-auto size-3.5 shrink-0 text-muted-foreground transition-transform group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
      </Link>

      <button
        type="button"
        onClick={handleShare}
        className="btn btn-outline mt-3 h-8 w-full px-3 text-[12px]"
      >
        <Share2 className="size-3.5" /> Share
      </button>
    </div>
  );

  const details = (extra?: string) => (
    <aside
      aria-hidden={!showDetails}
      inert={!showDetails}
      className={cn(
        "grid transition-[grid-template-rows,opacity] duration-300 ease-out",
        showDetails ? "grid-rows-[1fr] opacity-100" : "grid-rows-[0fr] opacity-0",
        extra
      )}
    >
      <div className="overflow-hidden">{detailsPanel}</div>
    </aside>
  );

  return (
    <div className="app-shell">
      <div className="fixed inset-x-0 top-0 z-[60] h-[3px] bg-transparent">
        <div
          className="h-full bg-primary transition-[width] duration-150 ease-out"
          style={{ width: `${progress}%` }}
        />
      </div>

      <SiteHeader hidden={headerHidden} />

      <main className="page-wrap pb-24 pt-4 sm:pt-6">
        {/* Fixed in the left gutter on wide screens; above the artwork where the
            gutter disappears. The contents own the right side, so the details
            reveal here, under the controls. Sharing lives at the end, where a
            reader finishes. */}
        <div className="pointer-events-none fixed inset-y-0 left-0 z-40 hidden w-[248px] overflow-y-auto py-20 pl-6 xl:block">
          <div className="pointer-events-auto flex w-full flex-col gap-4">
            {controls(true)}
            {details("w-full")}
          </div>
        </div>

        {contentsCard}

        <div className="mx-auto flex max-w-[760px] flex-col gap-3 xl:hidden">
          {controls(false)}
          {contentsMobile}
          {details("mb-3")}
        </div>

        <article className="mx-auto max-w-[760px]">
          {/* The cover leads: it is the artwork that brought the reader here,
              so it sits before the headline, wide and shallow to leave the
              page to the writing. */}
          {tutorial.coverImage && (
            <div className="overflow-hidden rounded-2xl border border-border bg-muted">
              <ViewTransition
                name={`blog-cover-${tutorial.id}`}
                share="morph"
                default="none"
              >
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img
                  src={tutorial.coverImage}
                  alt=""
                  decoding="async"
                  fetchPriority="high"
                  className="aspect-[16/9] w-full object-cover sm:aspect-[2.6/1]"
                />
              </ViewTransition>
            </div>
          )}

          <header className={tutorial.coverImage ? "mt-7" : ""}>
            <h1 className="display text-[clamp(30px,4.6vw,50px)] leading-[1.04] text-foreground">
              {tutorial.title}
            </h1>
            <div className="mt-5 flex items-center gap-2.5">
              <Avatar name={authorName} image={tutorial.user.image} size={32} />
              <div>
                <Link
                  href={`/u/${tutorial.user.username}`}
                  className="text-[13px] font-semibold hover:text-primary"
                >
                  {authorName}
                </Link>
                <p className="mono-label !text-[9px]">@{tutorial.user.username}</p>
              </div>
            </div>
          </header>

          {/* A rule closes the byline so the prose starts as its own block.
              data-ai-context lets the tutor answer about the essay itself. */}
          <div ref={articleRef} data-ai-context>
            <RichContent
              className={cn(
                "medium-article mt-8 border-t border-border pt-8",
                `reader-${readerSize}`
              )}
              html={tutorial.content}
            />
          </div>

          <footer className="mt-12 border-t border-border pt-7">
            <div className="card-surface flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-3">
                <Avatar name={authorName} image={tutorial.user.image} size={44} />
                <div>
                  <p className="mono-label !text-[9px]">Written by</p>
                  <Link
                    href={`/u/${tutorial.user.username}`}
                    className="block text-[14px] font-semibold hover:text-primary"
                  >
                    {authorName}
                  </Link>
                  <Link
                    href={`/u/${tutorial.user.username}`}
                    className="mono-label !text-[9px] hover:text-primary"
                  >
                    @{tutorial.user.username}
                  </Link>
                </div>
              </div>
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={handleLike}
                  aria-pressed={liked}
                  aria-label={liked ? "Remove your like" : "Like this essay"}
                  disabled={liking}
                  className={cn(
                    "btn btn-outline h-9 px-4 text-[12.5px]",
                    liked && "border-primary/40 bg-primary/10 text-primary"
                  )}
                >
                  <Heart className={cn("size-3.5", liked && "fill-current")} />
                  {liked ? "Liked" : "Like"}
                  {likeCount > 0 && (
                    <span className="font-mono text-[11px] opacity-70">{likeCount}</span>
                  )}
                </button>
                <button type="button" onClick={handleShare} className="btn btn-outline h-9 px-4 text-[12.5px]">
                  <Share2 className="size-3.5" /> Share
                </button>
                <Link
                  href="/blog"
                  transitionTypes={["blog-back"]}
                  className="btn btn-ink h-9 px-4 text-[12.5px]"
                >
                  More essays <ArrowUpRight className="size-3.5" />
                </Link>
              </div>
            </div>

            <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
              <p className="mono-label">End of essay · thanks for reading</p>
              <Link
                href="/blog/new"
                className="link-underline inline-flex items-center gap-1.5 text-[12.5px] font-medium hover:text-primary"
              >
                <Pencil className="size-3.5" /> Write your own
              </Link>
            </div>
          </footer>
        </article>
      </main>
    </div>
  );
}
