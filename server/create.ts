import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { Server } from "socket.io";
import { getFile } from "../lib/storage";
import { attachEngine } from "./engine";

export const clientIp = (req: IncomingMessage) =>
  (process.env.TRUST_PROXY === "1" && String(req.headers["x-forwarded-for"] ?? "").split(",").pop()?.trim()) || req.socket.remoteAddress || "local";

const MIME: Record<string, string> = { png: "image/png", jpg: "image/jpeg", gif: "image/gif", webp: "image/webp", mp4: "video/mp4", webm: "video/webm" };

/** Media links are long random names, so players can load them without an account. Ranges let videos seek. */
async function serveUpload(req: IncomingMessage, res: ServerResponse) {
  const name = req.url!.split("?")[0].slice("/uploads/".length);
  const file = /^[\w-]+\.(png|jpg|gif|webp|mp4|webm)$/.test(name) ? await getFile(name) : null;
  if (!file) return void res.writeHead(404).end();
  const headers: Record<string, string | number> = {
    "content-type": MIME[name.split(".").pop()!], "x-content-type-options": "nosniff",
    "cache-control": "public, max-age=31536000, immutable", "accept-ranges": "bytes",
  };
  const m = /^bytes=(\d*)-(\d*)$/.exec(req.headers.range ?? "");
  let range: { start: number; end: number } | undefined;
  if (m && (m[1] || m[2])) {
    const start = m[1] ? Number(m[1]) : Math.max(0, file.size - Number(m[2]));
    const end = m[1] && m[2] ? Math.min(Number(m[2]), file.size - 1) : file.size - 1;
    if (start > end) return void res.writeHead(416, { "content-range": `bytes */${file.size}` }).end();
    range = { start, end };
    headers["content-range"] = `bytes ${start}-${end}/${file.size}`;
  }
  res.writeHead(range ? 206 : 200, { ...headers, "content-length": range ? range.end - range.start + 1 : file.size });
  (await file.open(range)).on("error", () => res.destroy()).pipe(res);
}

export function createApp(handle: (req: IncomingMessage, res: ServerResponse) => unknown) {
  const http = createServer((req, res) => {
    req.headers["x-client-ip"] = clientIp(req); // overwrite anything the client sent
    res.setHeader("x-content-type-options", "nosniff");
    res.setHeader("x-frame-options", "SAMEORIGIN"); // the editor previews screens in a frame
    res.setHeader("referrer-policy", "same-origin");
    if (req.url?.startsWith("/uploads/")) return void serveUpload(req, res).catch(() => res.destroy());
    handle(req, res);
  });
  const io = new Server(http, {
    maxHttpBufferSize: 10_000,
    // same-origin only
    allowRequest: (req, done) => {
      const origin = req.headers.origin;
      done(null, !origin || new URL(origin).host === req.headers.host);
    },
  });
  io.use((socket, next) => {
    socket.data.ip = clientIp(socket.request);
    next();
  });
  const engine = attachEngine(io);
  return { http, io, engine };
}
