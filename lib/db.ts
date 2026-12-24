import pg from "pg";

const g = globalThis as unknown as { __pool?: pg.Pool };
export const pool = (g.__pool ??= new pg.Pool({
  connectionString: process.env.DATABASE_URL ?? "postgres://quiz:quiz@localhost:5432/quizmela",
  max: 20,
}));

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
    await c.query("rollback");
    throw e;
  } finally {
    c.release();
  }
}
