import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";

type Params = { params: Promise<{ videoId: string }> };

// GET /api/videos/public/:videoId → the fields a player needs. Library videos
// are public content (they show up in the showcase playlists), so this needs
// no session — saved links must keep working after a cookie expires.
export async function GET(_request: Request, { params }: Params) {
  try {
    const { videoId } = await params;
    const video = await prisma.video.findUnique({
      where: { id: videoId },
      select: {
        id: true,
        title: true,
        status: true,
        playbackId: true,
        youtubeId: true,
        duration: true,
      },
    });

    if (!video || video.status !== "READY" || (!video.playbackId && !video.youtubeId)) {
      return NextResponse.json({ error: "Video not found" }, { status: 404 });
    }

    return NextResponse.json({ video });
  } catch (error) {
    console.error("public video GET error:", error);
    return NextResponse.json({ error: "Failed to load video" }, { status: 500 });
  }
}
