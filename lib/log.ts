import { AsyncLocalStorage } from "node:async_hooks";
import { randomUUID } from "node:crypto";
import { countError } from "./metrics";

/** One correlation id follows a request or timer through every log line and event it causes. */
const context = new AsyncLocalStorage<string>();
export const newId = () => randomUUID();
export const correlationId = () => context.getStore();
export const traced = <T>(fn: () => T): T => context.run(randomUUID().slice(0, 8), fn);

/** One JSON object per line. Never pass tokens, passwords or what a player typed. LOG_LEVEL=silent turns it off. */
export function log(event: string, data: Record<string, unknown> = {}, level: "info" | "error" = "info") {
  if (level === "error") countError(event);
  if (process.env.LOG_LEVEL === "silent") return;
  process.stdout.write(JSON.stringify({ at: new Date().toISOString(), level, event, correlationId: context.getStore(), ...data }) + "\n");
}
