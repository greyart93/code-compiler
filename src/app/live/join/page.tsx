"use client";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { ArrowRight, Check, ClipboardPaste, Loader2, MonitorPlay, Radio } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { SiteHeader } from "@/components/site-header";
import { toast } from "@/components/ui/toaster";
import { useLiveRoom, type StoredChat } from "@/lib/use-live-room";
import { isTextSplice, type TextSplice } from "@/lib/text-op";
import { useLiveAV } from "@/lib/use-live-av";
import { LiveWorkspace, type RoomChat } from "@/components/live-workspace";
import { LiveEnded } from "@/components/live-ended";
import {
  applyBoardOp,
  boardOpFromSignal,
  isBoardElement,
  type BoardElement,
} from "@/components/live-collab";

/** pull a room code out of a pasted join link, or accept the code itself */
function extractCode(raw: string): string {
  const text = raw.trim();
  const fromLink = /[?&]code=([a-z0-9]{4,8})/i.exec(text)?.[1];
  const candidate = (fromLink ?? text).toUpperCase().replace(/[^A-Z0-9]/g, "");
  return candidate.slice(0, 6);
}

/** a room you deliberately left needs an explicit rejoin, even via forward/back */
function markLeft(code: string, left: boolean) {
  try {
    if (left) sessionStorage.setItem(`codevit:live-left:${code}`, "1");
    else sessionStorage.removeItem(`codevit:live-left:${code}`);
  } catch {
    // storage unavailable — the in-memory flow still applies
  }
}

