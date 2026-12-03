"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import type { TextSplice } from "@/lib/text-op";
import type { PresenceMap } from "@/lib/live-presence";

export type RoomQuestion = {
  kind: "intro" | "theory" | "code" | "open";
  q: string;
  snippetId?: string;
  /** how long this question is meant to take, in minutes */
  minutes?: number;
  /** language the shared buffer switches to when this question comes up */
  language?: string;
};

export type LiveRoom = {
  code: string;
  phase: string;
  cursor: number;
  questions: RoomQuestion[];
  codeState: string | null;
  codeLang: string | null;
  /** start of the current question's clock, shared by both seats */
  questionStartedAt: string | null;
  /** `${phase}:${cursor}` the start belongs to */
  questionKey: string | null;
  interviewerId: string;
  interviewer: { username: string; name: string | null };
  candidate: { username: string; name: string | null } | null;
  candidateId: string | null;
};

export type Signal = { id: string; sender: string; type: string; payload: any };

/** a chat line as it is stored with the room (so a rejoin keeps the thread) */
export type StoredChat = { fromId: string; name: string; text: string; at: number };

/**
 * Per-browser-tab id: each open tab/code window joins the room as its own
 * listener, so two windows on the SAME account still exchange events.
 */
export function clientTabId(): string {
  try {
    const w = window as unknown as { __codevitTabId?: string };
    if (w.__codevitTabId) return w.__codevitTabId;
    w.__codevitTabId = `t_${Math.random().toString(36).slice(2)}${Date.now().toString(36)}`;
    return w.__codevitTabId;
  } catch {
    return "t_unknown";
  }
}

/**
 * Subscribes to a live room with a single coordinated heartbeat per tab:
 *  - waits on `/api/live/signal?code=&after=&wait=1`
 *  - refreshes `room` state from that same response whenever it returns
 *  - refreshes this tab's presence row on the same request (no extra loop)
 *  - keeps a slow standalone room-state refresh as a fallback so a quiet
 *    room does not go stale
 *
 * Do not add a separate 1-second `GET /api/live?code=` interval alongside
 * this loop — that is what caused the idle-request burst during live
 * interviews. See AGENTS.md → "Live interview room polling".
 */
