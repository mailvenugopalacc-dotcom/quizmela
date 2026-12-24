import next from "next";
import { startWorker } from "./lib/gen/jobs";
import { createApp } from "./server/create";

const dev = process.env.NODE_ENV !== "production";
const port = Number(process.env.PORT ?? 3000);
const app = next({ dev });
await app.prepare();
const handle = app.getRequestHandler();
const { http } = createApp((req, res) => handle(req, res));
http.listen(port, () => console.log(`QuizMela on http://localhost:${port}`));
startWorker();