function JoinInner() {
  const search = useSearchParams();
  const [boot] = useState(() => {
    const fromQuery = extractCode(search.get("code") ?? "");
    let left = false;
    try {
      left = !!fromQuery && sessionStorage.getItem(`codevit:live-left:${fromQuery}`) === "1";
    } catch {
      // ignore
    }
    return { fromQuery, left };
  });
  const [codeInput, setCodeInput] = useState(boot.fromQuery);
  const [code, setCode] = useState<string | null>(boot.left ? null : boot.fromQuery || null);
  const [leftCode, setLeftCode] = useState<string | null>(boot.left ? boot.fromQuery : null);
  const [authed, setAuthed] = useState<boolean | null>(null);
  const [strokes, setStrokes] = useState<BoardElement[]>([]);
  const [boardReady, setBoardReady] = useState(false);
  const [chat, setChat] = useState<RoomChat[]>([]);
  const [remoteRun, setRemoteRun] = useState<{ text: string; ok: boolean; name: string } | null>(null);
  const [remoteCode, setRemoteCode] = useState<{ text?: string; splice?: TextSplice; at: number } | null>(null);
  const [codeOpenSignal, setCodeOpenSignal] = useState(0);
  const [chatReady, setChatReady] = useState(false);
  const [joinError, setJoinError] = useState<string | null>(null);
  /** set by the host's `end` signal, before the room row itself reads done */
  const [endedBySignal, setEndedBySignal] = useState(false);
  const [checking, setChecking] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => setAuthed(!!d.user));
  }, []);

  /** id of the signed-in candidate, readable inside the stable signal handler */
  const myResolvedRef = useRef<string | null>(null);
  /** announce once per room, not once per room-state update */
  const helloSentRef = useRef<string | null>(null);

  const onSignal = useCallback((s: any) => {
    if (typeof avSignalRef.current === "function") avSignalRef.current(s);
    if (s.type.startsWith("av-")) return; // routed to the A/V panel
    if (s.type === "stroke" || s.type === "board" || s.type === "clear") {
      const op = boardOpFromSignal(s.type, s.payload);
      if (op) setStrokes((prev) => applyBoardOp(prev, op));
    } else if (s.type === "chat") {
      setChat((prev) => [
        ...prev,
        {
          sender: String(s.payload.name ?? "Interviewer"),
          text: String(s.payload.text ?? ""),
          mine: !!myResolvedRef.current && s.sender === myResolvedRef.current,
          // match the sender's timestamp so the saved chat can dedupe by identity
          at: typeof s.payload.at === "number" ? s.payload.at : Date.now(),
          fromId: s.sender,
        },
      ]);
    } else if (s.type === "open-code") {
      setCodeOpenSignal((n) => n + 1);
      toast("The interviewer opened the coding screen", { variant: "success" });
    } else if (s.type === "close-code") {
      // the workspace tab state is local to the shell, so no-op here
    } else if (s.type === "show-board") {
      // the workspace tab state is local to the shell, so no-op here
    } else if (s.type === "run") {
      setRemoteRun({
        text: String(s.payload.text ?? ""),
        ok: Boolean(s.payload.ok),
        name: String(s.payload.name ?? "The other side"),
      });
    } else if (s.type === "code-op") {
      const splice = s.payload?.splice;
      setRemoteCode(
        isTextSplice(splice)
          ? { splice, at: Date.now() }
          : { text: String(s.payload?.text ?? ""), at: Date.now() }
      );
    } else if (s.type === "code") {
      // a tab still on the whole-buffer transport
      setRemoteCode({ text: String(s.payload.text ?? ""), at: Date.now() });
    } else if (s.type === "end") {
      // the interviewer closed the interview on purpose: the room is done and
      // the record is in the recap, so the live UI has nothing left to do
      setEndedBySignal(true);
      toast("The interviewer ended the interview", { variant: "default" });
    }
  }, []);

  const {
    room,
    error,
    presence,
    send,
    pushCode,
    pushLang,
    initialBoard,
    initialChat,
    boardError,
    saveBoard,
    saveChat,
    resyncBoard,
  } = useLiveRoom(code, onSignal);

  // a rejoin should show the board exactly as it was left
  useEffect(() => {
    if (!Array.isArray(initialBoard)) return;
    const saved = initialBoard.filter(isBoardElement);
    setStrokes((prev) => (prev.length > 0 ? prev : saved));
    setBoardReady(true);
  }, [initialBoard]);

  // a rejoin keeps the conversation, not just the board
  useEffect(() => {
    if (!Array.isArray(initialChat)) return;
    setChat((prev) =>
      prev.length > 0
        ? prev
        : (initialChat as StoredChat[]).map((m) => ({
            sender: m.name,
            text: m.text,
            at: m.at,
            fromId: m.fromId,
          }))
    );
    setChatReady(true);
  }, [initialChat]);
  /** the interview is over — told live, or the room already read done on join */
  const interviewEnded = endedBySignal || room?.phase === "done";
  const av = useLiveAV(code, send);
  // a closed interview must not leave the camera light on behind the recap card
  const mediaStopped = useRef(false);
  useEffect(() => {
    if (!interviewEnded || mediaStopped.current || !av.active) return;
    mediaStopped.current = true;
    av.stop();
  }, [interviewEnded, av]);
  const avSignalRef = useRef<((s: any) => void) | null>(null);
  useEffect(() => {
    avSignalRef.current = av.onAVSignal;
  }, [av.onAVSignal]);

  const phase = room?.phase ?? "lobby";
  const questions = useMemo(() => room?.questions ?? [], [room?.questions]);
  const current = questions.filter((q) => q.kind === phase)[room?.cursor ?? 0] ?? null;

  // focus the code box as soon as we know the visitor is signed in
  useEffect(() => {
    if (authed && !code) inputRef.current?.focus();
  }, [authed, code]);

  const join = async () => {
    const c = extractCode(codeInput);
    if (c.length < 4) {
      setJoinError("That code is too short — it should be six characters.");
      return;
    }
    setChecking(true);
    setJoinError(null);
    try {
      const res = await fetch(`/api/live?code=${c}`);
      if (!res.ok) {
        setJoinError("No room matches that code. Check it with your interviewer.");
        return;
      }
      markLeft(c, false);
      setLeftCode(null);
      setEndedBySignal(false);
      setCode(c);
    } finally {
      setChecking(false);
    }
  };

  // lazily resolve "me" via /api/live?code= room.candidateId comparison
  const [myResolvedId, setMyResolvedId] = useState<string | null>(null);
  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        myResolvedRef.current = d.user?.id ?? null;
        setMyResolvedId(d.user?.id ?? null);
      });
  }, []);

  useEffect(() => {
    if (!room || !myResolvedId || !code) return;
    // nobody is left to greet in a room that has been closed
    if (room.phase === "done") return;
    // one announcement per room — this is what the host's "joined" toast reads
    if (helloSentRef.current === code) return;
    helloSentRef.current = code;
    send("hello", {});
  }, [room, myResolvedId, code, send]);

  // claim the candidate seat once inside the room
  useEffect(() => {
    if (!room || !myResolvedId) return;
    // a finished interview has no seat left to claim
    if (room.phase === "done") return;
    if (room.candidateId && room.candidateId !== myResolvedId) {
      toast("Someone else is already the candidate in this room", { variant: "error" });
      return;
    }
    if (!room.candidateId && myResolvedId !== room.interviewerId) {
      fetch(`/api/live/party`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code }),
      }).catch(() => {});
    }
  }, [room?.candidateId, myResolvedId, room, code]);

  if (code && authed === true && interviewEnded) {
    return <LiveEnded code={code} />;
  }

  if (code && room && authed === true) {
    return (
      <LiveWorkspace
        side="Candidate"
        code={code}
        room={room}
        strokes={strokes}
        setStrokes={setStrokes}
        boardReady={boardReady}
        saveBoard={saveBoard}
        chat={chat}
        setChat={setChat}
        chatReady={chatReady}
        myId={myResolvedId}
        presence={presence}
        saveChat={saveChat}
        resyncBoard={resyncBoard}
        boardError={boardError}
        send={send}
        pushCode={pushCode}
        pushLang={pushLang}
        remoteRun={remoteRun}
        remoteCode={remoteCode}
        codeOpenSignal={codeOpenSignal}
        onLeave={() => {
          // stay on this page but drop the room: rejoining is a deliberate act.
          // The host owns the recap, so there is nothing to write here.
          if (code) markLeft(code, true);
          helloSentRef.current = null;
          setChat([]);
          setChatReady(false);
          setStrokes([]);
          setBoardReady(false);
          setRemoteRun(null);
          setRemoteCode(null);
          setLeftCode(code ?? boot.fromQuery ?? null);
          setCode(null);
          setCodeInput(code ?? boot.fromQuery ?? "");
        }}
        av={av}
        role="candidate"
        setRole={() => {}}
        currentQuestion={
          current ? { kind: current.kind, q: current.q, minutes: current.minutes } : null
        }
        onAdvance={() => {
          // candidate does not advance the phase; no-op
        }}
        advanceLabel="Next"
        canAdvance={false}
      />
    );
  }

  /* ── signed out ─────────────────────────────────────────────────────── */
  if (authed === false) {
    return (
      <JoinShell>
        <JoinCard
          eyebrow="Room code"
          title="Sign in to join"
          note="A live interview is tied to your account, so the interviewer knows exactly who is in the room."
          footer={
            <p className="text-[11.5px] text-muted-foreground">
              Hosting instead?{" "}
              <Link href="/live" className="font-medium text-primary hover:underline">
                Create a room
              </Link>
            </p>
          }
        >
          <div className="flex flex-wrap gap-2">
            <Button asChild className="h-11 px-5">
              <Link href="/login">Sign in</Link>
            </Button>
            <Button variant="outline" asChild className="h-11 px-5">
              <Link href="/register">Create account</Link>
            </Button>
          </div>
        </JoinCard>
      </JoinShell>
    );
  }

  /* ── came back to a room they deliberately left ─────────────────────── */
  if (leftCode && !code) {
    const roomCode = leftCode;
    return (
      <JoinShell>
        <JoinCard
          eyebrow="Room code"
          code={roomCode}
          title="You left this room"
          note="Rejoining takes one click. The shared code, whiteboard and chat are still in the room — but the call does not resume on its own."
          footer={
            <p className="text-[11.5px] text-muted-foreground">
              Joining a different interview?{" "}
              <button
                type="button"
                onClick={() => {
                  markLeft(roomCode, false);
                  setLeftCode(null);
                  setCodeInput("");
                }}
                className="font-medium text-primary hover:underline"
              >
                Enter another code
              </button>
            </p>
          }
        >
          <div className="flex flex-wrap items-center gap-2.5">
            <Button
              className="h-11 gap-2 px-5"
              disabled={checking}
              onClick={async () => {
                setChecking(true);
                setJoinError(null);
                try {
                  const res = await fetch(`/api/live?code=${roomCode}`);
                  if (!res.ok) {
                    markLeft(roomCode, false);
                    setLeftCode(null);
                    setJoinError("That room has closed. Ask your interviewer for a new code.");
                    return;
                  }
                  markLeft(roomCode, false);
                  setLeftCode(null);
                  setCode(roomCode);
                } finally {
                  setChecking(false);
                }
              }}
            >
              {checking ? <Loader2 className="size-4 animate-spin" /> : <Radio className="size-4" />}
              Rejoin room {roomCode}
            </Button>
            <span className="mono-label !text-[8px] text-muted-foreground">
              camera and mic are off until you turn them on
            </span>
          </div>
        </JoinCard>
      </JoinShell>
    );
  }

  /* ── connecting to a room ───────────────────────────────────────────── */
  if (code && (error || !room || authed === null)) {
    return (
      <JoinShell>
        <JoinCard
          eyebrow="Room code"
          code={code}
          title={error ? "That room is unavailable" : "Connecting…"}
          note={
            error
              ? "The code may be mistyped, or the interviewer already closed the room."
              : "Hold on — we're opening the room and announcing you to the interviewer."
          }
          footer={
            <button
              type="button"
              onClick={() => {
                setCode(null);
                setJoinError(null);
              }}
              className="inline-flex items-center gap-1.5 text-[12px] font-medium text-primary hover:underline"
            >
              Use a different code <ArrowRight className="size-3.5" />
            </button>
          }
        >
          <div className="flex items-center gap-2.5 rounded-xl border border-border bg-muted/30 px-4 py-3">
            {error ? (
              <Radio className="size-4 shrink-0 text-destructive" />
            ) : (
              <Loader2 className="size-4 shrink-0 animate-spin text-muted-foreground" />
            )}
            <p className="text-[13px]">
              {error ? "Room not found" : `Joining room ${code}…`}
            </p>
          </div>
        </JoinCard>
      </JoinShell>
    );
  }

  /* ── enter a code ───────────────────────────────────────────────────── */
  return (
    <JoinShell>
      <JoinCard
        eyebrow="Room code"
        title="Join an interview"
        note="Type the six-character code your interviewer shared, or paste their join link."
        footer={
          <p className="text-[11.5px] text-muted-foreground">
            Hosting instead?{" "}
            <Link href="/live" className="font-medium text-primary hover:underline">
              Create a room
            </Link>
          </p>
        }
      >
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void join();
          }}
          className="grid gap-2.5 sm:grid-cols-[minmax(0,1fr)_auto]"
        >
          <div className="relative">
            <Input
              ref={inputRef}
              value={codeInput}
              onChange={(e) => {
                setJoinError(null);
                setCodeInput(extractCode(e.target.value));
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  void join();
                }
              }}
              placeholder="7F3KQ"
              maxLength={6}
              aria-label="Room code"
              aria-invalid={joinError ? true : undefined}
              aria-describedby={joinError ? "join-error" : undefined}
              className={`h-14 pl-11 text-center font-mono text-[24px] tracking-[0.35em] uppercase ${
                joinError ? "border-destructive/60" : ""
              }`}
            />
            <ClipboardPaste className="absolute left-3.5 top-1/2 size-4 -translate-y-1/2 text-muted-foreground" />
          </div>
          <Button
            type="submit"
            disabled={checking || codeInput.length < 4}
            className="h-14 gap-2 px-6"
          >
            {checking ? <Loader2 className="size-4 animate-spin" /> : <Radio className="size-4" />}
            Join room
          </Button>
        </form>

        <div aria-live="polite">
          {joinError ? (
            <p id="join-error" className="mt-2.5 flex items-start gap-1.5 text-[12px] text-destructive">
              <span className="mt-[7px] size-1 shrink-0 rounded-full bg-destructive" />
              {joinError}
            </p>
          ) : (
            <p className="mt-2.5 text-[11.5px] text-muted-foreground">
              Codes are six letters and numbers. Pasting{" "}
              <span className="font-mono">…/live/join?code=7F3KQ</span> works too.
            </p>
          )}
        </div>
      </JoinCard>
    </JoinShell>
  );
}

