import next from "next";
import { reads } from "./lib/analytics/facts";
import { pool } from "./lib/db";
import { startWorker } from "./lib/gen/jobs";
import { log } from "./lib/log";
import { checkAlerts } from "./lib/system";
import { createApp } from "./server/create";

const dev = process.env.NODE_ENV !== "production";
const port = Number(process.env.PORT ?? 3000);
const app = next({ dev });
await app.prepare();
const handle = app.getRequestHandler();
const { http, io, engine } = createApp((req, res) => handle(req, res));
http.listen(port, () => console.log(`QuizMela on http://localhost:${port}`));
const stopWorker = startWorker();
const alerts = setInterval(() => void checkAlerts().catch(() => {}), 60_000);

/** A deploy or restart: finish what is in hand, then leave. Live games resume from the database. */
async function shutdown(signal: string) {
  log("shutting_down", { signal });
  setTimeout(() => process.exit(1), 10_000).unref();
  stopWorker();
  clearInterval(alerts);
  await engine.close(); // waits for answers being saved
  await new Promise((r) => io.close(r)); // also closes the HTTP server
  await Promise.all([pool.end(), reads.end()]);
  process.exit(0);
}
for (const s of ["SIGTERM", "SIGINT"] as const) process.once(s, () => void shutdown(s));
