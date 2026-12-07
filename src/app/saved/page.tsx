"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Bookmark, Film, Loader2, Plus, Trash2, X } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { Empty } from "@/components/ui/primitives";
import {
  durationLabel,
  videoThumbnail,
} from "@/lib/playlist-types";
import { videoHref, type SavedList } from "@/lib/saved-types";
import { cn } from "@/lib/utils";

export default function SavedVideosPage() {
  const [lists, setLists] = useState<SavedList[] | null>(null);
  const [signedOut, setSignedOut] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);
  const [draft, setDraft] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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
      setActiveId((current) => {
        if (current && payload.lists?.some((list) => list.id === current)) return current;
        return payload.lists?.[0]?.id ?? null;
      });
    } catch {
      setError("Could not load your saved videos");
      setLists([]);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const active = useMemo(
    () => lists?.find((list) => list.id === activeId) ?? lists?.[0] ?? null,
    [lists, activeId]
  );

  const remove = async (list: SavedList, videoId: string) => {
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(
        `/api/saved-lists/${list.id}/items?videoId=${encodeURIComponent(videoId)}`,
        { method: "DELETE" }
      );
      const payload = (await res.json().catch(() => null)) as
        | { lists?: SavedList[]; error?: string }
        | null;
      if (!res.ok) throw new Error(payload?.error ?? "Could not remove the video");
      if (payload?.lists) setLists(payload.lists);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not remove the video");
    } finally {
      setBusy(false);
    }
  };

  const createList = async () => {
    const name = draft.trim();
    if (!name || busy) return;
    setBusy(true);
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
      await load();
      setActiveId(payload.list.id);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not create the collection");
    } finally {
      setBusy(false);
    }
  };

  const deleteList = async (list: SavedList) => {
    if (list.watchLater || busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(`/api/saved-lists/${list.id}`, { method: "DELETE" });
      if (!res.ok) {
        const payload = (await res.json().catch(() => null)) as { error?: string } | null;
        throw new Error(payload?.error ?? "Could not delete the collection");
      }
      setActiveId(null);
      await load();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Could not delete the collection");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="app-shell">
      <SiteHeader />
      <main className="page-wrap pb-20 pt-6 sm:pt-8">
        <header className="border-b border-border pb-6">
          <p className="mono-label">Your library</p>
          <h1 className="display mt-2 text-[clamp(34px,5vw,54px)] leading-[1.05]">Saved videos.</h1>
          <p className="mt-3 max-w-[60ch] text-[14px] leading-relaxed text-muted-foreground">
            Everything you bookmarked, kept apart from the showcase. Watch it again whenever you
            need it.
          </p>
        </header>

        {signedOut ? (
          <Empty
            icon={Bookmark}
            title="Sign in to keep videos"
            body="Watch later and your own collections follow your account, on any device."
            className="mt-10"
            action={
              <Link href="/login" className="btn btn-ink">
                Sign in
              </Link>
            }
          />
        ) : lists === null ? (
          <p className="mt-10 flex items-center gap-2 text-[13px] text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Loading your library…
          </p>
        ) : (
          <div className="mt-6 grid gap-6 lg:grid-cols-[260px_minmax(0,1fr)]">
            <aside className="min-w-0">
              <div className="flex gap-2 overflow-x-auto pb-1 lg:flex-col lg:overflow-visible">
                {lists.map((list) => {
                  const current = active?.id === list.id;
                  return (
                    <button
                      key={list.id}
                      type="button"
                      onClick={() => setActiveId(list.id)}
                      className={cn(
                        "flex h-10 shrink-0 items-center gap-2 rounded-xl border px-3 text-left text-[12.5px] font-medium transition-colors lg:w-full",
                        current
                          ? "border-transparent bg-foreground text-background"
                          : "border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
                      )}
                    >
                      {list.watchLater ? (
                        <Bookmark className="size-4 shrink-0" />
                      ) : (
                        <Film className="size-4 shrink-0" />
                      )}
                      <span className="min-w-0 flex-1 truncate">{list.name}</span>
                      <span className="shrink-0 text-[10.5px] opacity-70">{list.items.length}</span>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 flex items-center gap-1.5">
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
                  className="h-9 min-w-0 flex-1 rounded-xl border border-border bg-background px-2.5 text-[12px] outline-none placeholder:text-muted-foreground focus:border-foreground/30"
                />
                <button
                  type="button"
                  onClick={() => void createList()}
                  disabled={!draft.trim() || busy}
                  aria-label="Create collection"
                  className="grid size-9 shrink-0 place-items-center rounded-xl bg-foreground text-background disabled:opacity-40"
                >
                  <Plus className="size-4" />
                </button>
              </div>

              {active && !active.watchLater && (
                <button
                  type="button"
                  onClick={() => void deleteList(active)}
                  disabled={busy}
                  className="mt-3 inline-flex items-center gap-1.5 text-[11.5px] text-muted-foreground transition-colors hover:text-destructive disabled:opacity-50"
                >
                  <Trash2 className="size-3.5" /> Delete “{active.name}”
                </button>
              )}

              {error && <p className="mt-3 text-[11.5px] text-destructive">{error}</p>}
            </aside>

            <section className="min-w-0">
              {!active ? (
                <Empty
                  icon={Bookmark}
                  title="No lists yet"
                  body="Create a collection, then save a video into it from any card."
                />
              ) : active.items.length === 0 ? (
                <Empty
                  icon={Bookmark}
                  title={active.watchLater ? "Watch later is empty" : `${active.name} is empty`}
                  body="Open the showcase and press the bookmark on a video to keep it here."
                  action={
                    <Link href="/videos" className="btn btn-ink">
                      Browse videos
                    </Link>
                  }
                />
              ) : (
                <div className="grid gap-x-4 gap-y-7 sm:grid-cols-2 xl:grid-cols-3">
                  {active.items.map((item) => {
                    const thumb = videoThumbnail(item, 480);
                    return (
                      <div key={item.videoId} className="group min-w-0">
                        <div className="relative">
                          <Link
                            href={videoHref(item.videoId)}
                            className="block overflow-hidden rounded-xl border border-border bg-[#0b0d12]"
                          >
                            <div className="relative aspect-video">
                              {thumb ? (
                                // eslint-disable-next-line @next/next/no-img-element
                                <img
                                  src={thumb}
                                  alt=""
                                  loading="lazy"
                                  className="absolute inset-0 size-full object-cover opacity-90 transition duration-500 group-hover:scale-[1.04]"
                                />
                              ) : (
                                <span className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,#24304b,#0b0d12_70%)]" />
                              )}
                              {item.duration != null && (
                                <span className="absolute bottom-1.5 right-1.5 rounded bg-black/80 px-1.5 py-0.5 font-mono text-[10px] text-white">
                                  {durationLabel(item.duration)}
                                </span>
                              )}
                            </div>
                          </Link>
                          <button
                            type="button"
                            onClick={() => void remove(active, item.videoId)}
                            disabled={busy}
                            aria-label="Remove from this list"
                            title="Remove from this list"
                            className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-black/70 text-white backdrop-blur transition hover:bg-destructive md:opacity-0 md:group-hover:opacity-100 md:focus-visible:opacity-100"
                          >
                            <X className="size-4" />
                          </button>
                        </div>
                        <Link href={videoHref(item.videoId)} className="mt-2.5 block">
                          <h2 className="line-clamp-2 text-[13.5px] font-medium leading-snug transition-colors group-hover:text-primary">
                            {item.title ?? "Untitled video"}
                          </h2>
                          <p className="mt-1 text-[12px] text-muted-foreground">{active.name}</p>
                        </Link>
                      </div>
                    );
                  })}
                </div>
              )}
            </section>
          </div>
        )}
      </main>
    </div>
  );
}
