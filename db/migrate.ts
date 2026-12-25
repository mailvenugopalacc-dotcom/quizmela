/** schema.sql is the baseline (safe to re-run). Each file in db/migrations is applied once, in name order. */
import { readdirSync, readFileSync } from "node:fs";
import type pg from "pg";

export async function migrate(pool: pg.Pool) {
  const c = await pool.connect();
  const applied: string[] = [];
  try {
    await c.query("select pg_advisory_lock(727001)"); // two deploys at once take turns
    await c.query(readFileSync(new URL("./schema.sql", import.meta.url), "utf8"));
    await c.query("create table if not exists schema_migrations(name text primary key, applied_at timestamptz not null default now())");
    const done = new Set((await c.query("select name from schema_migrations")).rows.map((r) => r.name));
    const dir = new URL("./migrations/", import.meta.url);
    for (const name of readdirSync(dir).filter((f) => f.endsWith(".sql")).sort()) {
      if (done.has(name)) continue;
      await c.query("begin");
      try {
        await c.query(readFileSync(new URL(name, dir), "utf8"));
        await c.query("insert into schema_migrations(name) values($1)", [name]);
        await c.query("commit");
      } catch (e) {
        await c.query("rollback");
        throw new Error(`Migration ${name} failed: ${(e as Error).message}`);
      }
      applied.push(name);
    }
  } finally {
    await c.query("select pg_advisory_unlock(727001)").catch(() => {});
    c.release();
  }
  return applied;
}