// ─── presentational shell ───────────────────────────────────────────────────

function JoinShell({ children }: { children: React.ReactNode }) {
  return (
    <div className="app-shell">
      <SiteHeader />
      <main className="page-wrap pb-20 pt-6 sm:pt-8">
        <div className="grid items-start gap-10 lg:grid-cols-[minmax(0,1fr)_340px]">
          <section className="min-w-0">
            <p className="mono-label">Live · candidate</p>
            <h1 className="display mt-3 text-[clamp(40px,7vw,72px)] leading-[0.98]">
              Walk into
              <br />
              the room.
            </h1>
            <p className="mt-4 max-w-[54ch] text-[15px] leading-relaxed text-muted-foreground">
              One short code gets you into a live interview: shared code editor, whiteboard, chat and
              voice. The interviewer leads the script — you see one question at a time.
            </p>
            <div className="mt-8">{children}</div>
          </section>

          <aside className="grid gap-4 lg:sticky lg:top-24">
            <div className="rounded-2xl bg-[var(--ink)] p-5 text-[var(--paper)]">
              <p className="mono-label !text-[var(--paper)]/45">How it runs</p>
              <ol className="mt-4 space-y-3.5">
                {[
                  ["You join", "The interviewer sees you arrive."],
                  ["They ask", "Intro, theory, then a coding task."],
                  ["You build", "Shared editor — both sides type."],
                  ["You ask", "The last question is yours."],
                ].map(([head, body], i) => (
                  <li key={head} className="flex gap-3">
                    <span className="mono-label shrink-0 !text-[8.5px] !text-[var(--paper)]/30">
                      0{i + 1}
                    </span>
                    <div>
                      <p className="text-[13px] font-medium">{head}</p>
                      <p className="mt-0.5 text-[11.5px] leading-snug text-[var(--paper)]/55">{body}</p>
                    </div>
                  </li>
                ))}
              </ol>
              <div className="mt-5 flex items-center gap-2 border-t border-white/10 pt-4">
                <span className="size-1.5 rounded-full bg-emerald-400" />
                <span className="mono-label !text-[8px] !text-[var(--paper)]/35">
                  code · whiteboard · chat · audio
                </span>
              </div>
            </div>

            <div className="rounded-2xl border border-dashed border-border p-5">
              <p className="mono-label">What you see</p>
              <ul className="mt-3 grid gap-2">
                {[
                  "One question at a time",
                  "The code screen when they open it",
                  "Run tests and see the output",
                  "No score, no private notes",
                ].map((line) => (
                  <li key={line} className="flex gap-2 text-[12px] leading-snug text-muted-foreground">
                    <Check className="mt-0.5 size-3.5 shrink-0 text-primary" />
                    {line}
                  </li>
                ))}
              </ul>
            </div>

            <div className="flex items-center gap-3 rounded-2xl border border-border bg-card px-4 py-3.5">
              <span className="grid size-9 shrink-0 place-items-center rounded-full bg-primary/12 text-primary">
                <MonitorPlay className="size-4" />
              </span>
              <div className="min-w-0">
                <p className="text-[12.5px] font-medium">Quiet room? Keep the tab open.</p>
                <p className="text-[11px] leading-snug text-muted-foreground">
                  It reconnects on its own — no refresh needed.
                </p>
              </div>
            </div>
          </aside>
        </div>
      </main>
    </div>
  );
}

