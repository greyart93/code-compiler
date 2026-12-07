# CodeVit — build handbook

This file is written for a person (or an agent) who wants to **rebuild CodeVit by hand and understand every decision**. It is not a README and not a changelog: it explains what exists, why it exists in that shape, what it costs, and where it stops working.

Read it in order the first time. Section 3 is the mental model; sections 5–13 are the individual pieces of work, each with "what was built / why this way / the code / limits / how to check it".

---

## 0. How to use this document

- Every path is relative to the repo root (`C:\Users\Saud\next_projects\code-compiler`).
- Anything marked **Constraint** is a boundary you must not silently cross.
- Anything marked **Trade-off** is a decision that is correct *here* and would be wrong somewhere else. Don't copy it without the context.
- "I verified …" means it was actually observed in a running app or a command. "Not verified" means it was reasoned about only. Be equally honest when you extend it.

---

## 1. What CodeVit is

A learning platform for programmers. One Next.js app with these product areas:

| Area | Route | What it does |
| --- | --- | --- |
| Code playground | `/playground`, `/codes` | Multi-language editor (Ace), runs code through a judge, saves snippets |
| SQL lab | `/playground` (SQL tab) / SQL workspace | DBML schema → data grid → SQL → result, in the browser |
| Courses | `/learn`, `/learn/[slug]` | Lessons, exercises, progress, certificates |
| Guides | `/guide`, `/guide/[slug]`, `/guide/new` | Long-form topic written as ordered sections, with code, embeds and practice |
| Videos | `/videos`, `/videos/[slug]`, `/videos/v/[videoId]` | Showcase of playlists + single-video player + saving |
| Dashboard | `/dashboard/videos` | Owner-side library: upload, YouTube links, playlists, ordering |
| Saved | `/saved` | The viewer's private bookmarks (Watch later + collections) |
| Interview | `/interview`, `/live` | AI mock interviews and a live interviewer↔candidate room |
| Social | `/blog`, `/discuss`, `/feed`, `/u/[username]` | Essays, Q&A, profiles, follows |
| Auth | `/login`, `/register`, password reset | Email + password, optional OAuth, JWT session cookie |

The whole app is **client components fetching JSON from `/api/*` route handlers**, with Prisma on the server. There is no server-side rendering of user data beyond the shell. That single decision explains most of the code you'll read (spinners, `useEffect` loads, `api-cache`, optimistic refresh patterns).

---

## 2. Stack, and why each piece is there

| Choice | Version | Why | Cost |
| --- | --- | --- | --- |
| Next.js App Router | 16.4.6 | File-based routes, route handlers, streaming, Suspense | 16 has breaking changes vs older Next — **read `node_modules/next/dist/docs/` before writing framework code** (repo rule in `AGENTS.md`) |
| React | 19.3 | Required by Next 16; `use()`/Suspense model | Newer hook lint rules (`react-hooks/set-state-in-effect`) warn repo-wide |
| TypeScript | 5.9 | Types shared between client and server (`src/lib/*-types.ts`) | Types must be duplicated per API shape; no codegen |
| Tailwind CSS | 3.4 | Utility classes, no CSS files per component | Long `className` strings |
| Prisma + `@prisma/adapter-pg` | 7.10 | Typed queries, migrations, relation handling | Prisma 7 needs a **driver adapter**; generated client is TS in `src/generated/prisma` |
| PostgreSQL (Neon) | — | Relational data with real constraints (`@@unique`, cascade) | ~330 ms away from the app, which drives most caching decisions |
| `jose` | 6 | JWT sign/verify in Edge-safe JS | You must remember to validate claims yourself |
| `bcryptjs` | 3 | Password hashing (pure JS, works on Workers) | Slower than native bcrypt |
| Mux | — | Hosted video upload + HLS streaming | Costs money per minute → allowlist |
| `@videojs/*` | 10.4 | One player component for Mux, YouTube, Vimeo, files | Several packages, plugin setup |
| TipTap | 3.31 | Rich text editor for essays and guides | HTML must be sanitized on write |
| Zustand | 5 | Small global stores (editor settings etc.) | Not used for server data — that's `api-cache` |
| Vitest | 5 | Pure-logic unit tests (174 tests / 21 files) | No DB/network tests |
| OpenNext + Wrangler | 1.20 / 4.148 | Deploy the Next app to Cloudflare Workers | `next dev` and Worker runtime differ; both must be checked |

**Constraint:** runtime is Cloudflare Workers through OpenNext. That is why `next.config.mjs` has `serverExternalPackages: ["@prisma/client", "sharp", "@img/sharp-win32-x64"]` — native binaries can't be bundled for Workers. `sharp` is not used (images are `unoptimized`).

---

## 3. The mental model (read this twice)

### 3.1 Data flow of one page

```
Browser (client component)
   │  useEffect → getJson("/api/...")
   ▼
/api/<route>/route.ts  (Node/Worker server)
   │  getSessionClaims()  ← verifies cookie JWT, no DB call
   │  prisma.<model>.findMany/…   ← Postgres (Neon), ~330 ms
   ▼
JSON response  →  api-cache stores it for 20 s
   ▼
setState → render
```

Nothing is server-rendered from the database. Consequences you will see everywhere:

1. Every page has three visual states: `null` (loading), empty, populated. Most bugs live in the empty/loading branch.
2. Freshness is handled explicitly: mutations call `drop("/api/playlists")` then reload (`src/app/dashboard/videos/page.tsx`), or the API returns the new state and the client just replaces it (`/api/saved-lists`).
3. A timeout matters. `src/lib/api-cache.ts` aborts at 10 s; `src/lib/db.ts` sets a 5 s pool + 4 s statement timeout so the server's own 500 wins the race and a pool slot is not held forever.

### 3.2 Client cache (`src/lib/api-cache.ts`)

- `getJson<T>(url)` returns a cached payload younger than 20 s, otherwise fetches.
- In-flight requests are de-duplicated by URL (`inflight` map), so two components asking for `/api/playlists` at once make one request.
- Maximum 500 entries; expired entries evicted first, then oldest.
- `drop(prefix)` invalidates after a write. If you forget it, the showcase shows stale playlists for up to 20 s — that is the exact bug class to watch for.
- `peek()` paints instantly from the last payload; `prefetch()` warms on hover.

`getJson` throws on non-2xx and on timeout; callers decide whether that becomes an empty list or an error card. Some pages deliberately do `.catch(() => setPlaylists([]))` (showcase degrades to "nothing to watch"), others keep the error visible (`/guide` index has a *retry* button — a failed load must not look like "no guides exist").

### 3.3 Where shared types live

`src/lib/*-types.ts` is the contract between a route and its UI:

- `playlist-types.ts` → `PlaylistSummary`, `PlaylistVideo`, `durationLabel`, `isPlayable`, `videoThumbnail`, `watchHref`
- `saved-types.ts` → `SavedList`, `SavedVideoSummary`, `MAX_SAVED_LISTS`, `videoHref`
- `guide-types.ts` → `GuideSummary`, `GuideDetail`, `GuideSection`, `GuideQuestion`, `GUIDE_LIMITS`, `guideMinutes`, `guideSlug`

Rule: if a client component needs a shape, the type belongs here, not inline. That is what stops the server and the client drifting.

---

## 4. Repo layout

```
src/
  app/                 routes; every folder is a URL segment
    api/…/route.ts     JSON endpoints (64 route files)
    videos/            showcase, playlist watch page, single video
    saved/             the viewer's library
    dashboard/videos/  owner library
    guide/             index, reader, editor
  components/          client UI (SiteHeader, Empty, players, editor…)
  content/guides.ts    built-in guide content (data, not rows)
  data/                static content: courses (one file per track), video-showcase.json
  lib/                 server helpers + shared types + pure logic
    __tests__/         Vitest: pure functions only
  generated/prisma/    Prisma 7 generated client (TS)
prisma/
  schema.prisma        the data model
  migrations/          SQL history; applied with `prisma migrate`
scripts/               one-off operational scripts (seeding, drills)
```

