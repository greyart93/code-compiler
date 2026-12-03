import Link from "next/link";
import { ArrowUpRight, Search } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { searchAll, cleanQuery } from "@/lib/search";

export const dynamic = "force-dynamic";

const EXAMPLES = ["binary search", "closures", "hash map", "recursion", "SQL joins", "island"];

/**
 * One box over the whole library. A plain GET form: the results are rendered on
 * the server, so this page works without JavaScript and a result URL is
 * shareable (`/search?q=binary+search`).
 */
export default async function SearchPage({
  searchParams,
}: {
  searchParams: Promise<{ q?: string }>;
}) {
  const { q } = await searchParams;
  const query = cleanQuery(q);
  const results = query.length >= 2 ? await searchAll(query) : null;

  return (
    <div className="app-shell">
      <SiteHeader />
      <main className="page-wrap py-10 sm:py-14">
        <p className="mono-label">Search</p>
        <h1 className="display mt-3 text-[clamp(34px,5vw,52px)] leading-[1.02]">
          Find the thing
          <br />
          you remember.
        </h1>
        <p className="mt-3 max-w-md text-[13.5px] leading-relaxed text-muted-foreground">
          Practice problems, lessons, guides, blog posts, discussions and community code —
          one box.
        </p>

        <form action="/search" method="get" className="mt-7 flex max-w-xl flex-wrap items-center gap-2.5">
          <label htmlFor="q" className="sr-only">
            Search problems, lessons, guides, blog posts, discussions and code
          </label>
          <div className="relative min-w-0 flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
            <Input
              id="q"
              name="q"
              type="search"
              defaultValue={query}
              autoFocus
              placeholder="binary search, closures, hash map…"
              className="h-11 pl-9"
            />
          </div>
          <Button type="submit" className="h-11 gap-2 px-5">
            <Search className="size-4" />
            Search
          </Button>
        </form>

        {!query && (
          <div className="mt-6 flex flex-wrap items-center gap-2">
            <span className="mono-label !text-[9px]">Try</span>
            {EXAMPLES.map((example) => (
              <Link
                key={example}
                href={`/search?q=${encodeURIComponent(example)}`}
                className="rounded-full border border-border px-3 py-1.5 text-[12.5px] text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
              >
                {example}
              </Link>
            ))}
          </div>
        )}

        {query && query.length < 2 && (
          <p className="mt-8 text-[13.5px] text-muted-foreground">
            Type at least two characters.
          </p>
        )}

        {results && results.total === 0 && (
          <p className="mt-8 text-[13.5px] text-muted-foreground">
            Nothing matched “{results.query}”. Try a shorter word, or a topic like{" "}
            <Link href="/search?q=arrays" className="text-primary hover:underline">
              arrays
            </Link>
            .
          </p>
        )}

        {results && results.total > 0 && (
          <div className="mt-10 grid gap-10">
            <p className="mono-label !text-[9.5px]">
              {results.total} {results.total === 1 ? "result" : "results"} for “{results.query}”
            </p>
            {results.groups.map((group) => (
              <section key={group.kind}>
                <h2 className="mono-label">{group.label}</h2>
                <ul className="mt-3 grid gap-2">
                  {group.hits.map((hit) => (
                    <li key={`${hit.kind}-${hit.id}`}>
                      <Link
                        href={hit.href}
                        className="group flex items-start gap-3 rounded-xl border border-border bg-card px-4 py-3.5 transition-colors hover:border-primary/40"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                            <span className="text-[15px] font-semibold leading-snug group-hover:text-primary">
                              {hit.title}
                            </span>
                            {hit.meta && (
                              <span className="mono-label !text-[9px] !tracking-[0.1em]">{hit.meta}</span>
                            )}
                          </div>
                          {hit.excerpt && (
                            <p className="mt-1 line-clamp-2 text-[12.5px] leading-relaxed text-muted-foreground">
                              {hit.excerpt}
                            </p>
                          )}
                        </div>
                        <ArrowUpRight className="mt-0.5 size-4 shrink-0 text-muted-foreground transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
                      </Link>
                    </li>
                  ))}
                </ul>
              </section>
            ))}
          </div>
        )}
      </main>
    </div>
  );
}
