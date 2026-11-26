"use client";

import dynamic from "next/dynamic";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Camera,
  CameraOff,
  Clock3,
  Code2,
  Copy,
  Loader2,
  MessageSquare,
  Mic,
  MicOff,
  Monitor,
  MonitorOff,
  PenTool,
  PhoneOff,
  Play,
  Send,
  Users,
  Video,
  X,
} from "lucide-react";
import { Wordmark } from "@/components/site-header";
import { aceModeFor } from "@/lib/language";

const AceEditor = dynamic(() => import("@/app/_editor/(AceEditor)/page"), { ssr: false });

/** languages the shared buffer can run in */
const LIVE_LANGS = [
  { value: "javascript", label: "JavaScript" },
  { value: "python", label: "Python" },
  { value: "c_cpp", label: "C++" },
  { value: "java", label: "Java" },
  { value: "go", label: "Go" },
];
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toaster";

import { LiveWhiteboard } from "@/components/live-collab";
import { useLiveRoom, PHASES, PHASE_LABEL } from "@/lib/use-live-room";
import { useLiveAV } from "@/lib/use-live-av";

type Side = "Interviewer" | "Candidate";
type Role = "interviewer" | "candidate";

type StrokePayload = { points: { x: number; y: number }[]; color: string; erase?: boolean };

const PHASE_TABS: { id: typeof PHASES[number]; label: string }[] = [
  { id: "intro", label: "Introductions" },
  { id: "theory", label: "Theory" },
  { id: "coding", label: "Coding" },
  { id: "open", label: "Wrap-up" },
];

const VIEWS = [
  { id: "video" as const, label: "Video", icon: Video },
  { id: "code" as const, label: "Code", icon: Code2 },
  { id: "board" as const, label: "Board", icon: PenTool },
];

/** camera tile: the video when there is a picture, initials when there is not */
function CameraTile({
  stream,
  muted,
  name,
  self,
  camOn = true,
  size = "lg",
  presenting = false,
  className,
}: {
  stream: MediaStream | null;
  muted: boolean;
  name: string;
  self?: boolean;
  camOn?: boolean;
  size?: "lg" | "sm";
  /** this tile is carrying a shared screen, not a camera */
  presenting?: boolean;
  className?: string;
}) {
  const ref = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    if (ref.current && stream) ref.current.srcObject = stream;
  }, [stream]);

  const showVideo = !!stream && camOn;
  const initials = name
    .split(/\s+/)
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0]?.toUpperCase())
    .join("");

  return (
    <div className={`relative grid place-items-center overflow-hidden ${className ?? ""}`}>
      {showVideo ? (
        <video ref={ref} autoPlay playsInline muted={muted} className="size-full object-cover" />
      ) : (
        <span
          className={`grid place-items-center rounded-full bg-[var(--ink)] font-semibold text-[var(--paper)] ${
            size === "lg" ? "size-20 text-2xl" : "size-9 text-[13px]"
          }`}
        >
          {initials || "?"}
        </span>
      )}
      <span className="absolute bottom-2 left-2 rounded-full bg-black/55 px-2 py-0.5 text-[10.5px] font-medium text-white">
        {self ? `${name} (you)` : name}
      </span>
      {presenting && (
        <span className="absolute left-2 top-2 rounded-full bg-primary px-2 py-0.5 text-[10px] font-semibold text-primary-foreground">
          Presenting
        </span>
      )}
    </div>
  );
}

