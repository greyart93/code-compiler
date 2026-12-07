import { youtubeThumbnail } from "@/lib/video-url";

/** Shapes returned by /api/playlists, shared by the watch pages and dashboard. */

export type PlaylistItemStatus =
  | "WAITING"
  | "UPLOADING"
  | "PROCESSING"
  | "READY"
  | "ERRORED";

export type PlaylistVideo = {
  /** PlaylistItem row id — used for reordering and removal */
  itemId: string;
  videoId: string;
  title: string | null;
  status: PlaylistItemStatus;
  playbackId: string | null;
  /** Set when the video was added as a YouTube link instead of uploaded. */
  youtubeId: string | null;
  duration: number | null;
};

export type PlaylistSummary = {
  id: string;
  slug: string;
  title: string;
  description: string | null;
  topic: string | null;
  /** True when the signed-in user owns this playlist */
  mine: boolean;
  items: PlaylistVideo[];
};

export function watchHref(slug: string, videoId?: string) {
  return videoId
    ? `/videos/${encodeURIComponent(slug)}?v=${encodeURIComponent(videoId)}`
    : `/videos/${encodeURIComponent(slug)}`;
}

export function durationLabel(seconds: number | null) {
  if (!seconds) return null;
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const mins = Math.floor((total % 3600) / 60);
  const secs = total % 60;
  if (hours > 0) {
    return `${hours}:${String(mins).padStart(2, "0")}:${String(secs).padStart(2, "0")}`;
  }
  return `${mins}:${String(secs).padStart(2, "0")}`;
}

export function totalDuration(items: PlaylistVideo[]) {
  return items.reduce((sum, item) => sum + (item.duration ?? 0), 0);
}

export function isPlayable(item: PlaylistVideo) {
  return item.status === "READY" && Boolean(item.playbackId || item.youtubeId);
}

/** Cover image for a video row, whichever host holds it. */
export function videoThumbnail(
  item: Pick<PlaylistVideo, "playbackId" | "youtubeId">,
  width = 240
) {
  if (item.playbackId) {
    return `https://image.mux.com/${item.playbackId}/thumbnail.jpg?width=${width}&time=1`;
  }
  if (item.youtubeId) return youtubeThumbnail(item.youtubeId);
  return null;
}

/**
 * The image a shared link should preview: wide when Mux holds the video, the
 * YouTube still when it lives there, nothing when neither is ready yet.
 */
export function videoOgImage(item: Pick<PlaylistVideo, "playbackId" | "youtubeId">) {
  if (item.playbackId) {
    return `https://image.mux.com/${item.playbackId}/thumbnail.jpg?width=1280&time=1`;
  }
  if (item.youtubeId) return youtubeThumbnail(item.youtubeId);
  return null;
}
