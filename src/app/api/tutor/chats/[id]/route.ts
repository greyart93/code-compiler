import { NextResponse } from "next/server";
import { getSessionClaims } from "@/lib/auth";
import { deleteTutorChat, getTutorChat, renameTutorChat } from "@/lib/tutor-chat";

type Context = { params: Promise<{ id: string }> };

// GET /api/tutor/chats/:id → one saved chat with its messages
export async function GET(_request: Request, { params }: Context) {
  const user = await getSessionClaims();
  if (!user) {
    return NextResponse.json({ error: "Sign in to read your chats" }, { status: 401 });
  }

  const { id } = await params;
  try {
    const chat = await getTutorChat(user.id, id);
    if (!chat) return NextResponse.json({ error: "Chat not found" }, { status: 404 });
    return NextResponse.json({ chat });
  } catch (error) {
    console.error("tutor chat GET error:", error);
    return NextResponse.json({ error: "Failed to load that chat" }, { status: 500 });
  }
}

// PATCH /api/tutor/chats/:id { title }
export async function PATCH(request: Request, { params }: Context) {
  const user = await getSessionClaims();
  if (!user) {
    return NextResponse.json({ error: "Sign in to rename your chats" }, { status: 401 });
  }

  const { id } = await params;
  const body = (await request.json().catch(() => null)) as { title?: unknown } | null;
  const title = typeof body?.title === "string" ? body.title : "";
  if (!title.trim()) {
    return NextResponse.json({ error: "A title is required" }, { status: 400 });
  }

  try {
    const chat = await renameTutorChat(user.id, id, title);
    if (!chat) return NextResponse.json({ error: "Chat not found" }, { status: 404 });
    return NextResponse.json({ chat });
  } catch (error) {
    console.error("tutor chat PATCH error:", error);
    return NextResponse.json({ error: "Failed to rename that chat" }, { status: 500 });
  }
}

// DELETE /api/tutor/chats/:id
export async function DELETE(_request: Request, { params }: Context) {
  const user = await getSessionClaims();
  if (!user) {
    return NextResponse.json({ error: "Sign in to delete your chats" }, { status: 401 });
  }

  const { id } = await params;
  try {
    const removed = await deleteTutorChat(user.id, id);
    if (!removed) return NextResponse.json({ error: "Chat not found" }, { status: 404 });
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("tutor chat DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete that chat" }, { status: 500 });
  }
}
