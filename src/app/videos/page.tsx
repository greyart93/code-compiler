"use client";

import { Suspense, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { Bookmark, Film, Play, UploadCloud } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { SaveVideoButton } from "@/components/save-video-button";
import { Empty } from "@/components/ui/primitives";
import { getJson } from "@/lib/api-cache";
import {
  durationLabel,
  isPlayable,
  videoThumbnail,
  watchHref,
  type PlaylistSummary,
} from "@/lib/playlist-types";
import { cn } from "@/lib/utils";

type ShowcaseVideo = {
  videoId: string;
  title: string;
  topic: string;
  playlistTitle: string;
  slug: string;
  thumbnail: string | null;
  duration: string | null;
};

const ALL = "All";

export default function VideoShowcasePage() {
  // useSearchParams needs a boundary so the shell can render before the query
  // string is known.
  return (
    <Suspense fallback={<div className="app-shell" />}>
      <Showcase />
    </Suspense>
  );
}

function Showcase() {
  const router = useRouter();
  const searchParams = useSearchParams();
  const [playlists, setPlaylists] = useState<PlaylistSummary[] | null>(null);
  const requestedTopic = (searchParams.get("topic") ?? "").trim();

  useEffect(() => {
    getJson<{ playlists: PlaylistSummary[] }>("/api/playlists")
      .then((data) => setPlaylists(data.playlists ?? []))
      .catch(() => setPlaylists([]));
  }, []);

  // One card per video, in the order each playlist queues them.
  const videos = useMemo<ShowcaseVideo[]>(() => {
    if (!playlists) return [];
    return playlists.flatMap((playlist) =>
      playlist.items.filter(isPlayable).map((item) => ({
        videoId: item.videoId,
        title: item.title ?? playlist.title,
        topic: playlist.topic ?? "General",
        playlistTitle: playlist.title,
        slug: playlist.slug,
        thumbnail: videoThumbnail(item, 640),
        duration: durationLabel(item.duration),
      }))
    );
  }, [playlists]);

  const topics = useMemo(
    () => [ALL, ...[...new Set(videos.map((video) => video.topic))].sort()],
    [videos]
  );

  // The filter lives in the URL (?topic=Docker) so a reload, a shared link and
  // the back button all land on the same view. Matching ignores case, and an
  // unknown topic is left as-is so the empty state can say so.
  const topic = useMemo(() => {
    if (!requestedTopic) return ALL;
    return (
      topics.find((entry) => entry.toLowerCase() === requestedTopic.toLowerCase()) ??
      requestedTopic
    );
  }, [requestedTopic, topics]);

  const selectTopic = (entry: string) => {
    const params = new URLSearchParams(searchParams.toString());
    if (entry === ALL) params.delete("topic");
    else params.set("topic", entry);
    const query = params.toString();
    // A push (not replace) so Back returns to the previous filter.
    router.push(query ? `/videos?${query}` : "/videos", { scroll: false });
  };

  const visible = topic === ALL ? videos : videos.filter((video) => video.topic === topic);

  return (
    <div className="app-shell">
      <SiteHeader />
      <main className="page-wrap pb-20 pt-6 sm:pt-8">
        <header className="border-b border-border pb-6">
          <div className="flex flex-wrap items-end justify-between gap-4">
            <div className="min-w-0">
              <p className="mono-label">Video showcase</p>
              <h1 className="display mt-2 text-[clamp(34px,5vw,54px)] leading-[1.05]">
                Watch and build.
              </h1>
              <p className="mt-3 max-w-[62ch] text-[14px] leading-relaxed text-muted-foreground">
                Short primers and full courses on the stack behind CodeVit — React, Next.js,
                Prisma, PostgreSQL, Docker and Git. Click any card to watch.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/saved" className="btn btn-outline">
                <Bookmark className="size-4" /> Saved
              </Link>
              <Link href="/dashboard/videos" className="btn btn-outline">
                <UploadCloud className="size-4" /> Manage videos
              </Link>
            </div>
          </div>

          {topics.length > 1 && (
            <div className="-mx-1 mt-5 flex gap-2 overflow-x-auto px-1 pb-1">
              {topics.map((entry) => (
                <button
                  key={entry}
                  type="button"
                  onClick={() => selectTopic(entry)}
                  aria-pressed={topic === entry}
                  className={cn(
                    "h-8 shrink-0 rounded-full border px-3.5 text-[12px] font-medium transition-colors",
                    topic === entry
                      ? "border-transparent bg-foreground text-background"
                      : "border-border bg-card text-muted-foreground hover:bg-secondary hover:text-foreground"
                  )}
                >
                  {entry}
                </button>
              ))}
            </div>
          )}
        </header>

        {playlists === null ? (
          <div className="mt-7 grid gap-x-4 gap-y-7 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
            {[0, 1, 2, 3].map((i) => (
              <div key={i} className="animate-pulse">
                <div className="aspect-video rounded-xl bg-muted/40" />
                <div className="mt-3 h-3.5 w-4/5 rounded bg-muted/40" />
                <div className="mt-2 h-3 w-2/5 rounded bg-muted/30" />
              </div>
            ))}
          </div>
        ) : videos.length === 0 ? (
          <Empty
            icon={Film}
            title="Nothing to watch yet"
            body="Upload a clip or paste a YouTube link, and it will show up here."
            className="mt-10"
            action={
              <Link href="/dashboard/videos" className="btn btn-ink">
                <UploadCloud className="size-4" /> Add a video
              </Link>
            }
          />
        ) : visible.length === 0 ? (
          <p className="mt-10 text-[13px] text-muted-foreground">
            No videos under {topic} yet — pick another topic.
          </p>
        ) : (
          <>
            <p className="mt-4 text-[11.5px] text-muted-foreground">
              {visible.length} {visible.length === 1 ? "video" : "videos"}
              {topic === ALL ? ` across ${topics.length - 1} topics` : ` · ${topic}`}
            </p>
            <div className="mt-4 grid gap-x-4 gap-y-8 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
              {visible.map((video) => (
                <div key={video.videoId} className="group relative min-w-0">
                  <SaveVideoButton
                    videoId={video.videoId}
                    className="absolute right-2 top-2 z-20"
                  />
                  <Link
                    href={watchHref(video.slug, video.videoId)}
                    className="flex flex-col"
                  >
                  <div className="relative aspect-video overflow-hidden rounded-xl border border-border bg-[#0b0d12]">
                    {video.thumbnail ? (
                      // eslint-disable-next-line @next/next/no-img-element
                      <img
                        src={video.thumbnail}
                        alt=""
                        loading="lazy"
                        className="absolute inset-0 size-full object-cover opacity-90 transition duration-500 group-hover:scale-[1.04] group-hover:opacity-100"
                      />
                    ) : (
                      <span className="absolute inset-0 bg-[radial-gradient(circle_at_30%_20%,#24304b,#0b0d12_70%)]" />
                    )}
                    <span className="absolute inset-0 grid place-items-center bg-black/0 transition-colors duration-300 group-hover:bg-black/25">
                      <span className="grid size-11 scale-90 place-items-center rounded-full bg-white/95 text-black opacity-0 shadow-lg transition duration-300 group-hover:scale-100 group-hover:opacity-100">
                        <Play className="ml-0.5 size-4 fill-current" />
                      </span>
                    </span>
                    {video.duration && (
                      <span className="absolute bottom-1.5 right-1.5 rounded bg-black/80 px-1.5 py-0.5 font-mono text-[10px] text-white">
                        {video.duration}
                      </span>
                    )}
                  </div>

                  <div className="mt-3 flex min-w-0 gap-3">
                      <span
                        aria-hidden
                        className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/10 text-[11px] font-semibold uppercase text-primary"
                      >
                        {video.topic.slice(0, 2)}
                      </span>
                      <div className="min-w-0">
                        <h2 className="line-clamp-2 text-[13.5px] font-medium leading-snug transition-colors group-hover:text-primary">
                          {video.title}
                        </h2>
                        <p className="mt-1 truncate text-[12px] text-muted-foreground">
                          {video.topic} · {video.playlistTitle}
                        </p>
                      </div>
                    </div>
                  </Link>
                </div>
              ))}
            </div>
          </>
        )}

        {videos.length > 0 && (
          <p className="mt-10 text-[11.5px] text-muted-foreground">
            Cards open the topic playlist at that video — the next one is queued beside the
            player.
          </p>
        )}
      </main>
    </div>
  );
}
