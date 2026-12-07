/** Shapes returned by /api/saved-lists, shared by the save menu and /saved. */

export type SavedVideoSummary = {
  videoId: string;
  title: string | null;
  playbackId: string | null;
  youtubeId: string | null;
  duration: number | null;
};

export type SavedList = {
  id: string;
  name: string;
  /** The one built-in list every account has; cannot be deleted. */
  watchLater: boolean;
  items: SavedVideoSummary[];
};

export const WATCH_LATER_NAME = "Watch later";
export const MAX_SAVED_LISTS = 20;

/** URL of a single video's player, used for saved items. */
export function videoHref(videoId: string) {
  return `/videos/v/${encodeURIComponent(videoId)}`;
}
