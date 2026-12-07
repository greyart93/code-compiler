import { describe, expect, it } from "vitest";
import { videoOgImage, videoThumbnail } from "../playlist-types";

const PLAYBACK_ID = "aBcDeFgH1234";
const YOUTUBE_ID = "dQw4w9WgXcQ";

/**
 * A playlist row can be backed by two hosts: a Mux asset (playbackId) or a
 * YouTube link (youtubeId). Whichever holds it supplies the picture, and the
 * share tags and the player poster must agree on that — a playlist whose only
 * video is a YouTube link used to preview with no image at all.
 */
describe("playlist cover", () => {
  it("takes the Mux still when Mux holds the video", () => {
    const image = videoOgImage({ playbackId: PLAYBACK_ID, youtubeId: null });

    expect(image).toBe(
      `https://image.mux.com/${PLAYBACK_ID}/thumbnail.jpg?width=1280&time=1`
    );
  });

  it("takes the YouTube still when the video was added as a link", () => {
    expect(videoOgImage({ playbackId: null, youtubeId: YOUTUBE_ID })).toBe(
      `https://i.ytimg.com/vi/${YOUTUBE_ID}/hqdefault.jpg`
    );
  });

  it("prefers Mux when a row somehow carries both", () => {
    expect(videoOgImage({ playbackId: PLAYBACK_ID, youtubeId: YOUTUBE_ID })).toContain(
      "image.mux.com"
    );
  });

  it("has no cover while neither host has the video yet", () => {
    expect(videoOgImage({ playbackId: null, youtubeId: null })).toBeNull();
    // An asset still processing has no playback id yet; an empty string is the
    // same thing as absent, not a URL to build.
    expect(videoOgImage({ playbackId: "", youtubeId: "" })).toBeNull();
  });

  it("uses the requested width for a row thumbnail and the fixed wide one for a share", () => {
    const row = videoThumbnail({ playbackId: PLAYBACK_ID, youtubeId: null });
    const share = videoOgImage({ playbackId: PLAYBACK_ID, youtubeId: null });

    expect(row).toBe(`https://image.mux.com/${PLAYBACK_ID}/thumbnail.jpg?width=240&time=1`);
    expect(share).toContain("width=1280");
    expect(videoThumbnail({ playbackId: PLAYBACK_ID, youtubeId: null }, 480)).toContain(
      "width=480"
    );
  });
});
