"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { ArrowLeft, ArrowUpRight, Award, Check, Copy, Loader2 } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { COURSES } from "@/data/courses";
import { toast } from "@/components/ui/toaster";
import { cn } from "@/lib/utils";

type Certificate = {
  serial: string;
  courseSlug: string;
  issuedAt: string;
  learner: { username: string; name: string | null; image: string | null };
};

function longDate(value: string) {
  return new Date(value).toLocaleDateString("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
  });
}

export default function CertificatePage() {
  const { serial } = useParams<{ serial: string }>();
  const [certificate, setCertificate] = useState<Certificate | null>(null);
  const [state, setState] = useState<"loading" | "ready" | "missing">("loading");

  useEffect(() => {
    let live = true;
    fetch(`/api/certificates/${encodeURIComponent(serial)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((data: { certificate: Certificate } | null) => {
        if (!live) return;
        if (!data?.certificate) {
          setState("missing");
          return;
        }
        setCertificate(data.certificate);
        setState("ready");
      })
      .catch(() => live && setState("missing"));
    return () => {
      live = false;
    };
  }, [serial]);

  async function copyLink() {
    try {
      await navigator.clipboard.writeText(window.location.href);
      toast("Certificate link copied");
    } catch {
      toast("Could not copy the link");
    }
  }

  const course = certificate ? COURSES.find((c) => c.slug === certificate.courseSlug) : null;
  const learnerName = certificate?.learner.name || certificate?.learner.username || "";

  return (
    <div className="min-h-dvh bg-background">
      {/* Printing should give you the certificate, not the app around it. */}
      <style>{`@media print { header, .no-print { display: none !important } body { background: #fff } }`}</style>
      <SiteHeader />

      <main className="mx-auto w-full max-w-4xl px-4 pb-24 pt-10">
        <div className="no-print flex flex-wrap items-center justify-between gap-3">
          <Link
            href={certificate ? `/u/${certificate.learner.username}` : "/learn"}
            className="inline-flex items-center gap-1.5 text-[12.5px] text-muted-foreground transition-colors hover:text-foreground"
          >
            <ArrowLeft className="size-3.5" />
            {certificate ? `Back to ${certificate.learner.username}` : "Back"}
          </Link>
          {state === "ready" && (
            <div className="flex flex-wrap items-center gap-2">
              <button type="button" onClick={copyLink} className="btn btn-outline h-9 px-3.5 text-[12.5px]">
                <Copy className="size-3.5" /> Copy link
              </button>
              <button
                type="button"
                onClick={() => window.print()}
                className="btn btn-secondary h-9 px-3.5 text-[12.5px]"
              >
                <Award className="size-3.5" /> Print / save PDF
              </button>
            </div>
          )}
        </div>

        {state === "loading" && (
          <div className="mt-16 flex items-center gap-2 text-[13px] text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Checking the certificate…
          </div>
        )}

        {state === "missing" && (
          <div className="mt-16 rounded-2xl border border-dashed border-border p-10 text-center">
            <Award className="mx-auto size-8 text-muted-foreground" />
            <p className="mt-4 text-lg font-semibold">No certificate with that code</p>
            <p className="mx-auto mt-2 max-w-md text-[13px] text-muted-foreground">
              Certificate codes look like <span className="font-mono">CV-1A2B-3C4D</span>. Check the link, or
              finish a course to earn one.
            </p>
            <Link href="/learn" className="btn btn-outline mt-5 h-9 px-4 text-[12.5px]">
              Browse courses
            </Link>
          </div>
        )}

        {state === "ready" && certificate && (
          <>
            <article className="relative mt-6 overflow-hidden rounded-3xl border border-border bg-card p-3 shadow-[0_24px_70px_rgba(10,10,11,0.08)]">
              <div className="rounded-[20px] border border-border/70 px-6 py-10 text-center sm:px-14 sm:py-14">
                <div className="flex items-center justify-center gap-2">
                  <span className="grid size-8 place-items-center rounded-lg bg-[var(--ink)] text-[11px] font-bold text-[var(--paper)]">
                    CV
                  </span>
                  <span className="text-[13px] font-semibold tracking-[0.18em] uppercase">CodeVit</span>
                </div>

                <p className="mono-label mt-8 !text-[10px] tracking-[0.28em]">Certificate of completion</p>

                <h1 className="mt-5 text-3xl leading-tight font-semibold tracking-tight sm:text-[42px]">
                  {learnerName}
                </h1>

                <p className="mx-auto mt-5 max-w-md text-[13px] text-muted-foreground">
                  completed every lesson in
                </p>

                <p className="mt-2 text-xl font-semibold tracking-tight sm:text-2xl">
                  {course?.title ?? certificate.courseSlug}
                </p>

                <div className="mt-10 flex flex-wrap items-end justify-between gap-6 border-t border-border pt-6 text-left">
                  <div>
                    <p className="mono-label !text-[9px]">Issued</p>
                    <p className="mt-1 text-[13px] font-medium">{longDate(certificate.issuedAt)}</p>
                  </div>
                  <div>
                    <p className="mono-label !text-[9px]">Learner</p>
                    <Link
                      href={`/u/${certificate.learner.username}`}
                      className="mt-1 inline-flex items-center gap-1 text-[13px] font-medium hover:underline"
                    >
                      @{certificate.learner.username}
                      <ArrowUpRight className="size-3" />
                    </Link>
                  </div>
                  <div className="text-right">
                    <p className="mono-label !text-[9px]">Certificate code</p>
                    <p className="mt-1 font-mono text-[13px] font-medium tracking-tight">
                      {certificate.serial}
                    </p>
                  </div>
                </div>
              </div>
            </article>

            <div className="no-print mt-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border px-5 py-4">
              <p className="inline-flex items-center gap-2 text-[12.5px] text-muted-foreground">
                <Check className="size-4 text-emerald-500" />
                Verified by CodeVit — this code resolves to this learner and course.
              </p>
              <Link
                href={`/learn/${certificate.courseSlug}`}
                className={cn("btn btn-outline h-8 px-3 text-[12px]")}
              >
                Open the course <ArrowUpRight className="size-3" />
              </Link>
            </div>
          </>
        )}
      </main>
    </div>
  );
}
