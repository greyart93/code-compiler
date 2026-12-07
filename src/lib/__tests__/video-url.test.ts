import { describe, expect, it } from "vitest";
import { isVideoUrl, parseVideoUrl, youtubeIdFromUrl, youtubeThumbnail, youtubeWatchUrl } from "../video-url";

const ID = "dQw4w9WgXcQ";

describe("youtube links", () => {
  it("reads every shape YouTube hands out", () => {
    for (const url of [
      `https://www.youtube.com/watch?v=${ID}`,
      `https://youtube.com/watch?v=${ID}&t=42s`,
      `https://m.youtube.com/watch?v=${ID}`,
      `https://music.youtube.com/watch?v=${ID}`,
      `https://youtu.be/${ID}`,
      `https://youtu.be/${ID}?si=abc`,
      `https://www.youtube.com/shorts/${ID}`,
      `https://www.youtube.com/embed/${ID}`,
      `https://www.youtube.com/live/${ID}`,
    ]) {
      expect(youtubeIdFromUrl(url), url).toBe(ID);
    }
  });

  it("normalises to a watch link and thumbnail", () => {
    expect(parseVideoUrl(`https://youtu.be/${ID}`)).toEqual({
      kind: "youtube",
      id: ID,
      url: `https://www.youtube.com/watch?v=${ID}`,
    });
    expect(youtubeWatchUrl(ID)).toBe(`https://www.youtube.com/watch?v=${ID}`);
    expect(youtubeThumbnail(ID)).toContain(`/vi/${ID}/`);
  });

  it("refuses a channel, a playlist and a non-video page", () => {
    for (const url of [
      "https://www.youtube.com/@somechannel",
      "https://www.youtube.com/playlist?list=PL123",
      "https://www.youtube.com/watch?v=",
      "https://example.com/video",
    ]) {
      expect(youtubeIdFromUrl(url), url).toBeNull();
    }
    expect(youtubeIdFromUrl("not a url")).toBeNull();
  });
});

describe("other sources still parse", () => {
  it("keeps mux ids, vimeo and direct files working", () => {
    expect(parseVideoUrl("mux:abc123")).toEqual({ kind: "mux", playbackId: "abc123" });
    expect(parseVideoUrl("https://stream.mux.com/abc123.m3u8")).toEqual({
      kind: "mux",
      playbackId: "abc123",
    });
    expect(parseVideoUrl("https://vimeo.com/123456")).toEqual({
      kind: "vimeo",
      id: "123456",
      url: "https://vimeo.com/123456",
    });
    expect(parseVideoUrl("/videos/lesson.mp4")).toEqual({
      kind: "file",
      url: "/videos/lesson.mp4",
    });
    expect(isVideoUrl("https://example.com/clip.webm")).toBe(true);
    expect(isVideoUrl("https://example.com/page")).toBe(false);
  });
});
