/** A real server on a random port with a wiped test database, plus socket clients. Import before anything that reads env. */
import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { io as connect, type Socket } from "socket.io-client";
import { expect } from "vitest";

process.env.DATABASE_URL = "postgres://quiz:quiz@localhost:5432/quizmela_test";
process.env.INTRO_MS = "40";
process.env.LOG_LEVEL ??= "silent";

export async function harness() {
  const { pool, q } = await import("../lib/db");
  const api = await import("../app/api/[...path]/route");
  const { createApp } = await import("../server/create");
  await pool.query("drop schema public cascade; create schema public");
  await pool.query(readFileSync("db/schema.sql", "utf8"));
  const app = createApp((_req, res) => res.writeHead(404).end());
  await new Promise<void>((r) => app.http.listen(0, r));
  const url = `http://localhost:${(app.http.address() as AddressInfo).port}`;

  async function call(method: "GET" | "POST" | "PUT" | "DELETE", path: string, body?: unknown, cookie = "") {
    const [route, query] = path.split("?");
    const req = new Request(`http://test/api/${path}`, { method, headers: { cookie, "x-client-ip": "9.9.9.9", "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
    const res = await api[method](req, { params: Promise.resolve({ path: route.split("/") }) });
    return { status: res.status, headers: res.headers, data: res.headers.get("content-type")?.includes("json") ? await res.json() : await res.text() };
  }
  let n = 0;
  async function account(name: string) {
    const r = await call("POST", "auth/register", { email: `${++n}-${Date.now()}@test.dev`, password: "correct horse", name });
    expect(r.status, JSON.stringify(r.data)).toBe(200);
    return r.headers.get("set-cookie")!.split(";")[0];
  }

  type Client = Socket & { state: any; events: { type: string; data: any }[]; token: string };
  const sockets: Client[] = [];
  function client(cookie?: string) {
    const s = connect(url, { transports: ["websocket"], forceNew: true, extraHeaders: cookie ? { cookie } : undefined }) as Client;
    s.state = null;
    s.events = [];
    s.on("state", (v) => (s.state = v));
    s.onAny((type, data) => type !== "state" && s.events.push({ type, data }));
    sockets.push(s);
    return s;
  }
  const send = (s: Socket, event: string, payload: object = {}): Promise<any> => s.timeout(10_000).emitWithAck(event, payload);
  async function until(s: Client, test: (v: any) => boolean, ms = 10_000) {
    const end = Date.now() + ms;
    while (Date.now() < end) {
      if (s.state && test(s.state)) return s.state;
      await new Promise((r) => setTimeout(r, 10));
    }
    throw new Error(`timed out; last state: ${JSON.stringify(s.state)?.slice(0, 600)}`);
  }
  const question = (text: string, patch: object = {}) => ({ type: "multiple", text, imageUrl: "", videoUrl: "", timeLimit: 30, points: 1000, explanation: "", difficulty: "medium", options: ["a", "b", "c", "d"].map((t, i) => ({ text: t, correct: i === 0 })), ...patch });
  async function quiz(cookie: string, count = 3, patch: object = {}) {
    const r = await call("POST", "quizzes", { title: "P5", description: "", category: "Science", tags: [], status: "published", theme: "dark", settings: {}, questions: Array.from({ length: count }, (_, i) => question(`Q${i + 1}`)), ...patch }, cookie);
    expect(r.status, JSON.stringify(r.data)).toBe(200);
    return r.data.id as string;
  }

  /** A hosted game plus helpers to drive it. */
  async function host(cookie: string, gameId: string) {
    const [g] = await q(`select pin, snapshot from game_sessions where id=$1`, [gameId]);
    const socket = client(cookie);
    expect((await send(socket, "host:join", { gameId })).ok).toBe(true);
    const command = (c: string, arg?: string) => send(socket, "host:command", { command: c, arg });
    const join = async (nickname: string, opts: { cookie?: string; entry?: string } = {}) => {
      const s = client(opts.cookie);
      const r = await send(s, "player:join", { pin: g.pin, nickname, entry: opts.entry });
      expect(r.error, `${nickname} joining`).toBeUndefined();
      s.token = r.token;
      await until(s, (v) => v.role === "player");
      return s;
    };
    /** Plays the question that is open (or about to open): each player answers right (true), wrong (false) or not at all. */
    async function ask(players: Client[], answers: (boolean | null)[], wagers: number[] = []) {
      await until(socket, (v) => v.phase === "question");
      const index = socket.state.index;
      const right = (await q(`select snapshot from game_sessions where id=$1`, [gameId]))[0].snapshot.questions[index];
      for (const [i, p] of players.entries()) {
        if (answers[i] === null) continue;
        await until(p, (v) => v.phase === "question" && v.index === index);
        const id = answers[i] ? right.correct[0] : right.options.find((o: any) => !right.correct.includes(o.id)).id;
        const r = await send(p, "player:answer", { index, answer: { optionIds: [id] }, wager: wagers[i] });
        expect(r.error).toBeUndefined();
      }
      if (socket.state.phase === "question") await command("skip"); // someone stayed silent
      await until(socket, (v) => v.phase === "reveal" && v.index === index);
      await Promise.all(players.map((p) => until(p, (v) => v.phase === "reveal" && v.index === index)));
    }
    async function next() {
      await command("next");
      if (socket.state.phase !== "finished") {
        await until(socket, (v) => v.phase === "leaderboard" || v.phase === "finished");
        if (socket.state.phase === "leaderboard") await command("next");
      }
    }
    return { socket, command, join, ask, next, pin: g.pin as string, snapshot: g.snapshot, gameId };
  }

  async function close() {
    sockets.forEach((s) => s.disconnect());
    await new Promise((r) => setTimeout(r, 300));
    await app.engine.close();
    await new Promise((r) => app.io.close(r));
    await pool.end();
  }
  return { app, url, call, account, client, send, until, quiz, question, host, close, q, pool };
}
export type Harness = Awaited<ReturnType<typeof harness>>;
