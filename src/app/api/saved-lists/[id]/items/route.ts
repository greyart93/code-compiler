import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionClaims } from "@/lib/auth";
import { listsForUser } from "@/lib/saved-lists";

type Params = { params: Promise<{ id: string }> };

async function ownedList(userId: string, id: string) {
  return prisma.savedList.findFirst({
    where: { id, userId },
    select: { id: true, watchLater: true },
  });
}

// POST /api/saved-lists/:id/items { videoId } → save the video to that list.
export async function POST(request: Request, { params }: Params) {
  try {
    const user = await getSessionClaims();
    if (!user) {
      return NextResponse.json({ error: "Sign in to save videos" }, { status: 401 });
    }

    const { id } = await params;
    const list = await ownedList(user.id, id);
    if (!list) {
      return NextResponse.json({ error: "List not found" }, { status: 404 });
    }

    const body = await request.json().catch(() => ({}));
    const videoId = (body as { videoId?: unknown })?.videoId;
    if (typeof videoId !== "string" || !videoId) {
      return NextResponse.json({ error: "Which video?" }, { status: 400 });
    }

    const video = await prisma.video.findUnique({ where: { id: videoId }, select: { id: true } });
    if (!video) {
      return NextResponse.json({ error: "Video not found" }, { status: 404 });
    }

    const last = await prisma.savedVideo.findFirst({
      where: { listId: list.id },
      orderBy: { position: "desc" },
      select: { position: true },
    });

    // Saving twice is a no-op, not an error: the button can be clicked again
    // by a second tab that has not caught up yet.
    await prisma.savedVideo
      .create({
        data: {
          listId: list.id,
          videoId: video.id,
          position: (last?.position ?? 0) + 1,
        },
      })
      .catch((error: { code?: string }) => {
        if (error?.code !== "P2002") throw error;
      });

    return NextResponse.json({ lists: await listsForUser(user.id) });
  } catch (error) {
    console.error("saved item POST error:", error);
    return NextResponse.json({ error: "Failed to save the video" }, { status: 500 });
  }
}

// DELETE /api/saved-lists/:id/items?videoId=… → remove it from that list.
export async function DELETE(request: Request, { params }: Params) {
  try {
    const user = await getSessionClaims();
    if (!user) {
      return NextResponse.json({ error: "Sign in to save videos" }, { status: 401 });
    }

    const { id } = await params;
    const list = await ownedList(user.id, id);
    if (!list) {
      return NextResponse.json({ error: "List not found" }, { status: 404 });
    }

    const videoId = new URL(request.url).searchParams.get("videoId");
    if (!videoId) {
      return NextResponse.json({ error: "Which video?" }, { status: 400 });
    }

    await prisma.savedVideo.deleteMany({ where: { listId: list.id, videoId } });
    return NextResponse.json({ lists: await listsForUser(user.id) });
  } catch (error) {
    console.error("saved item DELETE error:", error);
    return NextResponse.json({ error: "Failed to remove the video" }, { status: 500 });
  }
}
