/** The operator's view: is the service well? Also sends alerts when it isn't. */
import { pool, q } from "./db";
import { log } from "./log";
import { recent, store } from "./metrics";

async function database() {
  const started = performance.now();
  try {
    await q("select 1");
    return { ok: true, ms: Math.round(performance.now() - started), connections: pool.totalCount, waiting: pool.waitingCount };
  } catch {
    return { ok: false, ms: 0, connections: pool.totalCount, waiting: pool.waitingCount };
  }
}

export async function systemHealth() {
  const db = await database();
  const [work] = db.ok ? await q(`select
      (select count(*)::int from game_sessions where phase not in ('finished','cancelled')) as "activeGames",
      (select count(*)::int from ai_jobs where status in ('queued','running')) as "jobsWaiting",
      (select count(*)::int from ai_jobs where status='failed' and created_at > now() - interval '24 hours') as "jobsFailed",
      (select count(*)::int from ai_sources where status='failed' and created_at > now() - interval '24 hours') as "filesFailed"`) : [{}];
  return {
    uptimeSeconds: Math.round(process.uptime()),
    memoryMb: Math.round(process.memoryUsage().rss / 1048576),
    eventLoopP99Ms: Math.round(store.loop.percentile(99) / 1e6),
    sockets: store.sockets(),
    database: db,
    ...work,
    lastHour: recent(3_600_000),
  };
}

/** Posts to ALERT_WEBHOOK_URL, at most once per problem in 15 minutes. */
const sent = new Map<string, number>();
export async function checkAlerts() {
  const problems: [string, string][] = [];
  const db = await database();
  if (!db.ok) problems.push(["database", "The database isn't answering"]);
  const minute = recent(60_000);
  const errors = Object.values(minute.errors).reduce((a, b) => a + b, 0);
  if (errors >= (Number(process.env.ALERT_ERRORS) || 10)) problems.push(["errors", `${errors} errors in the last minute: ${JSON.stringify(minute.errors)}`]);
  const lag = Math.round(store.loop.percentile(99) / 1e6);
  store.loop.reset();
  if (lag > 1000) problems.push(["lag", `The server is overloaded: event loop delay ${lag} ms`]);
  const url = process.env.ALERT_WEBHOOK_URL;
  for (const [key, text] of problems) {
    if (!url || Date.now() - (sent.get(key) ?? 0) < 15 * 60_000) continue;
    sent.set(key, Date.now());
    await fetch(url, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ text: `QuizMela: ${text}` }), signal: AbortSignal.timeout(10_000) })
      .catch((e) => { sent.delete(key); log("alert_failed", { message: e.message }, "error"); });
  }
  return problems.map(([key]) => key);
}
