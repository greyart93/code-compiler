"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, Film, Loader2 } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { VideoJsPlayer } from "@/components/video-js-player";
import { SaveVideoButton } from "@/components/save-video-button";
import { durationLabel } from "@/lib/playlist-types";
import { youtubeThumbnail, youtubeWatchUrl } from "@/lib/video-url";

type PublicVideo = {
  id: string;
  title: string | null;
  playbackId: string | null;
  youtubeId: string | null;
  duration: number | null;
};

export default function SingleVideoPage() {
  const { videoId } = useParams<{ videoId: string }>();
  const [video, setVideo] = useState<PublicVideo | null>(null);
  const [missing, setMissing] = useState(false);

  useEffect(() => {
    let active = true;
    fetch(`/api/videos/public/${encodeURIComponent(videoId)}`, {
      headers: { accept: "application/json" },
    })
      .then(async (res) => {
        if (!res.ok) throw new Error("not found");
        const payload = (await res.json()) as { video?: PublicVideo };
        if (!payload.video) throw new Error("not found");
        if (active) setVideo(payload.video);
      })
      .catch(() => {
        if (active) setMissing(true);
      });
    return () => {
      active = false;
    };
  }, [videoId]);

  return (
    <div className="app-shell">
      <SiteHeader />
      <main className="page-wrap pb-20 pt-5 sm:pt-7">
        <nav className="flex flex-wrap items-center gap-2 text-[12px] text-muted-foreground">
          <Link href="/saved" className="inline-flex items-center gap-1.5 transition-colors hover:text-foreground">
            <ArrowLeft className="size-3.5" /> Saved videos
          </Link>
          <span className="text-border">/</span>
          <Link href="/videos" className="transition-colors hover:text-foreground">
            Showcase
          </Link>
        </nav>

        {missing ? (
          <div className="mx-auto mt-16 max-w-lg rounded-3xl border border-border bg-card p-10 text-center">
            <Film className="mx-auto size-6 text-muted-foreground" />
            <h1 className="display mt-4 text-[38px]">Video not found.</h1>
            <p className="mt-3 text-sm text-muted-foreground">
              It may have been deleted from its owner&apos;s library.
            </p>
            <Link href="/saved" className="btn btn-outline mt-6">
              Back to saved videos
            </Link>
          </div>
        ) : !video ? (
          <p className="mt-16 flex items-center gap-2 text-sm text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Loading video…
          </p>
        ) : (
          <div className="mx-auto mt-5 max-w-[980px]">
            <div className="overflow-hidden rounded-2xl border border-border bg-black">
              {video.playbackId ? (
                <VideoJsPlayer
                  source={{ kind: "mux", playbackId: video.playbackId }}
                  title={video.title ?? "Video"}
                  poster={`https://image.mux.com/${video.playbackId}/thumbnail.jpg?width=1280`}
                />
              ) : video.youtubeId ? (
                <VideoJsPlayer
                  source={{
                    kind: "youtube",
                    id: video.youtubeId,
                    url: youtubeWatchUrl(video.youtubeId),
                  }}
                  title={video.title ?? "Video"}
                  poster={youtubeThumbnail(video.youtubeId)}
                />
              ) : null}
            </div>

            <header className="mt-5 flex flex-wrap items-start justify-between gap-4 border-b border-border pb-5">
              <div className="min-w-0">
                <h1 className="display text-[clamp(24px,3.6vw,36px)] leading-[1.1]">
                  {video.title ?? "Untitled video"}
                </h1>
                <p className="mt-2 text-[12.5px] text-muted-foreground">
                  {video.duration != null ? durationLabel(video.duration) : "Saved video"}
                </p>
              </div>
              <SaveVideoButton videoId={video.id} variant="bar" />
            </header>
          </div>
        )}
      </main>
    </div>
  );
}
