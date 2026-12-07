"use client";

import { useState } from "react";
import { VideoPlayer, VideoSkin } from "@videojs/react/video";
import { YouTubeVideo } from "@videojs/react/media/youtube-video";
import { youtubeIdFromUrl, youtubeWatchUrl } from "@/lib/video-url";
import { cn } from "@/lib/utils";

/**
 * YouTube plays through the video.js React skin, like every other source, so a
 * lesson's controls look the same whether the video is a Mux asset, a file or a
 * YouTube link.
 *
 * The adapter controls the embed over YouTube's IFrame API, and that handshake
 * is what error #152 is about: YouTube refuses a player it cannot attribute to
 * the embedding site. The adapter builds the embed with `enablejsapi=1` but
 * leaves `origin` out unless it is given, so we pass it explicitly — that is
 * the parameter YouTube checks the handshake against.
 *
 * If the embed still reports an error, this degrades to a plain
 * `youtube-nocookie` iframe rather than a dead player: the video keeps playing,
 * the controls become YouTube's, and nothing is shown that looks broken.
 */
export default function YouTubeVideoPlayer({
  url,
  title,
  poster,
  className,
}: {
  url: string;
  title?: string;
  poster?: string;
  className?: string;
}) {
  const [fallback, setFallback] = useState(false);
  const [origin] = useState(() =>
    typeof window === "undefined" ? "" : window.location.origin
  );

  const id = youtubeIdFromUrl(url);
  if (!id) return null;

  const src = youtubeWatchUrl(id);
  const engine = {
    youtube: {
      ...(origin ? { origin } : {}),
      ...(origin ? { widget_referrer: origin } : {}),
      rel: 0 as const,
      iv_load_policy: 3 as const,
    },
  };

  if (fallback) {
    return (
      <div className={cn("relative aspect-video w-full overflow-hidden bg-black", className)}>
        <iframe
          src={`https://www.youtube-nocookie.com/embed/${id}?rel=0&playsinline=1`}
          title={title || "YouTube video"}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          className="h-full w-full border-0"
        />
      </div>
    );
  }

  return (
    <div className={cn("overflow-hidden bg-black", className)}>
      <VideoPlayer title={title} poster={poster}>
        <VideoSkin className="aspect-video w-full">
          <YouTubeVideo
            src={src}
            source={{ src, engine }}
            playsInline
            onError={() => setFallback(true)}
          />
        </VideoSkin>
      </VideoPlayer>
    </div>
  );
}
