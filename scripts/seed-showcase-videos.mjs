/**
 * Adds the sample YouTube playlists from `src/data/video-showcase.json` to one
 * account's video library, so /videos and /dashboard/videos have something real
 * to show. Idempotent: re-running updates titles/descriptions and orders the
 * items, without duplicating videos or playlists.
 *
 *   node scripts/seed-showcase-videos.mjs --email you@example.com
 *
 * Without --email it uses the oldest account and says which. Rows are owned by
 * that user and can be deleted from the dashboard like any other video.
 */
import "dotenv/config";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import pg from "pg";
import { normalizeDatabaseUrl } from "./lib/db-url.mjs";

const { playlists } = JSON.parse(
  readFileSync(new URL("../src/data/video-showcase.json", import.meta.url), "utf8")
);

const emailArg = process.argv.find((arg) => arg.startsWith("--email="))?.slice(8);
const baseUrl = process.env.DATABASE_URL;
if (!baseUrl) throw new Error("DATABASE_URL is not set");
// Direct host: the pooler does not keep a session for the transaction below.
const connectionString = normalizeDatabaseUrl(baseUrl.replace(/-pooler(?=[.:/])/, ""));

const client = new pg.Client({ connectionString });
await client.connect();

try {
  const owner = emailArg
    ? await client.query('select id, email, username from "User" where email = $1', [emailArg])
    : await client.query(
        'select id, email, username from "User" order by "createdAt" asc limit 1'
      );
  if (!owner.rows.length) {
    throw new Error(
      emailArg ? `No account with email ${emailArg}` : "No account exists to own the videos yet"
    );
  }
  const user = owner.rows[0];
  console.log(`Seeding showcase videos for ${user.email} (${user.id})`);

  await client.query("begin");

  let videosAdded = 0;
  let itemsSet = 0;

  for (const playlist of playlists) {
    const existing = await client.query('select id from "Playlist" where slug = $1', [
      playlist.slug,
    ]);
    let playlistId = existing.rows[0]?.id;

    if (playlistId) {
      await client.query(
        'update "Playlist" set title = $2, description = $3, topic = $4, "updatedAt" = now() where id = $1',
        [playlistId, playlist.title, playlist.description, playlist.topic]
      );
    } else {
      playlistId = randomUUID();
      await client.query(
        'insert into "Playlist" (id, slug, title, description, topic, "userId", "createdAt", "updatedAt") values ($1,$2,$3,$4,$5,$6,now(),now())',
        [playlistId, playlist.slug, playlist.title, playlist.description, playlist.topic, user.id]
      );
    }

    let position = 0;
    for (const item of playlist.items) {
      let video = await client.query(
        'select id from "Video" where "youtubeId" = $1 and "userId" = $2 limit 1',
        [item.youtubeId, user.id]
      );
      if (!video.rows.length) {
        const videoId = randomUUID();
        await client.query(
          'insert into "Video" (id, "userId", title, "youtubeId", status, "createdAt", "updatedAt") values ($1,$2,$3,$4,$5::"VideoStatus",now(),now())',
          [videoId, user.id, item.title, item.youtubeId, "READY"]
        );
        video = { rows: [{ id: videoId }] };
        videosAdded += 1;
      }

      await client.query(
        'insert into "PlaylistItem" (id, "playlistId", "videoId", position) values ($1,$2,$3,$4) on conflict ("playlistId", "videoId") do update set position = excluded.position',
        [randomUUID(), playlistId, video.rows[0].id, position]
      );
      position += 1;
      itemsSet += 1;
    }
  }

  await client.query("commit");
  console.log(`Done: ${videosAdded} new videos, ${itemsSet} playlist items in ${playlists.length} playlists.`);
} catch (error) {
  await client.query("rollback").catch(() => {});
  throw error;
} finally {
  await client.end();
}
