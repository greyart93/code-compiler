"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowRight, ScrollText } from "lucide-react";
import { Button } from "@/components/ui/button";
import { SiteHeader } from "@/components/site-header";

/** "41m 03s" — the same shape the recap page uses */
function clock(totalSeconds: number): string {
  const m = Math.floor(totalSeconds / 60);
  const s = Math.max(0, Math.round(totalSeconds % 60));
  return `${m}m ${String(s).padStart(2, "0")}s`;
}

function endedLabel(savedAt: unknown, durationSec: unknown): string | null {
  const when = typeof savedAt === "string" || typeof savedAt === "number" ? new Date(savedAt) : null;
  const valid = when && !Number.isNaN(when.getTime());
  const duration = typeof durationSec === "number" && durationSec > 0 ? clock(durationSec) : null;
  if (!valid && !duration) return null;
  const parts: string[] = [];
  if (valid) {
    parts.push(
      `Ended ${when!.toLocaleDateString(undefined, { day: "numeric", month: "short" })}, ${when!.toLocaleTimeString(
        undefined,
        { hour: "numeric", minute: "2-digit" }
      )}`
    );
  }
  if (duration) parts.push(`lasted ${duration}`);
  return parts.join(" · ");
}

/**
 * The room's final state for the candidate.
 *
 * A finished interview keeps its board, chat and code — but none of that is
 * useful inside a live room with nobody in it. This points at the recap, which
 * is the readable record, instead of showing the workspace with dead controls.
 */
export function LiveEnded({
  code,
  note,
  backHref = "/",
  backLabel = "Back to CodeVit",
  onBack,
}: {
  code: string;
  note?: string;
  /** where the secondary button goes — the host restarts from the builder */
  backHref?: string;
  backLabel?: string;
  /**
   * Used instead of `backHref` when the destination is the page rendering this
   * card: a same-route Link keeps the mounted component and its ended state.
   */
  onBack?: () => void;
}) {
  // the recap row carries the end time and the interview's duration; the card
  // stays useful without them if that read fails (not a member, offline)
  const [meta, setMeta] = useState<string | null>(null);
  useEffect(() => {
    let alive = true;
    fetch(`/api/live/recap?code=${encodeURIComponent(code)}`)
      .then((res) => (res.ok ? res.json() : null))
      .then((body) => {
        if (!alive || !body) return;
        const label = endedLabel(body.savedAt ?? body.room?.updatedAt, body.recap?.durationSec);
        if (label) setMeta(label);
      })
      .catch(() => {
        /* the card is complete without the timestamp */
      });
    return () => {
      alive = false;
    };
  }, [code]);

  return (
    <div className="app-shell">
      <SiteHeader />
      <main className="page-wrap py-20">
        <div className="mx-auto max-w-lg rounded-3xl border border-border bg-card p-10 text-center">
          <p className="mono-label">Room {code} · closed</p>
          <h1 className="display mt-4 text-[clamp(32px,6vw,46px)] leading-[1.02]">
            This interview
            <br />
            has ended.
          </h1>
          <p className="mt-4 text-[14px] leading-relaxed text-muted-foreground">
            {note ??
              "The interviewer closed the room. The shared code, the final board, the conversation and the rubric are saved in the recap — the room itself is not live any more."}
          </p>
          {meta && (
            <p className="mt-3 font-mono text-[11.5px] text-muted-foreground">
              {meta}
            </p>
          )}
          <div className="mt-7 flex flex-wrap items-center justify-center gap-2.5">
            <Button asChild className="h-11 gap-2 px-5">
              <Link href={`/live/recap/${code}`}>
                <ScrollText className="size-4" />
                Open the recap
              </Link>
            </Button>
            <Button variant="outline" onClick={onBack} asChild={!onBack} className="h-11 gap-2 px-5">
              {onBack ? (
                <span>
                  {backLabel}
                  <ArrowRight className="size-4" />
                </span>
              ) : (
                <Link href={backHref}>
                  {backLabel}
                  <ArrowRight className="size-4" />
                </Link>
              )}
            </Button>
          </div>
          <p className="mt-6 text-[11.5px] text-muted-foreground">
            Every ended interview keeps its final board, chat and rubric in the recap.
          </p>
        </div>
      </main>
    </div>
  );
}
