"use client";

import { useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Clock, ListChecks } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { PageHead, SectionHead, Tag } from "@/components/ui/primitives";
import {
  BUILD_CATEGORIES,
  BUILD_RECIPES,
  categoryLabel,
  type BuildCategoryId,
} from "@/data/build-recipes";
import { cn } from "@/lib/utils";

export default function BuildIndex() {
  const [category, setCategory] = useState<BuildCategoryId | "all">("all");

  const grouped = useMemo(
    () =>
      BUILD_CATEGORIES.map((entry) => ({
        ...entry,
        recipes: BUILD_RECIPES.filter(
          (recipe) =>
            recipe.category === entry.id && (category === "all" || recipe.category === category)
        ),
      })).filter((group) => group.recipes.length > 0),
    [category]
  );

  const shown = grouped.reduce((sum, group) => sum + group.recipes.length, 0);

  return (
    <div className="app-shell">
      <SiteHeader />
      <main className="page-wrap pb-20 pt-6 sm:pt-8">
        <PageHead
          eyebrow={`Build lab · ${BUILD_RECIPES.length} recipes · follow along`}
          title="Build it, don't just read it."
          description="Short, ordered recipes for the things you are expected to know how to make, grouped from HTML and CSS basics to whole apps: centering, navbars, heroes, cards, grids, forms, footers, then layout, UI components, JavaScript interactions, inputs and real projects. Each one starts from nothing and ends with a working thing and a check you can run."
        />

        <div className="flex flex-wrap items-center gap-2 border-b border-border py-5">
          <button
            type="button"
            onClick={() => setCategory("all")}
            aria-pressed={category === "all"}
            className={cn(
              "rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors",
              category === "all"
                ? "border-transparent bg-[var(--ink)] text-[var(--paper)]"
                : "border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground"
            )}
          >
            All
          </button>
          {BUILD_CATEGORIES.map((entry) => (
            <button
              key={entry.id}
              type="button"
              onClick={() => setCategory(entry.id)}
              aria-pressed={category === entry.id}
              className={cn(
                "rounded-full border px-3.5 py-1.5 text-[13px] font-medium transition-colors",
                category === entry.id
                  ? "border-transparent bg-[var(--ink)] text-[var(--paper)]"
                  : "border-border text-muted-foreground hover:border-foreground/30 hover:text-foreground"
              )}
            >
              {entry.label}
              <span className="ml-1.5 text-[11px] opacity-60">
                {BUILD_RECIPES.filter((recipe) => recipe.category === entry.id).length}
              </span>
            </button>
          ))}
          <span className="mono-label ml-auto !text-[10px]">
            {shown} {shown === 1 ? "recipe" : "recipes"}
          </span>
        </div>

        {grouped.length === 0 && (
          <p className="py-16 text-center text-sm text-muted-foreground">
            Nothing in this group yet.
          </p>
        )}

        {grouped.map((group, groupIndex) => (
          <section key={group.id} className="pt-10">
            <SectionHead
              index={String(groupIndex + 1).padStart(2, "0")}
              title={group.label}
              count={`${group.recipes.length} ${group.recipes.length === 1 ? "recipe" : "recipes"}`}
            />
            <p className="mt-3 text-[13px] text-muted-foreground">{group.blurb}</p>
            <div className="mt-5 grid gap-4 md:grid-cols-2 xl:grid-cols-3">
              {group.recipes.map((recipe) => (
                <Link
                  key={recipe.slug}
                  href={`/build/${recipe.slug}`}
                  className="group flex flex-col rounded-2xl border border-border bg-card p-5 transition-colors hover:border-foreground/30"
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="mono-label !text-[10px]">
                      {categoryLabel(recipe.category)}
                    </span>
                    <ArrowRight className="size-4 text-muted-foreground transition-transform duration-300 group-hover:translate-x-0.5" />
                  </div>
                  <h3 className="mt-3 text-[22px] font-semibold leading-tight tracking-[-0.02em]">
                    {recipe.title}
                  </h3>
                  <p className="mt-2 flex-1 text-[13.5px] leading-relaxed text-muted-foreground">
                    {recipe.summary}
                  </p>
                  <div className="mt-4 flex flex-wrap items-center gap-2 border-t border-border pt-3 text-[12px] text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5">
                      <ListChecks className="size-3.5" />
                      {recipe.steps.length} steps
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="size-3.5" />
                      {recipe.minutes} min
                    </span>
                    <span className="ml-auto flex flex-wrap gap-1.5">
                      {recipe.stack.map((tag) => (
                        <Tag key={tag}>{tag}</Tag>
                      ))}
                    </span>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        ))}

        <p className="mt-14 rounded-2xl border border-dashed border-border p-5 text-[13px] leading-relaxed text-muted-foreground">
          Most recipes are self-contained: no starter repo, no build step, nothing beyond a browser.
          A few install a package — qrcode for the QR code generator, marked and dompurify for the
          markdown preview — and name it in the card&apos;s stack tags. The code is shown in full,
          and every section ends with a check — the point where you stop reading and confirm it
          actually works.
        </p>
      </main>
    </div>
  );
}
