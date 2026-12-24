import { readFileSync } from "node:fs";
import type { AddressInfo } from "node:net";
import { io as connect, type Socket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

process.env.DATABASE_URL = "postgres://quiz:quiz@localhost:5432/quizmela_test";
process.env.INTRO_MS = "50";
process.env.LOG_LEVEL = "silent";
const { pool, q } = await import("../lib/db");
const api = await import("../app/api/[...path]/route");
const { createApp } = await import("../server/create");
const { rank } = await import("../lib/scoring");
const { statusOf } = await import("../lib/lifecycle");

let cookie = "";
async function call(method: "GET" | "POST", path: string, body?: unknown) {
  const req = new Request(`http://test/api/${path}`, { method, headers: { cookie, "x-client-ip": "9.9.9.9", "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const res = await api[method](req, { params: Promise.resolve({ path: path.split("/") }) });
  return { status: res.status, headers: res.headers, data: res.headers.get("content-type")?.includes("json") ? await res.json() : await res.text() };
}

let app: ReturnType<typeof createApp>;
let url = "";
type Client = Socket & { state: any; events: { type: string; data: any; at: number }[] };
const sockets: Client[] = [];
function client(extraHeaders?: Record<string, string>) {
  const s = connect(url, { transports: ["websocket"], forceNew: true, extraHeaders }) as Client;
  s.state = null;
  s.events = [];
  s.on("state", (v) => (s.state = v));
  s.onAny((type, data) => type !== "state" && s.events.push({ type, data, at: Date.now() }));
  sockets.push(s);
  return s;
}
const send = (s: Socket, event: string, payload: object = {}): Promise<any> => s.timeout(10_000).emitWithAck(event, payload);
async function until(s: Client, test: (v: any) => boolean, ms = 15_000) {
  const end = Date.now() + ms;
  while (Date.now() < end) {
    if (s.state && test(s.state)) return s.state;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error(`timed out; last state: ${JSON.stringify(s.state)?.slice(0, 300)}`);
}
const pause = (ms: number) => new Promise((r) => setTimeout(r, ms));
const got = (s: Client, type: string) => s.events.filter((e) => e.type === type).map((e) => e.data);
const command = (host: Client, c: string, extra: object = {}) => send(host, "host:command", { command: c, ...extra });

const question = (text: string, patch: object = {}) => ({ type: "multiple", text, imageUrl: "", videoUrl: "", timeLimit: 20, points: 1000, explanation: "because", difficulty: "medium", options: ["a", "b", "c", "d"].map((t, i) => ({ text: t, correct: i === 0 })), ...patch });
async function newGame(questions = [question("one"), question("two")], settings: object = {}) {
  const quiz = await call("POST", "quizzes", { title: "MP", description: "", category: "", tags: [], status: "published", theme: "dark", settings, questions });
  const { gameId } = (await call("POST", "games", { quizId: quiz.data.id })).data;
  const [{ pin, snapshot }] = await q(`select pin, snapshot from game_sessions where id=$1`, [gameId]);
  const host = client({ cookie });
  expect((await send(host, "host:join", { gameId })).ok).toBe(true);
  return { gameId, pin: pin as string, snapshot, host };
}
async function join(pin: string, nickname: string) {
  const s = client();
  const r = await send(s, "player:join", { pin, nickname });
  expect(r.error).toBeUndefined();
  return Object.assign(s, { token: r.token as string });
}

beforeAll(async () => {
  await pool.query("drop schema public cascade; create schema public");
  await pool.query(readFileSync("db/schema.sql", "utf8"));
  const req = await call("POST", "auth/register", { email: "mp@test.dev", password: "correct horse", name: "Host" });
  cookie = req.headers.get("set-cookie")!.split(";")[0];
  app = createApp((_req, res) => res.writeHead(404).end());
  await new Promise<void>((r) => app.http.listen(0, r));
  url = `http://localhost:${(app.http.address() as AddressInfo).port}`;
});
afterAll(async () => {
  sockets.forEach((s) => s.disconnect());
  await pause(300);
  await app.engine.close();
  await new Promise((r) => app.io.close(r));
  await pool.end();
});

describe("rules", () => {
  it("names every state of a session", () => {
    const at = (phase: string, players = 1, hostSeen = true, pausedMs: number | null = null) => statusOf({ phase, players, hostSeen, pausedMs });
    expect([at("lobby", 0, false), at("lobby", 0), at("lobby"), at("intro"), at("question"), at("reveal"), at("question", 1, true, 5), at("finished"), at("cancelled")])
      .toEqual(["CREATED", "WAITING_FOR_PLAYERS", "READY", "IN_PROGRESS", "QUESTION_ACTIVE", "QUESTION_COMPLETED", "PAUSED", "FINISHED", "CANCELLED"]);
  });
  it("breaks ties by correct answers, then speed", () => {
    const p = (nickname: string, score: number, hits: number, time: number) => ({ nickname, score, hits, time });
    expect(rank([p("slow", 500, 1, 900), p("fast", 500, 1, 100), p("two", 500, 2, 5000), p("same", 500, 1, 900)]).map((r) => [r.nickname, r.rank]))
      .toEqual([["two", 1], ["fast", 2], ["same", 3], ["slow", 3]]);
  });
});

describe("twenty players", () => {
  it("lobby, simultaneous answers, scores, leaderboard, pause, reconnect, final results, events", async () => {
    const { gameId, pin, snapshot, host } = await newGame([question("one"), question("two", { points: 500 }), question("poll", { type: "poll" })], { streakBonus: true });
    expect(host.state.status).toBe("WAITING_FOR_PLAYERS");
    expect((await command(host, "start")).error).toMatch(/at least one/);
    const players = await Promise.all(Array.from({ length: 20 }, (_, i) => join(pin, `player ${i}`)));
    await until(host, (v) => v.players.length === 20 && v.status === "READY");
    expect(got(host, "PLAYER_JOINED")).toHaveLength(20);
    expect(got(host, "GAME_READY")).toHaveLength(1);
    expect(got(players[0], "PLAYER_JOINED")).toHaveLength(0); // names go to the host only

    expect((await command(host, "start")).ok).toBe(true);
    expect((await command(host, "start")).error).toMatch(/already started/);
    await Promise.all(players.map((s) => until(s, (v) => v.phase === "question")));
    expect(new Set(players.map((s) => `${s.state.question.text}|${s.state.endsAt}`)).size).toBe(1);
    expect(host.state.status).toBe("QUESTION_ACTIVE");

    // half right, half wrong, all at once; one tries twice
    const right = snapshot.questions[0].correct[0];
    const wrong = snapshot.questions[0].options[1].id;
    const results = await Promise.all(players.map((s, i) => send(s, "player:answer", { index: 0, answer: { optionIds: [i < 10 ? right : wrong] }, score: 999999 })));
    expect(results.every((r) => r.ok)).toBe(true);
    expect((await send(players[0], "player:answer", { index: 0, answer: { optionIds: [right] } })).error).toBeTruthy();
    await until(host, (v) => v.phase === "reveal");
    expect(host.state.distribution).toEqual({ [right]: 10, [wrong]: 10 });
    await pause(100);
    for (const [i, s] of players.entries()) {
      const [mine] = got(s, "PLAYER_SCORE_UPDATED");
      expect(got(s, "PLAYER_SCORE_UPDATED")).toHaveLength(1);
      expect(mine.score).toBe(s.state.score);
      if (i < 10) expect(mine.score).toBeGreaterThan(990);
      else expect(mine.score).toBe(0);
    }

    // a double click on Next must not skip the leaderboard
    const at = { phase: "reveal", index: 0, paused: false };
    const [first, second] = await Promise.all([command(host, "next", { at }), command(host, "next", { at })]);
    expect([first.ignored, second.ignored].filter(Boolean)).toHaveLength(1);
    await until(host, (v) => v.phase === "leaderboard");
    expect(host.state.leaderboard).toHaveLength(5);
    expect(host.state.leaderboard[0]).not.toHaveProperty("time");
    expect((await send(players[3], "player:answer", { index: 0, answer: { optionIds: [right] } })).error).toMatch(/closed/);
    expect((await command(host, "pause")).error).toBeTruthy();

    await command(host, "next");
    await until(players[0], (v) => v.phase === "question" && v.index === 1);
    const before = players[0].state.endsAt;
    await command(host, "pause");
    await until(players[0], (v) => v.pausedMs !== null);
    expect(host.state.status).toBe("PAUSED");
    await pause(600);
    expect((await send(players[0], "player:answer", { index: 1, answer: { optionIds: [right] } })).error).toMatch(/paused/);
    await command(host, "resume");
    await until(players[0], (v) => v.pausedMs === null && v.endsAt > before + 500); // the deadline moved by the pause

    // drop and come back: same participant, same score
    const score = players[1].state.score;
    players[1].disconnect();
    await until(host, (v) => v.players.filter((p: any) => !p.connected).length === 1);
    const back = client();
    expect((await send(back, "player:resume", { token: players[1].token })).ok).toBe(true);
    await until(back, (v) => v.phase === "question");
    expect([back.state.score, back.state.answered, host.state.players.length]).toEqual([score, false, 20]);
    await pause(100);
    expect(got(host, "PLAYER_RECONNECTED")).toHaveLength(1);
    await send(back, "player:resume", { token: players[1].token }); // asking twice on one connection is harmless
    await pause(100);
    expect(got(back, "replaced")).toHaveLength(0);
    players[1] = Object.assign(back, { token: players[1].token });

    // a second device with the same seat takes over
    const twin = client();
    await send(twin, "player:resume", { token: players[2].token });
    await pause(100);
    expect(got(players[2], "replaced")).toHaveLength(1);
    expect((await send(players[2], "player:answer", { index: 1, answer: { optionIds: [right] } })).error).toBeTruthy();
    players[2] = Object.assign(twin, { token: players[2].token });

    const right2 = snapshot.questions[1].correct[0];
    await Promise.all(players.map((s) => send(s, "player:answer", { index: 1, answer: { optionIds: [right2] } })));
    await until(host, (v) => v.phase === "reveal" && v.index === 1);
    await command(host, "next");
    await command(host, "next");
    await until(players[0], (v) => v.phase === "question" && v.index === 2);
    await Promise.all(players.map((s) => send(s, "player:answer", { index: 2, answer: { optionIds: [s.state.question.options[0].id] } })));
    await until(host, (v) => v.phase === "reveal" && v.index === 2);
    await command(host, "next");
    await until(host, (v) => v.phase === "finished");
    await pause(150);
    expect((await command(host, "start")).error).toBeTruthy();

    // the stored results agree with what every screen showed
    const report = (await call("GET", `games/${gameId}/report`)).data;
    expect(report.totalParticipants).toBe(20);
    const rows = await q(`select p.nickname, p.score, coalesce(sum(a.points),0)::int summed from participants p left join participant_answers a on a.participant_id=p.id where p.session_id=$1 group by p.id`, [gameId]);
    for (const r of rows) expect(r.score).toBe(r.summed);
    for (const s of players) expect(report.players.find((p: any) => p.nickname === s.state.nickname).score).toBe(s.state.score);
    const [final] = got(players[0], "FINAL_RESULTS");
    expect(final.leaderboard.map((r: any) => r.score)).toEqual(report.players.slice(0, 10).map((r: any) => r.score));

    // every event has the same envelope, ids are unique, and none leaks the key before the reveal
    const all = [host, ...players].flatMap((s) => s.events).filter((e) => /^[A-Z_]+$/.test(e.type));
    for (const e of all) expect(e.data).toMatchObject({ type: e.type, sessionId: gameId, eventId: expect.any(String), at: expect.any(Number) });
    const names = new Set(all.map((e) => e.type));
    for (const type of ["PLAYER_JOINED", "PLAYER_LEFT", "PLAYER_RECONNECTED", "PLAYER_LIST_UPDATED", "GAME_READY", "GAME_STARTED", "GAME_PAUSED", "GAME_RESUMED", "GAME_FINISHED",
      "QUESTION_STARTED", "QUESTION_TIMER_UPDATED", "ANSWER_SUBMITTED", "ANSWER_ACCEPTED", "ANSWER_REJECTED", "QUESTION_ENDED", "ANSWER_DISTRIBUTION_UPDATED", "PLAYER_SCORE_UPDATED", "LEADERBOARD_UPDATED", "FINAL_RESULTS"]) expect(names, type).toContain(type);
    expect(JSON.stringify(got(players[0], "QUESTION_STARTED"))).not.toContain(right);
    const history = await q(`select type, payload from game_events where session_id=$1`, [gameId]);
    expect(history.filter((h) => h.payload.correlationId).length).toBe(history.length);
  }, 60_000);
});

describe("timer, host controls and lifecycle", () => {
  it("expires the question by the server clock and rejects a late answer", async () => {
    const { pin, snapshot, host } = await newGame([question("quick", { timeLimit: 5 })]);
    const a = await join(pin, "late");
    await join(pin, "idle");
    await command(host, "start");
    await until(a, (v) => v.phase === "question");
    const left = a.state.endsAt - Date.now();
    expect(left).toBeGreaterThan(4500);
    await until(a, (v) => v.phase === "reveal", 8000);
    expect(Date.now() - a.state.serverNow).toBeLessThan(1000);
    expect((await send(a, "player:answer", { index: 0, answer: { optionIds: snapshot.questions[0].correct } })).error).toMatch(/closed/);
    expect(a.state.score).toBe(0);
    await pause(100);
    expect(got(a, "ANSWER_REJECTED")[0].reason).toMatch(/closed/);
  }, 30_000);

  it("skips a question without points or penalties", async () => {
    const { gameId, pin, snapshot, host } = await newGame([question("drop me"), question("keep")]);
    const a = await join(pin, "asha"), b = await join(pin, "bala");
    await command(host, "start");
    await until(a, (v) => v.phase === "question");
    await send(a, "player:answer", { index: 0, answer: { optionIds: snapshot.questions[0].correct } });
    await command(host, "skipQuestion");
    await until(a, (v) => v.phase === "question" && v.index === 1);
    expect([a.state.score, a.state.answered]).toEqual([0, false]);
    for (const s of [a, b]) await send(s, "player:answer", { index: 1, answer: { optionIds: snapshot.questions[1].correct } });
    await until(host, (v) => v.phase === "reveal");
    await command(host, "next");
    await until(host, (v) => v.phase === "finished");
    const report = (await call("GET", `games/${gameId}/report`)).data;
    expect(report.questions[0]).toMatchObject({ skipped: true, accuracy: null, noAnswer: 0 });
    expect(report.averageAccuracy).toBe(100);
  }, 30_000);

  it("keeps running when the host drops, and tells players", async () => {
    const { gameId, pin, host } = await newGame();
    const a = await join(pin, "a");
    await command(host, "start");
    await until(a, (v) => v.phase === "question");
    host.disconnect();
    await until(a, (v) => v.hostOnline === false);
    await send(a, "player:answer", { index: 0, answer: { optionIds: [a.state.question.options[0].id] } });
    await until(a, (v) => v.phase === "reveal"); // the server finishes the question on its own
    const back = client({ cookie });
    await send(back, "host:join", { gameId });
    await until(a, (v) => v.hostOnline === true);
    expect(back.state.phase).toBe("reveal");
  }, 30_000);

  it("refuses spoofed commands and events", async () => {
    const { gameId, pin, host } = await newGame();
    const a = await join(pin, "a");
    expect((await send(a, "host:command", { command: "start" })).error).toBeTruthy();
    expect((await send(a, "host:join", { gameId })).error).toBeTruthy();
    expect((await send(client(), "player:answer", { index: 0, answer: {} })).error).toBeTruthy();
    for (const bad of ["__proto__", "toString", "nope"]) expect((await command(host, bad)).error).toBe("Unknown command");
    a.emit("state", { score: 1e9 });
    a.emit("FINAL_RESULTS", {});
    expect((await send(a, "player:join", null as any)).error).toBeTruthy();
    const flood = await Promise.all(Array.from({ length: 60 }, () => send(a, "time")));
    expect(flood.filter((r) => r.error)[0].error).toMatch(/Slow down/);
  });

  it("cleans nicknames without breaking Indian scripts, and never doubles a seat", async () => {
    const { pin, host } = await newGame();
    const s = client();
    const zwj = "ಕ್‍ಷ"; // Kannada conjunct that depends on a zero-width joiner
    const [r1, r2] = await Promise.all([send(s, "player:join", { pin, nickname: zwj }), send(s, "player:join", { pin, nickname: "again" })]);
    expect([r1, r2].filter((r) => r.ok)).toHaveLength(1);
    await until(host, (v) => v.players.length === 1);
    expect([zwj, "again"]).toContain(host.state.players[0].nickname);
    for (const nickname of ["", "   ", "‮​", "x".repeat(21)]) expect((await send(client(), "player:join", { pin, nickname })).error).toMatch(/Nickname/);
    const t = client();
    await send(t, "player:join", { pin, nickname: "  Ra\u0007vi‮  " });
    await until(host, (v) => v.players.some((p: any) => p.nickname === "Ravi"));
    const z = client();
    await send(z, "player:join", { pin, nickname: `z${zwj}` });
    await until(host, (v) => v.players.some((p: any) => p.nickname === `z${zwj}`));
  });

  it("cancels a lobby, expires abandoned games, and frees their PINs", async () => {
    const first = await newGame();
    const a = await join(first.pin, "a");
    await command(first.host, "cancel");
    await until(a, (v) => v.phase === "cancelled");
    expect((await call("GET", `pin/${first.pin}`)).status).toBe(404);
    expect((await send(client(), "player:resume", { token: a.token })).error).toMatch(/expired/);
    expect((await send(client({ cookie }), "host:join", { gameId: first.gameId })).error).toMatch(/cancelled/);

    const idle = await newGame();
    const played = await newGame();
    const b = await join(played.pin, "b");
    await command(played.host, "start");
    await until(b, (v) => v.phase === "question");
    await send(b, "player:answer", { index: 0, answer: { optionIds: [b.state.question.options[0].id] } });
    await until(b, (v) => v.phase === "reveal");
    const age = () => q(`update game_sessions set last_activity = now() - interval '3 hours' where id = any($1::uuid[])`, [[idle.gameId, played.gameId]]);
    const phases = async () => (await q(`select phase from game_sessions where id = any($1::uuid[]) order by created_at`, [[idle.gameId, played.gameId]])).map((r) => r.phase);
    await age();
    await app.engine.expire();
    expect(await phases()).toEqual(["lobby", "reveal"]); // people are still connected
    idle.host.disconnect(); played.host.disconnect(); b.disconnect();
    await pause(200);
    await age();
    await app.engine.expire();
    expect(await phases()).toEqual(["cancelled", "finished"]); // a played game keeps its results
    // a PIN may be reused once its game is over
    await q(`insert into game_sessions(pin,host_id,snapshot) select pin,host_id,snapshot from game_sessions where id=$1`, [idle.gameId]);
    await expect(q(`insert into game_sessions(pin,host_id,snapshot) select pin,host_id,snapshot from game_sessions where id=$1`, [idle.gameId])).rejects.toThrow(/active_pin_live/);
  }, 30_000);
});
