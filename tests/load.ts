/** Load test against a running server:  npm run load -- http://localhost:3000 100
 *  Every player answers at the same instant (the worst case). Creates its own host account and quiz.
 *  With more than one game, all lobbies fill first and every host presses Start at the same instant.
 *  RECONNECT=1: during the second question every player drops at once and comes back with their token. */
import { performance } from "node:perf_hooks";
import { io, type Socket } from "socket.io-client";

const URL_ = process.argv[2] ?? "http://localhost:3000";
const N = Number(process.argv[3] ?? 100);
const QUESTIONS = Number(process.argv[4] ?? 5);
const GAMES = Number(process.argv[5] ?? 1);

async function call(path: string, body: unknown, cookie = "") {
  const began = performance.now();
  const res = await fetch(`${URL_}/api/${path}`, { method: body ? "POST" : "GET", headers: { "content-type": "application/json", cookie }, body: body ? JSON.stringify(body) : undefined });
  if (!res.ok) throw new Error(`${path}: ${res.status} ${await res.text()}`);
  m[path === "auth/register" ? "signUp" : "api"].push(performance.now() - began); // sign-up is slow on purpose (password hashing)
  return { data: await res.json(), cookie: res.headers.get("set-cookie")?.split(";")[0] ?? "" };
}
const stats = (a: number[]) => {
  if (!a.length) return null;
  const s = [...a].sort((x, y) => x - y), at = (p: number) => Math.round(s[Math.min(s.length - 1, Math.floor(p * s.length))] * 10) / 10;
  return { n: s.length, p50: at(0.5), p95: at(0.95), p99: at(0.99), max: at(1) };
};
type M = Record<"connect" | "join" | "delivery" | "ack" | "sync" | "reveal" | "board" | "api" | "signUp" | "start" | "resume", number[]>;
const m: M = { connect: [], join: [], delivery: [], ack: [], sync: [], reveal: [], board: [], api: [], signUp: [], start: [], resume: [] };
const RECONNECT = process.env.RECONNECT === "1";
let reconnected = 0, dropped = 0;
/** Every game waits here until all of them are ready. */
let waiting = 0, open: () => void;
const allReady = new Promise<void>((r) => (open = r));
const barrier = () => { if (++waiting === GAMES) open(); return allReady; };
let failed = 0, sent = 0;
const errors: Record<string, number> = {};
const error = (e: string) => { failed++; errors[e] = (errors[e] ?? 0) + 1; };

type Client = { s: Socket; state: any; waiters: (() => void)[] };
function client(extraHeaders?: Record<string, string>): Client {
  const c: Client = { s: io(URL_, { transports: ["websocket"], forceNew: true, reconnection: false, extraHeaders }), state: null, waiters: [] };
  c.s.on("state", (v) => {
    if (v.role === "player" && v.phase === "question" && c.state?.phase !== "question") m.delivery.push(Date.now() - v.serverNow);
    c.state = v;
    c.waiters.splice(0).forEach((f) => f());
  });
  return c;
}
async function until(c: Client, test: (v: any) => boolean, what: string) {
  const end = Date.now() + 60_000;
  while (!c.state || !test(c.state)) {
    if (Date.now() > end) throw new Error(`timed out waiting for ${what}`);
    await new Promise<void>((r) => { const t = setTimeout(r, 500); c.waiters.push(() => { clearTimeout(t); r(); }); });
  }
  return c.state;
}
const emit = async (c: Client, event: string, payload: object = {}): Promise<any> => {
  sent++;
  try { return await c.s.timeout(30_000).emitWithAck(event, payload); } catch { return { error: "no reply within 30s" }; }
};

/** A device whose clock is wrong by `skew` estimates the server clock the same way the app does. */
async function syncError(c: Client) {
  const skew = Math.round((Math.random() - 0.5) * 600_000);
  const device = () => Date.now() + skew;
  let best = { rtt: Infinity, offset: 0 };
  for (let i = 0; i < 5; i++) {
    const t = device(), { now } = await emit(c, "time"), rtt = device() - t;
    if (rtt < best.rtt) best = { rtt, offset: now + rtt / 2 - device() };
  }
  return Math.abs(device() + best.offset - Date.now());
}

