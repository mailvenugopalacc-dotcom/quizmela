import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { io as connect, type Socket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";

process.env.DATABASE_URL = "postgres://quiz:quiz@localhost:5432/quizmela_test";
process.env.INTRO_MS = "50";
process.env.LOG_LEVEL = "silent";
const { pool, q } = await import("../lib/db");
const api = await import("../app/api/[...path]/route");
const { createApp } = await import("../server/create");
const { SAMPLES } = await import("../lib/samples");

let cookie = "";
async function call(method: "GET" | "POST" | "PUT" | "DELETE", path: string, body?: unknown, auth = cookie, ip = "1.1.1.1") {
  const req = new Request(`http://test/api/${path}`, {
    method, headers: { cookie: auth, "x-client-ip": ip, "content-type": "application/json" },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const res = await api[method](req, { params: Promise.resolve({ path: path.split("/") }) });
  const text = await res.text();
  return { status: res.status, headers: res.headers, data: res.headers.get("content-type")?.includes("json") ? JSON.parse(text) : text };
}
async function register(email: string) {
  const r = await call("POST", "auth/register", { email, password: "correct horse", name: "Host" }, "");
  return r.headers.get("set-cookie")!.split(";")[0];
}

let app: ReturnType<typeof createApp>;
let url = "";
const sockets: Socket[] = [];
const latest = new Map<Socket, any>();
function client(extraHeaders?: Record<string, string>) {
  const s = connect(url, { transports: ["websocket"], forceNew: true, extraHeaders });
  s.on("state", (v) => latest.set(s, v));
  sockets.push(s);
  return s;
}
const send = (s: Socket, event: string, payload: object = {}): Promise<any> => s.timeout(10_000).emitWithAck(event, payload);
async function until(s: Socket, test: (v: any) => boolean) {
  const end = Date.now() + 15_000;
  while (Date.now() < end) {
    const v = latest.get(s);
    if (v && test(v)) return v;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error(`timed out; last state: ${JSON.stringify(latest.get(s))?.slice(0, 300)}`);
}
async function start() {
  app = createApp((_req, res) => res.writeHead(404).end());
  await new Promise<void>((r) => app.http.listen(0, r));
  url = `http://localhost:${(app.http.address() as AddressInfo).port}`;
}
async function stop() {
  sockets.splice(0).forEach((s) => s.disconnect());
  await new Promise((r) => setTimeout(r, 200));
  await app.engine.close();
  await new Promise((r) => app.io.close(r));
}

beforeAll(async () => {
  await pool.query("drop schema public cascade; create schema public");
  await pool.query(readFileSync("db/schema.sql", "utf8"));
  cookie = await register("host@test.dev");
  await start();
});
afterAll(async () => {
  await stop();
  await pool.end();
});

let quizId = "";
describe("quiz management", () => {
  it("creates, refuses to publish incomplete work, edits and duplicates", async () => {
    const draft = { ...SAMPLES[0], status: "draft", questions: [{ ...SAMPLES[0].questions[0], text: "" }] };
    const made = await call("POST", "quizzes", draft);
    expect(made.status).toBe(200);
    quizId = made.data.id;
    expect((await call("PUT", `quizzes/${quizId}`, { ...draft, status: "published" })).status).toBe(400);
    expect((await call("PUT", `quizzes/${quizId}`, SAMPLES[0])).status).toBe(200);
    expect((await call("GET", `quizzes/${quizId}`)).data.questions).toHaveLength(6);
    await call("POST", `quizzes/${quizId}/duplicate`, {});
    expect((await call("GET", "quizzes")).data).toHaveLength(2);
  });
  it("keeps one host's quizzes private from another", async () => {
    const other = await register("other@test.dev");
    expect((await call("GET", `quizzes/${quizId}`, undefined, other)).status).toBe(404);
    expect((await call("PUT", `quizzes/${quizId}`, SAMPLES[1], other)).status).toBe(404);
    expect((await call("GET", "quizzes", undefined, "")).status).toBe(401);
  });
  it("validates PINs and rate-limits only wrong guesses", async () => {
    const g = await call("POST", "games", { quizId, allowLateJoin: false });
    const [{ pin }] = await q(`select pin from game_sessions where id=$1`, [g.data.gameId]);
    expect(pin).toMatch(/^\d{6}$/);
    for (let i = 0; i < 100; i++) expect((await call("GET", `pin/${pin}`, undefined, "", "2.2.2.2")).status).toBe(200);
    const misses = [];
    for (let i = 0; i < 40; i++) misses.push((await call("GET", "pin/000000", undefined, "", "3.3.3.3")).status);
    expect(misses[0]).toBe(404);
    expect(misses.at(-1)).toBe(429);
  });
});

describe("live game with 100 players", () => {
  const N = 100;
  it("plays to the end, surviving reconnects and a server restart", async () => {
    const { data } = await call("POST", "games", { quizId, allowLateJoin: false });
    const gameId = data.gameId;
    const [{ pin }] = await q(`select pin from game_sessions where id=$1`, [gameId]);
    let host = client({ cookie });
    expect((await send(host, "host:join", { gameId })).ok).toBe(true);
    expect((await send(client(), "host:join", { gameId })).error).toBeTruthy();
    expect((await send(client(), "player:join", { pin: "000000", nickname: "x" })).error).toMatch(/No game/);

    let players = Array.from({ length: N }, () => client());
    const joins = await Promise.all(players.map((s, i) => send(s, "player:join", { pin, nickname: `p${i}` })));
    const tokens = joins.map((j) => j.token as string);
    expect(tokens.filter(Boolean)).toHaveLength(N);
    expect((await send(client(), "player:join", { pin, nickname: "P1" })).error).toMatch(/taken/);
    await until(host, (v) => v.players.length === N);

    await send(host, "host:command", { command: "start" });
    expect((await send(client(), "player:join", { pin, nickname: "late" })).error).toMatch(/already started/);

    const total = 6;
    for (let index = 0; index < total; index++) {
      const views = await Promise.all(players.map((s) => until(s, (v) => v.phase === "question" && v.index === index)));
      expect(new Set(views.map((v) => v.question.text)).size).toBe(1);
      expect(new Set(views.map((v) => v.endsAt)).size).toBe(1);
      expect(views[0].reveal).toBeNull();
      expect(JSON.stringify(views[0].question)).not.toContain('"correct"');

      const [{ snapshot }] = await q(`select snapshot from game_sessions where id=$1`, [gameId]);
      const x = snapshot.questions[index];
      const right = x.type === "type" ? { text: x.correct[0] } : { optionIds: x.type === "poll" ? [x.options[0].id] : x.correct };

      if (index === 1) {
        // pause stops the clock and refuses answers
        await send(host, "host:command", { command: "pause" });
        expect((await send(players[0], "player:answer", { index, answer: right })).error).toMatch(/paused/);
        await send(host, "host:command", { command: "resume" });
        // a dropped player comes back with their score
        players[5].disconnect();
        players[5] = client();
        expect((await send(players[5], "player:resume", { token: tokens[5] })).ok).toBe(true);
        expect((await until(players[5], (v) => v.phase === "question")).score).toBeGreaterThan(0);
      }
      if (index === 2) {
        // restart the server mid-question
        await stop();
        await start();
        host = client({ cookie });
        await send(host, "host:join", { gameId });
        players = Array.from({ length: N }, () => client());
        await Promise.all(players.map((s, i) => send(s, "player:resume", { token: tokens[i] })));
        await until(host, (v) => v.phase === "question" && v.players.every((p: any) => p.connected));
      }

      // everyone answers at once; player 0 also tries to answer twice
      const results = await Promise.all([...players, players[0]].map((s) => send(s, "player:answer", { index, answer: right })));
      expect(results.filter((r) => r.ok)).toHaveLength(N);

      const shown = await until(host, (v) => v.phase === "reveal" && v.index === index);
      expect(shown.answered).toBe(N);
      await send(host, "host:command", { command: "next" });
      if (index < total - 1) {
        const board = await until(host, (v) => v.phase === "leaderboard");
        expect(board.leaderboard).toHaveLength(5);
        expect(board.leaderboard[0].score).toBeGreaterThanOrEqual(board.leaderboard[4].score);
        await send(host, "host:command", { command: "next" });
      }
    }
    await until(host, (v) => v.phase === "finished");
    const me = await until(players[0], (v) => v.phase === "finished");
    expect(me.badges).toContain("perfect");

    const [{ n }] = await q(`select count(*)::int n from participant_answers where session_id=$1`, [gameId]);
    expect(n).toBe(N * total);
    const report = (await call("GET", `games/${gameId}/report`)).data;
    expect(report.totalParticipants).toBe(N);
    expect(report.questions).toHaveLength(total);
    expect(report.questions[0].accuracy).toBe(100);
    expect(report.players[0].score).toBe(report.highestScore);
    expect(report.history.length).toBeGreaterThanOrEqual(total * 5);
    const csv = await call("GET", `games/${gameId}/csv`);
    expect(csv.data).toContain('"Nickname"');
    expect((await call("GET", `pin/${pin}`, undefined, "", "4.4.4.4")).status).toBe(404);
  }, 120_000);

  it("closes a question when time runs out", async () => {
    const quiz = { ...SAMPLES[1], questions: [{ ...SAMPLES[1].questions[0], timeLimit: 5 }] };
    const id = (await call("POST", "quizzes", quiz)).data.id;
    const { gameId } = (await call("POST", "games", { quizId: id, allowLateJoin: true })).data;
    const [{ pin }] = await q(`select pin from game_sessions where id=$1`, [gameId]);
    const host = client({ cookie });
    await send(host, "host:join", { gameId });
    const player = client();
    await send(player, "player:join", { pin, nickname: "slow" });
    await send(host, "host:command", { command: "start" });
    const v = await until(player, (s) => s.phase === "reveal");
    expect(v.score).toBe(0);
  }, 30_000);

  it("handles late joiners, removal by the host, and ending mid-question", async () => {
    const id = (await call("POST", "quizzes", SAMPLES[1])).data.id;
    const { gameId } = (await call("POST", "games", { quizId: id, allowLateJoin: true })).data;
    const [{ pin }] = await q(`select pin from game_sessions where id=$1`, [gameId]);
    const host = client({ cookie });
    await send(host, "host:join", { gameId });
    const early = client(), idle = client(), late = client(), rude = client();
    await send(early, "player:join", { pin, nickname: "early" });
    await send(idle, "player:join", { pin, nickname: "idle" });
    const { token } = await send(rude, "player:join", { pin, nickname: "rude" });
    let kicked = false;
    rude.on("kicked", () => (kicked = true));
    const target = (await until(host, (v) => v.players.length === 3)).players.find((p: any) => p.nickname === "rude");
    await send(host, "host:command", { command: "kick", arg: target.id });
    await until(host, (v) => v.players.length === 2);
    expect(kicked).toBe(true);
    expect((await send(client(), "player:resume", { token })).error).toBeTruthy();

    await send(host, "host:command", { command: "start" });
    expect((await send(late, "player:join", { pin, nickname: "late" })).ok).toBe(true);
    const v = await until(early, (s) => s.phase === "question");
    await send(early, "player:answer", { index: 0, answer: { optionIds: [v.question.options[0].id] } });
    await send(host, "host:command", { command: "end" });
    await until(host, (s) => s.phase === "finished");
    const report = (await call("GET", `games/${gameId}/report`)).data;
    expect(report.totalParticipants).toBe(3);
    expect(report.questions).toHaveLength(1);
    expect(report.correct + report.incorrect).toBe(1);
  }, 30_000);
});

describe("phase 2 additions", () => {
  it("keeps avatars and reports rank changes with each leaderboard", async () => {
    const id = (await call("POST", "quizzes", SAMPLES[1])).data.id;
    const { gameId } = (await call("POST", "games", { quizId: id, allowLateJoin: false })).data;
    const [{ pin, snapshot }] = await q(`select pin, snapshot from game_sessions where id=$1`, [gameId]);
    const host = client({ cookie }), a = client(), b = client();
    await send(host, "host:join", { gameId });
    await send(a, "player:join", { pin, nickname: "Asha", avatar: 4 });
    await send(b, "player:join", { pin, nickname: "Bala", avatar: 999 });
    expect((await until(a, (v) => v.others?.length === 1)).others).toEqual([0]); // bad avatar falls back
    await send(host, "host:command", { command: "start" });
    await until(b, (v) => v.phase === "question");
    await send(b, "player:answer", { index: 0, answer: { optionIds: snapshot.questions[0].correct } });
    await send(a, "player:answer", { index: 0, answer: { optionIds: [snapshot.questions[0].options[0].id] } });
    await until(host, (v) => v.phase === "reveal");
    await send(host, "host:command", { command: "next" });
    const [first, second] = (await until(host, (v) => v.phase === "leaderboard")).leaderboard;
    expect(first).toMatchObject({ nickname: "Bala", move: 0, avatar: 0 });
    expect(first.delta).toBe(first.score);
    expect(second).toMatchObject({ nickname: "Asha", move: -1, delta: 0, avatar: 4 });
  }, 30_000);

  it("generates an AI draft, and explains when AI isn't set up", async () => {
    const body = { topic: "Water cycle", count: 3, difficulty: "easy", language: "English" };
    delete process.env.ANTHROPIC_API_KEY;
    expect((await call("GET", "ai")).data.enabled).toBe(false);
    expect((await call("POST", "ai", body)).status).toBe(503);

    process.env.ANTHROPIC_API_KEY = "test-key";
    const input = { title: "Water", questions: [
      { text: "Rain is water?", options: ["True", "False"], correctIndex: 0, explanation: "" },
      { text: "Broken", options: ["a", "b"], correctIndex: 7, explanation: "" },
    ] };
    const spy = vi.spyOn(globalThis, "fetch").mockResolvedValueOnce(Response.json({ content: [{ type: "tool_use", input }] }));
    const made = await call("POST", "ai", body);
    expect(made.status).toBe(200);
    const quiz = (await call("GET", `quizzes/${made.data.id}`)).data;
    expect(quiz.status).toBe("draft");
    expect(quiz.questions).toHaveLength(1); // the one without a valid answer is dropped
    spy.mockResolvedValueOnce(new Response("no", { status: 401 }));
    expect((await call("POST", "ai", body)).data.error).toMatch(/key was rejected/);
    spy.mockRestore();
    delete process.env.ANTHROPIC_API_KEY;
  });
});
