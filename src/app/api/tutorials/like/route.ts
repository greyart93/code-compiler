import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { invalidate } from "@/lib/server-cache";

// POST /api/tutorials/like  { tutorialId } → toggle like → { liked, count }
export async function POST(request: Request) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Login to like essays" }, { status: 401 });
    }

    const { tutorialId } = await request.json();
    if (!tutorialId) {
      return NextResponse.json({ error: "tutorialId is required" }, { status: 400 });
    }

    const tutorial = await prisma.tutorial.findUnique({
      where: { id: String(tutorialId) },
      select: { id: true, published: true },
    });
    if (!tutorial || !tutorial.published) {
      return NextResponse.json({ error: "Tutorial not found" }, { status: 404 });
    }

    const existing = await prisma.tutorialLike.findUnique({
      where: { userId_tutorialId: { userId: user.id, tutorialId: tutorial.id } },
    });

    if (existing) {
      await prisma.tutorialLike.delete({ where: { id: existing.id } });
    } else {
      await prisma.tutorialLike.create({
        data: { userId: user.id, tutorialId: tutorial.id },
      });
    }

    const count = await prisma.tutorialLike.count({ where: { tutorialId: tutorial.id } });
    // The index ships like counts with the list, so its cache is now stale.
    invalidate("tutorials:");
    return NextResponse.json({ liked: !existing, count });
  } catch (error) {
    console.error("tutorial like POST error:", error);
    return NextResponse.json({ error: "Failed to toggle like" }, { status: 500 });
  }
}
