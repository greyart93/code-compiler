/**
 * Proof that prisma/migrations/0_init reproduces the live schema: apply it into
 * a scratch SCHEMA in the same database, compare every table/column/index/
 * constraint with public, then drop the scratch schema.
 *
 *   node scripts/migration-fidelity-check.mjs
 */
import "dotenv/config";
import { readFileSync } from "node:fs";
import pg from "pg";
import { normalizeDatabaseUrl } from "./lib/db-url.mjs";

const SCRATCH = "migration_fidelity_probe";
const sql = readFileSync("prisma/migrations/0_init/migration.sql", "utf8");
const client = new pg.Client({
  connectionString: normalizeDatabaseUrl(process.env.DATABASE_URL),
});

const snapshot = async (schema) => {
  const { rows } = await client.query(
    `select
       c.relname as table_name, c.relkind,
       (select coalesce(jsonb_agg(jsonb_build_array(a.attname, format_type(a.atttypid, a.atttypmod), a.attnotnull, coalesce(pg_get_expr(d.adbin, d.adrelid), '')) order by a.attname), '[]'::jsonb)
          from pg_attribute a left join pg_attrdef d on d.adrelid = a.attrelid and d.adnum = a.attnum
         where a.attrelid = c.oid and a.attnum > 0 and not a.attisdropped) as columns,
       (select coalesce(jsonb_agg(ic.relname || ':' || pg_get_indexdef(i.indexrelid) order by ic.relname), '[]'::jsonb)
          from pg_index i join pg_class ic on ic.oid = i.indexrelid
         where i.indrelid = c.oid) as indexes,
       (select coalesce(jsonb_agg(con.conname || ':' || pg_get_constraintdef(con.oid) order by con.conname), '[]'::jsonb)
          from pg_constraint con where con.conrelid = c.oid) as constraints
       from pg_class c join pg_namespace n on n.oid = c.relnamespace
      where n.nspname = $1 and c.relkind in ('r','v','m','S','e')
        and c.relname <> '_prisma_migrations' -- Prisma's own history table, not schema
      order by c.relname`,
    [schema]
  );
  return new Map(rows.map((r) => [r.table_name, r]));
};

/** the same definition in a different schema is not a difference: strip the prefix */
const strip = (s) => s.split(`${SCRATCH}.`).join("").split("public.").join("");
const normalize = (value) =>
  JSON.parse(JSON.stringify(value), (_key, v) => (typeof v === "string" ? strip(v) : v));

await client.connect();
try {
  await client.query(`drop schema if exists ${SCRATCH} cascade`);
  await client.query(`create schema ${SCRATCH}`);
  // the migration is unqualified SQL, so the search_path decides where it lands
  await client.query(`set search_path to ${SCRATCH}`);
  await client.query(sql);
  await client.query(`set search_path to public`);

  const [live, built] = [await snapshot("public"), await snapshot(SCRATCH)];
  const problems = [];
  for (const [name, a] of live) {
    const b = built.get(name);
    if (!b) {
      problems.push(`${name}: missing from the migration`);
      continue;
    }
    for (const part of ["columns", "indexes", "constraints"]) {
      const left = JSON.stringify(normalize(a[part]));
      const right = JSON.stringify(normalize(b[part]));
      if (left !== right) problems.push(`${name}.${part} differs\n  live:  ${left}\n  built: ${right}`);
    }
  }
  for (const name of built.keys()) if (!live.has(name)) problems.push(`${name}: only in the migration`);

  console.log(`compared ${live.size} relations (tables, views, sequences, enums)`);
  if (problems.length) {
    console.log(`MISMATCH (${problems.length})`);
    problems.slice(0, 10).forEach((p) => console.log("- " + p));
    process.exitCode = 1;
  } else {
    console.log("0_init reproduces the live schema exactly");
  }
} finally {
  await client.query(`set search_path to public`).catch(() => {});
  await client.query(`drop schema if exists ${SCRATCH} cascade`).catch(() => {});
  await client.end();
}
