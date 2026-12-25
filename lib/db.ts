import pg from "pg";
import { log } from "./log";

const g = globalThis as unknown as { __pool?: pg.Pool };
export const pool = (g.__pool ??= new pg.Pool({
  connectionString: process.env.DATABASE_URL ?? "postgres://quiz:quiz@localhost:5432/quizmela",
  max: Number(process.env.DB_POOL_MAX) || 20,
  connectionTimeoutMillis: 10_000,
}));
// an idle connection dropping (database restart, failover) is routine: the pool replaces it
if (!pool.listenerCount("error")) pool.on("error", (e) => log("db_connection_lost", { message: e.message }, "error"));

const TRANSIENT = /^(08|57P0|40001|40P01)|ECONNREFUSED|ECONNRESET|ETIMEDOUT|EPIPE/;
/** For writes that are safe to repeat: waits out a short database outage instead of losing them. */
export async function retry<T>(fn: () => Promise<T>, tries = 6): Promise<T> {
  for (let n = 1; ; n++) {
    try {
      return await fn();
    } catch (e: any) {
      if (n >= tries || !(TRANSIENT.test(e.code ?? "") || /connection (terminated|timeout)|terminating connection|not queryable/i.test(e.message ?? ""))) throw e;
      log("db_retry", { attempt: n, message: e.message }, "error");
      await new Promise((r) => setTimeout(r, 200 * 2 ** n));
    }
  }
}

export async function q<T = any>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await pool.query(sql, params)).rows as T[];
}

export async function tx<T>(fn: (c: pg.PoolClient) => Promise<T>): Promise<T> {
  const c = await pool.connect();
  try {
    await c.query("begin");
    const out = await fn(c);
    await c.query("commit");
    return out;
  } catch (e) {
    await c.query("rollback").catch(() => {}); // the connection may be what failed
    throw e;
  } finally {
    c.release();
  }
}