async function game(g: number) {
  const account = await call("auth/register", { email: `load${Date.now()}-${g}@example.com`, password: "load test pass", name: "Load" });
  const cookie = account.cookie;
  const question = (i: number) => ({ type: "multiple", text: `Question ${i + 1}`, imageUrl: "", videoUrl: "", timeLimit: 60, points: 1000, explanation: "", difficulty: "medium", options: ["a", "b", "c", "d"].map((text, k) => ({ text, correct: k === 0 })) });
  const quiz = await call("quizzes", { title: "Load", description: "", category: "", tags: [], status: "published", theme: "dark", settings: { maxPlayers: Math.max(N, 2) }, questions: Array.from({ length: QUESTIONS }, (_, i) => question(i)) }, cookie);
  const { data: { gameId } } = await call("games", { quizId: quiz.data.id }, cookie);
  const host = client({ cookie });
  const joined = await emit(host, "host:join", { gameId });
  if (joined.error) throw new Error(joined.error);
  const pin = (await until(host, (v) => v.role === "host", "host state")).pin;

  const tokens = new Map<Client, string>();
  const players = await Promise.all(Array.from({ length: N }, async (_, i) => {
    const t = performance.now(), c = client();
    const ok = await new Promise<boolean>((r) => { c.s.once("connect", () => r(true)); c.s.once("connect_error", () => r(false)); });
    if (!ok) { error("connect failed"); return null; }
    m.connect.push(performance.now() - t);
    const t2 = performance.now(), r = await emit(c, "player:join", { pin, nickname: `player ${i}` });
    if (r.error) { error(r.error); return null; }
    m.join.push(performance.now() - t2);
    tokens.set(c, r.token);
    return c;
  })).then((all) => all.filter((c): c is Client => !!c));
  await until(host, (v) => v.players.length === players.length, "all players in the lobby");
  for (const c of players.slice(0, 50)) m.sync.push(await syncError(c));

  await barrier();
  const pressed = performance.now();
  await emit(host, "host:command", { command: "start" });
  await until(host, (v) => v.phase !== "lobby", "start");
  m.start.push(performance.now() - pressed);
  for (let index = 0; index < QUESTIONS; index++) {
    let views = await Promise.all(players.map((c) => until(c, (v) => v.phase === "question" && v.index === index, "question")));
    if (RECONNECT && index === 1) {
      dropped += players.length;
      players.forEach((c) => c.s.disconnect());
      await until(host, (v) => v.players.every((p: any) => !p.connected), "everyone gone");
      views = await Promise.all(players.map(async (old, i) => {
        const t = performance.now(), c = client();
        await new Promise<void>((r) => { c.s.once("connect", () => r()); c.s.once("connect_error", () => r()); });
        const r = await emit(c, "player:resume", { token: tokens.get(old) });
        if (r.error) { error(`resume: ${r.error}`); return views[i]; }
        const view = await until(c, (v) => v.phase === "question" && v.index === index, "question after resume");
        m.resume.push(performance.now() - t);
        reconnected++;
        players[i] = c;
        return view;
      }));
    }
    await Promise.all(players.map(async (c, i) => {
      const t = performance.now();
      const r = await emit(c, "player:answer", { index, answer: { optionIds: [views[i].question.options[i % 4].id] } });
      if (r.error) error(r.error); else m.ack.push(performance.now() - t);
    }));
    const answered = performance.now();
    await Promise.all(players.map((c) => until(c, (v) => v.phase === "reveal" && v.index === index, "reveal")));
    m.reveal.push(performance.now() - answered);
    const next = performance.now();
    await emit(host, "host:command", { command: "next" });
    if (index < QUESTIONS - 1) {
      await Promise.all(players.map((c) => until(c, (v) => v.phase === "leaderboard", "leaderboard")));
      m.board.push(performance.now() - next);
      await emit(host, "host:command", { command: "next" });
    }
  }
  await until(host, (v) => v.phase === "finished", "finish");
  const t = performance.now();
  const report = (await call(`games/${gameId}/report`, undefined, cookie)).data;
  const stored = report.questions.reduce((n: number, q: any) => n + q.answered, 0);
  [host, ...players].forEach((c) => c.s.disconnect());
  return { connected: players.length, stored, reportMs: Math.round(performance.now() - t) };
}

const started = performance.now();
const games = await Promise.all(Array.from({ length: GAMES }, (_, g) => game(g)));
const connected = games.reduce((n, g) => n + g.connected, 0);
console.log(JSON.stringify({
  players: N, games: GAMES, questions: QUESTIONS, seconds: Math.round((performance.now() - started) / 100) / 10,
  connectionSuccess: `${connected}/${N * GAMES}`, answersStored: `${games.reduce((n, g) => n + g.stored, 0)}/${connected * QUESTIONS}`,
  requests: sent, failed, errors, reconnected: RECONNECT ? `${reconnected}/${dropped}` : undefined,
  ms: { connect: stats(m.connect), join: stats(m.join), questionDelivery: stats(m.delivery), answerAck: stats(m.ack), lastAnswerToReveal: stats(m.reveal), leaderboard: stats(m.board), api: stats(m.api), signUp: stats(m.signUp), startToQuestionScreen: stats(m.start), resume: stats(m.resume), clockSyncError: stats(m.sync), report: games.map((g) => g.reportMs) },
}, null, 1));
process.exit(0);
