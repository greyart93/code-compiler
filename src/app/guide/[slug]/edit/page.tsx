"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Loader2 } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { GuideEditor, type GuideDraft } from "@/components/guide-editor";
import { useMe } from "@/lib/use-me";
import type { GuideDetail } from "@/lib/guide-types";

export default function EditGuidePage() {
  const { slug } = useParams<{ slug: string }>();
  const router = useRouter();
  const { me, loaded } = useMe();
  const [guide, setGuide] = useState<GuideDetail | null>(null);
  const [missing, setMissing] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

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

  const save = async (draft: GuideDraft) => {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch(`/api/guides/${slug}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(draft),
      });
      const data = await res.json().catch(() => null);
      if (res.status === 401) {
        router.push("/login");
        return;
      }
      if (!res.ok) {
        setError(data?.error ?? "The guide could not be saved");
        return;
      }
      router.push(`/guide/${data.guide.slug}`);
    } catch {
      setError("The request failed — check your connection and try again.");
    } finally {
      setBusy(false);
    }
  };

  if (missing) {
    return (
      <div className="app-shell">
        <SiteHeader />
        <main className="page-wrap py-24">
          <div className="mx-auto max-w-lg rounded-3xl border border-border bg-card p-10 text-center">
            <p className="mono-label">404 · guide</p>
            <h1 className="display mt-4 text-[38px]">Nothing to edit here.</h1>
            <Link href="/guide" className="btn btn-ink mt-6">
              <ArrowLeft className="size-4" /> All guides
            </Link>
          </div>
        </main>
      </div>
    );
  }

  if (!guide || !loaded) {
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
  if (guide.builtIn || !isAuthor) {
    return (
      <div className="app-shell">
        <SiteHeader />
        <main className="page-wrap py-24">
          <div className="mx-auto max-w-lg rounded-3xl border border-border bg-card p-10 text-center">
            <p className="mono-label">Read only</p>
            <h1 className="display mt-4 text-[36px]">
              {guide.builtIn ? "Shipped with CodeVit." : "This guide is someone else's."}
            </h1>
            <p className="mt-3 text-sm leading-relaxed text-muted-foreground">
              {guide.builtIn
                ? "Built-in guides are curated in the app itself, so they cannot be edited from here. Write your own version if you want to take it further."
                : "Only the author can edit a guide. You can still read it, and you can write your own."}
            </p>
            <div className="mt-6 flex flex-wrap justify-center gap-2">
              <Link href={`/guide/${guide.slug}`} className="btn btn-ink">
                Read the guide
              </Link>
              <Link href="/guide/new" className="btn btn-outline">
                Write your own
              </Link>
            </div>
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="app-shell">
      <SiteHeader />
      <main className="page-wrap pb-24 pt-6 sm:pt-8">
        <header className="reveal flex flex-wrap items-end justify-between gap-6 border-b border-border pb-7">
          <div className="min-w-0">
            <p className="mono-label">Edit guide</p>
            <h1 className="display mt-3 text-[clamp(32px,5vw,58px)]">{guide.title}</h1>
            <p className="mt-3 text-[13.5px] text-muted-foreground">
              {guide.sectionCount} sections · saved changes replace the whole guide.
            </p>
          </div>
          <Link href={`/guide/${guide.slug}`} className="btn btn-outline">
            <ArrowLeft className="size-4" /> Back to the guide
          </Link>
        </header>

        <div className="reveal reveal-1 mx-auto mt-8 w-full max-w-[880px]">
          <GuideEditor
            initial={{
              title: guide.title,
              topic: guide.topic,
              summary: guide.summary ?? "",
              courseSlug: guide.courseSlug ?? "",
              sections: guide.sections.map((section) => ({
                title: section.title,
                body: section.body,
                code: section.code ?? null,
                videoUrl: section.videoUrl ?? null,
                questions: section.questions ?? [],
              })),
            }}
            submitLabel={busy ? "Saving…" : "Save changes"}
            busy={busy}
            error={error}
            onSubmit={save}
            onCancel={() => router.push(`/guide/${guide.slug}`)}
          />
        </div>
      </main>
    </div>
  );
}
