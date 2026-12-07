/**
 * Proof that `prisma migrate deploy` builds the whole schema from scratch.
 *
 * Applies every migration, in order, into an empty scratch SCHEMA of the
 * project database, then diffs that schema against `prisma/schema.prisma`.
 * `public` is never touched, so no backfill in the history writes real rows.
 *
 *   node scripts/migrate-from-scratch-check.mjs
 *
 * Exit code 0 means the migration history reproduces schema.prisma exactly.
 * This is the check to run after editing or adding a migration.
 */
import "dotenv/config";
import { spawnSync } from "node:child_process";
import { readdirSync } from "node:fs";
import pg from "pg";
import { normalizeDatabaseUrl } from "./lib/db-url.mjs";

const SCRATCH = "migrate_scratch_check";
const baseUrl = process.env.DATABASE_URL;
if (!baseUrl) throw new Error("DATABASE_URL is not set");

/**
 * `migrate deploy` relies on the session's search_path to place unqualified
 * migration SQL, and a transaction-pooling endpoint (`-pooler`, Neon's default
 * for the app) does not keep it per session — the rest of the migration could
 * land in `public`. Use the direct host for this probe.
 */
const directUrl = normalizeDatabaseUrl(baseUrl.replace(/-pooler(?=[.:/])/, ""));

function withSchema(url, schema) {
  const parsed = new URL(url);
  parsed.searchParams.set("schema", schema);
  return parsed.toString();
}

const probeUrl = withSchema(directUrl, SCRATCH);
const run = (args) =>
  spawnSync("npx", args, {
    env: { ...process.env, DATABASE_URL: probeUrl },
    encoding: "utf8",
    shell: process.platform === "win32",
  });

const migrations = readdirSync("prisma/migrations", { withFileTypes: true })
  .filter((entry) => entry.isDirectory())
  .map((entry) => entry.name)
  .sort();

const admin = new pg.Client({ connectionString: directUrl });
await admin.connect();

try {
  await admin.query(`drop schema if exists ${SCRATCH} cascade`);
  await admin.query(`create schema ${SCRATCH}`);
  console.log(`applying ${migrations.length} migrations into scratch schema "${SCRATCH}"`);

  const deploy = run(["prisma", "migrate", "deploy"]);
  process.stdout.write(deploy.stdout ?? "");
  process.stderr.write(deploy.stderr ?? "");

  if (deploy.status !== 0) {
    console.log(`migrate deploy failed (exit ${deploy.status})`);
    process.exitCode = 1;
  } else {
    const applied = await admin.query(
      `select migration_name from ${SCRATCH}._prisma_migrations order by migration_name`
    );
    console.log(`recorded ${applied.rowCount}/${migrations.length} migrations as applied`);

    // Exit code 2 = the two schemas differ; 0 = identical. This reads
    // schema.prisma as the destination, so a forgotten change shows up here.
    const diff = run([
      "prisma",
      "migrate",
      "diff",
      "--from-config-datasource",
      "--to-schema",
      "prisma/schema.prisma",
      "--exit-code",
    ]);
    process.stdout.write(diff.stdout ?? "");
    process.stderr.write(diff.stderr ?? "");

    if (diff.status === 0) {
      console.log("OK: the migration history reproduces prisma/schema.prisma");
    } else {
      console.log(`DRIFT: migrate diff exited ${diff.status} (see the diff above)`);
      process.exitCode = 1;
    }
  }
} finally {
  await admin.query(`drop schema if exists ${SCRATCH} cascade`).catch(() => {});
  await admin.end();
}
