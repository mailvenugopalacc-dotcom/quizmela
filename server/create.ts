import { createReadStream, statSync } from "node:fs";
import { createServer, type IncomingMessage, type ServerResponse } from "node:http";
import path from "node:path";
import { Server } from "socket.io";
import { attachEngine } from "./engine";

const MIME: Record<string, string> = { png: "image/png", jpg: "image/jpeg", gif: "image/gif", webp: "image/webp" };

export const clientIp = (req: IncomingMessage) =>
  (process.env.TRUST_PROXY === "1" && String(req.headers["x-forwarded-for"] ?? "").split(",").pop()?.trim()) || req.socket.remoteAddress || "local";

function serveUpload(url: string, res: ServerResponse) {
  const name = url.split("?")[0].slice("/uploads/".length);
  const ext = name.split(".").pop() ?? "";
  const file = path.join(process.env.UPLOAD_DIR ?? "./uploads", name);
  try {
    if (!/^[\w-]+\.(png|jpg|gif|webp)$/.test(name) || !statSync(file).isFile()) throw new Error();
  } catch {
    res.writeHead(404).end();
    return;
  }
  res.writeHead(200, { "content-type": MIME[ext], "x-content-type-options": "nosniff", "cache-control": "public, max-age=31536000, immutable" });
  createReadStream(file).pipe(res);
}

export function createApp(handle: (req: IncomingMessage, res: ServerResponse) => unknown) {
  const http = createServer((req, res) => {
    req.headers["x-client-ip"] = clientIp(req); // overwrite anything the client sent
    res.setHeader("x-content-type-options", "nosniff");
    res.setHeader("x-frame-options", "DENY");
    res.setHeader("referrer-policy", "same-origin");
    if (req.url?.startsWith("/uploads/")) return serveUpload(req.url, res);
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
