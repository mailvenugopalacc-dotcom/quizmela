/** Counters for the health dashboard and alerts. Kept on globalThis: the server and Next's routes load separate copies of this file. */
import { monitorEventLoopDelay } from "node:perf_hooks";

type Store = { errors: { at: number; event: string }[]; requests: { at: number; ms: number; status: number }[]; sockets: () => number; loop: ReturnType<typeof monitorEventLoopDelay> };
const g = globalThis as unknown as { __metrics?: Store };
export const store = (g.__metrics ??= (() => {
  const loop = monitorEventLoopDelay({ resolution: 20 });
  loop.enable();
  return { errors: [], requests: [], sockets: () => 0, loop };
})());

const KEEP = 5000;
const push = <T>(list: T[], item: T) => { if (list.push(item) > KEEP) list.shift(); };
export const countError = (event: string) => push(store.errors, { at: Date.now(), event });
export const countRequest = (ms: number, status: number) => push(store.requests, { at: Date.now(), ms, status });

/** What happened in the last `ms` milliseconds. */
export function recent(ms: number) {
  const since = Date.now() - ms;
  const errors: Record<string, number> = {};
  for (const e of store.errors) if (e.at >= since) errors[e.event] = (errors[e.event] ?? 0) + 1;
  const requests = store.requests.filter((r) => r.at >= since);
  const times = requests.map((r) => r.ms).sort((a, b) => a - b);
  const p95 = times.length ? Math.round(times[Math.floor(0.95 * (times.length - 1))]) : 0;
  return { errors, requests: requests.length, serverErrors: requests.filter((r) => r.status >= 500).length, p95Ms: p95 };
}
