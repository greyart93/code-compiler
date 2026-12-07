import "server-only";
import { prisma } from "@/lib/db";
import type { SavedList } from "@/lib/saved-types";

const itemSelect = {
  orderBy: { position: "asc" as const },
  select: {
    video: {
      select: {
        id: true,
        title: true,
        playbackId: true,
        youtubeId: true,
        duration: true,
        status: true,
      },
    },
  },
};

const listSelect = {
  orderBy: [{ watchLater: "desc" as const }, { createdAt: "asc" as const }],
  select: {
    id: true,
    name: true,
    watchLater: true,
    items: itemSelect,
  },
};

/**
 * Every account gets one built-in "Watch later" row. It is created on first
 * use rather than at sign-up, so an account that never saves anything costs
 * nothing; two concurrent first saves could race, which the unique index on
 * (userId, name) turns into a harmless duplicate-key error the caller retries.
 */
export async function ensureWatchLater(userId: string): Promise<string> {
  const existing = await prisma.savedList.findFirst({
    where: { userId, watchLater: true },
    select: { id: true },
  });
  if (existing) return existing.id;

  const created = await prisma.savedList
    .create({
      data: { userId, name: "Watch later", watchLater: true },
      select: { id: true },
    })
    .catch(async () => {
      const raced = await prisma.savedList.findFirst({
        where: { userId, watchLater: true },
        select: { id: true },
      });
      if (!raced) throw new Error("Could not open Watch later");
      return raced;
    });
  return created.id;
}

/** The caller's lists with their videos, Watch later first. */
export async function listsForUser(userId: string): Promise<SavedList[]> {
  const lists = await prisma.savedList.findMany({ where: { userId }, ...listSelect });
  return lists.map((list) => ({
    id: list.id,
    name: list.name,
    watchLater: list.watchLater,
    items: list.items
      .filter((item) => item.video.status === "READY")
      .map((item) => ({
        videoId: item.video.id,
        title: item.video.title,
        playbackId: item.video.playbackId,
        youtubeId: item.video.youtubeId,
        duration: item.video.duration,
      })),
  }));
}
