import { NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { getSessionClaims } from "@/lib/auth";
import { ensureWatchLater, listsForUser } from "@/lib/saved-lists";
import { MAX_SAVED_LISTS } from "@/lib/saved-types";

function cleanName(value: unknown): string | null {
  if (typeof value !== "string") return null;
  const name = value.trim().replace(/\s+/g, " ").slice(0, 40);
  return name || null;
}

// GET /api/saved-lists → the caller's lists, Watch later first (created on
// first read so the save menu always has a stable place to put a video).
export async function GET() {
  try {
    const user = await getSessionClaims();
    if (!user) {
      return NextResponse.json({ error: "Sign in to save videos" }, { status: 401 });
    }

    await ensureWatchLater(user.id);
    const lists = await listsForUser(user.id);
    return NextResponse.json({ lists });
  } catch (error) {
    console.error("saved-lists GET error:", error);
    return NextResponse.json({ error: "Failed to load saved videos" }, { status: 500 });
  }
}

// POST /api/saved-lists { name } → a new collection.
export async function POST(request: Request) {
  try {
    const user = await getSessionClaims();
    if (!user) {
      return NextResponse.json({ error: "Sign in to save videos" }, { status: 401 });
    }

    const body = await request.json().catch(() => ({}));
    const name = cleanName((body as { name?: unknown })?.name);
    if (!name) {
      return NextResponse.json({ error: "Give the collection a name" }, { status: 400 });
    }

    const count = await prisma.savedList.count({ where: { userId: user.id } });
    if (count >= MAX_SAVED_LISTS) {
      return NextResponse.json(
        { error: `You can keep ${MAX_SAVED_LISTS} lists. Delete one to make room.` },
        { status: 429 }
      );
    }

    // A collection named "Watch later" would shadow the built-in list.
    if (name.toLowerCase() === "watch later") {
      return NextResponse.json(
        { error: "That name is reserved — pick another." },
        { status: 400 }
      );
    }

    // The unique index is case-sensitive, but "Interviews" and "interviews"
    // are the same list to a person, so check before creating.
    const clash = await prisma.savedList.findFirst({
      where: { userId: user.id, name: { equals: name, mode: "insensitive" } },
      select: { id: true },
    });
    if (clash) {
      return NextResponse.json(
        { error: "You already have a collection with that name" },
        { status: 409 }
      );
    }

    const list = await prisma.savedList
      .create({
        data: { userId: user.id, name, watchLater: false },
        select: { id: true, name: true, watchLater: true },
      })
      .catch((error: { code?: string }) => {
        if (error?.code === "P2002") return null;
        throw error;
      });

    if (!list) {
      return NextResponse.json(
        { error: "You already have a collection with that name" },
        { status: 409 }
      );
    }

    return NextResponse.json({ list: { ...list, items: [] } }, { status: 201 });
  } catch (error) {
    console.error("saved-lists POST error:", error);
    return NextResponse.json({ error: "Failed to create the collection" }, { status: 500 });
  }
}
