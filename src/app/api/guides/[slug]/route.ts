import { NextResponse } from "next/server";
import { getCurrentUser, getSessionClaims } from "@/lib/auth";
import {
  deleteGuide,
  getGuide,
  getGuideRow,
  isBuiltInGuide,
  parseGuidePayload,
  updateGuide,
} from "@/lib/guides";

type Context = { params: Promise<{ slug: string }> };

// GET /api/guides/:slug → one guide with its sections
export async function GET(_request: Request, { params }: Context) {
  const { slug } = await params;
  try {
    const guide = await getGuide(slug);
    if (!guide) return NextResponse.json({ error: "Guide not found" }, { status: 404 });
    return NextResponse.json({ guide });
  } catch (error) {
    console.error("guide GET error:", error);
    return NextResponse.json({ error: "Failed to load that guide" }, { status: 500 });
  }
}

// PUT /api/guides/:slug → rewrite the guide (author only)
export async function PUT(request: Request, { params }: Context) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to edit this guide" }, { status: 401 });
  }

  const { slug } = await params;
  if (isBuiltInGuide(slug)) {
    return NextResponse.json({ error: "Built-in guides cannot be edited" }, { status: 403 });
  }

  const body = await request.json().catch(() => null);
  const parsed = parseGuidePayload(body);
  if ("error" in parsed) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const row = await getGuideRow(slug);
    if (!row) return NextResponse.json({ error: "Guide not found" }, { status: 404 });
    if (row.userId !== user.id) {
      return NextResponse.json({ error: "That guide belongs to someone else" }, { status: 403 });
    }
    const guide = await updateGuide(row.id, parsed.data);
    return NextResponse.json({ guide });
  } catch (error) {
    console.error("guide PUT error:", error);
    return NextResponse.json({ error: "Failed to save the guide" }, { status: 500 });
  }
}

// DELETE /api/guides/:slug → remove it (author only)
export async function DELETE(_request: Request, { params }: Context) {
  const user = await getSessionClaims();
  if (!user) {
    return NextResponse.json({ error: "Sign in to delete this guide" }, { status: 401 });
  }

  const { slug } = await params;
  if (isBuiltInGuide(slug)) {
    return NextResponse.json({ error: "Built-in guides cannot be deleted" }, { status: 403 });
  }

  try {
    const row = await getGuideRow(slug);
    if (!row) return NextResponse.json({ error: "Guide not found" }, { status: 404 });
    if (row.userId !== user.id) {
      return NextResponse.json({ error: "That guide belongs to someone else" }, { status: 403 });
    }
    await deleteGuide(row.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    console.error("guide DELETE error:", error);
    return NextResponse.json({ error: "Failed to delete that guide" }, { status: 500 });
  }
}