export function useLiveRoom(code: string | null, onSignal?: (s: Signal) => void) {
  const [room, setRoom] = useState<LiveRoom | null>(null);
  const [error, setError] = useState<string | null>(null);
  /** which seats have a live tab right now (server-side, TTL'd) */
  const [presence, setPresence] = useState<PresenceMap>({ interviewer: false, candidate: false });
  /**
   * Board snapshot saved with the room (see `PATCH /api/live { board }`).
   * Set once, from the first room read, so a reload or rejoin paints what was
   * already drawn — without replaying the signal history that carries chat and
   * hellos.
   */
  const [initialBoard, setInitialBoard] = useState<unknown>(null);
  /** the saved chat thread, so a rejoin does not lose the conversation */
  const [initialChat, setInitialChat] = useState<StoredChat[] | null>(null);
  /** set when the board is too big to persist, so the UI can say so */
  const [boardError, setBoardError] = useState<string | null>(null);

  const handlerRef = useRef(onSignal);
  useEffect(() => {
    handlerRef.current = onSignal;
  }, [onSignal]);
  /** a new object every poll would re-render the room for nothing */
  const applyPresence = (next: PresenceMap | undefined) => {
    if (!next) return;
    setPresence((prev) =>
      prev.interviewer === next.interviewer && prev.candidate === next.candidate ? prev : next
    );
  };
  const boardTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const chatTimer = useRef<ReturnType<typeof setTimeout> | null>(null);
  const tabRef = useRef<string>("");

  useEffect(() => {
    if (!code) return;
    setInitialBoard(null);
    setInitialChat(null);
    setPresence({ interviewer: false, candidate: false });

    let alive = true;
    let after = 0;
    let seeded = false;
    let boardSeeded = false;
    let chatSeeded = false;
    let roomRefreshPending = false;
    const myTab = clientTabId();
    tabRef.current = myTab;

    /**
     * Merge a partial room payload into state. `lastSignalId` is transport
     * metadata, not room state, so it never lands in `room`.
     */
    const applyRoom = (partial: Record<string, unknown> | null | undefined) => {
      if (!partial) return;
      const { lastSignalId, ...rest } = partial as { lastSignalId?: number } & Record<string, unknown>;
      setRoom((prev) => (prev ? { ...prev, ...rest } : (rest as LiveRoom)));
      // Only the first snapshot moves the cursor: later ones describe our own
      // writes and would skip signals we have not handled yet.
      if (!seeded && typeof lastSignalId === "number") {
        after = lastSignalId;
        seeded = true;
      }
    };

    // refresh room state on its own slow clock (fallback when the room is quiet)
    const scheduleRoomRefresh = () => {
      if (roomRefreshPending) return;
      roomRefreshPending = true;
      setTimeout(() => {
        if (!alive) return;
        roomRefreshPending = false;
        refreshRoomState();
      }, 8_000);
    };

    const refreshRoomState = async () => {
      try {
        const res = await fetch(`/api/live?code=${code}`);
        if (!alive) return;
        if (res.ok) {
          const body = await res.json();
          applyRoom(body.room);
          // `lastSignalId` sits beside `room` in this response, so seed from
          // the envelope: starting at 0 replays the room's whole history.
          if (!seeded) {
            after = typeof body.lastSignalId === "number" ? body.lastSignalId : 0;
            seeded = true;
          }
          // A `locked` read is a preview for someone who is not in the room yet
          // (see GET /api/live): it carries no board or chat, so it must not
          // count as the snapshot or the seat could never paint its board.
          if (!boardSeeded && !body.locked) {
            boardSeeded = true;
            setInitialBoard(Array.isArray(body.board) ? body.board : []);
          }
          if (!chatSeeded && !body.locked) {
            chatSeeded = true;
            setInitialChat(Array.isArray(body.chat) ? body.chat : []);
          }
          applyPresence(body.presence as PresenceMap | undefined);
          setError(null);
        } else if (res.status === 404) {
          setError("Room not found");
        }
      } catch {
        /* transient — the next tick retries */
      }
    };

    // single long-lived loop: wait for signals, refresh room state from the
    // same response whenever it returns, keep the fallback clock running.
    const loop = async () => {
      while (alive) {
        try {
          const res = await fetch(
            `/api/live/signal?code=${code}&after=${after}&wait=1&tab=${encodeURIComponent(myTab)}`,
          );
          if (!res.ok) {
            // auth/session problems should back off, not spin on the
            // cheap poll path. Keep a short, capped retry instead.
            if (alive) {
              await new Promise((r) => setTimeout(r, res.status === 401 ? 5_000 : 2_000));
            }
            continue;
          }
          const data = await res.json();

          let refreshed = false;
          for (const s of data.signals) {
            if (Number(s.id) > after) after = Number(s.id);
            if (s.payload?.tabId === myTab) continue;
            delete s.payload?.tabId;
            handlerRef.current?.(s);
          }

          applyPresence(data.presence as PresenceMap | undefined);

          // room state is shipped on every signal response too - apply it
          // here so a quiet room still refreshes from this loop when
          // events arrive.
          // the signal response carries a PARTIAL room (phase, cursor, code
          // buffer, lang, questions…), so merge it — replacing would drop the
          // participants and the room code that the UI still needs.
          if (data.room) {
            applyRoom(data.room);
            setError(null);
            refreshed = true;
          }

          if (!refreshed) {
            scheduleRoomRefresh();
          }
        } catch {
          if (alive) {
            await new Promise((r) => setTimeout(r, 2_000));
          }
        }
      }
    };

    // Seed the cursor before the first signal request. Starting the loop at
    // `after=0` replayed the room's whole history on every mount.
    void (async () => {
      await refreshRoomState();
      if (!alive) return;
      scheduleRoomRefresh();
      void loop();
    })();

    return () => {
      alive = false;
    };
  }, [code]);

  // leaving drops this tab's presence immediately, so the other side sees it
  // now instead of waiting for the row to go stale
  useEffect(() => {
    if (!code) return;
    const tab = clientTabId();
    const announce = () => {
      try {
        void fetch("/api/live/signal", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          keepalive: true,
          body: JSON.stringify({ code, type: "presence", payload: { tabId: tab, leaving: true } }),
        });
      } catch {
        /* the TTL will clean it up */
      }
    };
    window.addEventListener("pagehide", announce);
    return () => {
      window.removeEventListener("pagehide", announce);
      announce();
    };
  }, [code]);

  /**
   * Persist the board with the room, coalescing bursts of strokes into one
   * write. Called from an effect that watches the shared element list.
   */
  const saveBoard = useCallback(
    (elements: unknown) => {
      if (!code) return;
      if (boardTimer.current) clearTimeout(boardTimer.current);
      boardTimer.current = setTimeout(() => {
        fetch(`/api/live?code=${code}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ board: elements }),
        })
          .then((res) => {
            if (res.status === 413) {
              setBoardError("Board too large to save — it will not survive a rejoin.");
            } else if (res.ok) {
              setBoardError(null);
            }
          })
          .catch(() => {
            setBoardError("Could not save the board — check your connection.");
          });
      }, 500);
    },
    [code]
  );

  /** persist the chat thread the same way (one row, replaced in place) */
  const saveChat = useCallback(
    (messages: StoredChat[]) => {
      if (!code) return;
      if (chatTimer.current) clearTimeout(chatTimer.current);
      chatTimer.current = setTimeout(() => {
        fetch(`/api/live?code=${code}`, {
          method: "PATCH",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ chat: messages.slice(-200) }),
        }).catch(() => {});
      }, 600);
    },
    [code]
  );

  /** re-read the saved board (used to repair a tab that missed signals) */
  const resyncBoard = useCallback(async (): Promise<unknown> => {
    if (!code) return null;
    try {
      const res = await fetch(`/api/live?code=${code}`);
      if (!res.ok) return null;
      const body = await res.json();
      return Array.isArray(body.board) ? body.board : null;
    } catch {
      return null;
    }
  }, [code]);

  const send = useCallback(
    (type: string, payload: Record<string, unknown> = {}) => {
      if (!code) return;
      fetch("/api/live/signal", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ code, type, payload: { ...payload, tabId: clientTabId() } }),
      }).catch(() => {});
    },
    [code]
  );

  /**
   * Push the shared code buffer.
   *
   * The room row keeps the full text (that is what a rejoin reads), while the
   * `code-op` signal carries only the splice you just made — sending whole
   * buffers made concurrent typing delete the other person's characters.
   * The sender's own tab is filtered out by the tab id in the signal loop.
   */
  const pushCode = useCallback(
    (text: string, splice?: TextSplice | null) => {
      if (!code) return;
      fetch(`/api/live?code=${code}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ codeState: text }),
      }).catch(() => {});
      if (splice) send("code-op", { splice });
      else send("code-op", { text });
    },
    [code, send]
  );

  /** Host picks the editor language for the room. */
  const pushLang = useCallback(
    (lang: string) => {
      if (!code) return;
      fetch(`/api/live?code=${code}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ codeLang: lang }),
      }).catch(() => {});
      send("lang", { lang });
    },
    [code, send]
  );

  return {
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
  };
}

export const PHASES = ["lobby", "intro", "theory", "coding", "open", "done"] as const;
export const PHASE_LABEL: Record<string, string> = {
  lobby: "Lobby",
  intro: "Introductions",
  theory: "Theory questions",
  coding: "Coding questions",
  open: "Open discussion",
  done: "Finished",
};
