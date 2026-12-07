"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import {
  AlertTriangle,
  ArrowUpRight,
  BookOpen,
  Loader2,
  PenLine,
  Pencil,
  Plus,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { Avatar, Empty, Tag } from "@/components/ui/primitives";
import { useMe } from "@/lib/use-me";
import { cn } from "@/lib/utils";
import type { GuideSummary } from "@/lib/guide-types";

const SHELF_ICONS = [BookOpen];

function GuideCard({ guide }: { guide: GuideSummary }) {
  return (
    <Link
      href={`/guide/${guide.slug}`}
      className="group flex flex-col rounded-2xl border border-border bg-card p-5 transition-colors hover:border-primary/40"
    >
      <div className="flex items-center justify-between gap-2">
        <Tag tone="accent">{guide.topic}</Tag>
        <ArrowUpRight className="size-4 text-muted-foreground transition-all duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
      </div>
      <h3 className="mt-3.5 text-[19px] font-semibold leading-snug tracking-[-0.02em] group-hover:text-primary">
        {guide.title}
      </h3>
      {guide.summary && (
        <p className="mt-2 line-clamp-3 text-[13px] leading-relaxed text-muted-foreground">
          {guide.summary}
        </p>
      )}
      <p className="mono-label mt-4 !text-[9.5px]">
        {guide.sectionCount} sections · {guide.minutes} min
      </p>
    </Link>
  );
}

