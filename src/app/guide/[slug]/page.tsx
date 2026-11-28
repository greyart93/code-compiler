"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import {
  ArrowLeft,
  ChevronDown,
  Loader2,
  Pencil,
  Trash2,
} from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { RichContent } from "@/components/rich-content";
import { GuideCodePanel } from "@/components/guide-code";
import { GuideVideo } from "@/components/guide-video";
import { GuideQuestions } from "@/components/guide-questions";
import { LessonAi } from "@/components/lesson-ai";
import { Avatar, Tag } from "@/components/ui/primitives";
import { useMe } from "@/lib/use-me";
import { cn } from "@/lib/utils";
import type { GuideDetail } from "@/lib/guide-types";
import { COURSES } from "@/data/courses";

/** The blog's reader styles: prose, highlighted code blocks with language
 *  labels, zoomable images and tables. Sections are TipTap HTML now, so the
 *  guide reads with the same component the blog uses. */
const PROSE = "medium-article";

export default function GuidePage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { me } = useMe();
  const [guide, setGuide] = useState<GuideDetail | null>(null);
  const [missing, setMissing] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [activeId, setActiveId] = useState<string | null>(null);

  useEffect(() => {
    if (!slug) return;
    let live = true;
    fetch(`/api/guides/${slug}`)
      .then(async (res) => {
        if (!res.ok) throw new Error("not found");
        return res.json();
      })
      .then((data: { guide: GuideDetail }) => {
        if (live) setGuide(data.guide);
      })
      .catch(() => {
        if (live) setMissing(true);
      });
    return () => {
      live = false;
    };
  }, [slug]);

  // Scroll spy: the last section whose heading has passed the top of the
  // viewport is the one being read. Same measure as the blog's contents, so the
  // highlight means the same thing in both readers.
  useEffect(() => {
    if (!guide) return;
    const { sections } = guide;
    const measure = () => {
      const doc = document.documentElement;
      // a short guide never scrolls its last heading past the top
      if (
        doc.scrollHeight > window.innerHeight + 8 &&
        window.innerHeight + window.scrollY >= doc.scrollHeight - 8
      ) {
        setActiveId(sections[sections.length - 1]?.id ?? null);
        return;
      }
      let current = sections[0]?.id ?? null;
      for (const section of sections) {
        const el = document.getElementById(section.id);
        if (!el) continue;
        if (el.getBoundingClientRect().top <= 140) current = section.id;
        else break;
      }
      setActiveId(current);
    };
    // Throttled by time rather than requestAnimationFrame: a background tab
    // gets no animation frames, and the highlight then froze on whichever
    // section was active when the tab was hidden.
    let last = 0;
    const onScroll = () => {
      const now = performance.now();
      if (now - last < 100) return;
      last = now;
      measure();
    };
    measure();
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onScroll);
    return () => {
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onScroll);
    };
  }, [guide]);

  const remove = async () => {
    if (!confirming) {
      setConfirming(true);
      setTimeout(() => setConfirming(false), 4000);
      return;
    }
    setDeleting(true);
    const res = await fetch(`/api/guides/${slug}`, { method: "DELETE" });
    if (res.ok) {
      router.push("/guide");
      return;
    }
    setDeleting(false);
    setConfirming(false);
  };

  if (missing) {
    return (
      <div className="app-shell">
        <SiteHeader />
        <main className="page-wrap py-24">
          <div className="mx-auto max-w-lg rounded-3xl border border-border bg-card p-10 text-center">
            <p className="mono-label">404 · guide</p>
            <h1 className="display mt-4 text-[42px]">That guide is not here.</h1>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              It may have been deleted, or the link is wrong.
            </p>
            <Link href="/guide" className="btn btn-ink mt-6">
              <ArrowLeft className="size-4" /> All guides
            </Link>
          </div>
        </main>
      </div>
    );
  }

  if (!guide) {
    return (
      <div className="app-shell">
        <SiteHeader />
        <div className="page-wrap grid place-items-center py-32">
          <Loader2 className="size-6 animate-spin text-muted-foreground" />
        </div>
      </div>
    );
  }

  const isAuthor = !!me && guide.author?.username === me.username;
  const authorName = guide.author ? guide.author.name ?? guide.author.username : "CodeVit";

  const contents = (compact: boolean) => (
    <ul className={compact ? "grid" : "grid gap-0.5"}>
      {guide.sections.map((section, index) => {
        const active = activeId === section.id;
        return (
          <li key={section.id} className="min-w-0">
            <a
              href={`#${section.id}`}
              aria-current={active ? "location" : undefined}
              className={cn(
                "flex items-baseline gap-2 rounded-lg py-1.5 text-[12.5px] leading-snug transition-colors",
                compact ? "pr-2" : "px-2",
                active
                  ? "bg-primary/[0.07] font-medium text-primary"
                  : "text-muted-foreground hover:bg-muted/50 hover:text-foreground"
              )}
            >
              <span
                className={cn(
                  "mono-label shrink-0 !text-[9px]",
                  active ? "text-primary" : "text-muted-foreground/70"
                )}
              >
                {String(index + 1).padStart(2, "0")}
              </span>
              <span className="min-w-0">{section.title}</span>
            </a>
          </li>
        );
      })}
    </ul>
  );

  return (
    <div className="app-shell">
      <SiteHeader />
      <main className="page-wrap pb-24 pt-6 sm:pt-8">
        <Link
          href="/guide"
          className="group inline-flex items-center gap-2 text-[13px] font-medium text-muted-foreground transition-colors hover:text-foreground"
        >
          <span className="grid size-7 place-items-center rounded-full border border-border transition-colors group-hover:border-foreground/30">
            <ArrowLeft className="size-3.5" />
          </span>
          All guides
        </Link>

        <header className="reveal mt-5 border-b border-border pb-8">
          <div className="flex flex-wrap items-center gap-2">
            <Tag tone="accent">{guide.topic}</Tag>
            {guide.builtIn && <Tag>CodeVit guide</Tag>}
            {guide.courseSlug && (
              <Link
                href={`/learn/${guide.courseSlug}`}
                className="text-[11.5px] font-medium text-primary underline-offset-2 hover:underline"
              >
                A version of the{" "}
                {COURSES.find((course) => course.slug === guide.courseSlug)?.title ??
                  guide.courseSlug}{" "}
                course
              </Link>
            )}
          </div>
          <h1 className="display mt-4 text-[clamp(32px,5.4vw,62px)] leading-[1.03]">{guide.title}</h1>
          {guide.summary && (
            <p className="mt-4 max-w-[70ch] text-[15px] leading-relaxed text-muted-foreground sm:text-base">
              {guide.summary}
            </p>
          )}

          <div className="mt-6 flex flex-wrap items-center justify-between gap-4">
            <div className="flex flex-wrap items-center gap-2.5 text-[12.5px] text-muted-foreground">
              {guide.author ? (
                <Link href={`/u/${guide.author.username}`} className="flex items-center gap-2">
                  <Avatar name={authorName} size={26} />
                  <span className="font-medium text-foreground">{authorName}</span>
                </Link>
              ) : (
                <span className="font-medium text-foreground">CodeVit</span>
              )}
              <span className="size-1 rounded-full bg-border" />
              <span>{guide.sectionCount} sections</span>
              <span className="size-1 rounded-full bg-border" />
              <span>{guide.minutes} min read</span>
            </div>

            {isAuthor && (
              <div className="flex items-center gap-2">
                <Link href={`/guide/${guide.slug}/edit`} className="btn btn-outline">
                  <Pencil className="size-3.5" /> Edit
                </Link>
                <button
                  type="button"
                  onClick={() => void remove()}
                  disabled={deleting}
                  className="btn btn-outline text-destructive hover:border-destructive/40"
                >
                  {deleting ? <Loader2 className="size-3.5 animate-spin" /> : <Trash2 className="size-3.5" />}
                  {confirming ? "Confirm delete" : "Delete"}
                </button>
              </div>
            )}
          </div>
        </header>

        <details className="mt-6 overflow-hidden rounded-2xl border border-border bg-card/80 lg:hidden">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 px-4 py-3">
            <span className="mono-label !text-[9px]">On this page</span>
            <span className="flex items-center gap-1.5 text-[11px] text-muted-foreground">
              {guide.sections.length} sections
              <ChevronDown className="size-3.5" />
            </span>
          </summary>
          <div className="border-t border-border p-3">{contents(true)}</div>
        </details>

        <div className="mt-8 grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_230px]">
          {/* The tutor widget reads this element, so "ask about this page"
              works on a guide exactly as it does on a lesson. */}
          <article data-ai-context className="min-w-0">
            {guide.sections.map((section, index) => (
              <section
                key={section.id}
                id={section.id}
                // scroll-mt: a contents click must land below the sticky header,
                // not underneath it (same 96px offset the profile anchors use)
                className={`scroll-mt-24 ${index === 0 ? "" : "mt-12 border-t border-border pt-10"}`}
              >
                <p className="mono-label !text-[10px]">
                  Section {String(index + 1).padStart(2, "0")}
                </p>
                <h2 className="mt-2 text-[clamp(23px,3vw,30px)] font-semibold leading-tight tracking-[-0.02em]">
                  {section.title}
                </h2>
                {section.videoUrl && (
                  <GuideVideo url={section.videoUrl} title={section.title} />
                )}

                <RichContent html={section.body} className={`mt-4 ${PROSE}`} />

                {/* Read → run → answer, the same order a lesson uses. */}
                {section.code && <GuideCodePanel code={section.code} />}
                <GuideQuestions questions={section.questions} />
              </section>
            ))}

            {/* The guide is the page's data-ai-context, so the tutor answers
                from the section being read without the reader pasting it. */}
            <LessonAi topic="guide" />

            <footer className="mt-12 flex flex-wrap items-center justify-between gap-3 border-t border-border pt-5">
              <p className="mono-label">End of guide · {guide.minutes} min</p>
              <Link href="/guide" className="text-[12.5px] text-muted-foreground transition-colors hover:text-foreground">
                Browse more guides
              </Link>
            </footer>
          </article>

          {/* self-stretch is what makes sticky work: with the grid's
              `items-start` the column would be only as tall as its own
              content and the rail would scroll away with the page. */}
          <aside className="hidden self-stretch lg:block">
            <div className="sticky top-24 rounded-2xl border border-border bg-card/70 p-3">
              <p className="mono-label px-2 pb-2 !text-[9px]">Contents</p>
              {contents(false)}
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}
