import type { Metadata } from "next";
import { prisma } from "@/lib/db";
import { SITE_NAME, SITE_URL } from "@/lib/site";
import { videoOgImage } from "@/lib/playlist-types";

/**
 * The preview cover is the newest playlist's, read from the database — it must
 * be resolved per request, never baked in by `next build` (CI builds with a
 * dummy DATABASE_URL).
 */
export const dynamic = "force-dynamic";

const canonical = new URL("/videos", SITE_URL).toString();
const TITLE = "Video playlists";
const DESCRIPTION =
  "Lesson videos grouped by topic, watched straight through — Mux uploads and YouTube links, one playlist per subject.";

/**
 * A page of playlists has no cover of its own, so a shared link previews the
 * newest playlist that actually has a picture — an empty playlist created a
 * minute ago must not blank the preview. Nothing is cached.
 */
export async function generateMetadata(): Promise<Metadata> {
  const latest = await prisma.playlistItem
    .findFirst({
      where: {
        video: { OR: [{ playbackId: { not: null } }, { youtubeId: { not: null } }] },
      },
      orderBy: { playlist: { createdAt: "desc" } },
      select: { video: { select: { playbackId: true, youtubeId: true, title: true } } },
    })
    .catch(() => null);

  const item = latest?.video;
  const image = item ? videoOgImage(item) : null;

  return {
    title: TITLE,
    description: DESCRIPTION,
    alternates: { canonical },
    openGraph: {
      type: "website",
      siteName: SITE_NAME,
      url: canonical,
      title: TITLE,
      description: DESCRIPTION,
      ...(image ? { images: [{ url: image, alt: item?.title ?? TITLE }] } : {}),
    },
    twitter: {
      card: "summary_large_image",
      title: TITLE,
      description: DESCRIPTION,
      ...(image ? { images: [image] } : {}),
    },
  };
}

export default function VideosLayout({ children }: { children: React.ReactNode }) {
  return children;
}
