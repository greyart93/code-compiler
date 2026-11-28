"use client";

import { useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { ArrowLeft } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { GuideEditor, type GuideDraft } from "@/components/guide-editor";

export default function NewGuidePage() {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async (draft: GuideDraft) => {
    setError(null);
    setBusy(true);
    try {
      const res = await fetch("/api/guides", {
        method: "POST",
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

  return (
    <div className="app-shell">
      <SiteHeader />
      <main className="page-wrap pb-24 pt-6 sm:pt-8">
        <header className="reveal flex flex-wrap items-end justify-between gap-6 border-b border-border pb-7">
          <div className="min-w-0">
            <p className="mono-label">New guide · free to publish</p>
            <h1 className="display mt-3 text-[clamp(36px,6vw,70px)]">Teach one topic properly.</h1>
            <p className="mt-4 max-w-[64ch] text-[14.5px] leading-relaxed text-muted-foreground sm:text-[15px]">
              Break it into sections a reader can finish in one sitting. One idea per section, a real
              example, and the mistake you made first.
            </p>
          </div>
          <Link href="/guide" className="btn btn-outline">
            <ArrowLeft className="size-4" /> All guides
          </Link>
        </header>

        <div className="reveal reveal-1 mx-auto mt-8 w-full max-w-[880px]">
          <GuideEditor
            initial={{ title: "", topic: "", summary: "", courseSlug: "", sections: [] }}
            submitLabel={busy ? "Saving…" : "Publish guide"}
            busy={busy}
            error={error}
            onSubmit={save}
            onCancel={() => router.push("/guide")}
          />
        </div>
      </main>
    </div>
  );
}
