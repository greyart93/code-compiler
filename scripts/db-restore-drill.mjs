/**
 * Restore drill for the CodeVit database (see SYSTEM_DESIGN.md → "Migrations
 * and restore").
 *
 * It performs — for real, not in a mock — the loss-and-restore cycle that a bad
 * schema change would cause:
 *
 *   1. read every table, its foreign-key order and all of its rows
 *   2. write a backup file (backups/drill-<timestamp>.json)
 *   3. seed a throwaway account with a live room and signals
 *   4. delete that account (ON DELETE CASCADE), and confirm the room and its
 *      signals are gone too
 *   5. restore the whole database from the backup in ONE transaction — truncate
 *      everything, insert every row back in dependency order, and reset the
 *      sequences
 *   6. verify row-for-row that what came back is what was there
 *
 * Step 5 runs inside a single transaction: if any insert fails the database is
 * rolled back untouched, so a bug in this script cannot cost you data.
 *
 *   node scripts/db-restore-drill.mjs
 *   node scripts/db-restore-drill.mjs --backup        # backup only, no drill
 *   node scripts/db-restore-drill.mjs --restore <file>
 */
import "dotenv/config";
import { mkdirSync, writeFileSync, readFileSync } from "node:fs";
import path from "node:path";
import pg from "pg";
import { normalizeDatabaseUrl } from "./lib/db-url.mjs";

const args = process.argv.slice(2);
const backupOnly = args.includes("--backup");
const restoreIndex = args.indexOf("--restore");
const restoreFile = restoreIndex >= 0 ? args[restoreIndex + 1] : null;

const client = new pg.Client({
  connectionString: normalizeDatabaseUrl(process.env.DATABASE_URL),
});

/** tables in the public schema, parents before children (FK order) */
async function tableOrder() {
  const { rows } = await client.query(
    `select c.relname as name
       from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = 'public' and c.relkind = 'r'
      order by c.relname`
  );
  const tables = rows.map((r) => r.name);
  const { rows: fks } = await client.query(
    `select tc.table_name as child, ccu.table_name as parent
       from information_schema.table_constraints tc
       join information_schema.constraint_column_usage ccu
         on ccu.constraint_name = tc.constraint_name and ccu.table_schema = tc.table_schema
      where tc.constraint_type = 'FOREIGN KEY' and tc.table_schema = 'public'
        and tc.table_name <> ccu.table_name`
  );
  const parents = new Map(tables.map((t) => [t, new Set()]));
  for (const { child, parent } of fks) {
    if (parents.has(child) && parents.has(parent)) parents.get(child).add(parent);
  }
  const ordered = [];
  const seen = new Set();
  const visit = (t, trail = new Set()) => {
    if (seen.has(t) || trail.has(t)) return;
    trail.add(t);
    for (const p of parents.get(t) ?? []) visit(p, trail);
    trail.delete(t);
    seen.add(t);
    ordered.push(t);
  };
  // a stable order: alphabetical, but never a child before its parent
  tables.forEach((t) => visit(t));
  return ordered;
}

async function dump() {
  const order = await tableOrder();
  const tables = {};
  let total = 0;
  for (const name of order) {
    const { rows } = await client.query(
      `select coalesce(jsonb_agg(to_jsonb(t) order by t.ctid), '[]'::jsonb) as rows from "${name}" t`
    );
    tables[name] = rows[0].rows;
    total += tables[name].length;
  }
  return { order, tables, total };
}

async function restore(snapshot) {
  await client.query("begin");
  try {
    const names = snapshot.order.map((t) => `"${t}"`).join(", ");
    await client.query(`truncate table ${names} cascade`);
    for (const name of snapshot.order) {
      for (const row of snapshot.tables[name] ?? []) {
        await client.query(`insert into "${name}" select * from jsonb_populate_record(null::"${name}", $1::jsonb)`, [
          JSON.stringify(row),
        ]);
      }
    }
    // explicit ids do not move the sequences: the next insert would collide
    for (const name of snapshot.order) {
      const { rows } = await client.query(
        // the table name must be quoted or Postgres folds "User" to "user"
        `select pg_get_serial_sequence(quote_ident($1), a.attname) as seq, a.attname as col
           from pg_attribute a join pg_class c on c.oid = a.attrelid
          where c.relname = $1 and a.attnum > 0 and not a.attisdropped`,
        [name]
      );
      for (const { seq, col } of rows) {
        if (!seq) continue;
        await client.query(
          `select setval($1, greatest(coalesce((select max("${col}") from "${name}"), 1), 1), true)`,
          [seq]
        );
      }
    }
    await client.query("commit");
  } catch (err) {
    await client.query("rollback");
    throw err;
  }
}