function JoinCard({
  eyebrow,
  title,
  note,
  code,
  children,
  footer,
}: {
  eyebrow: string;
  title: string;
  note: string;
  code?: string;
  children: React.ReactNode;
  footer?: React.ReactNode;
}) {
  return (
    <div className="card-surface overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-5 py-4">
        <p className="mono-label !text-[9px]">{eyebrow}</p>
        {code ? (
          <span className="rounded-full bg-muted px-2.5 py-0.5 font-mono text-[11px] tracking-[0.2em]">
            {code}
          </span>
        ) : (
          <span className="mono-label !text-[8.5px] text-muted-foreground">six characters</span>
        )}
      </div>

      <div className="p-5 sm:p-6">
        <h2 className="text-[19px] font-semibold tracking-[-0.02em]">{title}</h2>
        <p className="mt-1.5 max-w-[46ch] text-[13px] leading-relaxed text-muted-foreground">{note}</p>
        <div className="mt-5">{children}</div>
      </div>

      {footer && (
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border bg-muted/20 px-5 py-3.5">
          {footer}
          <span className="mono-label !text-[8px] text-muted-foreground">CodeVit · live</span>
        </div>
      )}
    </div>
  );
}

export default function CandidateJoinPage() {
  return (
    <Suspense
      fallback={
        <div className="app-shell">
          <SiteHeader />
          <main className="page-wrap grid place-items-center py-32">
            <Loader2 className="size-6 animate-spin text-muted-foreground" />
          </main>
        </div>
      }
    >
      <JoinInner />
    </Suspense>
  );
}
