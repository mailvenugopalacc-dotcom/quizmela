import { randomUUID } from "node:crypto";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import { Server } from "socket.io";
import { pool } from "../lib/db";
import { bodyLimit, MB, sameOrigin } from "../lib/http";
import { countRequest, store } from "../lib/metrics";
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

// Next's inline bootstrap scripts need 'unsafe-inline'; its dev server also needs eval
const CSP = ["default-src 'self'", `script-src 'self' 'unsafe-inline'${process.env.NODE_ENV === "production" ? "" : " 'unsafe-eval'"}`,
  "style-src 'self' 'unsafe-inline'", "img-src 'self' data: blob: https:", "media-src 'self' blob: https:", "font-src 'self' data:",
  "connect-src 'self'", "frame-src 'self' https://www.youtube-nocookie.com", "object-src 'none'", "base-uri 'self'", "form-action 'self'", "frame-ancestors 'self'"].join("; ");
const MAX_UPLOADS = Number(process.env.UPLOAD_CONCURRENCY) || 4;

export function createApp(handle: (req: IncomingMessage, res: ServerResponse) => unknown) {
  let uploading = 0;
  const refuse = (req: IncomingMessage, res: ServerResponse, status: number, error: string) => {
    res.writeHead(status, { "content-type": "application/json", connection: "close" }).end(JSON.stringify({ error }));
    req.resume(); // discard what is still arriving
  };
  const http = createServer((req, res) => {
    const started = performance.now();
    res.once("finish", () => countRequest(performance.now() - started, res.statusCode));
    req.headers["x-client-ip"] = clientIp(req); // overwrite anything the client sent
    res.setHeader("x-content-type-options", "nosniff");
    res.setHeader("x-frame-options", "SAMEORIGIN"); // the editor previews screens in a frame
    res.setHeader("referrer-policy", "same-origin");
    res.setHeader("content-security-policy", CSP);
    res.setHeader("permissions-policy", "camera=(), microphone=(), geolocation=()");
    if (process.env.COOKIE_SECURE === "1") res.setHeader("strict-transport-security", "max-age=31536000; includeSubDomains");
    const requestId = randomUUID().slice(0, 8);
    req.headers["x-request-id"] = requestId;
    res.setHeader("x-request-id", requestId);
    const path = (req.url ?? "/").split("?")[0];
    // health checks: "is the process up" and "can it do its job"; neither says anything more
    if (path === "/api/health") return void res.writeHead(200, { "content-type": "application/json" }).end('{"ok":true}');
    if (path === "/api/ready") return void pool.query("select 1").then(
      () => res.writeHead(200, { "content-type": "application/json" }).end('{"ok":true}'),
      () => res.writeHead(503, { "content-type": "application/json" }).end('{"ok":false}'));
    // body limits are enforced before anything reads the body
    if (req.method !== "GET" && req.method !== "HEAD") {
      if (req.headers["transfer-encoding"]) return refuse(req, res, 411, "Send a Content-Length");
      const length = Number(req.headers["content-length"] ?? 0), limit = bodyLimit(path);
      if (length > limit) return refuse(req, res, 413, "That request is too large");
      if (length > 5 * MB) {
        if (uploading >= MAX_UPLOADS) return refuse(req, res, 503, "The server is busy with other uploads. Try again in a moment.");
        uploading++;
        res.once("close", () => uploading--);
      }
    }
    if (req.url?.startsWith("/uploads/")) return void serveUpload(req, res).catch(() => res.destroy());
    handle(req, res);
  });
  const io = new Server(http, {
    maxHttpBufferSize: 10_000,
    // same-origin only
    allowRequest: (req, done) => {
      done(null, sameOrigin(req.headers.origin, req.headers.host));
    },
  });
  io.use((socket, next) => {
    socket.data.ip = clientIp(socket.request);
    next();
  });
  const engine = attachEngine(io);
  store.sockets = () => io.engine.clientsCount;
  return { http, io, engine };
}
