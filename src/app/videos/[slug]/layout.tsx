import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { videoOgImage } from "@/lib/playlist-types";

type Params = { params: Promise<{ slug: string }> };

/**
 * The watch page is a client component (the player and queue are interactive),
 * so its share metadata lives here, read from the database on the server.
 */
async function loadPlaylist(slug: string) {
  return prisma.playlist.findUnique({
    where: { slug },
    select: {
      title: true,
      description: true,
      topic: true,
      items: {
        orderBy: { position: "asc" },
        select: {
          video: { select: { title: true, playbackId: true, youtubeId: true } },
        },
      },
    },
  });
}

export async function generateMetadata({ params }: Params): Promise<Metadata> {
  const { slug } = await params;
  const canonical = new URL(`/videos/${encodeURIComponent(slug)}`, SITE_URL).toString();
  const playlist = await loadPlaylist(slug).catch(() => null);

  if (!playlist) {
    return {
      title: "Playlist not found",
      description: "This playlist may have been renamed, or the link is out of date.",
      alternates: { canonical },
      openGraph: { type: "website", siteName: SITE_NAME, url: canonical },
    };
  }

  const count = playlist.items.length;
  const description =
    playlist.description?.trim() ||
    `${playlist.title} — ${count} ${count === 1 ? "video" : "videos"}${
      playlist.topic ? ` on ${playlist.topic}` : ""
    }, watched straight through on ${SITE_NAME}.`;

  // Whichever host holds the first playable video supplies the preview image:
  // a Mux still, or the YouTube one for a linked video.
  const cover = playlist.items
    .map((entry) => entry.video)
    .find((video) => videoOgImage(video));
  const image = cover ? videoOgImage(cover) : null;
  const alt = cover?.title ?? playlist.title;

  return {
    title: playlist.title,
    description,
    alternates: { canonical },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      url: canonical,
      title: playlist.title,
      description,
      ...(image ? { images: [{ url: image, alt }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: playlist.title,
      description,
      ...(image ? { images: [image] } : {}),
    },
  };
}

export default function PlaylistLayout({ children }: { children: React.ReactNode }) {
  return children;
}