export default function GuidesIndex() {
  const { me } = useMe();
  const [guides, setGuides] = useState<GuideSummary[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [attempt, setAttempt] = useState(0);
  const [topic, setTopic] = useState("all");
  const [query, setQuery] = useState("");

  useEffect(() => {
    let live = true;
    setError(null);
    fetch("/api/guides")
      .then(async (res) => {
        if (!res.ok) {
          const data = await res.json().catch(() => null);
          throw new Error(data?.error ?? "The request failed");
        }
        return res.json();
      })
      .then((data: { guides: GuideSummary[] }) => {
        if (live) setGuides(data.guides ?? []);
      })
      .catch((cause: unknown) => {
        if (!live) return;
        setError(cause instanceof Error ? cause.message : "The request failed");
      });
    return () => {
      live = false;
    };
  }, [attempt]);

  const builtIn = useMemo(() => (guides ?? []).filter((guide) => guide.builtIn), [guides]);
  const community = useMemo(() => (guides ?? []).filter((guide) => !guide.builtIn), [guides]);
  const mine = useMemo(
    () => (me ? community.filter((guide) => guide.author?.username === me.username) : []),
    [community, me]
  );

  // Topic chips, busiest first, so the shelf still reads as a shelf once there
  // are dozens of guides on unrelated subjects. Topics are free text, so the
  // counts come from the loaded guides rather than a fixed vocabulary.
  const topics = useMemo(() => {
    const counts = new Map<string, number>();
    for (const guide of community) {
      const key = guide.topic.trim() || "untagged";
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return [...counts.entries()].sort(
      (a, b) => b[1] - a[1] || a[0].localeCompare(b[0], undefined, { sensitivity: "base" })
    );
  }, [community]);

  // a reload can drop the topic that was selected
  const activeTopic = topic === "all" || topics.some(([name]) => name === topic) ? topic : "all";
  const search = query.trim().toLowerCase();
  const shownCommunity = useMemo(() => {
    const byTopic =
      activeTopic === "all"
        ? community
        : community.filter((guide) => (guide.topic.trim() || "untagged") === activeTopic);
    if (!search) return byTopic;
    return byTopic.filter(
      (guide) =>
        guide.title.toLowerCase().includes(search) ||
        (guide.summary ?? "").toLowerCase().includes(search) ||
        guide.topic.toLowerCase().includes(search)
    );
  }, [community, activeTopic, search]);

  // The built-ins are guides too: searching "kafka" should find the one we ship.
  const shownBuiltIn = useMemo(() => {
    if (!search) return builtIn;
    return builtIn.filter(
      (guide) =>
        guide.title.toLowerCase().includes(search) ||
        (guide.summary ?? "").toLowerCase().includes(search) ||
        guide.topic.toLowerCase().includes(search)
    );
  }, [builtIn, search]);
  const noResults =
    Boolean(search) && shownBuiltIn.length === 0 && shownCommunity.length === 0;

  return (
    <div className="app-shell">
      <SiteHeader />
      <main className="page-wrap pb-20 pt-6 sm:pt-8">
        <header className="reveal border-b border-border pb-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="min-w-0">
              <p className="mono-label">
                Guides ·{" "}
                {guides === null
                  ? error
                    ? "unavailable"
                    : "loading"
                  : `${guides.length} guides`}{" "}
                · free to read
              </p>
              <h1 className="display mt-3 text-[clamp(44px,8vw,92px)]">Guides.</h1>
              <p className="mt-4 max-w-[66ch] text-[15px] leading-relaxed text-muted-foreground sm:text-base">
                The long version of a topic, section by section: AWS, Docker, Kafka, Redis, JWT,
                pnpm — or whatever you are learning right now. Anyone can write one, add runnable code and
                practice questions, and even publish it as their own version of a course. The AI
                tutor reads along with the page.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/guide/new" className="btn btn-ink">
                <PenLine className="size-4" /> Write a guide
              </Link>
              <Link href="/learn" className="btn btn-outline">
                Courses
              </Link>
            </div>
          </div>
        </header>

        {guides === null ? (
          error ? (
            <Empty
              icon={AlertTriangle}
              title="The guides didn't load"
              body="The request failed, so this page is empty because of an error — not because there is nothing to read."
              className="mt-10"
              action={
                <div className="flex flex-col items-center gap-2.5">
                  <button type="button" className="btn btn-ink" onClick={() => setAttempt((n) => n + 1)}>
                    Try again
                  </button>
                  <p className="font-mono text-[10.5px] text-muted-foreground">{error}</p>
                </div>
              }
            />
          ) : (
            <div className="mt-8 grid place-items-center py-20">
              <Loader2 className="size-6 animate-spin text-muted-foreground" />
            </div>
          )
        ) : (
          <>
            {shownBuiltIn.length > 0 && (
            <section className="mt-9">
              <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border pb-3">
                <div className="flex items-baseline gap-3">
                  <span className="mono-label">01</span>
                  <h2 className="text-[19px] font-semibold tracking-[-0.02em]">Start here</h2>
                  <span className="mono-label !text-[10px]">{shownBuiltIn.length}</span>
                </div>
                <p className="text-[12.5px] text-muted-foreground">Written and kept current by CodeVit</p>
              </div>
              <div className="mt-5 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
                {shownBuiltIn.map((guide) => (
                  <GuideCard key={guide.slug} guide={guide} />
                ))}
              </div>
            </section>
            )}

            <section className="mt-12">
              <div className="flex flex-wrap items-baseline justify-between gap-3 border-b border-border pb-3">
                <div className="flex items-baseline gap-3">
                  <span className="mono-label">02</span>
                  <h2 className="text-[19px] font-semibold tracking-[-0.02em]">From the community</h2>
                  <span className="mono-label !text-[10px]">
                    {activeTopic === "all"
                      ? community.length
                      : `${shownCommunity.length} of ${community.length}`}
                  </span>
                </div>
                <Link href="/guide/new" className="inline-flex items-center gap-1.5 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground">
                  <Plus className="size-3.5" /> Add your topic
                </Link>
              </div>

              <div className="mt-4">
                <input
                  type="search"
                  value={query}
                  onChange={(event) => setQuery(event.target.value)}
                  placeholder="Search guides by title, topic or summary…"
                  aria-label="Search guides"
                  className="w-full max-w-[380px] rounded-full border border-border bg-card px-3.5 py-2 text-[13px] outline-none transition-colors placeholder:text-muted-foreground focus:border-primary/60"
                />
              </div>

              {noResults && (
                <p className="py-8 text-center text-[13px] text-muted-foreground">
                  Nothing here matches “{query.trim()}”.
                </p>
              )}

              {topics.length > 1 && (
                <div className="mt-4 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setTopic("all")}
                    aria-pressed={activeTopic === "all"}
                    className={cn("chip", activeTopic === "all" && "chip-active")}
                  >
                    all <span className="opacity-50">{community.length}</span>
                  </button>
                  {topics.map(([name, count]) => (
                    <button
                      key={name}
                      type="button"
                      onClick={() => setTopic(name)}
                      aria-pressed={activeTopic === name}
                      className={cn("chip", activeTopic === name && "chip-active")}
                    >
                      {name} <span className="opacity-50">{count}</span>
                    </button>
                  ))}
                </div>
              )}

              {community.length === 0 && !search ? (
                <Empty
                  icon={SHELF_ICONS[0]}
                  title="Nobody has written one yet"
                  body="Memoisation, async programming, threads vs cores, concurrency vs parallelism — if you had to learn it the hard way, write it down once."
                  className="mt-6"
                  action={
                    <Link href="/guide/new" className="btn btn-ink">
                      <PenLine className="size-4" /> Write the first guide
                    </Link>
                  }
                />
              ) : (
                <div className="divide-y divide-border">
                  {shownCommunity.map((guide) => {
                    const isMine = me?.username === guide.author?.username;
                    return (
                      <div key={guide.slug} className="group flex flex-wrap items-center gap-4 py-4">
                        <div className="min-w-0 flex-1">
                          <Link
                            href={`/guide/${guide.slug}`}
                            className="text-[17px] font-semibold leading-snug tracking-[-0.015em] transition-colors hover:text-primary"
                          >
                            {guide.title}
                          </Link>
                          {guide.summary && (
                            <p className="mt-1 line-clamp-1 max-w-[80ch] text-[13px] text-muted-foreground">
                              {guide.summary}
                            </p>
                          )}
                          <div className="mt-2 flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[12px] text-muted-foreground">
                            <Tag>{guide.topic}</Tag>
                            {guide.author && (
                              <>
                                <Avatar name={guide.author.name ?? guide.author.username} size={18} />
                                <span className="font-medium text-foreground">
                                  {guide.author.name ?? guide.author.username}
                                </span>
                              </>
                            )}
                            <span className="size-1 rounded-full bg-border" />
                            <span>
                              {guide.sectionCount} sections · {guide.minutes} min
                            </span>
                          </div>
                        </div>
                        {isMine && (
                          <Link
                            href={`/guide/${guide.slug}/edit`}
                            className="inline-flex items-center gap-1.5 rounded-full border border-border px-3 py-1.5 text-[12px] font-medium text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground"
                          >
                            <Pencil className="size-3" /> Edit
                          </Link>
                        )}
                        <Link
                          href={`/guide/${guide.slug}`}
                          aria-label={`Read ${guide.title}`}
                          className="grid size-8 place-items-center rounded-full border border-border text-muted-foreground transition-all duration-300 hover:border-primary/40 hover:text-primary"
                        >
                          <ArrowUpRight className="size-3.5 transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5" />
                        </Link>
                      </div>
                    );
                  })}
                </div>
              )}

              {mine.length > 0 && (
                <p className="mono-label mt-6 !text-[9.5px] text-muted-foreground">
                  Yours: {mine.map((guide) => guide.topic).join(" · ")}
                </p>
              )}
            </section>
          </>
        )}
      </main>
    </div>
  );
}
