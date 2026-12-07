/**
 * One parser for every video source the app can render, shared by the players
 * and the video API. Kept free of React so a route handler can reject a bad
 * link with the same rules the player uses to decide what it is.
 */

export type VideoSource =
  | { kind: "mux"; playbackId: string }
  | { kind: "youtube"; id: string; url: string }
  | { kind: "vimeo"; id: string; url: string }
  | { kind: "file"; url: string };

/** `https://www.youtube.com/watch?v=<id>` — the form stored for a YouTube link. */
export function youtubeWatchUrl(id: string) {
  return `https://www.youtube.com/watch?v=${id}`;
}

/**
 * YouTube's only reliable still: `hqdefault` exists for every video, while
 * `hq720`/`maxresdefault` 404 on older uploads (verified against 2006-2012
 * videos), which would leave a share preview or player poster blank.
 */
export function youtubeThumbnail(id: string) {
  return `https://i.ytimg.com/vi/${id}/hqdefault.jpg`;
}

/** Recognise Mux playback ids/URLs, YouTube, Vimeo and direct video files. */
export function parseVideoUrl(raw: string): VideoSource | null {
  const value = raw.trim();
  const muxId = /^mux:([A-Za-z0-9]+)$/.exec(value);
  if (muxId) return { kind: "mux", playbackId: muxId[1] };

  // Videos uploaded into the app's own public folder, e.g. /videos/lesson.mp4
  if (value.startsWith("/") && /\.(mp4|m4v|webm|ogv|ogg|mov)(?:$|[?#])/i.test(value)) {
    return { kind: "file", url: value };
  }

  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;

  const host = url.hostname.replace(/^www\./i, "").toLowerCase();

  if (host === "stream.mux.com" || host === "player.mux.com") {
    const id = url.pathname.split("/").filter(Boolean)[0]?.replace(/\.m3u8$/i, "");
    if (id && /^[A-Za-z0-9]+$/.test(id)) return { kind: "mux", playbackId: id };
  }

  if (host === "youtu.be") {
    const id = url.pathname.split("/").filter(Boolean)[0];
    return id ? { kind: "youtube", id, url: youtubeWatchUrl(id) } : null;
  }

  if (host === "youtube.com" || host === "m.youtube.com" || host === "music.youtube.com") {
    const parts = url.pathname.split("/").filter(Boolean);
    const id =
      url.searchParams.get("v") ??
      (parts[0] === "shorts" || parts[0] === "embed" || parts[0] === "live"
        ? parts[1]
        : undefined);
    return id ? { kind: "youtube", id, url: youtubeWatchUrl(id) } : null;
  }

  if (host === "vimeo.com" || host === "player.vimeo.com") {
    const id = url.pathname.split("/").filter(Boolean).pop();
    return id && /^\d+$/.test(id) ? { kind: "vimeo", id, url: `https://vimeo.com/${id}` } : null;
  }

  if (/\.(mp4|m4v|webm|ogv|ogg|mov)(?:$|[?#])/i.test(url.pathname + url.search)) {
    return { kind: "file", url: url.toString() };
  }

  return null;
}

export function isVideoUrl(value: string) {
  return parseVideoUrl(value) !== null;
}

/** The YouTube id of a pasted link, or null when it is not a YouTube video. */
export function youtubeIdFromUrl(value: string) {
  const parsed = parseVideoUrl(value);
  return parsed?.kind === "youtube" ? parsed.id : null;
}
