import { NextResponse } from "next/server";
import { getCurrentUser } from "@/lib/auth";
import { createGuide, listGuides, parseGuidePayload } from "@/lib/guides";

// GET /api/guides → the shelf: built-in guides, then community guides
export async function GET() {
  try {
    return NextResponse.json({ guides: await listGuides() });
  } catch (error) {
    console.error("guides GET error:", error);
    return NextResponse.json({ error: "Failed to load guides" }, { status: 500 });
  }
}

// POST /api/guides → publish a guide (any signed-in writer)
export async function POST(request: Request) {
  const user = await getCurrentUser();
  if (!user) {
    return NextResponse.json({ error: "Sign in to write a guide" }, { status: 401 });
  }

  const body = await request.json().catch(() => null);
  const parsed = parseGuidePayload(body);
  if ("error" in parsed) {
    return NextResponse.json({ error: parsed.error }, { status: 400 });
  }

  try {
    const guide = await createGuide(user.id, parsed.data);
    return NextResponse.json({ guide }, { status: 201 });
  } catch (error) {
    console.error("guides POST error:", error);
    return NextResponse.json({ error: "Failed to save the guide" }, { status: 500 });
  }
}
