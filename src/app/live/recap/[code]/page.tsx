"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { Check, Copy, Loader2, Radio } from "lucide-react";
import { SiteHeader } from "@/components/site-header";
import { toast } from "@/components/ui/toaster";
import { BoardPreview, isBoardElement, type BoardElement } from "@/components/live-collab";

type Recap = {
  phase?: string;
  questions?: { kind: string; q: string; minutes?: number }[];
  code?: string;
  lang?: string;
  board?: unknown;
  chat?: { sender: string; text: string; mine?: boolean; at?: number }[];
  rubric?: Record<string, number>;
  notes?: string;
  durationSec?: number;
};

const RUBRIC = ["Communication", "Problem solving", "Code quality", "Role fit"];

function clock(totalSeconds: number) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${m}m ${String(s).padStart(2, "0")}s`;
}

/**
 * The interview record a host keeps after closing a room: the shared code, the
 * final board, the chat thread and the rubric. Candidates can open the same
 * page, minus the host's private notes.
 */
export default function RecapPage() {
  const params = useParams<{ code: string }>();
  const code = (params?.code ?? "").toString().toUpperCase();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [recap, setRecap] = useState<Recap | null>(null);
  const [room, setRoom] = useState<{
    code: string;
    phase: string;
    interviewer?: { name: string | null; username: string } | null;
    candidate?: { name: string | null; username: string } | null;
  } | null>(null);
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!code) return;
    let alive = true;
    setLoading(true);
    fetch(`/api/live/recap?code=${code}`)
      .then(async (res) => {
        if (!alive) return;
        if (res.status === 401) {
          setError("Sign in to read this recap.");
          return;
        }
        if (res.status === 403) {
          setError("This recap belongs to a room you were not part of.");
          return;
        }
        if (!res.ok) {
          setError("That room no longer exists.");
          return;
        }
        const body = await res.json();
        setRecap(body.recap ?? null);
        setRoom(body.room ?? null);
      })
      .catch(() => setError("Could not load the recap."))
      .finally(() => alive && setLoading(false));
    return () => {
      alive = false;
    };
  }, [code]);

  const board: BoardElement[] = Array.isArray(recap?.board)
    ? (recap!.board as unknown[]).filter(isBoardElement)
    : [];

  const host = room?.interviewer?.name ?? room?.interviewer?.username ?? "Interviewer";
  const candidate = room?.candidate?.name ?? room?.candidate?.username ?? "Candidate";
  const duration = typeof recap?.durationSec === "number" ? clock(recap.durationSec) : null;
  const scored = Object.entries(recap?.rubric ?? {}).filter(([, v]) => Number(v) > 0);
  const average =
    scored.length > 0
      ? (scored.reduce((sum, [, v]) => sum + Number(v), 0) / scored.length).toFixed(1)
      : null;

  const asText = () => {
    const lines = [
      `Interview ${code} · ${host} & ${candidate}`,
      duration ? `Duration: ${duration}` : "",
      "",
      "Rubric:",
      ...RUBRIC.filter((label) => recap?.rubric?.[label]).map(
        (label) => `- ${label}: ${recap!.rubric![label]}/5`
      ),
      "",
      "Questions:",
      ...(recap?.questions ?? []).map((q, i) => `${i + 1}. ${q.q}`),
      "",
      "Shared code:",
      recap?.code?.trim() || "(nothing written)",
    ];
    return lines.filter((l) => l !== undefined).join("\n");
  };

  const copy = async () => {
    try {
      await navigator.clipboard.writeText(asText());
      setCopied(true);
      toast("Recap copied as text", { variant: "success" });
      setTimeout(() => setCopied(false), 2000);
    } catch {
      toast("Could not copy", { variant: "error" });
    }
  };

  return (
    <div className="app-shell">
      <SiteHeader />
      <main className="page-wrap pb-20 pt-6 sm:pt-8">
        <header className="reveal border-b border-border pb-7">
          <p className="mono-label">Live · interview recap</p>
          <h1 className="display mt-3 text-[clamp(38px,7vw,76px)] leading-[0.98]">
            What happened in {code || "the room"}.
          </h1>
          <p className="mt-4 max-w-[62ch] text-[15px] leading-relaxed text-muted-foreground">
            The shared code, the final board, the conversation and the rubric — kept after the
            room closes so nobody has to reconstruct it from memory.
          </p>
          <div className="mt-5 flex flex-wrap items-center gap-2">
            <span className="chip">
              <Radio className="size-3 opacity-60" /> {host} &amp; {candidate}
            </span>
            {duration && <span className="chip tabular-nums">{duration}</span>}
            {average && <span className="chip">avg {average}/5</span>}
            <button type="button" onClick={() => void copy()} className="chip chip-active gap-1.5">
              {copied ? <Check className="size-3" /> : <Copy className="size-3" />} Copy as text
            </button>
            <Link href="/live" className="chip">
              Back to hosting
            </Link>
          </div>
        </header>

        {loading && (
          <div className="mt-10 flex items-center gap-2 text-[13px] text-muted-foreground">
            <Loader2 className="size-4 animate-spin" /> Loading the record…
          </div>
        )}

        {error && (
          <div className="mt-10 rounded-2xl border border-border bg-card p-6">
            <p className="text-[15px] font-medium">{error}</p>
            <Link href="/live" className="mt-3 inline-block text-[13px] font-medium text-primary hover:underline">
              Back to the live room builder
            </Link>
          </div>
        )}

        {!loading && !error && !recap && (
          <div className="mt-10 rounded-2xl border border-dashed border-border p-6">
            <p className="text-[15px] font-medium">No recap was written for this room.</p>
            <p className="mt-1 text-[13px] text-muted-foreground">
              A recap is created when the host leaves the room.
            </p>
          </div>
        )}

        {!loading && !error && recap && (
          <div className="mt-8 grid items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
            <section className="grid gap-5">
              <div className="card-surface overflow-hidden">
                <div className="border-b border-border px-5 py-3.5">
                  <p className="mono-label">Final board</p>
                </div>
                {board.length > 0 ? (
                  <BoardPreview elements={board} className="w-full bg-white" />
                ) : (
                  <p className="px-5 py-8 text-center text-[12.5px] text-muted-foreground">
                    Nobody drew on the board.
                  </p>
                )}
              </div>

              <div className="card-surface overflow-hidden">
                <div className="flex items-center justify-between border-b border-border px-5 py-3.5">
                  <p className="mono-label">Shared code</p>
                  <span className="mono-label !text-[8.5px] text-muted-foreground">
                    {recap.lang ?? "plain"}
                  </span>
                </div>
                <pre className="max-h-[420px] overflow-auto bg-slate-950 p-4 font-mono text-[12.5px] leading-relaxed text-slate-200">
                  {recap.code?.trim() || "// nothing written"}
                </pre>
              </div>

              <div className="card-surface overflow-hidden">
                <div className="border-b border-border px-5 py-3.5">
                  <p className="mono-label">Chat</p>
                </div>
                <div className="grid gap-2 p-4">
                  {(recap.chat ?? []).length === 0 && (
                    <p className="text-[12.5px] text-muted-foreground">No messages.</p>
                  )}
                  {(recap.chat ?? []).map((m, i) => (
                    <div key={i} className="rounded-xl border border-border bg-card px-3 py-2">
                      <p className="mono-label !text-[8px]">{m.sender}</p>
                      <p className="mt-0.5 whitespace-pre-wrap text-[12.5px] leading-snug">{m.text}</p>
                    </div>
                  ))}
                </div>
              </div>
            </section>

            <aside className="grid gap-4">
              <div className="card-surface p-4">
                <p className="mono-label">Rubric</p>
                {scored.length === 0 ? (
                  <p className="mt-2 text-[12.5px] text-muted-foreground">No scores were kept.</p>
                ) : (
                  <div className="mt-3 grid gap-2.5">
                    {RUBRIC.filter((label) => recap.rubric?.[label]).map((label) => (
                      <div key={label} className="flex items-center justify-between gap-2">
                        <span className="text-[12.5px]">{label}</span>
                        <span className="text-[13px] text-primary">
                          {"★".repeat(recap.rubric![label])}
                          <span className="text-border">
                            {"★".repeat(5 - recap.rubric![label])}
                          </span>
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {recap.notes ? (
                <div className="card-surface p-4">
                  <p className="mono-label">Your private notes</p>
                  <p className="mt-2 whitespace-pre-wrap text-[12.5px] leading-relaxed text-muted-foreground">
                    {recap.notes}
                  </p>
                </div>
              ) : null}

              <div className="card-surface p-4">
                <p className="mono-label">The script</p>
                <ol className="mt-2 grid gap-2">
                  {(recap.questions ?? []).map((q, i) => (
                    <li key={i} className="flex gap-2 text-[12.5px] leading-snug">
                      <span className="mono-label shrink-0 !text-[8.5px]">
                        {String(i + 1).padStart(2, "0")}
                      </span>
                      <span className="min-w-0">
                        {q.q}
                        {q.minutes ? (
                          <span className="ml-1 text-muted-foreground">· {q.minutes}m</span>
                        ) : null}
                      </span>
                    </li>
                  ))}
                </ol>
              </div>
            </aside>
          </div>
        )}
      </main>
    </div>
  );
}