export function LiveWorkspace({
  side,
  code,
  room,
  strokes,
  setStrokes,
  chat,
  setChat,
  send,
  pushCode,
  pushLang,
  remoteRun,
  remoteCode,
  codeOpenSignal,
  av,
  role,
  setRole,
  currentQuestion,
  onAdvance,
  advanceLabel,
  canAdvance,
  onLeave,
}: {
  side: Side;
  code: string | null;
  room: ReturnType<typeof useLiveRoom>["room"];
  strokes: StrokePayload[];
  setStrokes: React.Dispatch<React.SetStateAction<StrokePayload[]>>;
  chat: { sender: string; text: string }[];
  setChat: React.Dispatch<React.SetStateAction<{ sender: string; text: string }[]>>;
  send: (type: string, payload?: Record<string, unknown>) => void;
  pushCode: (text: string) => void;
  /** host-only: persist the editor language for both sides */
  pushLang: (lang: string) => void;
  /** output the other participant just produced */
  remoteRun: { text: string; ok: boolean; name: string } | null;
  /** buffer the other participant just typed (delivered as a `code` signal) */
  remoteCode: { text: string; at: number } | null;
  /** increments when the interviewer opens the shared coding screen */
  codeOpenSignal: number;
  av: ReturnType<typeof useLiveAV>;
  role: Role;
  setRole: (r: Role) => void;
  currentQuestion: { kind: string; q: string } | null;
  onAdvance: () => void;
  advanceLabel: string;
  canAdvance: boolean;
  /** called once the user confirms leaving the room */
  onLeave: () => void;
}) {
  const [view, setView] = useState<"video" | "code" | "board">("video");

  // the interviewer opened the coding screen for the room → look at it too
  useEffect(() => {
    if (codeOpenSignal > 0) setView("code");
  }, [codeOpenSignal]);

  // someone started presenting → bring the stage to the front, like Meet does
  useEffect(() => {
    if (av.remotePresenting) setView("video");
  }, [av.remotePresenting]);
  const participants = room?.candidateId || role === "interviewer" ? 2 : 1;
  // the panel floats over the stage on narrow screens, so start it closed there
  const [panelOpen, setPanelOpen] = useState(
    () => typeof window === "undefined" || window.innerWidth >= 1024
  );
  const [sideTab, setSideTab] = useState<"questions" | "notes" | "score" | "current" | "chat">(
    role === "interviewer" ? "questions" : "current"
  );
  const [lang, setLang] = useState<string>(room?.codeLang ?? "javascript");
  /**
   * The editor is UNCONTROLLED here on purpose. react-ace re-checks on every
   * render whether the buffer still equals `value` and calls setValue() with the
   * prop when it doesn't — so a room poll that lands between two keystrokes
   * replaced what you had just typed. Local typing now stays in Ace's own
   * buffer; only a peer's `code` signal is written in with setValue().
   */
  const [seedCode] = useState(room?.codeState ?? "");
  const editorRef = useRef<any>(null);
  const localCode = useRef(room?.codeState ?? "");
  const pendingPush = useRef(false);
  /** true while we are writing a peer's text into Ace — that is not a local edit */
  const applyingRemote = useRef(false);
  /** last buffer we sent, so an unchanged value is never pushed twice */
  const lastPushed = useRef<string | null>(null);
  /** peer text that arrived while we were mid-keystroke; applied after our push */
  const pendingRemote = useRef<string | null>(null);
  const [running, setRunning] = useState(false);
  const [localRun, setLocalRun] = useState<{ text: string; ok: boolean } | null>(null);
  const sentLangRef = useRef<string | null>(null);
  const pushTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [log, setLog] = useState<{ sender: string; text: string; mine: boolean }[]>([]);
  const logEnd = useRef<HTMLDivElement>(null);
  const [joined, setJoined] = useState(false);

  const remoteName =
    role === "interviewer"
      ? room?.candidate?.name ?? room?.candidate?.username ?? "Candidate"
      : room?.interviewer?.name ?? room?.interviewer?.username ?? "Interviewer";
  const phaseLabel = room ? PHASE_LABEL[room.phase] ?? room.phase : "";
  const phaseIndex = room ? PHASES.indexOf(room.phase as typeof PHASES[number]) : -1;

  useEffect(() => {
    if (!room) return;
    if (!joined) {
      setJoined(true);
      send("hello", {});
    }
  }, [room, joined, send]);

  useEffect(() => {
    setLog((prev) => {
      const merged = [...prev];
      for (const m of chat) {
        if (!m.sender) continue;
        const key = m.sender + "\n" + m.text;
        if (!merged.some((x) => x.sender + "\n" + x.text === key))
          merged.push({ sender: m.sender, text: m.text, mine: false });
      }
      return merged;
    });
  }, [chat]);

  useEffect(() => {
    if (!logEnd.current) return;
    requestAnimationFrame(() => {
      logEnd.current!.scrollIntoView({ block: "nearest" });
    });
  }, [log]);

  // meeting clock
  const [elapsed, setElapsed] = useState(0);
  useEffect(() => {
    const tick = setInterval(() => setElapsed((s) => s + 1), 1000);
    return () => clearInterval(tick);
  }, []);
  const clock =
    String(Math.floor(elapsed / 60)).padStart(2, "0") +
    ":" +
    String(elapsed % 60).padStart(2, "0");

  // ── shared buffer sync ────────────────────────────────────────────────────
  // Adopt the room's buffer once, when it first arrives (join / refresh).
  const adoptedRef = useRef(false);
  useEffect(() => {
    if (adoptedRef.current) return;
    if (room?.codeState == null) return;
    adoptedRef.current = true;
    localCode.current = room.codeState;
    writeToEditor(room.codeState);
  }, [room?.codeState]);

  // After that, only apply text that arrived as a `code` signal from the
  // other tab. Re-reading room.codeState on every poll re-applied our own
  // echoed buffer a beat later and yanked the caret back.
  useEffect(() => {
    if (!remoteCode) return;
    if (remoteCode.text === localCode.current) return;
    if (pendingPush.current) {
      // our own edit is still settling; adopt theirs once it lands so neither
      // side is silently left behind
      pendingRemote.current = remoteCode.text;
      return;
    }
    localCode.current = remoteCode.text;
    writeToEditor(remoteCode.text);
  }, [remoteCode]);

  useEffect(() => {
    // the interviewer publishes the language; the candidate follows it
    if (!room?.codeLang) return;
    if (room.codeLang === sentLangRef.current) return;
    setLang(room.codeLang);
  }, [room?.codeLang]);

  useEffect(
    () => () => {
      if (pushTimer.current) clearTimeout(pushTimer.current);
    },
    []
  );

  /** write a peer's buffer into Ace; caret goes to the end (that edit was theirs) */
  function writeToEditor(text: string) {
    const editor = editorRef.current;
    if (!editor || editor.getValue() === text) return;
    // editor.setValue fires Ace's change event: mark it so the change is not
    // mistaken for a keystroke and bounced back to the sender
    applyingRemote.current = true;
    try {
      editor.setValue(text, 1);
    } finally {
      applyingRemote.current = false;
    }
    lastPushed.current = text;
  }

  const handleCodeChange = (value: string) => {
    localCode.current = value;
    if (applyingRemote.current) return; // remote edit, already accounted for
    if (value === lastPushed.current) return; // nothing new to send
    // coalesce keystrokes, then push once to the room + the other tab
    if (pushTimer.current) clearTimeout(pushTimer.current);
    pendingPush.current = true;
    pushTimer.current = setTimeout(() => {
      pendingPush.current = false;
      if (value === lastPushed.current) return;
      lastPushed.current = value;
      pushCode(value);
      const buffered = pendingRemote.current;
      pendingRemote.current = null;
      if (buffered != null && buffered !== value && !pendingPush.current) {
        localCode.current = buffered;
        writeToEditor(buffered);
      }
    }, 180);
  };

  const changeLang = (value: string) => {
    setLang(value);
    sentLangRef.current = value;
    pushLang(value);
  };

  const runShared = async () => {
    if (!room || running) return;
    const source = localCode.current;
    if (!source.trim()) {
      toast("Write some code first", { variant: "default" });
      return;
    }
    setRunning(true);
    try {
      const res = await fetch("/api/runCode", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code: source, language: lang, input: "" }),
      });
      const data = await res.json();
      const stdout = String(data?.data?.stdout ?? "");
      const stderr = String(data?.data?.stderr ?? "");
      const text = [stdout, stderr].filter(Boolean).join("\n").trim() || "(no output)";
      const ok = !stderr.trim();
      setLocalRun({ text, ok });
      send("run", { text, ok, lang, name: side });
    } catch (e) {
      setLocalRun({ text: e instanceof Error ? e.message : "Run failed", ok: false });
    } finally {
      setRunning(false);
    }
  };

  const noteValue = useMemo(() => {
    try {
      const saved = sessionStorage.getItem("live-notes-" + room?.code);
      return saved ?? "";
    } catch {
      return "";
    }
  }, [room?.code]);

  useEffect(() => {
    try {
      sessionStorage.setItem("live-notes-" + room?.code, noteValue);
    } catch {
      // ignore
    }
  }, [noteValue, room?.code]);

  // keep the latest onLeave for the popstate handler without re-binding it
  const onLeaveRef = useRef(onLeave);
  useEffect(() => {
    onLeaveRef.current = onLeave;
  }, [onLeave]);

  const copyCode = () => {
    if (!code) return;
    navigator.clipboard.writeText(code);
    toast(`Room code ${code} copied`, { variant: "success" });
  };

  const openCodingScreen = () => {
    if (!room) return;
    send("open-code", {});
    if (!room.codeState) pushCode("");
    setView("code");
    toast("Coding screen opened for the candidate", { variant: "success" });
  };

  /**
   * Leaving is deliberate: confirm, remember the room as left (so a browser
   * forward jump back to this URL cannot silently resume it), stop the call and
   * hand control back to the page which decides where to go.
   */
  const leaveRoom = useCallback(() => {
    const ok = window.confirm(
      "Leave the interview room?\n\nYou will need the room code to join again."
    );
    if (!ok) return false;
    if (code) {
      try {
        sessionStorage.setItem(`codevit:live-left:${code}`, "1");
      } catch {
        // storage blocked — the guard below still forces a rejoin on forward
      }
    }
    av.stop();
    onLeave();
    return true;
  }, [av, code, onLeave]);

  // Back button / tab close guard.
  useEffect(() => {
    if (!room) return;
    const guardState = { codevitLiveGuard: true };
    // a duplicate entry on top of the room URL: pressing Back lands on the same
    // room, so we can ask first and stay put if the answer is “no”
    history.pushState(guardState, "", location.href);

    const onPopState = () => {
      const ok = window.confirm(
        "Leave the interview room?\n\nYou will need the room code to rejoin."
      );
      if (!ok) {
        history.pushState(guardState, "", location.href);
        return;
      }
      if (code) {
        try {
          sessionStorage.setItem(`codevit:live-left:${code}`, "1");
        } catch {
          // ignore
        }
      }
      av.stop();
      onLeaveRef.current();
    };

    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = "";
    };

    // restored from the back/forward cache → start clean, never resume the call
    const onPageShow = (e: PageTransitionEvent) => {
      if (e.persisted) location.reload();
    };

    window.addEventListener("popstate", onPopState);
    window.addEventListener("beforeunload", onBeforeUnload);
    window.addEventListener("pageshow", onPageShow);
    return () => {
      window.removeEventListener("popstate", onPopState);
      window.removeEventListener("beforeunload", onBeforeUnload);
      window.removeEventListener("pageshow", onPageShow);
    };
  }, [room?.code, code, av, onLeaveRef]);

  const tabDisabled = !room ? true : false;
  const shownRun = localRun ?? remoteRun;
  const outputOwner = localRun ? null : remoteRun?.name ?? null;

  const startDevice = (withVideo: boolean) => {
    if (!av.active) av.start(withVideo);
    else if (withVideo) av.toggleCam();
    else av.toggleMic();
  };

  return (
    <div className="app-shell">
      {/* ── room bar ─────────────────────────────────────────────── */}
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur">
        <div className="page-wrap-wide flex h-16 items-center gap-2.5">
          <Wordmark />
          <span className="mx-1 hidden h-5 w-px bg-border sm:block" />
          <p className="mono-label hidden sm:block">Live room</p>

          <button
            type="button"
            onClick={copyCode}
            title="Copy room code"
            className="chip chip-active gap-2 font-mono tracking-[0.16em]"
          >
            <span className="size-1.5 rounded-full bg-emerald-500" />
            {code}
            <Copy className="size-3 opacity-60" />
          </button>

          <span className="chip hidden gap-1.5 tabular-nums sm:inline-flex">
            <Clock3 className="size-3.5 opacity-60" />
            {clock}
          </span>

          <span className="chip hidden gap-1.5 sm:inline-flex">
            <Users className="size-3.5 opacity-60" />
            {participants}
          </span>

          <div className="ml-auto flex items-center gap-2">
            <span className="hidden text-[12.5px] text-muted-foreground md:inline">
              with <span className="font-medium text-foreground">{remoteName}</span>
            </span>
            <Button variant="outline" size="sm" className="gap-1.5 text-destructive" onClick={() => void leaveRoom()}>
              <PhoneOff className="size-3.5" />
              <span className="hidden sm:inline">Leave</span>
            </Button>
          </div>
        </div>
      </header>

      <main className="page-wrap-wide py-5 sm:py-6">
        <div
          className={`grid gap-5 ${panelOpen ? "xl:grid-cols-[minmax(0,1fr)_360px]" : ""}`}
        >
          {/* ── stage column ───────────────────────────────────────── */}
          <section className="min-w-0 space-y-4">
            <div className="flex flex-wrap items-center gap-x-4 gap-y-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {PHASE_TABS.map((t, i) => (
                  <button
                    key={t.id}
                    disabled={!room || role !== "interviewer"}
                    onClick={() => {
                      if (!room) return;
                      fetch(`/api/live?code=${room.code}`, {
                        method: "PATCH",
                        headers: { "Content-Type": "application/json" },
                        body: JSON.stringify({ phase: t.id }),
                      }).catch(() => {});
                    }}
                    className={`chip ${phaseIndex === i ? "chip-active" : ""} ${
                      role === "interviewer" ? "" : "cursor-default"
                    }`}
                  >
                    <span className="mr-0.5 font-mono text-[9px] opacity-50">0{i + 1}</span>
                    {t.label}
                  </button>
                ))}
              </div>
              <span className="mono-label ml-auto">{phaseLabel}</span>
            </div>

            <div className="card-surface overflow-hidden">
              {/* stage header */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-3 py-2 sm:px-4">
                <p className="mono-label">Stage</p>
                <div className="flex items-center gap-0.5">
                  {VIEWS.map((v) => (
                    <button
                      key={v.id}
                      onClick={() => setView(v.id)}
                      className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1.5 text-[12px] transition-colors ${
                        view === v.id
                          ? "bg-muted font-semibold text-foreground"
                          : "text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                      }`}
                    >
                      <v.icon className="size-3.5" />
                      <span className="hidden sm:inline">{v.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* stage body */}
              {view === "video" ? (
                <div className="p-3 sm:p-4">
                  <div
                    className={`relative h-[clamp(300px,54vh,600px)] w-full overflow-hidden rounded-xl border border-border ${
                      av.remoteStream ? "bg-black" : "dot-grid bg-muted/40"
                    }`}
                  >
                    <CameraTile
                      stream={av.remoteStream}
                      muted={false}
                      name={remoteName}
                      presenting={av.remotePresenting}
                      className="size-full"
                    />

                    <div
                      className={`absolute bottom-3 right-3 w-[min(38%,180px)] overflow-hidden rounded-lg border shadow-sm ${
                        av.localStream ? "border-white/15 bg-black" : "border-border bg-card"
                      }`}
                    >
                      <div className="aspect-[4/3]">
                        {av.sharing && av.screenStream ? (
                          <CameraTile
                            stream={av.screenStream}
                            muted
                            name="Your screen"
                            presenting
                            size="sm"
                            className="size-full"
                          />
                        ) : (
                          <CameraTile
                            stream={av.localStream}
                            muted
                            name={side}
                            self
                            camOn={av.camOn}
                            size="sm"
                            className="size-full"
                          />
                        )}
                      </div>
                    </div>

                    {!av.active && (
                      <div className="absolute inset-x-3 bottom-3 flex flex-wrap items-center gap-2.5 rounded-lg border border-border bg-card/95 px-3 py-2 text-[12px] text-foreground shadow-sm backdrop-blur sm:inset-x-auto sm:left-1/2 sm:-translate-x-1/2">
                        <span className="max-w-[38ch] leading-snug">
                          {av.error ??
                            (av.connecting
                              ? "Connecting your camera…"
                              : "Camera and mic are off.")}
                        </span>
                        <Button
                          size="sm"
                          onClick={() => av.start(true)}
                          disabled={av.connecting}
                          className="gap-1.5"
                        >
                          <Video className="size-3.5" />
                          Turn on
                        </Button>
                      </div>
                    )}
                  </div>
                </div>
              ) : (
                <div className="p-3 sm:p-4">
                  <div className="mb-3 flex gap-2">
                    <div className="h-20 w-32 overflow-hidden rounded-lg border border-border">
                      <CameraTile
                        stream={av.remoteStream}
                        muted={false}
                        name={remoteName}
                        size="sm"
                        presenting={av.remotePresenting}
                        className="size-full"
                      />
                    </div>
                    <div className="h-20 w-32 overflow-hidden rounded-lg border border-border">
                      <CameraTile stream={av.localStream} muted name={side} self camOn={av.camOn} size="sm" className="size-full" />
                    </div>
                  </div>

                  <div className="overflow-hidden rounded-xl border border-border">
                    <div className="flex flex-wrap items-center gap-2 border-b border-border bg-muted/30 px-3 py-2">
                      <p className="mono-label">{view === "code" ? "Shared code" : "Whiteboard"}</p>
                      <span className="ml-auto flex items-center gap-2">
                        {view === "code" && (
                          <>
                            <select
                              aria-label="Language"
                              value={lang}
                              onChange={(e) => changeLang(e.target.value)}
                              disabled={tabDisabled || role !== "interviewer"}
                              className="h-8 rounded-full border border-border bg-card px-3 text-[12px] outline-none focus:border-foreground/30"
                            >
                              {LIVE_LANGS.map((l) => (
                                <option key={l.value} value={l.value}>
                                  {l.label}
                                </option>
                              ))}
                            </select>
                            <Button
                              size="sm"
                              disabled={tabDisabled || running}
                              onClick={() => void runShared()}
                              className="gap-1.5"
                            >
                              {running ? <Loader2 className="size-3.5 animate-spin" /> : <Play className="size-3.5" />}
                              Run
                            </Button>
                          </>
                        )}
                      </span>
                    </div>

                    {view === "code" ? (
                      <>
                        <div className="relative h-[clamp(300px,44vh,520px)] w-full bg-[#272822]">
                          <div className="absolute inset-0">
                            <AceEditor
                              language={aceModeFor(lang)}
                              theme="monokai"
                              defaultCode={seedCode}
                              onValueChange={handleCodeChange}
                              onLoad={(editor) => {
                                editorRef.current = editor;
                                // room arrived before the editor mounted
                                if (localCode.current && editor.getValue() !== localCode.current) {
                                  editor.setValue(localCode.current, 1);
                                }
                              }}
                              onRun={() => void runShared()}
                              height="100%"
                              fontSize={13}
                            />
                          </div>
                        </div>
                        <div className="border-t border-border bg-muted/30 px-3 py-2.5 font-mono text-[12px] leading-relaxed">
                          <p className="mb-1 flex items-center gap-2 font-sans text-[11px] font-semibold text-muted-foreground">
                            Output
                            {outputOwner && (
                              <span className="font-normal">· {outputOwner} ran this</span>
                            )}
                          </p>
                          <p className={shownRun ? (shownRun.ok ? "text-foreground" : "text-destructive") : "text-muted-foreground"}>
                            {running
                              ? "Running…"
                              : shownRun?.text ??
                                "Press Run to execute the shared code — both sides see the output."}
                          </p>
                          {localRun && remoteRun && (
                            <p className={`mt-1 ${remoteRun.ok ? "text-foreground" : "text-destructive"}`}>
                              {remoteRun.name}: {remoteRun.text}
                            </p>
                          )}
                        </div>
                      </>
                    ) : (
                      <div className="relative h-[clamp(300px,44vh,520px)] w-full bg-muted/20">
                        <LiveWhiteboard
                          isHost={role === "interviewer"}
                          strokes={strokes}
                          onStroke={(s: StrokePayload) => {
                            if (s.color === "CLEAR") {
                              setStrokes([]);
                              send("clear", {});
                              return;
                            }
                            setStrokes((prev) => [...prev, s]);
                            send("stroke", { stroke: s });
                          }}
                        />
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* dock */}
              <div className="flex flex-wrap items-center gap-1.5 border-t border-border bg-muted/20 px-3 py-2.5 sm:px-4">
                <Button
                  variant={av.active && !av.micOn ? "destructive" : "outline"}
                  size="icon"
                  onClick={() => startDevice(false)}
                  aria-label={av.active && !av.micOn ? "Unmute microphone" : "Mute microphone"}
                  title={av.active ? "Microphone" : "Start microphone"}
                >
                  {av.active && !av.micOn ? <MicOff className="size-4" /> : <Mic className="size-4" />}
                </Button>
                <Button
                  variant={av.active && !av.camOn ? "destructive" : "outline"}
                  size="icon"
                  onClick={() => startDevice(true)}
                  aria-label={av.active && av.camOn ? "Turn camera off" : "Turn camera on"}
                  title={av.active ? "Camera" : "Start camera"}
                >
                  {av.active && av.camOn ? <Camera className="size-4" /> : <CameraOff className="size-4" />}
                </Button>

                <Button
                  variant={av.sharing ? "destructive" : "outline"}
                  size="sm"
                  className="gap-1.5"
                  disabled={!av.active}
                  onClick={() => (av.sharing ? av.stopScreenShare() : void av.startScreenShare())}
                  title={av.active ? "Share your screen" : "Start your camera or mic first"}
                >
                  {av.sharing ? <MonitorOff className="size-3.5" /> : <Monitor className="size-3.5" />}
                  <span className="hidden sm:inline">
                    {av.sharing ? "Stop sharing" : "Share screen"}
                  </span>
                </Button>

                <span className="mx-1 h-5 w-px bg-border" />

                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => setView(view === "code" ? "video" : "code")}
                >
                  <Code2 className="size-3.5" />
                  <span className="hidden sm:inline">Shared code</span>
                </Button>
                <Button
                  variant="outline"
                  size="sm"
                  className="gap-1.5"
                  onClick={() => setView(view === "board" ? "video" : "board")}
                >
                  <PenTool className="size-3.5" />
                  <span className="hidden sm:inline">Board</span>
                </Button>
                <Button
                  variant={panelOpen ? "secondary" : "outline"}
                  size="sm"
                  className="gap-1.5"
                  onClick={() => setPanelOpen((v) => !v)}
                >
                  <MessageSquare className="size-3.5" />
                  <span className="hidden sm:inline">Panel</span>
                </Button>

                {role === "interviewer" && currentQuestion?.kind === "code" && (
                  <Button
                    variant="outline"
                    size="sm"
                    className="gap-1.5"
                    onClick={() => openCodingScreen()}
                  >
                    <Play className="size-3.5" />
                    <span className="hidden sm:inline">Open on their side</span>
                  </Button>
                )}

                <Button
                  variant="destructive"
                  size="sm"
                  className="ml-auto gap-1.5"
                  onClick={() => void leaveRoom()}
                >
                  <PhoneOff className="size-3.5" />
                  Leave room
                </Button>
              </div>
            </div>
          </section>

          {/* ── side panel ─────────────────────────────────────────── */}
          {panelOpen && (
            <aside className="card-surface flex min-h-[420px] flex-col overflow-hidden xl:sticky xl:top-[5.25rem] xl:h-[calc(100dvh-6.5rem)]">
              <div className="flex items-center gap-2 border-b border-border pr-1.5">
                <div className="flex flex-1 items-center gap-4 overflow-x-auto px-3.5">
                  {(role === "interviewer"
                    ? ([
                        ["questions", "Questions"],
                        ["notes", "Notes"],
                        ["score", "Score"],
                        ["chat", "Chat"],
                      ] as const)
                    : ([
                        ["current", "Question"],
                        ["chat", "Chat"],
                      ] as const)
                  ).map(([id, label]) => (
                    <button
                      key={id}
                      className="tab-underline shrink-0 !py-2.5 text-[12.5px]"
                      data-active={sideTab === id}
                      onClick={() => setSideTab(id as typeof sideTab)}
                    >
                      {label}
                      {id === "chat" && chat.length > 0 && (
                        <span className="ml-1.5 rounded-full bg-primary/12 px-1.5 py-0.5 text-[10px] font-semibold text-primary">
                          {chat.length}
                        </span>
                      )}
                    </button>
                  ))}
                </div>
                <button
                  onClick={() => setPanelOpen(false)}
                  aria-label="Close panel"
                  className="grid size-8 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
                >
                  <X className="size-4" />
                </button>
              </div>

              <div className="flex min-h-0 flex-1 flex-col overflow-auto p-3.5">
                {role === "interviewer" && sideTab === "questions" && (
                  <div className="grid gap-2.5">
                    <div className="rounded-xl border border-border bg-muted/40 p-3">
                      <p className="mono-label">{currentQuestion ? "Now asking" : phaseLabel}</p>
                      <p className="mt-1.5 text-[15px] font-semibold leading-snug">
                        {currentQuestion?.q ?? "Waiting for the candidate…"}
                      </p>
                    </div>

                    {currentQuestion?.kind === "code" && (
                      <button
                        onClick={() => openCodingScreen()}
                        className="flex items-center justify-between gap-3 rounded-xl border border-border bg-card px-3 py-2 text-left text-[12.5px] transition-colors hover:border-foreground/25"
                      >
                        <span className="min-w-0 truncate">
                          Open the coding screen for this question
                        </span>
                        <span className="shrink-0 text-[11px] font-semibold text-primary">Open</span>
                      </button>
                    )}

                    <div className="grid gap-1.5 pt-1">
                      <p className="mono-label">In this phase</p>
                      {room?.questions
                        .filter(
                          (q) => q.kind === room?.phase || q.kind === "intro" || q.kind === "open"
                        )
                        .slice(0, 6)
                        .map((q, i) => {
                          const used = q.q === currentQuestion?.q;
                          return (
                            <button
                              key={i}
                              disabled={tabDisabled}
                              onClick={() => {
                                if (q.kind === "code") openCodingScreen();
                                else toast(`Queued “${q.q}”`, { variant: "default" });
                              }}
                              className={`flex items-center justify-between gap-3 rounded-xl border px-3 py-2 text-left text-[12.5px] transition-colors ${
                                used
                                  ? "border-primary/35 bg-primary/8"
                                  : "border-border bg-card hover:border-foreground/25"
                              }`}
                            >
                              <span className="min-w-0 truncate">{q.q}</span>
                              <span className="mono-label shrink-0 !text-[8.5px]">
                                {used ? "Now" : q.kind}
                              </span>
                            </button>
                          );
                        })}
                    </div>
                  </div>
                )}

                {role === "interviewer" && sideTab === "notes" && (
                  <textarea
                    placeholder="Private notes. The candidate can't see these."
                    value={noteValue}
                    onChange={(e) => {
                      try {
                        sessionStorage.setItem("live-notes-" + room?.code, e.target.value);
                      } catch {
                        // ignore
                      }
                    }}
                    disabled={tabDisabled}
                    className="h-full min-h-56 w-full resize-none rounded-xl border border-border bg-card p-3 text-[13px] leading-relaxed outline-none placeholder:text-muted-foreground focus:border-foreground/30"
                  />
                )}

                {role === "interviewer" && sideTab === "score" && (
                  <div className="grid gap-3">
                    {["Communication", "Problem solving", "Code quality"].map((label) => (
                      <div key={label} className="rounded-xl border border-border bg-card px-3 py-2.5">
                        <p className="text-[12.5px] font-medium">{label}</p>
                        <div className="mt-1 flex gap-0.5" data-label={label}>
                          {Array.from({ length: 5 }, (_, i) => (
                            <button
                              key={i}
                              aria-label={`${label} ${i + 1}`}
                              onClick={(e) => {
                                const row = e.currentTarget.parentElement;
                                if (!row) return;
                                [...row.querySelectorAll<HTMLButtonElement>(".star")].forEach(
                                  (s, j) => s.classList.toggle("on", j <= i)
                                );
                              }}
                              className="star text-[18px] leading-none text-border transition-colors hover:text-primary aria-pressed:text-primary [&.on]:text-primary"
                            >
                              ★
                            </button>
                          ))}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {role === "candidate" && sideTab === "current" && (
                  <div className="grid gap-2.5">
                    <div className="rounded-xl border border-border bg-muted/40 p-3">
                      <p className="mono-label">{phaseLabel}</p>
                      <p id="candQ" className="mt-1.5 text-[15px] font-semibold leading-snug">
                        {currentQuestion?.q ?? "Waiting for the interviewer…"}
                      </p>
                    </div>
                    <p className="text-[12px] leading-relaxed text-muted-foreground">
                      Your interviewer can see your code and whiteboard live.
                    </p>
                  </div>
                )}

                {sideTab === "chat" && (
                  <div className="flex min-h-0 flex-1 flex-col">
                    <div className="flex-1 space-y-2 overflow-auto pb-3">
                      {log.length === 0 && (
                        <p className="px-1 py-6 text-center text-[12px] text-muted-foreground">
                          Messages here reach everyone in the room.
                        </p>
                      )}
                      {log.map((m, i) => (
                        <div
                          key={i}
                          className={`max-w-[88%] rounded-2xl px-3 py-2 text-[12.5px] leading-snug ${
                            m.mine ? "ml-auto bg-primary/10" : "bg-muted"
                          }`}
                        >
                          {!m.mine && (
                            <p className="mono-label !text-[8.5px]">{m.sender}</p>
                          )}
                          {m.text}
                        </div>
                      ))}
                      <div ref={logEnd} />
                    </div>
                    <div className="flex items-center gap-2 border-t border-border pt-3">
                      <Input
                        id="live-chat-input"
                        placeholder="Message…"
                        aria-label="Message"
                        className="h-9"
                        onKeyDown={(e) => {
                          if (e.key !== "Enter") return;
                          e.preventDefault();
                          const el = e.currentTarget;
                          const v = el.value.trim();
                          if (!v) return;
                          send("chat", { text: v, name: side });
                          setChat((prev) => [...prev, { sender: side, text: v }]);
                          el.value = "";
                        }}
                      />
                      <Button
                        size="icon"
                        onClick={() => {
                          const el = document.getElementById("live-chat-input") as HTMLInputElement | null;
                          if (!el) return;
                          const v = el.value.trim();
                          if (!v) return;
                          send("chat", { text: v, name: side });
                          setChat((prev) => [...prev, { sender: side, text: v }]);
                          el.value = "";
                        }}
                        aria-label="Send message"
                      >
                        <Send className="size-4" />
                      </Button>
                    </div>
                  </div>
                )}
              </div>
            </aside>
          )}
        </div>
      </main>
    </div>
  );
}
