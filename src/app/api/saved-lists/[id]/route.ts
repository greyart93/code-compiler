import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionClaims } from "@/lib/auth";

type Params = { params: Promise<{ id: string }> };

// DELETE /api/saved-lists/:id → drop a collection (its items cascade).
// "Watch later" is built in and cannot be deleted.
export async function DELETE(_request: Request, { params }: Params) {
  try {
    const user = await getSessionClaims();
    if (!user) {
      return NextResponse.json({ error: "Sign in to save videos" }, { status: 401 });
    }

    const { id } = await params;
    const list = await prisma.savedList.findFirst({
      where: { id, userId: user.id },
      select: { id: true, watchLater: true },
    });
    if (!list) {
      return NextResponse.json({ error: "List not found" }, { status: 404 });
    }
    if (list.watchLater) {
      return NextResponse.json(
        { error: "Watch later is built in — remove its videos instead" },
        { status: 400 }
      );
    }

    await prisma.savedList.delete({ where: { id: list.id } });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("saved list DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete the collection" }, { status: 500 });
  }
}
