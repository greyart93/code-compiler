import { NextResponse } from "next/server";
import { searchAll, cleanQuery } from "@/lib/search";
import { rateLimit, clientKey } from "@/lib/rate-limit";

// GET /api/search?q=binary+search → grouped hits across problems, guides,
// courses and public snippets (see src/lib/search.ts)
export async function GET(request: Request) {
  // a search is one `ILIKE` sweep per table: cheap, but not free, and the page
  // calls this on every keystroke-less submit rather than a budgeted index
  const gate = rateLimit(clientKey(request, "search"), 40, 60_000);
  if (!gate.ok) {
    return NextResponse.json(
      { error: "Slow down a moment — too many searches" },
      { status: 429, headers: { "Retry-After": String(gate.retryAfter) } }
    );
  }

  const { searchParams } = new URL(request.url);
  const q = cleanQuery(searchParams.get("q"));

  if (q.length < 2) {
    return NextResponse.json(
      { error: "Type at least two characters", query: q, terms: [], total: 0, groups: [] },
      { status: 400 }
    );
  }

  try {
    const results = await searchAll(q);
    return NextResponse.json(results, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("search GET error:", error);
    return NextResponse.json({ error: "Search is unavailable right now" }, { status: 500 });
  }
}
