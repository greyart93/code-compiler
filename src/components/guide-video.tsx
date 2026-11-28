"use client";

import { ExternalLink } from "lucide-react";
import { parseEmbed } from "@/lib/guide-types";

/**
 * A section's video, embedded as a 16:9 frame. Only YouTube and Vimeo links are
 * turned into embeds — the URL is validated on write as well, so a guide can
 * never carry a frame pointing at something else.
 */
export function GuideVideo({ url, title }: { url: string; title: string }) {
  const embed = parseEmbed(url);
  if (!embed) return null;

  const src =
    embed.kind === "youtube"
      ? `https://www.youtube-nocookie.com/embed/${embed.id}`
      : `https://player.vimeo.com/video/${embed.id}`;

  return (
    <figure className="mt-6 overflow-hidden rounded-2xl border border-border bg-card">
      <div className="relative aspect-video w-full bg-black/40">
        <iframe
          src={src}
          title={`Video: ${title}`}
          allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
          allowFullScreen
          referrerPolicy="strict-origin-when-cross-origin"
          loading="lazy"
          className="absolute inset-0 size-full border-0"
        />
      </div>
      <figcaption className="flex items-center justify-between gap-2 px-3.5 py-2">
        <span className="mono-label !text-[9px]">
          {embed.kind === "youtube" ? "YouTube" : "Vimeo"} · video
        </span>
        <a
          href={url}
          target="_blank"
          rel="noreferrer"
          className="inline-flex items-center gap-1.5 text-[11.5px] font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          Watch on {embed.kind === "youtube" ? "YouTube" : "Vimeo"} <ExternalLink className="size-3" />
        </a>
      </figcaption>
    </figure>
  );
}