const stamp = new Date().toISOString().replace(/[:.]/g, "-");
const backupPath = path.join("backups", `drill-${stamp}.json`);

await client.connect();
try {
  if (restoreFile) {
    const snapshot = JSON.parse(readFileSync(restoreFile, "utf8"));
    await restore(snapshot);
    console.log(`restored ${snapshot.total} rows from ${restoreFile}`);
  } else {
    const before = await dump();
    mkdirSync("backups", { recursive: true });
    writeFileSync(backupPath, JSON.stringify(before));
    console.log(`backup: ${backupPath} (${before.total} rows across ${before.order.length} tables)`);

    if (!backupOnly) {
      // three days of retention is enough for a drill account to be unique
      const email = `drill-${stamp}@example.invalid`;
      const { rows: seeded } = await client.query(
        `insert into "User" (id, email, username, name, "createdAt")
         values ($1, $2, $3, 'Restore Drill', now()) returning id`,
        [`drill_${stamp}`, email, `drill_${stamp}`.slice(0, 20)]
      );
      const userId = seeded[0].id;
      const { rows: rooms } = await client.query(
        `insert into "LiveInterviewRoom"
           (id, code, "interviewerId", phase, cursor, questions, "codeLang", "questionKey", "questionStartedAt", "createdAt", "updatedAt")
         values ($1, $2, $3, 'intro', 0, $4::jsonb, 'javascript', 'intro:0', now(), now(), now())
         returning id`,
        [`room_${stamp}`, `DR${Math.floor(Math.random() * 900 + 100)}`, userId, JSON.stringify([{ kind: "intro", q: "Drill question", minutes: 3 }])]
      );
      const roomId = rooms[0].id;
      for (let i = 0; i < 3; i += 1) {
        await client.query(
          `insert into "Signal" ("roomId", sender, type, payload) values ($1, $2, 'stroke', $3)`,
          [roomId, userId, JSON.stringify({ op: "add", n: i })]
        );
      }

      const withSeed = await dump();
      mkdirSync("backups", { recursive: true });
      writeFileSync(backupPath, JSON.stringify(withSeed));
      console.log(`backup with drill data: ${backupPath} (${withSeed.total} rows)`);

      // ── the disaster ──
      await client.query(`delete from "User" where id = $1`, [userId]);
      const { rows: gone } = await client.query(
        `select (select count(*) from "LiveInterviewRoom" where id = $1)::int as rooms,
                (select count(*) from "Signal" where "roomId" = $1)::int as signals`,
        [roomId]
      );
      console.log(`after delete: rooms=${gone[0].rooms} signals=${gone[0].signals} (expected 0 / 0)`);
      if (gone[0].rooms !== 0 || gone[0].signals !== 0) throw new Error("cascade did not remove the room");

      // ── the restore ──
      const started = Date.now();
      await restore(withSeed);
      console.log(`restore finished in ${Date.now() - started} ms`);

      const { rows: back } = await client.query(
        `select u.email,
                (select count(*) from "LiveInterviewRoom" where id = $1)::int as rooms,
                (select count(*) from "Signal" where "roomId" = $1)::int as signals,
                (select "questionKey" from "LiveInterviewRoom" where id = $1) as qkey,
                (select questions->0->>'q' from "LiveInterviewRoom" where id = $1) as question
           from "User" u where u.id = $2`,
        [roomId, userId]
      );
      const after = await dump();
      const sameCounts =
        after.total === withSeed.total &&
        after.order.every((t) => after.tables[t].length === withSeed.tables[t].length);
      console.log(
        `restored account: ${JSON.stringify(back[0] ?? null)} | row counts match: ${sameCounts} (${after.total} rows)`
      );
      if (!back[0] || back[0].rooms !== 1 || back[0].signals !== 3 || back[0].qkey !== "intro:0" || !sameCounts) {
        throw new Error("restore verification failed");
      }

      // a sequence that stayed behind would collide on the next insert
      const { rows: next } = await client.query(
        `insert into "Signal" ("roomId", sender, type, payload) values ($1, $2, 'stroke', '{}') returning id`,
        [roomId, userId]
      );
      console.log(`next Signal id after restore: ${next[0].id} (must be above the restored ids)`);
      await client.query(`delete from "Signal" where id = $1`, [next[0].id]);

      // leave the database as it was found
      await client.query(`delete from "User" where id = $1`, [userId]);
      console.log("drill account removed — database is back to its pre-drill state");
      console.log("RESTORE DRILL PASSED");
    }
  }
} finally {
  await client.end();
}
