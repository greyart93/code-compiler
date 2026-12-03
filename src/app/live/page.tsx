"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { motion } from "motion/react";
import {
  Check,
  Copy,
  Loader2,
  Pencil,
  Plus,
  Radio,
  Trash2,
  Users,
  X,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { SiteHeader } from "@/components/site-header";
import { toast } from "@/components/ui/toaster";
import {
  useLiveRoom,
  PHASES,
  type RoomQuestion,
  type StoredChat,
} from "@/lib/use-live-room";
import { LIVE_TEMPLATES } from "@/lib/live-templates";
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

type Phase = "lobby" | "intro" | "theory" | "coding" | "open" | "done";

const KINDS: Array<{ id: RoomQuestion["kind"]; label: string }> = [
  { id: "intro", label: "Intro" },
  { id: "theory", label: "Theory" },
  { id: "code", label: "Code" },
  { id: "open", label: "Open" },
];

export default function LiveHostPage() {
  const router = useRouter();
  const [step, setStep] = useState<"setup" | "room">("setup");
  const [code, setCode] = useState<string | null>(null);

  // builder state
  const [items, setItems] = useState<RoomQuestion[]>([]);
  const [newQ, setNewQ] = useState("");
  const [newKind, setNewKind] = useState<RoomQuestion["kind"]>("theory");
  const [newMinutes, setNewMinutes] = useState("");
  /** index of the question being edited in place, if any */
  const [editing, setEditing] = useState<number | null>(null);
  const [editQ, setEditQ] = useState("");
  const [editKind, setEditKind] = useState<RoomQuestion["kind"]>("theory");
  const [editMinutes, setEditMinutes] = useState("");
  const [introQ, setIntroQ] = useState("Tell me about yourself.");
  const [openQ, setOpenQ] = useState("Do you have any questions for us?");

  // room state
  const [strokes, setStrokes] = useState<BoardElement[]>([]);
  /** true once the saved board has been painted, so we never overwrite it with [] */
  const [boardReady, setBoardReady] = useState(false);
  const [chat, setChat] = useState<RoomChat[]>([]);
  const [candidateJoined, setCandidateJoined] = useState(false);
  const [saving, setSaving] = useState(false);
  const [remoteRun, setRemoteRun] = useState<{ text: string; ok: boolean; name: string } | null>(null);
  const [remoteCode, setRemoteCode] = useState<{ text?: string; splice?: TextSplice; at: number } | null>(null);
  const [codeOpenSignal, setCodeOpenSignal] = useState(0);
  const [myId, setMyId] = useState<string | null>(null);
  const [chatReady, setChatReady] = useState(false);
  /** room the host just closed, so the setup screen can link to its recap */
  const [lastRecap, setLastRecap] = useState<string | null>(null);
  /**
   * A closed room opened by code: the builder has nothing to offer for it, so
   * the host gets the same ended state the candidate sees, with the recap link.
   */
  const [endedCode, setEndedCode] = useState<string | null>(null);

  const myIdRef = useRef<string | null>(null);
  /** senders already announced, so a repeated hello cannot toast twice */
  const greetedRef = useRef<Set<string>>(new Set());
  const codeRef = useRef<string | null>(null);
  const avSignalRef = useRef<((s: any) => void) | null>(null);
  useEffect(() => {
    codeRef.current = code;
  }, [code]);

  // ── a room opened by code ──
  // `?code=XXXXX` is how a host returns to an interview (the candidate's path
  // is /live/join). A finished room gets the ended screen, and letting the
  // builder stand there would invite creating a new room from a link that
  // promised the old one. A room still running is resumed as that room — but
  // only for its own interviewer, so a stray code cannot drop someone into a
  // stranger's interview. Read from the URL in an effect rather than
  // useSearchParams so this page needs no Suspense boundary.
  useEffect(() => {
    const param = new URLSearchParams(window.location.search).get("code");
    const wanted = param?.trim().toUpperCase().slice(0, 8);
    if (!wanted) return;
    let alive = true;
    Promise.all([
      fetch(`/api/live?code=${encodeURIComponent(wanted)}`).then((res) => (res.ok ? res.json() : null)),
      fetch("/api/auth/me")
        .then((res) => (res.ok ? res.json() : null))
        .catch(() => null),
    ])
      .then(([data, me]) => {
        if (!alive || !data?.room) return;
        const room = data.room as { code?: string; phase?: string; interviewerId?: string };
        if (room.phase === "done") {
          setEndedCode(room.code ?? wanted);
          return;
        }
        const meId = me?.user?.id ?? null;
        if (!meId) {
          toast("Sign in as this room's host to reopen it.", { variant: "error" });
          return;
        }
        if (room.interviewerId !== meId) {
          toast("That room belongs to another host.", { variant: "error" });
          return;
        }
        // same code, same board, chat and code — the room never left the server
        setCode(room.code ?? wanted);
        setStep("room");
      })
      .catch(() => {
        /* an unknown code just leaves the builder alone */
      });
    return () => {
      alive = false;
    };
  }, []);

  // who am I (for chat styling + sender comparison)
  useEffect(() => {
    fetch("/api/auth/me")
      .then((r) => r.json())
      .then((d) => {
        myIdRef.current = d.user?.id ?? null;
        setMyId(d.user?.id ?? null);
      });
  }, []);

  // ── create room ──
  const createRoom = async () => {
    setSaving(true);
    try {
      const all: RoomQuestion[] = [
        { kind: "intro", q: introQ },
        ...items,
        { kind: "open", q: openQ },
      ];
      const res = await fetch("/api/live", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ questions: all }),
      });
      const data = await res.json();
      if (!res.ok) {
        toast(data.error ?? "Could not create the room", { variant: "error" });
        return;
      }
      setCode(data.room.code);
      setStep("room");
      toast(`Room created — share code ${data.room.code}`, { variant: "success" });
    } finally {
      setSaving(false);
    }
  };

  // ── signal handling (stable handler per mount) ──
  const onSignal = useCallback((s: any) => {
    if (typeof avSignalRef.current === "function") avSignalRef.current(s);
    if (s.type.startsWith("av-")) return; // already routed to the A/V panel
    if (s.type === "stroke" || s.type === "board" || s.type === "clear") {
      // every board payload is validated before it reaches the canvas
      const op = boardOpFromSignal(s.type, s.payload);
      if (op) setStrokes((prev) => applyBoardOp(prev, op));
    } else if (s.type === "chat") {
      setChat((prev) => [
        ...prev,
        {
          sender: String(s.payload.name ?? "Them"),
          text: String(s.payload.text ?? ""),
          mine: !!myIdRef.current && s.sender === myIdRef.current,
          // the sender's timestamp, not this tab's arrival time: both copies of
          // the same line must hash to the same identity when chat is saved
          at: typeof s.payload.at === "number" ? s.payload.at : Date.now(),
          fromId: s.sender,
        },
      ]);
    } else if (s.type === "hello") {
      // Both sides announce themselves on mount; only a *new* other participant
      // is worth a toast. Replays are filtered by the room cursor upstream.
      if (!myIdRef.current || s.sender !== myIdRef.current) {
        if (!greetedRef.current.has(s.sender)) {
          greetedRef.current.add(s.sender);
          setCandidateJoined(true);
          toast("Candidate joined 🎉", { variant: "success" });
        }
      }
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
    } else if (s.type === "open-code") {
      setCodeOpenSignal((n) => n + 1);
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
  const av = useLiveAV(code, send);

  // paint the saved board on mount/rejoin, before any new op can arrive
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
            mine: !!m.fromId && m.fromId === myId,
          }))
    );
    setChatReady(true);
  }, [initialChat, myId]);

  const phase = room?.phase ?? "lobby";
  const questions = useMemo(() => room?.questions ?? [], [room?.questions]);
  const inPhase = questions.filter((q) => q.kind === phase);
  const current = inPhase[room?.cursor ?? 0] ?? null;

  // route A/V signals to the WebRTC hook once it mounts
  useEffect(() => {
    avSignalRef.current = av.onAVSignal;
  }, [av.onAVSignal]);

  useEffect(() => {
    if (room?.candidateId) setCandidateJoined(true);
  }, [room?.candidateId]);

  const setPhase = async (p: Phase) => {
    if (!room) return;
    await fetch(`/api/live?code=${room.code}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ phase: p }),
    });
    setStrokes([]); // fresh board per phase
    send("board", { op: "clear" });
  };

  const setCursor = async (i: number) => {
    if (!room) return;
    await fetch(`/api/live?code=${room.code}`, {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ cursor: i }),
    });
  };

  const nextQuestion = async () => {
    if (!room || !current) return;
    const idx = room.cursor ?? 0;
    if (idx < inPhase.length - 1) return setCursor(idx + 1);
    const next = PHASES[PHASES.indexOf(room.phase as Phase) + 1];
    if (next) setPhase(next);
  };

  // share the code screen with the candidate
  const openCode = () => {
    if (!room) return;
    send("open-code", {});
    if (!room.codeState) pushCode("");
    toast("Coding screen opened on the candidate's view", { variant: "success" });
  };

  const joinLink = `${typeof window !== "undefined" ? window.location.origin : ""}/live/join?code=${code ?? ""}`;

  if (endedCode) {
    return (
      <LiveEnded
        code={endedCode}
        note="You closed this interview. The shared code, the final board, the conversation and the rubric are saved in the recap — the room cannot be reopened, so start a new one for the next candidate."
        backLabel="Start a new interview"
        onBack={() => {
          setEndedCode(null);
          setLastRecap(null);
          router.replace("/live");
        }}
      />
    );
  }

  if (step === "room" && code) {
    return (
      <LiveWorkspace
        side="Interviewer"
        code={code}
        room={room}
        strokes={strokes}
        setStrokes={setStrokes}
        boardReady={boardReady}
        saveBoard={saveBoard}
        chat={chat}
        setChat={setChat}
        chatReady={chatReady}
        myId={myId}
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
        onLeave={(recap) => {
          // A recap means the host ended the interview on purpose: that closes
          // the room and saves the record. A plain leave passes nothing — the
          // room stays live with its board, chat and code, and the same code
          // walks back into it (POST /api/live reuses a room that is not done).
          const leaving = code;
          if (leaving && recap) {
            fetch("/api/live/recap", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ code: leaving, recap }),
            })
              .then((res) => {
                if (res.ok) {
                  // tell the candidate the room is over, not just that it went
                  // quiet — the recap row is written before this signal lands
                  send("end", {});
                  setLastRecap(leaving!);
                  setEndedCode(leaving!);
                  toast("Interview recap saved", { variant: "success" });
                }
              })
              .catch(() => toast("Could not save the recap", { variant: "error" }));
          }
          greetedRef.current.clear();
          setChat([]);
          setChatReady(false);
          setStrokes([]);
          setBoardReady(false);
          setRemoteRun(null);
          setRemoteCode(null);
          setStep("setup");
          setCode(null);
          setCandidateJoined(false);
        }}
        av={av}
        role="interviewer"
        setRole={() => {}}
        // minutes must travel with the question or the room's timer chip has
        // nothing to count down
        currentQuestion={
          current ? { kind: current.kind, q: current.q, minutes: current.minutes } : null
        }
        onAdvance={nextQuestion}
        advanceLabel="Next"
        canAdvance={true}
      />
    );
  }

  return (
    <div className="app-shell">
      <SiteHeader />
      <main className="page-wrap pb-20 pt-6 sm:pt-8">
        <header className="reveal border-b border-border pb-8">
          <div className="flex flex-wrap items-end justify-between gap-6">
            <div className="min-w-0">
              <p className="mono-label">Live · host a room · one question at a time</p>
              <h1 className="display mt-3 text-[clamp(44px,8vw,92px)]">Host a live interview.</h1>
              <p className="mt-4 max-w-[64ch] text-[15px] leading-relaxed text-muted-foreground sm:text-base">
                Build the script — intro, theory, code, open — then share one short code. You decide
                what the candidate sees, question by question. Code, whiteboard, chat and audio live
                in the room.
              </p>
            </div>
            <Link href="/live/join" className="btn btn-outline">
              <Users className="size-4" /> Join as candidate
            </Link>
          </div>
        </header>

        <div className="mt-8 grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_300px]">
          {/* ── script builder ─────────────────────────────────────────── */}
          <section className="reveal reveal-1 card-surface overflow-hidden">
            <div className="flex items-center justify-between gap-3 border-b border-border px-5 py-4 sm:px-6">
              <div>
                <p className="mono-label">Room script</p>
                <h2 className="mt-1 text-[17px] font-semibold tracking-[-0.02em]">
                  What will you ask?
                </h2>
              </div>
              <span className="mono-label !text-[9px]">{items.length + 2} questions</span>
            </div>

            <div className="grid gap-6 p-5 sm:p-6">
              <div>
                <Label htmlFor="intro" className="mono-label !text-[9px]">
                  01 · Intro
                </Label>
                <Input
                  id="intro"
                  value={introQ}
                  onChange={(e) => setIntroQ(e.target.value)}
                  placeholder="Kick-off question"
                  className="mt-2"
                />
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  Always first. Warm the candidate up.
                </p>
              </div>

              <div className="border-t border-border pt-5">
                <div className="flex items-center justify-between gap-3">
                  <p className="mono-label !text-[9px]">02 · Your questions</p>
                  <span className="mono-label !text-[8.5px] text-muted-foreground">
                    theory or code
                  </span>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center gap-2">
                  <select
                    aria-label="Start from a template"
                    value=""
                    onChange={(e) => {
                      const template = LIVE_TEMPLATES.find((t) => t.id === e.target.value);
                      if (!template) return;
                      setItems(template.questions.map((q) => ({ ...q })));
                      setEditing(null);
                      toast(`${template.label} script loaded — edit anything`, {
                        variant: "success",
                      });
                    }}
                    className="h-9 rounded-xl border border-border bg-card px-3 text-[12.5px] outline-none focus:border-foreground/30"
                  >
                    <option value="">Start from a template…</option>
                    {LIVE_TEMPLATES.map((t) => (
                      <option key={t.id} value={t.id}>
                        {t.label} — {t.blurb}
                      </option>
                    ))}
                  </select>
                  <span className="text-[11px] text-muted-foreground">
                    A full script you can edit, not a locked one.
                  </span>
                </div>

                <div className="mt-2.5 grid gap-2 sm:grid-cols-[104px_80px_minmax(0,1fr)_auto]">
                  <select
                    value={newKind}
                    onChange={(e) => setNewKind(e.target.value as RoomQuestion["kind"])}
                    className="h-10 rounded-xl border border-border bg-card px-3 text-[12.5px] outline-none focus:border-foreground/30"
                    aria-label="Question kind"
                  >
                    {KINDS.filter((k) => k.id !== "intro").map((k) => (
                      <option key={k.id} value={k.id}>
                        {k.label}
                      </option>
                    ))}
                  </select>
                  <Input
                    value={newMinutes}
                    onChange={(e) => setNewMinutes(e.target.value.replace(/[^0-9]/g, "").slice(0, 3))}
                    placeholder="min"
                    aria-label="Minutes for this question"
                    inputMode="numeric"
                    className="h-10 text-center"
                  />
                  <Input
                    value={newQ}
                    onChange={(e) => setNewQ(e.target.value)}
                    placeholder="e.g. Explain the event loop in JS"
                    onKeyDown={(e) => {
                      if (e.key === "Enter" && newQ.trim()) {
                        e.preventDefault();
                        const minutes = Number(newMinutes);
                        setItems((it) => [
                          ...it,
                          { kind: newKind, q: newQ.trim(), ...(minutes > 0 ? { minutes } : {}) },
                        ]);
                        setNewQ("");
                        setNewMinutes("");
                      }
                    }}
                  />
                  <Button
                    type="button"
                    onClick={() => {
                      if (!newQ.trim()) return;
                      const minutes = Number(newMinutes);
                      setItems((it) => [
                        ...it,
                        { kind: newKind, q: newQ.trim(), ...(minutes > 0 ? { minutes } : {}) },
                      ]);
                      setNewQ("");
                      setNewMinutes("");
                    }}
                    className="h-10 gap-1.5 px-4"
                  >
                    <Plus className="size-4" /> Add
                  </Button>
                </div>

                <div className="mt-3 grid gap-2">
                  {items.length === 0 && (
                    <div className="rounded-xl border border-dashed border-border px-4 py-6 text-center">
                      <p className="text-[12px] font-medium">No extra questions yet</p>
                      <p className="mt-1 text-[11px] text-muted-foreground">
                        Intro and the open-ended closer are always included.
                      </p>
                    </div>
                  )}
                  {items.map((q, i) =>
                    editing === i ? (
                      <div
                        key={i}
                        className="grid gap-2 rounded-xl border border-foreground/25 bg-card p-2.5 sm:grid-cols-[104px_80px_minmax(0,1fr)_auto]"
                      >
                        <select
                          value={editKind}
                          onChange={(e) => setEditKind(e.target.value as RoomQuestion["kind"])}
                          aria-label="Edit question kind"
                          className="h-9 rounded-lg border border-border bg-card px-2.5 text-[12.5px] outline-none focus:border-foreground/30"
                        >
                          {KINDS.filter((k) => k.id !== "intro").map((k) => (
                            <option key={k.id} value={k.id}>
                              {k.label}
                            </option>
                          ))}
                        </select>
                        <Input
                          value={editMinutes}
                          onChange={(e) =>
                            setEditMinutes(e.target.value.replace(/[^0-9]/g, "").slice(0, 3))
                          }
                          placeholder="min"
                          aria-label="Minutes for this question"
                          inputMode="numeric"
                          className="h-9 text-center"
                        />
                        <Input
                          autoFocus
                          value={editQ}
                          onChange={(e) => setEditQ(e.target.value)}
                          aria-label="Edit question text"
                          className="h-9"
                          onKeyDown={(e) => {
                            if (e.key === "Enter" && editQ.trim()) {
                              e.preventDefault();
                              setItems((it) =>
                                it.map((item, j) =>
                                  j === i
                                    ? {
                                        ...item,
                                        kind: editKind,
                                        q: editQ.trim(),
                                        minutes: Number(editMinutes) > 0 ? Number(editMinutes) : undefined,
                                      }
                                    : item
                                )
                              );
                              setEditing(null);
                            }
                            if (e.key === "Escape") setEditing(null);
                          }}
                        />
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              if (!editQ.trim()) return;
                              setItems((it) =>
                                it.map((item, j) =>
                                  j === i
                                    ? {
                                        ...item,
                                        kind: editKind,
                                        q: editQ.trim(),
                                        minutes: Number(editMinutes) > 0 ? Number(editMinutes) : undefined,
                                      }
                                    : item
                                )
                              );
                              setEditing(null);
                            }}
                            aria-label="Save question"
                            className="grid size-8 place-items-center rounded-lg bg-primary text-primary-foreground transition-opacity hover:opacity-90"
                          >
                            <Check className="size-4" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditing(null)}
                            aria-label="Cancel edit"
                            className="grid size-8 place-items-center rounded-lg text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                          >
                            <X className="size-4" />
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div
                        key={i}
                        className="flex items-center gap-2.5 rounded-xl border border-border bg-card px-3 py-2.5"
                      >
                        <span className="mono-label w-5 shrink-0 !text-[9px]">
                          {String(i + 1).padStart(2, "0")}
                        </span>
                        <span className="chip shrink-0 !text-[9px] capitalize">{q.kind}</span>
                        {q.minutes ? (
                          <span className="chip shrink-0 !text-[9px] tabular-nums">{q.minutes}m</span>
                        ) : null}
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(i);
                            setEditQ(q.q);
                            setEditKind(q.kind);
                            setEditMinutes(q.minutes ? String(q.minutes) : "");
                          }}
                          title="Edit this question"
                          className="min-w-0 flex-1 truncate text-left text-[12.5px] transition-colors hover:text-foreground/70"
                        >
                          {q.q}
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setEditing(i);
                            setEditQ(q.q);
                            setEditKind(q.kind);
                            setEditMinutes(q.minutes ? String(q.minutes) : "");
                          }}
                          aria-label="Edit question"
                          className="grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                        >
                          <Pencil className="size-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setItems((it) => it.filter((_, j) => j !== i));
                            setEditing(null);
                          }}
                          aria-label="Remove question"
                          className="grid size-7 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-destructive"
                        >
                          <Trash2 className="size-3.5" />
                        </button>
                      </div>
                    )
                  )}
                </div>
              </div>

              <div className="border-t border-border pt-5">
                <Label htmlFor="open" className="mono-label !text-[9px]">
                  03 · Open-ended closer
                </Label>
                <Input
                  id="open"
                  value={openQ}
                  onChange={(e) => setOpenQ(e.target.value)}
                  placeholder="Wrap-up question"
                  className="mt-2"
                />
                <p className="mt-1.5 text-[11px] text-muted-foreground">
                  Always last. “Anything you want to ask us?” works well.
                </p>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-3 border-t border-border bg-muted/20 px-5 py-4 sm:px-6">
              <Button onClick={createRoom} disabled={saving} className="h-10 gap-1.5 px-5">
                {saving ? <Loader2 className="size-4 animate-spin" /> : <Radio className="size-4" />}
                Create live room
              </Button>
              <p className="text-[11.5px] text-muted-foreground">
                You will get a short code and a join link to share.
              </p>
              {lastRecap && (
                <Link
                  href={`/live/recap/${lastRecap}`}
                  className="ml-auto text-[12px] font-medium text-primary hover:underline"
                >
                  Open the recap of room {lastRecap}
                </Link>
              )}
            </div>
          </section>

          {/* ── rail ───────────────────────────────────────────────────── */}
          <aside className="reveal reveal-2 grid gap-4 lg:sticky lg:top-24">
            <div className="rounded-2xl bg-[var(--ink)] p-5 text-[var(--paper)]">
              <p className="mono-label !text-[var(--paper)]/45">How a room runs</p>
              <ol className="mt-4 space-y-3.5">
                {[
                  ["Intro", "A warm-up. Both faces on, no code."],
                  ["Theory", "One concept at a time. You advance."],
                  ["Code", "Shared editor, synced live."],
                  ["Open", "Their questions for you."],
                ].map(([head, body], i) => (
                  <li key={head} className="flex gap-3">
                    <span className="mono-label shrink-0 !text-[8.5px] !text-[var(--paper)]/30">
                      0{i + 1}
                    </span>
                    <div>
                      <p className="text-[13px] font-medium">{head}</p>
                      <p className="mt-0.5 text-[11.5px] leading-snug text-[var(--paper)]/55">
                        {body}
                      </p>
                    </div>
                  </li>
                ))}
              </ol>
            </div>

            <div className="rounded-2xl border border-dashed border-border p-5">
              <p className="mono-label">The candidate sees</p>
              <ul className="mt-3 grid gap-2">
                {[
                  "One question at a time",
                  "The code screen only when you open it",
                  "A chat and whiteboard tab",
                  "No score, no notes, no script",
                ].map((line) => (
                  <li key={line} className="flex gap-2 text-[12px] leading-snug text-muted-foreground">
                    <Check className="mt-0.5 size-3.5 shrink-0 text-primary" />
                    {line}
                  </li>
                ))}
              </ul>
            </div>

            <button
              type="button"
              onClick={() => {
                if (!joinLink) return;
                navigator.clipboard.writeText(joinLink);
                toast("Join link copied", { variant: "success" });
              }}
              className="flex items-center justify-between rounded-2xl border border-border bg-card px-4 py-3 text-left transition-colors hover:border-foreground/25"
            >
              <div>
                <p className="mono-label !text-[8.5px]">Join link</p>
                <p className="mt-0.5 text-[12px] text-muted-foreground">
                  Created with the room
                </p>
              </div>
              <Copy className="size-4 text-muted-foreground" />
            </button>
          </aside>
        </div>
      </main>
    </div>
  );
}
