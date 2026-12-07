"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowRight, Check, Clock, ListChecks, RotateCcw } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { RichContent } from "@/components/rich-content";
import { Empty } from "@/components/ui/primitives";
import { BUILD_RECIPES, categoryLabel, findBuildRecipe } from "@/data/build-recipes";
import { readBuildProgress, resetBuildProgress, saveBuildStep } from "@/lib/build-progress";
import { cn } from "@/lib/utils";

export default function BuildRecipePage() {
  const { slug } = useParams<{ slug: string }>();
  const recipe = findBuildRecipe(slug);
  const [done, setDone] = useState<Record<string, boolean>>({});

  useEffect(() => {
    setDone(readBuildProgress(slug));
  }, [slug]);

  if (!recipe) {
    return (
      <div className="app-shell">
        <SiteHeader />
        <main className="page-wrap py-24">
          <Empty
            title="No such recipe."
            body="It may have been renamed, or the link is out of date."
            action={
              <Link href="/build" className="btn btn-outline">
                <ArrowLeft className="size-4" /> All recipes
              </Link>
            }
          />
        </main>
      </div>
    );
  }

  const completed = recipe.steps.filter((step) => done[step.id]).length;
  const percent = Math.round((completed / recipe.steps.length) * 100);
  const index = BUILD_RECIPES.findIndex((entry) => entry.slug === recipe.slug);
  const next = BUILD_RECIPES[index + 1] ?? null;
  const previous = BUILD_RECIPES[index - 1] ?? null;

  const toggle = (stepId: string) => {
    setDone(saveBuildStep(recipe.slug, stepId, !done[stepId]));
  };

  return (
    <div className="app-shell">
      <SiteHeader />
      <main className="page-wrap pb-24 pt-6 sm:pt-8">
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-[12.5px] text-muted-foreground">
          <Link href="/build" className="inline-flex items-center gap-1 hover:text-foreground">
            <ArrowLeft className="size-3.5" /> Build
          </Link>
          <span aria-hidden>/</span>
          <span className="truncate text-foreground">{recipe.title}</span>
        </nav>

        <header className="mt-6 border-b border-border pb-8">
          <p className="mono-label">
            {categoryLabel(recipe.category)} · {recipe.steps.length} steps · {recipe.minutes} min
          </p>
          <h1 className="display mt-3 text-[clamp(40px,7vw,76px)]">{recipe.title}</h1>
          <p className="mt-4 max-w-[68ch] text-[15px] leading-relaxed text-muted-foreground sm:text-base">
            {recipe.summary}
          </p>
          <div className="mt-4 flex flex-wrap gap-1.5">
            {recipe.stack.map((tag) => (
              <span
                key={tag}
                className="rounded-full border border-border bg-muted/60 px-2.5 py-1 text-[11.5px] font-medium text-muted-foreground"
              >
                {tag}
              </span>
            ))}
          </div>
        </header>

        <div className="mt-8 grid gap-10 lg:grid-cols-[minmax(0,1fr)_260px] lg:gap-14">
          <div className="min-w-0">
            {recipe.steps.map((step, i) => {
              const isDone = Boolean(done[step.id]);
              return (
                <section key={step.id} id={step.id} className="scroll-mt-28 border-b border-border py-8 first:pt-0">
                  <div className="flex flex-wrap items-start justify-between gap-3">
                    <div className="min-w-0">
                      <p className="mono-label !text-[10px]">
                        Step {String(i + 1).padStart(2, "0")}
                      </p>
                      <h2 className="mt-1.5 text-[24px] font-semibold tracking-[-0.02em]">
                        {step.title}
                      </h2>
                    </div>
                    <button
                      type="button"
                      onClick={() => toggle(step.id)}
                      aria-pressed={isDone}
                      className={cn(
                        "inline-flex shrink-0 items-center gap-1.5 rounded-full border px-3 py-1.5 text-[12.5px] font-medium transition-colors",
                        isDone
                          ? "border-transparent bg-primary/12 text-primary"
                          : "border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground"
                      )}
                    >
                      <Check className={cn("size-3.5", !isDone && "opacity-40")} />
                      {isDone ? "Done" : "Mark done"}
                    </button>
                  </div>

                  <RichContent html={step.md} className="medium-article mt-4" />
                </section>
              );
            })}

            <footer className="flex flex-wrap items-center justify-between gap-4 pt-8">
              {previous ? (
                <Link href={`/build/${previous.slug}`} className="btn btn-outline">
                  <ArrowLeft className="size-4" /> {previous.title}
                </Link>
              ) : (
                <span />
              )}
              {next ? (
                <Link href={`/build/${next.slug}`} className="btn btn-ink">
                  Next: {next.title} <ArrowRight className="size-4" />
                </Link>
              ) : (
                <Link href="/build" className="btn btn-ink">
                  All recipes <ArrowRight className="size-4" />
                </Link>
              )}
            </footer>
          </div>

          <aside className="lg:sticky lg:top-24 lg:self-start">
            <div className="rounded-2xl border border-border bg-card p-5">
              <div className="flex items-center justify-between">
                <p className="mono-label !text-[10px]">Your progress</p>
                <span className="text-[12px] font-semibold tabular-nums">
                  {completed}/{recipe.steps.length}
                </span>
              </div>
              <div
                className="mt-3 h-1.5 overflow-hidden rounded-full bg-muted"
                role="progressbar"
                aria-valuenow={percent}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-label="Recipe progress"
              >
                <div
                  className="h-full rounded-full bg-primary transition-[width] duration-300"
                  style={{ width: `${percent}%` }}
                />
              </div>

              <ol className="mt-4 space-y-1">
                {recipe.steps.map((step, i) => (
                  <li key={step.id}>
                    <a
                      href={`#${step.id}`}
                      className={cn(
                        "flex items-start gap-2 rounded-lg px-2 py-1.5 text-[12.5px] leading-snug transition-colors hover:bg-muted",
                        done[step.id] ? "text-muted-foreground" : "text-foreground"
                      )}
                    >
                      <span className="w-4 shrink-0 pt-px text-[10px] tabular-nums text-muted-foreground">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span className={cn("min-w-0", done[step.id] && "line-through decoration-border")}>
                        {step.title}
                      </span>
                      {done[step.id] && <Check className="ml-auto size-3.5 shrink-0 text-primary" />}
                    </a>
                  </li>
                ))}
              </ol>

              <div className="mt-4 flex items-center justify-between border-t border-border pt-4 text-[11.5px] text-muted-foreground">
                <span className="inline-flex items-center gap-1.5">
                  <Clock className="size-3.5" />
                  {recipe.minutes} min
                </span>
                {completed > 0 && (
                  <button
                    type="button"
                    onClick={() => setDone(resetBuildProgress(recipe.slug))}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border px-2.5 py-1 transition-colors hover:border-foreground/30 hover:text-foreground"
                  >
                    <RotateCcw className="size-3" /> Reset
                  </button>
                )}
              </div>
            </div>

            <p className="mt-3 flex items-start gap-1.5 px-1 text-[11.5px] leading-relaxed text-muted-foreground">
              <ListChecks className="mt-0.5 size-3.5 shrink-0" />
              Ticks are stored in this browser only — no account needed.
            </p>
          </aside>
        </div>
      </main>
    </div>
  );
}