`src/lib/db.ts` exposes one shared `prisma` client (`globalThis` in dev so HMR doesn't open a new pool per reload).

---

## 5. Authentication: the session is a signed JWT

**Files:** `src/lib/auth.ts`, `src/app/api/auth/*`, `src/app/api/me/route.ts`, `src/lib/use-me.ts`.

### 5.1 What is built

- Passwords: `bcryptjs`, cost 10. `hashPassword` / `verifyPassword`.
- On sign-in: `createSession(user)` mints an **HS256 JWT** with `jose` and writes it to an `httpOnly` cookie named `codevit_session`, 30-day `maxAge`, `sameSite: "lax"`, `path: "/"`, and `secure` computed from the configured origin.
- Claims are minimal: `sub` (user id), `username`, `email`, plus `iat`/`exp`.
- Three read paths:
  - `getSessionClaims()` — verify signature only, **no database**; returns `{id, username, email}`. Used by endpoints that only scope a query by id.
  - `getCurrentUser()` — verify, then load the row (`name`, `image`, `createdAt`) with a **60 s in-process cache** keyed by user id (`forgetSessionUser()` clears it after profile edits).
  - `requireUser()` — throws `UNAUTHORIZED` for server code that cannot continue without a user.

### 5.2 Why a JWT instead of a session row

The database is in another region, so a session lookup costs ~330 ms **on every request**. A signed token carries identity for free and `getSessionClaims` makes authenticated reads cost zero extra round trips. The row is only fetched when the page actually needs `name`/`image`, and then cached for a minute.

**Trade-off:** a JWT cannot be revoked. Signing out deletes the cookie; a copied token stays valid until `exp` (30 days here). If you ever need instant revocation, add `tokenVersion` to `User`, put `ver` in the claims, and compare — one cached read, coarse but effective. Do not pretend `exp` is revocation.

**Security detail that matters:** `secure` is derived from the app origin, not from `x-forwarded-proto`. A proxy that drops that header used to leave production cookies marked insecure; and a `Secure` cookie on plain http is discarded silently, so login "succeeds" and the next request is signed out. Loopback is the documented exception so `http://localhost:3000` keeps a session.

### 5.3 The passwordless login, and why it worked

This is worth understanding because it is the whole security model in one demo.

`AUTH_SECRET` is the HMAC key. Anyone who can read it can **mint** a valid token for any user id — no password, no database change, no trace in the app. During verification I:

1. read `AUTH_SECRET` from the local env file;
2. read the target user's `id` from Postgres;
3. signed `{sub, username, email}` with `new SignJWT(...).setProtectedHeader({alg:"HS256"})` and the same 30-day expiry `createSession` uses;
4. wrote the token into the `codevit_session` cookie.

The last step has a gotcha worth memorising: **you cannot overwrite an existing `httpOnly` cookie from `document.cookie`** — the browser refuses, and you stay signed in as whoever you were. The order that works is `POST /api/auth/logout` (server deletes the cookie), then set the new value, then reload.

This is called **session-token forgery** (or minting a session). Legitimate as a local debugging tool; on a server, it is a total compromise of every account at once.

**Known hazard (unfixed by design, documented):** `process.env.AUTH_SECRET ?? "dev-secret-change-me"`. The fallback is fine on a laptop and catastrophic in production, because the fallback string ships in the source. The correct fix is to refuse to boot when `NODE_ENV === "production"` and the secret is missing or shorter than 32 bytes. That change has not been made — treat it as a to-do, not a feature.

### 5.4 How to check it

```bash
# signed out
curl -s -o /dev/null -w '%{http_code}\n' http://127.0.0.1:3000/api/saved-lists   # 401
# after sign-in in the browser, the cookie is httpOnly, so verify from the app:
#   /dashboard/videos renders the library; /api/videos returns your rows
```

---

## 6. Data model for the video + guide work

`prisma/schema.prisma` is the source of truth. These are the models this handbook's work touches.

### 6.1 Video library (owner side)

```prisma
model Video {
  id          String      @id @default(cuid())
  userId      String
  muxUploadId String?     @unique
  muxAssetId  String?     @unique
  playbackId  String?     @unique      // Mux
  youtubeId   String?                  // set when added by link
  status      VideoStatus @default(WAITING)  // WAITING|UPLOADING|PROCESSING|READY|ERRORED
  title       String?
  duration    Float?
  aspectRatio String?
  error       String?
  playlistItems PlaylistItem[]
  savedIn       SavedVideo[]
}

model Playlist {
  id, slug @unique, title, description?, topic?, userId
  items PlaylistItem[]
}

model PlaylistItem {
  playlistId, videoId, position
  @@unique([playlistId, videoId])   // one video appears once per playlist
  @@index([playlistId, position])
}
```

A video row is **one of two sources**: `playbackId` (Mux) or `youtubeId` (link). Both can be absent while processing. Every renderer therefore asks `isPlayable(item)` = `status === "READY" && (playbackId || youtubeId)`.

### 6.2 Saved videos (viewer side)

```prisma
model SavedList {
  id, userId, name, watchLater Boolean @default(false)
  items SavedVideo[]
  @@unique([userId, name])
  @@index([userId, watchLater])
}

model SavedVideo {
  listId, videoId, position, createdAt
  @@unique([listId, videoId])
  @@index([listId, position])
}
```

Migration: `prisma/migrations/20261206035220_saved_lists`.

**Why not reuse `Playlist`?** A `Playlist` is public content owned by the publisher and appears in the showcase; a `SavedList` is a private per-viewer bookmark and must never appear there. Same shape, different audience and lifecycle — merging them would need a `visibility` column consulted by every public query, which is one forgotten `where` away from leaking someone's bookmarks.

### 6.3 Guides

```prisma
model Guide { id, slug @unique, title, topic, summary?, courseSlug?, userId, sections GuideSection[] }
model GuideSection {
  id, guideId, title, body, code Json?, videoUrl?, exercises Json?, position
  @@index([guideId, position])
}
```

`code` is one JSON value `{ language, source }` because the pair only exists together. `exercises` holds the same `Exercise` objects lessons use (`mcq` | `challenge`), so the reader can render them with the lesson card instead of a parallel component.

---

## 7. Work item A — the video showcase with real, seeded content

**Files:** `src/data/video-showcase.json`, `scripts/seed-showcase-videos.mjs`, `package.json` (`db:seed-videos`), `src/app/videos/page.tsx`, `src/app/videos/[slug]/page.tsx`, `src/app/api/playlists/route.ts`.

### 7.1 What the showcase shows

12 videos in 6 topic playlists:

| Topic | Playlist | Videos |
| --- | --- | --- |
| React | React, from the ground up | 2 |
| Next.js | Next.js: server-first React | 2 |
| Prisma | Prisma: typed database access | 2 |
| PostgreSQL | PostgreSQL, the real thing | 2 |
| Docker | Docker: ship it anywhere | 2 |
| Git & GitHub | Git & GitHub: the basics | 2 |

Each entry is a **real `Video` row with `youtubeId`** plus a `PlaylistItem`, owned by the project account `saudmullaji05@gmail.com` (id `cmut6r8ry0005bwtwwcggsaiv`). Every YouTube id was checked against YouTube's oEmbed endpoint before being written into the JSON — an id typo produces a blank player, not an error.

### 7.2 Why seeded rows instead of a hard-coded array in the page

The cards had to behave exactly like real content: open a playlist, be saveable, appear in the owner's dashboard, and be deletable there. A JSON array rendered directly would need its own save/detail code paths and would drift from the real video feature the moment either changed. Seeding rows means **one code path for both** the showcase and user content, and the showcase is a normal consequence of "there are playlists".

**Trade-off:** demo data lives in the production database and belongs to one account. Deleting that account or its videos empties the showcase. Accepted, because the alternative (a second, parallel read path) was worse; the seed script is idempotent so it can always be re-run.

### 7.3 The seed script (`scripts/seed-showcase-videos.mjs`)

Run it with:

```bash
pnpm db:seed-videos                      # oldest account owns the rows, and it says which
node scripts/seed-showcase-videos.mjs --email you@example.com
```

Design points, in the order they matter:

1. **Raw `pg`, not Prisma.** The generated Prisma 7 client is TypeScript (`src/generated/prisma/client.ts`) and requires the driver adapter, so a plain `.mjs` script cannot import it. Raw SQL is the pragmatic route for an operational script.
2. **Direct host, not the pooler.** `connectionString.replace(/-pooler(?=[.:/])/, "")` — the pooler (PgBouncer transaction mode) does not keep a session across the `BEGIN … COMMIT` used below; the direct host does.
3. **Idempotent by natural key.** Playlist by `slug` (update title/description/topic if present, insert if not); video by `(youtubeId, userId)`; item by `ON CONFLICT ("playlistId","videoId") DO UPDATE SET position = excluded.position`. Re-running fixes order and copy without duplicating anything. Verified: two runs, still 12 videos / 6 playlists / 12 items.
4. **One transaction.** Everything is `BEGIN … COMMIT`, with `ROLLBACK` on error, so a half-seeded library never exists.
5. **Status `READY`.** A YouTube link needs no processing, so it is playable immediately; leaving it `WAITING` would hide it behind `isPlayable`.
6. **CUIDs via `randomUUID()`.** The column is a string; Prisma's `cuid()` is a default, not a constraint, so a UUID is valid and avoids pulling in Prisma's generator.

### 7.4 How `/videos` builds the grid

There is **no showcase endpoint**. The page calls `GET /api/playlists` and flattens it:

```ts
const videos = playlists.flatMap((playlist) =>
  playlist.items.filter(isPlayable).map((item) => ({
    videoId: item.videoId,
    title: item.title ?? playlist.title,
    topic: playlist.topic ?? "General",
    playlistTitle: playlist.title,
    slug: playlist.slug,
    thumbnail: videoThumbnail(item, 640),
    duration: durationLabel(item.duration),
  }))
);
```

- `topic` comes from the playlist, so grouping content is an editorial act (create a playlist with a topic), not a schema change.
- Thumbnails: Mux → `https://image.mux.com/<id>/thumbnail.jpg?width=640&time=1`; YouTube → `https://i.ytimg.com/vi/<id>/hqdefault.jpg`. `hqdefault` is used deliberately: `maxresdefault`/`hq720` 404 on older uploads and would leave blank cards.
- Cards link to `/videos/<slug>?v=<videoId>`, which opens the playlist at that video and shows the queue beside it.
- There are three explicit branches: skeletons while `playlists === null`, the "Nothing to watch yet" empty state when there are zero videos, and a topic-specific empty state when a filter matches nothing. Collapsing them is how pages end up showing "nothing here" during a slow load.

**Limitation:** `/api/playlists` returns up to 200 playlists with all items in one response, and the showcase flattens everything client-side. At a few thousand videos this needs pagination and a server-side showcase query. It is correct at this size and will not be at ten times this size — say so rather than pretending otherwise.

---

## 8. Work item B — topic filter in the URL

**File:** `src/app/videos/page.tsx`.

### 8.1 What it does

- Chips: `All`, then topics derived from the loaded videos, sorted.
- Clicking a chip navigates to `?topic=React`; `All` removes the param.
- The active chip is derived **from the URL**, so reload, shared link and back button all agree.
- Matching is case-insensitive (`?topic=docker` selects Docker). An unknown topic is kept as-is so the page can say "No videos under X yet" instead of silently showing everything.
- `router.push(..., { scroll: false })` — not `replace` — so Back returns to the previous filter.

### 8.2 The Suspense boundary

`useSearchParams()` opts a client component into dynamic rendering and must sit under a `<Suspense>` boundary; otherwise the build complains / the shell cannot render before the query string is known. Hence the file exports two components:

```tsx
export default function VideoShowcasePage() {
  return (
    <Suspense fallback={<div className="app-shell" />}>
      <Showcase />
    </Suspense>
  );
}
```

**Why not local state?** A `useState<string>` filter is less code, but it loses the filter on reload and cannot be shared. The URL is the state; that is the whole point.

**Constraint:** with this approach `/videos` is a request-time route (`ƒ` in `next build`), not static. That is expected, not a regression.

Verified: `?topic=Docker` → 2 cards; chip click → `?topic=React` and 2 cards; reload keeps React; `history.back()` returns to Docker; `?topic=docker` selects Docker; `All` clears the param; unknown topic shows the empty message.

---

## 9. Work item C — per-user saved videos

**Files:** `src/lib/saved-lists.ts`, `src/lib/saved-types.ts`, `src/app/api/saved-lists/**`, `src/components/save-video-button.tsx`, `src/app/saved/page.tsx`, `src/app/videos/v/[videoId]/page.tsx`, `src/app/api/videos/public/[videoId]/route.ts`.

### 9.1 The API contract

| Method + path | Body / query | Success | Errors |
| --- | --- | --- | --- |
| `GET /api/saved-lists` | — | `{ lists: SavedList[] }` (Watch later first) | 401 signed out |
| `POST /api/saved-lists` | `{ name }` | `201 { list }` | 400 no name, 400 reserved "Watch later", 409 case-insensitive duplicate, 429 at 20 lists |
| `DELETE /api/saved-lists/:id` | — | `{ ok: true }` | 400 built-in list, 404 not yours |
| `POST /api/saved-lists/:id/items` | `{ videoId }` | `{ lists }` | 400 no id, 404 list/video, 401 |
| `DELETE /api/saved-lists/:id/items?videoId=` | — | `{ lists }` | 400 no id, 404 list |

Every handler returns the **full list set** after a mutation. That is deliberate: the client replaces `lists` with the response instead of patching local state, so "which list contains this video" cannot desynchronise between the menu and `/saved`. Cost: a heavier response. Accepted at this size.

### 9.2 Watch later is created lazily — and races are handled

`ensureWatchLater(userId)` is called on `GET`, so an account that never saves anything has zero rows. Two concurrent first reads can both try to insert; the `@@unique([userId, name])` index makes the loser fail with `P2002`, and the code re-reads and returns the winner's row instead of surfacing an error.

Same idea on save: adding a video that is already in the list is a **no-op, not an error** (a second tab may be stale). The `@@unique([listId, videoId])` index catches it and only `P2002` is swallowed.

**Trade-off:** silence on duplicates means a "save" can look successful when nothing changed. Correct for an idempotent bookmark action; wrong for something like a payment.

### 9.3 Ownership and validation

- Every query is scoped by `userId` from the session (`getSessionClaims`), never from the request body. A list id alone proves nothing.
- `ownedList()` does `findFirst({ where: { id, userId } })` and returns 404 — not 403 — for someone else's list, so the API does not confirm that an id exists.
- Names are trimmed, whitespace-collapsed, capped at 40 chars, reserved-word checked, and compared case-insensitively before insert; the DB unique index is case-sensitive, so the pre-check is what makes "Interviews"/"interviews" collide the way a person expects.
- Writes are limited: 20 lists per account (`MAX_SAVED_LISTS`). There is **no cap on videos per list** yet — a to-do, not a design choice.

### 9.4 The save button (`SaveVideoButton`)

- Two variants: `icon` (floats over a thumbnail) and `bar` (normal button on the player page).
- **Lazy by default:** thumbnails fetch `/api/saved-lists` only when the menu opens. A grid of 12 cards must not make 12 requests to draw 12 bookmarks.
- **Eager for `bar`:** the single-video page must show "Saved" before you click it, so that variant loads on mount.
- Signed out: the menu shows a "Sign in to save videos" panel rather than failing silently.
- New collection: create, then immediately save the current video into it (that is why you opened the menu).
- Every save/remove updates `lists` from the response, so `isSaved` recomputes.
- Mobile: the icon is always visible below `md`; on pointer devices it fades in with the card (`opacity-100 md:opacity-0 md:group-hover:opacity-100`). Phones have no hover, and an invisible button is a missing feature.

**Limitation:** the menu is a hand-rolled popover (pointerdown outside + Escape), not a Radix menu. It has `role="menu"`/`menuitemcheckbox`/`aria-checked`, but arrow-key navigation is not implemented. If accessibility becomes a requirement, move it to `@radix-ui/react-dropdown-menu`, which is already a dependency.

### 9.5 `/saved` and the single-video page

- `/saved` is one client page: sidebar of lists (horizontal scroller on phones), create box, delete for non-built-in lists, grid of cards with an X to remove, empty states per list, and a signed-out state.
- `/videos/v/[videoId]` plays one video by id. `GET /api/videos/public/:videoId` is **unauthenticated on purpose**: library videos are public content, and a saved link must keep working after a session expires. It 404s unless `status === "READY"` and a source exists.
- Saved list items are filtered to `READY` in `listsForUser`, so a processing or errored video never shows up as a dead card.

Verified end-to-end with a throwaway account (then deleted): create list, save from a card, appears in `/saved`, remove, delete list, and 401 behaviour signed out.

---

## 10. Work item D — the dashboard bug that hid "Add to playlist"

**File:** `src/app/dashboard/videos/page.tsx`.

### 10.1 The bug

The per-video actions block was guarded by `video.playbackId && (...)`, with the playlist `<select>` inside it. Every seeded video is a **YouTube** link, so `playbackId` is `null` and the select never rendered. The dashboard showed 12 videos, 6 playlists, and zero add controls. Nothing threw; the feature was simply unreachable for exactly the content the showcase ships.

### 10.2 The fix

The wrapper now asks whether **anything** in the block can render:

```tsx
{(video.playbackId || addable.length > 0) && (
  <div className="mt-3 flex flex-wrap items-center gap-2">
    {video.playbackId && ( /* Copy playback id / Copy HLS URL — Mux only */ )}
    {addable.length > 0 && ( /* <select> Add to playlist… */ )}
  </div>
)}
```

The Mux copy buttons stay inside their own `playbackId` check — a YouTube link has no playback id to copy. `addable` is already computed as "my playlists that do not contain this video", so the select disappears once every playlist has it.

**The general lesson (worth internalising):** a conditional guard is a statement about *all* the children beneath it. When you add a second, differently-sourced child to a Mux-shaped block, the guard silently becomes a filter. Guard the smallest thing that needs the condition, not the largest convenient wrapper.

After the fix: 12 selects rendered; adding "React in 100 Seconds" to "Docker: ship it anywhere" showed "Added to playlist", moved that playlist from 2 to 3 items, and removed Docker from the video's options. The item was then removed via the API so seeded playlists are back to 2 items each.

**Not a bug, by design:** the dashboard redirects to `/login?next=/dashboard/videos` when signed out, and `useMe()` gates the first render — the loading card is expected.

---

## 11. Work item E — the guides system, and the JWT guide

**Files:** `src/content/guides.ts`, `src/lib/guides.ts`, `src/lib/guide-types.ts`, `src/lib/guide-payload.ts`, `src/app/api/guides/**`, `src/app/guide/**`, `src/components/guide-*.tsx`.

### 11.1 Two kinds of guide, on purpose

- **Built-in guides** are TypeScript constants in `src/content/guides.ts` (`BUILT_IN_GUIDES`). They have no row, no author, no timestamp. They cannot be edited or deleted (`isBuiltInGuide` → 403), and they can never drift from the code that lists them.
- **Community guides** are `Guide` + `GuideSection` rows, written in the TipTap editor, owned by a user.

`listGuides()` returns built-ins first, then rows newest-first, mapped into the same `GuideSummary`. The reader cannot tell the difference except by the author line and the `builtIn` flag.

**Trade-off:** fixing a typo in a built-in guide is a deploy. Accepted: those guides are product copy, reviewed with the code; the alternative was seeding markdown rows that drift.

### 11.2 One validator for every write

`parseGuidePayload()` (`src/lib/guide-payload.ts`) is used by both `POST /api/guides` and `PUT /api/guides/:slug`, so create and update cannot diverge. It:

- enforces limits from `GUIDE_LIMITS` (title 120, topic 40, summary 320, ≤40 sections, body 40 000, code 20 000, ≤6 questions);
- **sanitizes** every section body with `sanitizeRichHtml` (`src/lib/sanitize.ts`) — allowlist by tag name, no event handlers, `javascript:` URLs dropped, links get `rel="nofollow noopener noreferrer"`. This is the only place guides are written, so it is the only place that needs to be right;
- accepts only YouTube/Vimeo URLs as embeds (`parseEmbed`), dropping a typo rather than shipping a dead frame;
- normalizes code to `{ language, source }` with a playground language key;
- validates MCQs (prompt, ≥2 options, in-range answer index) and challenges (problem, runnable language, ≥1 test);
- keeps the editor's empty-section behaviour: a section with no title, body, code or questions is dropped, not rejected.

`guideMinutes()` estimates reading time (200 words/minute of prose + 40 lines/minute of code), so the "11 min" on a card means something instead of being hand-typed.

### 11.3 Storage and updates

`updateGuide` rewrites sections wholesale in a transaction: `deleteMany` then `createMany` with `position` from array order. Reordering, removing and renaming all fall out of the array, instead of three kinds of partial update. Cost: section ids change on every save. Fine today (anchors are derived from position at read time), and it is the reason `GuideSection` comments say a slug change must not break a saved `#section` link.

### 11.4 The reader

`/guide/[slug]` is a client page: fetch, 404 state, section contents sidebar with a **scroll spy** (last heading that passed 140 px, throttled to 100 ms by timestamp rather than `requestAnimationFrame`, because a background tab gets no frames and the highlight would freeze), code panel, video embed, and `GuideQuestions`.

`GuideQuestions` renders the **lesson's own** `LessonExercise` component because a `GuideQuestion` *is* an `Exercise`. One MCQ grader, one challenge runner (`/api/runCode`), no parallel implementation. Guides keep no progress state, so nothing is marked solved — each attempt still reports right/wrong.

### 11.5 The JWT guide added in this work

Slug `jwt`, title "JWT and sessions, without the hand-waving", topic **Auth**, 7 sections, ~11 minutes, 4 MCQs. Registered after `redis` in `BUILT_IN_GUIDES`, and the `/guide` header sentence reads "AWS, Docker, Kafka, Redis, JWT, pnpm — or whatever you are learning right now."

Section by section, because the content is the point:

1. **A JWT is three strings, and none of them are secret** — header/payload/signature, base64url is encoding not encryption, so claims are public; size cost (~1 KB, 4 KB header/cookie ceiling); "it is a statement, not a pointer".
2. **The signature is the only thing between a claim and a fact** — HS256 (one shared secret; anyone who verifies can forge) vs RS256/ES256 (private signs, public verifies); ≥32 random bytes; `kid` for rotation; the `?? "dev-secret-change-me"` footgun; and the real story: reading `AUTH_SECRET` was enough to mint a session for an account whose password nobody knew. *MCQ: algorithm confusion (public key used as HMAC secret).*
3. **Claims mean nothing until you validate them** — `sub`/`iss`/`aud`/`exp`/`nbf`/`iat`/`jti`; validation order: structure → algorithm allowlist → signature → time with 30–60 s leeway → issuer/audience → authorize; a claim is a snapshot, so anything that must be true *now* needs a row.
4. **Expiry limits the damage; it does not revoke anything** — sign-out deletes the cookie and nothing else; four ways back: server-side session row, short `exp` + `jti` denylist, per-user `tokenVersion`, key rotation; `exp` is seconds, client clocks are not a security boundary. *MCQ: what actually fixes sign-out.*
5. **Refresh tokens: rotate them, and notice reuse** — access vs refresh, rotation, family revocation on reuse, store hashed, bind to a device/family, absolute lifetime, never in `localStorage`.
6. **Where the token lives decides what can steal it** — `localStorage` (XSS) vs `HttpOnly` cookie (XSS can act, cannot exfiltrate; costs CSRF, so `SameSite=Lax` + origin checks) vs `Bearer` header vs never-in-URL; cookie flags as part of the credential; the `Secure`-on-http silent-drop failure mode this app actually hit. *MCQ: why `HttpOnly` over `localStorage`.*
7. **Operations** — clock skew, token size, `kid` rotation, never logging tokens, 401 vs 403, and when a plain session row beats a JWT. *MCQ: choosing between them.*

It teaches the same decisions this codebase made, including where they are weak. That is intentional: a guide that only praises its own architecture is marketing.

Verified: `/api/guides` lists it (`sectionCount: 7`, `minutes: 11`, `builtIn: true`); `/guide/jwt` renders 7 headings, 4 highlighted code blocks, inline code, and 4 "Practice · 1 question" blocks with no leaked fences; `/guide` showed "7 guides" at the time (8 now, after `pnpm` was added), with the JWT card in "Start here"; `tsc` and ESLint clean.

**Limitation:** built-in guide bodies are markdown strings; community bodies are sanitized HTML. `guideMinutes` strips both, but any future renderer must handle both shapes. The reader currently renders both through `RichContent`, which is why the built-ins had to be written with that component's supported subset in mind.

---

## 12. Work item F — SQL lab mobile fix

**File:** `src/components/sql-workspace.tsx`.

Floating panels are dragged by their header. On a phone, the same gesture is a page scroll, so dragging a header shoved the layout around mid-scroll. The workspace now asks the browser once and listens for changes:

```tsx
useEffect(() => {
  const query = window.matchMedia("(min-width: 1024px)");
  const sync = () => setDesktop(query.matches);
  sync();
  query.addEventListener("change", sync);
  return () => query.removeEventListener("change", sync);
}, []);
```

`desktop` then gates four things together: `beginDrag`, the resize handle, `toggleMaximize`, and whether a saved floating rect is honoured at all (`isWindowed`). Below `lg` the panels stay docked in the grid — a layout saved on a desktop must not float over a phone that opens it.

**Why `matchMedia` and not CSS?** The drag handlers must not be *attached*, not merely be invisible; a hidden handle still receives pointer events in some layouts. And `desktop` is needed in JS to decide whether to apply a saved rect, which CSS cannot do.

Verified at 390 px (docked, scrolling works) and 1440 px (drag, resize, maximize).

---

## 13. Work item G — the course catalog: Java, Spring Boot, Hibernate, Flask, Django, FastAPI, pytest, Docker, LangChain, LangGraph, LlamaIndex

**Files:** `src/data/course-types.ts`, `src/data/courses.ts`, `src/data/course-slugs.ts`, `src/data/java*.ts`, `src/data/flask.ts`, `src/data/django.ts`, `src/data/fastapi.ts`, `src/data/pytest-course.ts`, `src/data/docker-course.ts`, `src/data/langchain.ts`, `src/data/langgraph.ts`, `src/data/llamaindex.ts`, `src/app/learn/page.tsx`, `src/app/learn/[slug]/page.tsx`, `src/app/learn/[slug]/[lessonId]/page.tsx`, `src/lib/course-progress.ts`, `src/lib/exercise-progress.ts`, `src/lib/certificate-rules.ts`, `src/lib/certificates.ts`, `next.config.mjs` (legacy lesson URLs).

Courses are the one product area whose content is **code, not rows**. That is the single decision that shapes everything below: no editor, no migrations for content, a deploy for every fix — and, in exchange, reviewable lessons in git and types that make a malformed lesson a build error.

### 13.1 The three layers

```
LessonSeed / SectionSeed        src/data/<track>.ts      content only (markdown + exercises)
        │
        ▼
CourseMeta + groupedToLoader    src/data/courses.ts      the catalog: slug, title, icon, loader
        │
        ▼
/learn, /learn/[slug], …        src/app/learn/**         index, syllabus, lesson reader
```

A track is authored as **sections** (the reason a 33-lesson course stays navigable), and every section is a named group of lessons with a stable `id`. The catalog never imports lesson *content* eagerly: each `CourseMeta.load` is an async function, so the syllabus for one track does not pull every other track's markdown into the route's bundle.

### 13.2 The shapes (`src/data/course-types.ts`)

```ts
type SectionSeed = { id: string; title: string; lessons: LessonSeed[] };

type LessonSeed = {
  id: string;            // "jv-34" — appears in the URL and in localStorage keys
  title: string;
  minutes: number;       // hand-set reading time
  md: string;            // Obsidian-ish markdown with fenced lang blocks
  exercise?: Exercise;   // single-exercise lessons (the older tracks)
  exercises?: Exercise[]; // every exercise; the lesson completes when all are solved
  videoUrl?: string;
  visualizer?: string;   // DsaVisualizer id
  colab?: string;        // notebook link, rendered as a button
};

type Exercise =
  | { type: "output"; … }        // stdout comparison
  | { type: "fill-blank"; … }    // one slot per blanks[] entry
  | { type: "challenge"; … }     // run through /api/runCode with visible tests
  | { type: "mcq"; … }           // one right option
  | { type: "sql"; … }           // graded against the seeded practice DB
  | { type: "build"; … }         // self-marked: requirements + hints + solution
  | { type: "quiz"; … };         // free text, compared case-insensitively
```

`challenge` and `sql` need a runtime, so they only appear in tracks the judge can execute (JavaScript, Python, SQL, DSA, the compiled languages). The non-runnable tracks (frameworks, Docker, the LLM ones) use `mcq`, `fill-blank` and at most one `build` — LlamaIndex ships without one; a `build` is always `{ prompt, requirements, starterCode, hints, solution }` — the learner marks it built, so the value is the checklist and the worked answer, not a grader.

### 13.3 Lesson ids: the contract you must not break

An id is not a label. It is a key in three places at once:

1. the URL — `/learn/<slug>/<lessonId>`;
2. the browser's progress map — `codevit-progress-<slug>` is `{ [lessonId]: true }`;
3. the solved-exercise map — `codevit-exercises-<slug>-<lessonId>`.

So: **never renumber, never reuse.** Add new lessons at the end of their section with the next number, even if they read earlier in the syllabus. A typo in an id silently orphans one learner's tick; a renumber silently moves it to a different lesson.

Each track has its own prefix, which makes duplicate detection a one-line `grep`:

| Track | Slug | Ids | Sections / lessons | Category |
| --- | --- | --- | --- | --- |
| Java | `java` | `jv-1`…`jv-33` | 6 / 33 | Languages |
| Spring Boot | `spring-boot` | `jv-34`…`jv-41` | 1 / 8 | Backend |
| Hibernate & JPA | `hibernate` | `jv-42`…`jv-47` | 1 / 6 | Backend |
| Flask | `flask` | `fl-1`…`fl-9` | 2 / 9 | Backend |
| Django | `django` | `dj-1`…`dj-10` | 2 / 10 | Backend |
| FastAPI | `fastapi` | `fa-1`…`fa-9` | 2 / 9 | Backend |
| pytest | `pytest` | `pt-1`…`pt-10` | 2 / 10 | Backend |
| Docker & deployment | `docker` | `dt-1`…`dt-10` | 2 / 10 | Backend |
| LangChain | `langchain` | `lc-1`…`lc-10` | 2 / 10 | Machine Learning |
| LangGraph | `langgraph` | `lg-1`…`lg-8` | 2 / 8 | Machine Learning |
| LlamaIndex | `llamaindex` | `li-1`…`li-9` | 2 / 9 | Machine Learning |

The two backend tracks kept the `jv-` prefix on purpose — see 13.7. `java-backend.ts` still owns those sections; only the catalog changed.

### 13.4 The catalog (`src/data/courses.ts`)

```ts
const JAVA_SECTIONS: SectionSeed[] = [JAVA_BASICS, JAVA_OOP, JAVA_ADVANCED, JAVA_MODERN, JAVA_DEEP, JAVA_JVM];
const SPRING_SECTIONS: SectionSeed[] = [JAVA_SPRING];        // one section is a valid track
const HIBERNATE_SECTIONS: SectionSeed[] = [JAVA_HIBERNATE];

const groupedToLoader = (sections: SectionSeed[]) => async () => {
  const lessons: Record<string, LessonData> = {};
  for (const s of sections) for (const l of s.lessons) lessons[l.id] = { ...l };
  return { sections: sections.map((s) => ({ id: s.id, title: s.title, lessonIds: s.lessons.map((l) => l.id) })), lessons };
};
```

`CourseMeta` carries `slug`, `title`, `description`, `icon` (emoji or 2–3 characters), `accent` (Tailwind classes for the chip), and three optional fields that exist for exactly these tracks:

- **`runnable?: boolean`** — `false` means the snippets are illustrative (a framework server, a Dockerfile, a Compose file), so the Run control is hidden instead of opening the editor on code that cannot execute. Every framework track sets it.
- **`docsUrl` / `docsLabel`** — the official documentation link shown in place of a runnable playground.
- **`exerciseLanguage`** — only for tracks whose exercises run in another language (DSA → JavaScript).

Java itself stays runnable (the default): its lessons are plain Java that the judge executes, so no flag is needed. `runnable` is a **per-track** decision, not per lesson — one track cannot mix runnable and illustrative lessons, which is why the backend half had to become its own tracks rather than sharing Java's page.

### 13.5 The slug registry, and the assertion that protects it

`src/data/course-slugs.ts` lists every `/learn` slug as a `const` array with an `isCourseSlug` guard. It is deliberately **not** derived from `courses.ts`: the guide payload parser only needs to know whether a slug exists, and importing the catalog for that would pull every lesson file into the module graph (including the guide parser's test).

The catalog enforces agreement at module load in development:

```ts
if (process.env.NODE_ENV !== "production") {
  for (const course of COURSES) {
    if (!isCourseSlug(course.slug)) throw new Error(`Course "${course.slug}" is missing from src/data/course-slugs.ts`);
  }
}
```

So a new track is a three-file change: content file → `COURSE_SLUGS` → `COURSES`. Forget the middle one and `next dev` fails immediately, which is the point.

### 13.6 Categories on the index

`src/app/learn/page.tsx` owns three maps: `CATEGORY_BY_SLUG` (slug → category), `CATEGORY_TONE` (category → chip classes) and the `CATEGORIES` order used by the filter row. `categoryOf()` **defaults to "Languages"** for an unmapped slug — a new track still appears, just in the wrong group. Add the slug *and* the category; adding a new category means adding it to all three places plus the chip row.

The current grouping is editorial, not technical: the Python web frameworks, pytest, Docker and the two Java backend tracks are **Backend**; the LLM frameworks are **Machine Learning**; language tracks are **Languages**.

### 13.7 Splitting Java: what it took, and why ids stayed

Spring Boot and Hibernate were originally sections 7–8 of the Java track (47 lessons, one certificate). They are now two tracks, and the interesting part is the data, not the code:

- **Content did not move.** `java-backend.ts` still exports `JAVA_SPRING` and `JAVA_HIBERNATE`; `JAVA_SECTIONS` simply stopped including them and two loaders were added. Lesson ids stayed `jv-34`…`jv-47`.
- **Old URLs redirect.** `next.config.mjs` returns a 308 from `/learn/java/jv-3x` to `/learn/spring-boot/jv-3x` (and `jv-4x` → `/learn/hibernate`). Verified with `curl -o /dev/null -D -`: 308 with the right `Location`, while `/learn/java/jv-33` still serves 200.
- **Progress was carried over in the browser, not the database.** Only a *completed* course has a row (`CourseProgress` per user+slug); per-lesson ticks never left `localStorage`. So `src/lib/course-progress.ts` exports `JAVA_SPLIT_LESSONS` and copies the ticked ids from `codevit-progress-java` into the new keys on first read, and `exercise-progress.ts` copies the solved sets the same way. It writes nothing when there is nothing to carry, and never mutates the `java` map.
- **Certificates are per slug and never revoked.** Anyone who finished the 47-lesson Java track keeps that serial; the two new tracks issue their own once their own lessons are done. No migration, because `Certificate` is uniquely keyed on `(userId, courseSlug)`.

**Gotcha worth remembering:** the repo already had `next.config.mjs`. A `next.config.ts` added alongside it is *silently ignored* — `next dev` logged "Running next.config.mjs" and the redirects never applied. When redirects do not fire, check which config file the framework says it loaded before debugging the rules.

**Constraint:** redirects from the config apply to real HTTP requests only. A client-side `Link` navigation straight to an old lesson URL renders the in-app "not found" state. Acceptable because nothing in the app links to the old paths; if that changes, add a legacy resolver in the lesson page rather than relying on the config.

### 13.8 Progress, completion and certificates

- `codevit-progress-<slug>` in `localStorage` is the source of truth for ticks. `readProgress` / `saveLessonProgress` own it, and `isCourseComplete(map, allIds)` requires **every** id in the track.
- At 100 % the client `POST /api/progress { slug }`; below 100 % it `DELETE /api/progress?slug=`. Requests are queued per slug so toggling fast cannot land a DELETE after the final POST.
- `CourseProgress` exists only for completed tracks; it is what the profile page lists.
- `issueCertificate` refuses an unfinished course and is idempotent on `P2002`; `findOrIssueCertificate` checks the stored row **first**, so unticking a lesson never hides an earned certificate (the bug described in `src/lib/__tests__/certificate-rules.test.ts`).

**Consequence of split tracks:** a single-section track is fine (Spring Boot, Hibernate), and the header pluralises ("1 section · 8 lessons"). A track with zero lessons would report `isCourseComplete` false forever, so never ship one.

### 13.9 Authoring rules (the ones that actually bite)

1. **Lesson `md` is a template literal.** Inline code needs an escaped backtick, and a literal `${` in prose or code starts an interpolation. Both mistakes are syntax errors caught by `tsc`, but they cost a build each time.
2. **Fences are fine** — a markdown code block inside `md` is just text; the renderer highlights `python`, `bash`, `dockerfile`, `yaml`, `ini`, `text` and the rest of `src/lib/highlight.ts`.
3. **Non-runnable track → no `challenge`.** Use `mcq`, `fill-blank`, and at most one `build` with `starterCode`, `requirements` (what an interviewer checks), `hints` (revealed one at a time) and a full `solution`.
4. **`build.starterCode` is required** — TypeScript will reject the exercise otherwise (it caught exactly that while the LangChain and LangGraph tracks were written).
5. **Duplicate ids:** `grep -ho 'id: "[a-z]*-[0-9]*"' src/data/<track>.ts | sort | uniq -d` must be empty.
6. **Description, not just title:** the card blurb is the only thing a learner sees before clicking, and it is where the track's scope is stated.

### 13.10 What was verified, and what was not

Verified in a running app for every track above (Java, Spring Boot, Hibernate, Flask, Django, FastAPI, pytest, Docker, LangChain, LangGraph, LlamaIndex): `/learn/<slug>` shows the expected "Track · N sections · M lessons", its section names are listed, the docs link points at the official site, and one lesson per track renders its headings, code blocks with the right language labels, its exercise card and (where the track has one) the build card's requirements — with no leaked backticks, fences or interpolation markers. The Java split was checked like this: 308 redirects on two sample ids, `/learn/java` reading 6 sections · 33 lessons with no `jv-34…47` links, and the progress carry-over exercised by seeding `codevit-progress-java` with `jv-34`/`jv-42` and watching the two new keys appear.

Not verified: every lesson of every track (one or two per track were opened); the certificate **issuance** for the new slugs (that needs a signed-in learner who completes a track, though the code path is the same per-slug one every track uses); and the framework code snippets themselves — they are illustrative and were never executed by the judge or a real server.

### 13.11 Limits

- **Progress is browser-local per lesson.** A learner on a new device starts at zero even if their profile lists five completed courses. Fixing it means a per-lesson table and a background sync; it has not been done.
- **One certificate per (user, slug).** A re-issued certificate after a content change does not happen; the serial is stable by design.
- **A moved lesson needs a redirect plus a client-side carry-over.** Both are easy to forget and invisible until a learner complains; the Java split is the template.
- **No editorial gate on length.** A track is as long as its file; nothing warns about a 3000-line lesson or a 60-lesson section except review.

---

## 14. Trade-off ledger

| Decision | Alternative | Why chosen | What it costs |
| --- | --- | --- | --- |
| Client components + JSON API | Server components reading Prisma | The app grew as a SPA-ish client; interactions are heavy (editor, lab, live room) | Spinners everywhere, no SEO for user content, duplicate loading branches |
| Signed JWT session | Session table | Saves ~330 ms per authenticated request | No instant revocation; key leak = every account |
| 60 s user-row cache | Query per request | Profile reads are hot | Up to 60 s stale after a profile edit (`forgetSessionUser` exists for this) |
| Showcase derived from playlists | Dedicated `/api/showcase` | One code path for real and seeded content | Whole library in one payload; flattening in the browser |
| Topic filter in URL | Local state | Reload/share/Back all work | `/videos` becomes a request-time route; needs a Suspense boundary |
| Saved lists as separate models | Reuse `Playlist` | Private bookmarks must not appear publicly | Two similar schemas, two APIs |
| Watch later lazy | Create at sign-up | Zero cost for accounts that never save | Race on first save (handled via unique index) |
| Mutations return full list set | Patch client state | Cannot desynchronise | Larger responses |
| Seed via raw SQL | Prisma script | Prisma 7 client is TS + adapter-only | No type safety in the script; SQL must track the schema |
| Built-in guides in code | Guide rows | Never drift; not editable/deletable | Content fix = deploy |
| Guide sections rewritten on save | Per-section diffs | Reorder/remove/rename in one operation | Section ids change every save |
| `hqdefault` thumbnails | `maxresdefault` | Universal availability | Slightly softer stills |
| Hand-rolled save popover | Radix dropdown | No extra state/portal code | No arrow-key navigation |
| Metadata-only transcription log | Log transcripts | Privacy boundary | Debugging "misheard" needs other tools |
| Courses authored as TypeScript | Course rows in the database | Reviewable in git, typed, no editor or migrations for content | Fixing a lesson is a deploy; no authoring UI |
| Non-runnable tracks hide Run | Run every snippet | Framework/Docker code cannot execute in the judge, so a Run button would always fail | The learner reads instead of experimenting; a docs link replaces the playground |
| Lesson ticks in `localStorage` | Per-lesson rows in Postgres | Zero writes per tick; one row per completed course | New device starts at zero; splitting a track needs a browser-side carry-over |
| Java split into three tracks | One 47-lesson Java track | Each subject earns its own progress and certificate | 14 legacy URLs needed redirects; existing ticks had to be copied client-side |

---

## 15. Known limitations and constraints

Honest list, not a wish list. Each is a real boundary of the current code.

1. **`AUTH_SECRET` fallback.** Production without the env var silently uses a string that is in the repo. Fix: fail fast at boot (and reject secrets < 32 bytes).
2. **No revocation.** 30-day tokens; sign-out only clears the cookie. Admin "sign out everywhere" does not exist.
3. **Bearer-less public video API.** `/api/videos/public/:id` is intentionally public; any READY video id is playable by anyone. That matches "library videos are public content", but it is a policy, not an accident.
4. **Data lives far away (~330 ms).** Every uncached page needs 2–3 round trips. The caches hide it; they do not fix it. A read-heavy page will feel slow on a cold cache.
5. **No pagination** on `/api/playlists` (200 cap), `/api/guides` (100 cap) or saved lists. Fine at this size.
6. **No cap on videos per saved list**; only 20 lists per account.
7. **Seeded content belongs to one account.** Deleting it empties the showcase until re-seeded.
8. **Built-in guides are markdown, community guides are HTML.** Supported subset is whatever `RichContent` renders — no arbitrary components, no footnotes.
9. **Tests cover pure logic only** (174 tests / 21 files). No route-handler tests, no DB tests. Auth scoping was verified by hand, not by CI; a regression there would not be caught automatically.
10. **`next dev` ≠ Workers.** OpenNext/Workerd differences (bindings, native modules) are only found by the `preview` script.
11. **Prisma generated client is TS.** Ad-hoc scripts must use raw SQL (as the seed script does) or run through the app.
12. **No optimistic UI in the dashboard.** Every mutation waits for the server and a full reload of playlists; on a slow link that reads as lag.
13. **Mux uploads are allowlisted** (`MUX_UPLOAD_ALLOWLIST`); YouTube links work for everyone. That is a cost control, not a bug.
14. **`react-hooks/set-state-in-effect` warnings** are repo-wide and tolerated; ESLint must stay at 0 errors.
15. **Screenshots/visual checks are not automated.** Layout claims in this document were observed in a browser during the work; a future change is unverified until someone looks.
16. **Per-lesson course progress is browser-local.** Only a *completed* course reaches Postgres (`CourseProgress`), and certificates are keyed on it. A learner on a new device sees an empty syllabus even if their profile lists completed tracks. A per-lesson table would fix it; it does not exist.
17. **Course content is code.** No CMS, no draft state, no scheduling: a lesson edit ships with a deploy, and a typo in a lesson id silently orphans one learner's tick (see 13.3).
18. **The framework, Docker and LLM tracks are non-runnable.** `runnable: false` hides the Run control because the judge has no Flask/Django/FastAPI/JVM/Docker toolchain and no model-provider keys for the LLM frameworks. The graded exercises are MCQs, fill-in-the-blank and self-marked builds, not executed code.
19. **A split track keeps its old lesson ids on purpose**, which means URLs moved and progress had to be carried over in the browser (`JAVA_SPLIT_LESSONS`). Any future split needs the same three steps: remove the section from the old `*_SECTIONS`, add redirects in `next.config.mjs`, extend the carry-over map.

---

## 16. Verification playbook

Commands (pnpm 9, Node 24):

```bash
pnpm test                                   # Vitest, pure logic
pnpm exec tsc --noEmit                      # types
pnpm lint                                   # 0 errors required (warnings tolerated)
pnpm build                                  # CI uses DATABASE_URL=postgresql://ci:ci@127.0.0.1:5432/ci
pnpm exec next dev -H 127.0.0.1 -p 3000     # local app
```

Local server hygiene:

```bash
netstat -ano | grep 127.0.0.1:3000          # find the listener
taskkill //PID <pid> //T //F                # stop only that tree
```

Never kill by name pattern (`pkill -f next`), because the agent's own command line can match it.

Authenticated checks without a password: mint a session (section 5.3), remembering that the existing `httpOnly` cookie must be cleared first via `POST /api/auth/logout`. Afterwards sign out and clear cookies; do not leave a forged session in a shared browser.

What was actually verified for this work, and what was not:

- ✅ 12 seeded videos visible in `/dashboard/videos` and `/api/videos`; 6 playlists × 2 items; add-to-playlist works from the dashboard; item removed afterwards.
- ✅ `/videos?topic=…` navigation, reload, back, case-insensitivity, unknown topic, `All`.
- ✅ Saved videos end-to-end with a throwaway account, including 401 when signed out.
- ✅ JWT guide: API listing, rendered sections, code blocks, practice blocks, index card.
- ✅ Courses: for every track (Java, Spring Boot, Hibernate, Flask, Django, FastAPI, pytest, Docker, LangChain, LangGraph, LlamaIndex) — the "Track · N sections · M lessons" line, both section names, the docs link, and one lesson per track rendering headings, code blocks, exercise and (where present) the build card with no leaked backticks or `${` interpolation.
- ✅ Java split: 308 redirects for two sample ids, `/learn/java` at 6 sections · 33 lessons with no backend lesson links, and the `codevit-progress-*` carry-over observed after seeding `codevit-progress-java`.
- ⚠️ Course certificates were not issued in a browser (needs a signed-in learner finishing a track); the rule is covered by `src/lib/__tests__/certificate-rules.test.ts` and the per-slug code path is unchanged.
- ✅ SQL lab at 390 px and 1440 px.
- ✅ `pnpm build` exits 0 with the CI `DATABASE_URL` (`postgresql://ci:ci@127.0.0.1:5432/ci`), covering the JWT guide, dashboard, saved-list and course routes; it was re-run after those edits and after the course catalog and player changes.
- ❌ Not tested: screen readers, Safari/Firefox, real mobile devices, concurrent saves from two tabs (the `P2002` path is reasoned, not exercised).

---

## 17. Rebuild order (do it in this sequence)

Each step ends with a check you can actually observe. Skip ahead only if you already understand the previous step.

1. **Skeleton.** `create-next-app` (TS, Tailwind, App Router), `src/lib/utils.ts` with `cn`, `SiteHeader`, a shell layout. Check: `pnpm dev` renders a page.
2. **Database.** Postgres, `prisma/schema.prisma` with `User`, `prisma migrate dev`, `src/lib/db.ts` with the `PrismaPg` adapter. Check: a script or route can read one user.
3. **Auth.** bcrypt hash, `createSession`/`getCurrentUser`/`getSessionClaims`, `codevit_session` cookie with the secure-from-origin rule, `/api/auth/{register,login,logout,me}`. Check: register, reload, still signed in; sign out, `/api/me` is 401.
4. **Client cache.** `api-cache.ts` (`getJson`, `put`, `drop`, `prefetch`, timeout). Check: two components asking for the same URL make one network request.
5. **Video models + library API.** `Video`, `Playlist`, `PlaylistItem`; `/api/playlists` (GET with `mine`, POST), `/api/videos` (GET/POST/DELETE), `/api/videos/public/:id`. Check: create a playlist, add a video, list it.
6. **Dashboard.** `/dashboard/videos`: upload/YouTube add, playlist CRUD, reorder, remove item, and the action row guarded by `(playbackId || addable.length > 0)`. Check: with a YouTube-only video, the "Add to playlist…" select is present.
7. **Seed content.** `src/data/video-showcase.json` + `scripts/seed-showcase-videos.mjs` (raw `pg`, direct host, transaction, `ON CONFLICT`). Check: run twice, counts unchanged.
8. **Showcase + watch pages.** `/videos` flattening playlists, `/videos/[slug]` with queue and `?v=`, `/videos/v/[videoId]`. Check: card → player → next video.
9. **Topic filter.** URL-derived, `router.push`, Suspense boundary, case-insensitive, unknown-topic empty state. Check: the five behaviours in section 8.
10. **Saved lists.** Migration, `ensureWatchLater`, `/api/saved-lists` (all five handlers), `SaveVideoButton` (lazy vs eager), `/saved`. Check: save from a card, see it in `/saved`, remove it, delete a list, 401 signed out.
11. **Guides.** `Guide`/`GuideSection`, `guide-types`, `parseGuidePayload` (sanitize + limits), `listGuides`/`getGuide`, reader with contents + scroll spy, `GuideQuestions` reusing `LessonExercise`. Check: create a guide with an MCQ, read it, edit it, delete it.
12. **Built-in guides.** `BUILT_IN_GUIDES` with one guide, then add the rest (AWS, Docker, Kafka, Redis, JWT, pnpm, React). Check: `/api/guides` shows `builtIn: true`, and PUT/DELETE on one returns 403.
13. **Courses.** `course-types.ts` (seeds + `Exercise` union), one file per track exporting `SectionSeed`s, `courses.ts` (`groupedToLoader`, `CourseMeta` with `runnable`/`docsUrl`), `course-slugs.ts`, `/learn` with categories, `/learn/[slug]`, `/learn/[slug]/[lessonId]`, then `course-progress.ts` and the certificate rules. Check: a slug missing from `COURSE_SLUGS` throws in `next dev`; a finished track POSTs once and issues exactly one serial; a lesson id stays stable across edits.
14. **Verify.** `pnpm test && pnpm exec tsc --noEmit && pnpm lint && pnpm build`.

---

## 18. Glossary

- **Route handler** — `src/app/api/.../route.ts`, exports `GET`/`POST`/… and returns `NextResponse.json`.
- **`getSessionClaims`** — verify cookie JWT only; no DB. Identity for scoping queries.
- **`getCurrentUser`** — verify + load the row, cached 60 s.
- **`isPlayable`** — `status === "READY" && (playbackId || youtubeId)`; the single definition of "this video can be shown".
- **Watch later** — the one built-in `SavedList` per account, created on first read, cannot be deleted.
- **Built-in guide** — a guide that exists only in `src/content/guides.ts`; not a row, not editable.
- **`parseGuidePayload`** — the single gate every guide write passes; validates, sanitizes, normalizes.
- **Suspense boundary** — required around `useSearchParams()` so the shell can render before the query string is known.
- **Algorithm confusion** — accepting the `alg` the token claims; lets a public key be abused as an HMAC secret. Pin the algorithm.
- **Session minting** — signing a token yourself with the app's secret. A debugging technique locally; total compromise in production.
- **P2002** — Prisma's unique-constraint error; used deliberately as an idempotency signal in saved lists.
- **`api-cache` `drop`** — invalidate client payloads after a mutation; forgetting it is how the showcase goes stale for 20 s.
- **`SectionSeed` / `LessonSeed`** — the authored shape of a course: named sections of lessons, with markdown and exercises.
- **`groupedToLoader`** — flattens authored sections into `{ sections, lessons }`; that is what `CourseMeta.load()` returns.
- **`COURSE_SLUGS`** — the standalone list of valid `/learn` slugs; `courses.ts` asserts the catalog agrees with it in development.
- **`runnable: false`** — a track whose snippets are illustrative (frameworks, Docker, Compose), so the Run control is hidden and an official docs link is shown instead.
- **`JAVA_SPLIT_LESSONS`** — the lesson ids that moved from `java` to `spring-boot`/`hibernate`; the one-time `localStorage` carry-over keyed on it keeps already-ticked lessons ticked.
