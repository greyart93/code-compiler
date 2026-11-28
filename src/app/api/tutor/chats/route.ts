import { NextResponse } from "next/server";
import { getSessionClaims } from "@/lib/auth";
import { listTutorChats } from "@/lib/tutor-chat";

// GET /api/tutor/chats?q=recursion
// → the signed-in learner's saved tutor chats, newest first. `q` searches
//   titles and message text, so an old thread is findable by what was said in it.
export async function GET(request: Request) {
  const user = await getSessionClaims();
  if (!user) {
    return NextResponse.json({ error: "Sign in to see your saved chats" }, { status: 401 });
  }

  const query = new URL(request.url).searchParams.get("q") ?? "";

  try {
    return NextResponse.json({ chats: await listTutorChats(user.id, 40, query) });
  } catch (error) {
    console.error("tutor chats GET error:", error);
    return NextResponse.json({ error: "Failed to load your chats" }, { status: 500 });
  }
}
