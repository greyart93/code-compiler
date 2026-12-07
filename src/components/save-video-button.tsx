"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { Bookmark, BookmarkCheck, Check, Loader2, Plus } from "lucide-react";
import { cn } from "@/lib/utils";
import type { SavedList } from "@/lib/saved-types";

type Props = {
  videoId: string;
  /** `icon` floats over a thumbnail; `bar` is a normal button for a player page. */
  variant?: "icon" | "bar";
  className?: string;
};

/**
 * Save this video to Watch later or one of the viewer's own collections.
 * The lists are fetched the first time the menu opens, so video cards stay
 * cheap: nothing here runs until someone actually clicks the bookmark.
 */
export function SaveVideoButton({ videoId, variant = "icon", className }: Props) {
  const [open, setOpen] = useState(false);
  const [lists, setLists] = useState<SavedList[] | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [creating, setCreating] = useState(false);
  const boxRef = useRef<HTMLDivElement>(null);

  const isSaved = Boolean(lists?.some((list) => list.items.some((item) => item.videoId === videoId)));

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (event: PointerEvent) => {
      if (boxRef.current && !boxRef.current.contains(event.target as Node)) setOpen(false);
    };
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setOpen(false);
    };
    window.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("keydown", onKeyDown);
    return () => {
      window.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("keydown", onKeyDown);
    };
  }, [open]);

  const load = useCallback(async () => {
    try {
      const res = await fetch("/api/saved-lists", { headers: { accept: "application/json" } });
      if (res.status === 401) {
        setSignedOut(true);
        setLists([]);
        return;
      }
      const payload = (await res.json().catch(() => null)) as { lists?: SavedList[] } | null;
      if (!res.ok || !payload?.lists) throw new Error("load failed");
      setLists(payload.lists);
    } catch {
      setError("Could not load your saved videos");
      setLists([]);
    }
  }, []);

  useEffect(() => {
    if (!open || lists !== null) return;
    void load();
  }, [open, lists, load]);

  // The player-page button must say "Saved" before it is clicked, so that
  // variant loads the lists on mount. Thumbnails stay lazy: a grid of twelve
  // cards should not make twelve requests just to draw a bookmark.
  useEffect(() => {
    if (variant !== "bar" || lists !== null) return;
    void load();
  }, [variant, lists, load]);

  /** Add or remove this video in one list. */
  const toggle = async (list: SavedList, save: boolean) => {
    setBusy(list.id);
    setError(null);
    try {
      const res = await fetch(
        `/api/saved-lists/${list.id}/items${save ? "" : `?videoId=${encodeURIComponent(videoId)}`}`,
        save
          ? {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ videoId }),
            }
          : { method: "DELETE" }
      );
      const payload = (await res.json().catch(() => null)) as
        | { lists?: SavedList[]; error?: string }
        | null;
      if (!res.ok) throw new Error(payload?.error ?? "Could not update your saved videos");
      if (payload?.lists) setLists(payload.lists);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not update your saved videos");
    } finally {
      setBusy(null);
    }
  };

  const createList = async () => {
    const name = draft.trim();
    if (!name || creating) return;
    setCreating(true);
    setError(null);
    try {
      const res = await fetch("/api/saved-lists", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name }),
      });
      const payload = (await res.json().catch(() => null)) as
        | { list?: SavedList; error?: string }
        | null;
      if (!res.ok || !payload?.list) {
        throw new Error(payload?.error ?? "Could not create the collection");
      }
      setDraft("");
      // A new collection is made to hold this video: save it straight away.
      await toggle(payload.list, true);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create the collection");
    } finally {
      setCreating(false);
    }
  };

  return (
    <div ref={boxRef} className={cn("relative", className)}>
      <button
        type="button"
        aria-haspopup="menu"
        aria-expanded={open}
        aria-label={isSaved ? "Saved — change where" : "Save this video"}
        title={isSaved ? "Saved" : "Save to Watch later or a collection"}
        onClick={(event) => {
          event.preventDefault();
          event.stopPropagation();
          setOpen((value) => !value);
        }}
        className={cn(
          variant === "icon"
            ? "grid size-8 place-items-center rounded-full bg-black/70 text-white backdrop-blur transition hover:bg-black/85 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white/60"
            : "btn btn-outline !h-9 !text-[12.5px]",
          variant === "icon" && isSaved && "bg-primary text-primary-foreground hover:bg-primary/90",
          // Phones have no hover: the bookmark is always shown there, and only
          // fades in with the card on a pointer device.
          variant === "icon" && !isSaved && "opacity-100 md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
        )}
      >
        {variant === "bar" ? (
          <>
            {isSaved ? <BookmarkCheck className="size-4" /> : <Bookmark className="size-4" />}
            {isSaved ? "Saved" : "Save"}
          </>
        ) : isSaved ? (
          <BookmarkCheck className="size-4" />
        ) : (
          <Bookmark className="size-4" />
        )}
      </button>

      {open && (
        <div
          role="menu"
          className={cn(
            "absolute z-50 mt-2 w-64 rounded-xl border border-border bg-card p-2 shadow-xl",
            variant === "icon" ? "right-0 top-full" : "left-0 top-full"
          )}
        >
          <p className="mono-label px-2 py-1.5 !text-[8.5px] text-muted-foreground">Save to…</p>

          {signedOut ? (
            <div className="px-2 pb-2 pt-1">
              <p className="text-[12px] leading-relaxed text-muted-foreground">
                Sign in to save videos and keep them for later.
              </p>
              <Link href="/login" className="btn btn-ink mt-2.5 w-full !h-8 !text-[12px]">
                Sign in
              </Link>
            </div>
          ) : lists === null ? (
            <p className="flex items-center gap-2 px-2 py-2 text-[12px] text-muted-foreground">
              <Loader2 className="size-3.5 animate-spin" /> Loading your lists…
            </p>
          ) : (
            <>
              <div className="max-h-56 overflow-y-auto">
                {lists.map((list) => {
                  const saved = list.items.some((item) => item.videoId === videoId);
                  return (
                    <button
                      key={list.id}
                      type="button"
                      role="menuitemcheckbox"
                      aria-checked={saved}
                      disabled={busy === list.id}
                      onClick={(event) => {
                        event.preventDefault();
                        event.stopPropagation();
                        void toggle(list, !saved);
                      }}
                      className="flex w-full items-center gap-2.5 rounded-lg px-2 py-1.5 text-left text-[12.5px] transition-colors hover:bg-secondary disabled:opacity-60"
                    >
                      <span
                        className={cn(
                          "grid size-4 shrink-0 place-items-center rounded border",
                          saved ? "border-primary bg-primary text-primary-foreground" : "border-border"
                        )}
                      >
                        {saved && <Check className="size-3" />}
                      </span>
                      <span className="min-w-0 flex-1 truncate">{list.name}</span>
                      {busy === list.id ? (
                        <Loader2 className="size-3.5 shrink-0 animate-spin text-muted-foreground" />
                      ) : (
                        <span className="shrink-0 text-[10.5px] text-muted-foreground">
                          {list.items.length}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              <div className="mt-1 border-t border-border pt-1.5">
                <div className="flex items-center gap-1.5 px-1">
                  <input
                    value={draft}
                    onChange={(event) => setDraft(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        void createList();
                      }
                    }}
                    placeholder="New collection…"
                    maxLength={40}
                    className="h-8 min-w-0 flex-1 rounded-lg border border-border bg-background px-2 text-[12px] outline-none placeholder:text-muted-foreground focus:border-foreground/30"
                  />
                  <button
                    type="button"
                    onClick={() => void createList()}
                    disabled={!draft.trim() || creating}
                    title="Create the collection and save this video to it"
                    aria-label="Create the collection"
                    className="grid size-8 shrink-0 place-items-center rounded-lg bg-foreground text-background transition-opacity disabled:opacity-40"
                  >
                    {creating ? <Loader2 className="size-3.5 animate-spin" /> : <Plus className="size-4" />}
                  </button>
                </div>
                <Link
                  href="/saved"
                  onClick={() => setOpen(false)}
                  className="mt-1 block rounded-lg px-2 py-1.5 text-[11.5px] text-muted-foreground transition-colors hover:bg-secondary hover:text-foreground"
                >
                  Open saved videos
                </Link>
              </div>
            </>
          )}

          {error && <p className="px-2 pb-1 text-[11px] text-destructive">{error}</p>}
        </div>
      )}
    </div>
  );
}
