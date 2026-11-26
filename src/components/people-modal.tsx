"use client";

import { useEffect, useMemo, useState } from "react";
import { createPortal } from "react-dom";
import Link from "next/link";
import { motion } from "motion/react";
import { ArrowUpRight, Loader2, UserPlus, Users, X } from "lucide-react";
import { Avatar } from "@/components/ui/primitives";
import { getJson } from "@/lib/api-cache";

export type Person = {
  id: string;
  username: string;
  name: string | null;
  image: string | null;
  bio: string | null;
  isFollowing: boolean;
  followsMe: boolean;
};

type Kind = "followers" | "following";

type Payload = {
  lists?: { followers?: Person[]; following?: Person[] };
};

/**
 * The people behind a counter. Clicking "Followers" or "Following" on a
 * profile used to be a dead number; this opens the actual list, and every row
 * walks through to that person's profile (where you can follow them).
 *
 * The list comes from /api/social?user=, which already answers for any
 * username and marks each row with the viewer's relationship to them.
 */
export function PeopleModal({
  username,
  kind,
  onClose,
}: {
  username: string;
  kind: Kind | null;
  onClose: () => void;
}) {
  const [mounted, setMounted] = useState(false);
  const [people, setPeople] = useState<Person[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [nonce, setNonce] = useState(0);

  useEffect(() => setMounted(true), []);

  const url = useMemo(
    () => `/api/social?user=${encodeURIComponent(username)}${nonce ? `&r=${nonce}` : ""}`,
    [username, nonce]
  );

  // Load on open, and keep the previous list while switching tabs so the
  // modal does not flicker empty.
  useEffect(() => {
    if (!kind) return;
    let alive = true;
    setFailed(false);
    getJson<Payload>(url)
      .then((data) => {
        if (!alive) return;
        const list = kind === "followers" ? data.lists?.followers : data.lists?.following;
        setPeople(list ?? []);
      })
      .catch(() => {
        if (alive) setFailed(true);
      });
    return () => {
      alive = false;
    };
  }, [kind, url]);

  // Escape closes; the page behind stays put.
  useEffect(() => {
    if (!kind) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const onKey = (event: KeyboardEvent) => {
      if (event.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => {
      document.body.style.overflow = previous;
      window.removeEventListener("keydown", onKey);
    };
  }, [kind, onClose]);

  if (!mounted) return null;

  const title = kind === "followers" ? "Followers" : "Following";
  const empty =
    kind === "followers"
      ? `Nobody follows @${username} yet.`
      : `@${username} is not following anyone yet.`;

  // Rendered only while open: an exit animation here left an invisible
  // full-screen layer in the DOM that swallowed clicks after closing.
  return createPortal(
    <>
      {kind && (
        <motion.div
          key="people-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.15 }}
          onMouseDown={(event) => {
            if (event.target === event.currentTarget) onClose();
          }}
          className="fixed inset-0 z-[130] grid place-items-center bg-black/55 p-4 backdrop-blur-sm"
        >
          <motion.div
            role="dialog"
            aria-modal="true"
            aria-labelledby="people-modal-title"
            initial={{ opacity: 0, y: 14, scale: 0.97 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 8, scale: 0.98 }}
            transition={{ type: "spring", bounce: 0.18, duration: 0.32 }}
            className="flex max-h-[80vh] w-full max-w-[420px] flex-col overflow-hidden rounded-2xl border border-border bg-card shadow-[0_24px_80px_rgba(0,0,0,0.35)]"
          >
            <div className="flex items-center gap-2.5 border-b border-border px-5 py-4">
              <Users className="size-4 text-muted-foreground" />
              <h2 id="people-modal-title" className="text-[15px] font-semibold tracking-[-0.01em]">
                {title}
                <span className="ml-2 font-mono text-[11.5px] font-normal text-muted-foreground">
                  @{username}
                </span>
              </h2>
              <button
                type="button"
                onClick={onClose}
                aria-label="Close"
                className="ml-auto grid size-8 shrink-0 place-items-center rounded-full text-muted-foreground transition-colors hover:bg-muted hover:text-foreground"
              >
                <X className="size-4" />
              </button>
            </div>

            <div className="min-h-[140px] flex-1 overflow-y-auto p-2">
              {failed ? (
                <div className="grid place-items-center gap-2 px-4 py-10 text-center">
                  <p className="text-[13px] text-muted-foreground">Could not load this list.</p>
                  <button
                    type="button"
                    onClick={() => setNonce((n) => n + 1)}
                    className="btn btn-outline h-8 px-3 text-[12px]"
                  >
                    Try again
                  </button>
                </div>
              ) : people === null ? (
                <div className="grid place-items-center py-12">
                  <Loader2 className="size-5 animate-spin text-muted-foreground" />
                </div>
              ) : people.length === 0 ? (
                <p className="px-4 py-10 text-center text-[13px] text-muted-foreground">{empty}</p>
              ) : (
                <ul>
                  {people.map((person) => (
                    <li key={person.id}>
                      <Link
                        href={`/u/${person.username}`}
                        onClick={onClose}
                        className="group flex items-center gap-3 rounded-xl px-3 py-2.5 transition-colors hover:bg-muted/50"
                      >
                        <Avatar name={person.name ?? person.username} image={person.image} size={36} />
                        <div className="min-w-0 flex-1">
                          <p className="flex items-center gap-1.5 truncate text-[13px] font-semibold">
                            {person.name ?? person.username}
                            {person.followsMe && (
                              <span className="shrink-0 rounded-full bg-primary/10 px-1.5 py-0.5 text-[9px] font-medium uppercase tracking-wide text-primary">
                                follows you
                              </span>
                            )}
                          </p>
                          <p className="truncate font-mono text-[11px] text-muted-foreground">
                            @{person.username}
                          </p>
                        </div>
                        {person.isFollowing ? (
                          <span className="mono-label !text-[9px]">following</span>
                        ) : (
                          <UserPlus className="size-3.5 shrink-0 text-muted-foreground" />
                        )}
                        <ArrowUpRight className="size-3.5 shrink-0 text-muted-foreground transition-transform duration-300 group-hover:-translate-y-0.5 group-hover:translate-x-0.5 group-hover:text-primary" />
                      </Link>
                    </li>
                  ))}
                </ul>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </>,
    document.body
  );
}
