import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { harness, type Harness } from "./harness";

let h: Harness;
let boss: string, quizId: string;
beforeAll(async () => {
  h = await harness();
  boss = await h.account("Organizer");
  quizId = await h.quiz(boss, 2);
}, 60_000);
afterAll(() => h.close());

const cup = (id: string, body: object, cookie = boss) => h.call("POST", `tournaments/${id}`, body, cookie);
const manage = async (id: string) => (await h.call("GET", `tournaments/${id}`, undefined, boss)).data;
async function create(format: string, patch: object = {}) {
  const r = await h.call("POST", "tournaments", { name: `${format} cup`, format, quizId, ...patch }, boss);
  expect(r.status, JSON.stringify(r.data)).toBe(200);
  return r.data as { id: string; code: string };
}
async function register(code: string, name: string, extra: object = {}, cookie = "") {
  const r = await h.call("POST", `t/${code}/register`, { name, ...extra }, cookie);
  expect(r.status, JSON.stringify(r.data)).toBe(200);
  return { name, token: r.data.token as string, entryId: r.data.entryId as string, cookie };
}
type Competitor = Awaited<ReturnType<typeof register>>;

/** Opens a match, has the given competitors play both questions and runs it to the end. `right` = how many each gets. */
async function playMatch(tid: string, matchId: string, who: Competitor[], right: number[]) {
  const r = await cup(tid, { action: "play", matchId });
  expect(r.status, JSON.stringify(r.data)).toBe(200);
  const game = await h.host(boss, r.data.gameId);
  const seats = [];
  for (const c of who) seats.push(await game.join("whatever", { entry: c.token, cookie: c.cookie || undefined }));
  await game.command("start");
  for (let q = 0; q < 2; q++) {
    await game.ask(seats, right.map((n) => q < n));
    await game.next();
  }
  await h.until(game.socket, (v) => v.phase === "finished");
  const end = Date.now() + 5000;
  for (;;) {
    const m = (await manage(tid)).matches.find((m: any) => m.id === matchId);
    if (m.status === "done") return { game, seats, match: m };
    if (Date.now() > end) throw new Error(`match stayed ${m.status}`);
    await new Promise((r) => setTimeout(r, 25));
  }
}
const open = (t: any) => t.matches.filter((m: any) => m.status === "ready");

describe("registration and access", () => {
  it("enforces limits, unique names, approval and organizer-only control", async () => {
    const t = await create("single", { maxParticipants: 2, approval: true });
    const other = await h.account("Stranger");
    expect((await h.call("GET", `tournaments/${t.id}`, undefined, other)).status).toBe(404);
    expect((await cup(t.id, { action: "cancel" }, other)).status).toBe(404);
    expect((await h.call("GET", `tournaments/${t.id}`)).status).toBe(401);
    expect((await h.call("POST", `t/${t.code}/register`, { name: "Me" }, boss)).data.error).toMatch(/organizer can't compete/);
    const a = await register(t.code, "Asha");
    expect((await h.call("POST", `t/${t.code}/register`, { name: "asha" })).data.error).toMatch(/taken/);
    const b = await register(t.code, "Bela"), c = await register(t.code, "Chi");
    expect((await cup(t.id, { action: "start" })).data.error).toMatch(/2 approved/);
    await cup(t.id, { action: "decide", entryId: a.entryId, approve: true });
    await cup(t.id, { action: "decide", entryId: b.entryId, approve: true });
    expect((await cup(t.id, { action: "decide", entryId: c.entryId, approve: true })).data.error).toMatch(/full/);
    expect((await cup(t.id, { action: "start" })).status).toBe(200);
    expect((await manage(t.id)).entries.find((e: any) => e.name === "Chi").status).toBe("rejected");
    expect((await h.call("POST", `t/${t.code}/register`, { name: "Late" })).data.error).toMatch(/closed/);
    const view = (await h.call("GET", `t/${t.code}`)).data;
    expect(JSON.stringify(view)).not.toMatch(/token|organizer_id|userId|history/);
    expect(view.me).toBeNull();
  });
});

describe("single elimination", () => {
  it("runs both semifinals at once, advances the winners, crowns a champion and pays XP once", async () => {
    const t = await create("single");
    const account = await h.account("Dev");
    const p = [await register(t.code, "Ana", {}, account), await register(t.code, "Ben"), await register(t.code, "Cat"), await register(t.code, "Dan")];
    await cup(t.id, { action: "start" });
    let now = await manage(t.id);
    expect(open(now).map((m: any) => m.label)).toEqual(["Semifinals, match 1", "Semifinals, match 2"]);
    const [one, two] = open(now);

    // only the two competitors can take a seat
    const r = await cup(t.id, { action: "play", matchId: one.id });
    expect((await cup(t.id, { action: "play", matchId: one.id })).data.error).toMatch(/already being played/);
    const game = await h.host(boss, r.data.gameId);
    const outsider = h.client();
    expect((await h.send(outsider, "player:join", { pin: game.pin, nickname: "Ben", entry: p[1].token })).error).toMatch(/Only its competitors/);
    expect((await h.send(outsider, "player:join", { pin: game.pin, nickname: "Ana" })).error).toMatch(/Only its competitors/);
    expect((await h.call("GET", `t/${t.code}`, undefined)).data.matches[0]).not.toHaveProperty("pin");
    const mine = await h.call("GET", `t/${t.code}`, undefined, account);
    expect(mine.data.me).toMatchObject({ name: "Ana", pin: game.pin });
    // an abandoned lobby goes back to ready
    await game.command("cancel");
    await h.until(game.socket, (v) => v.phase === "cancelled");
    await new Promise((r) => setTimeout(r, 100));
    expect((await manage(t.id)).matches.find((m: any) => m.id === one.id).status).toBe("ready");

    // both semifinals finishing at the same moment must both reach the final
    await Promise.all([playMatch(t.id, one.id, [p[0], p[3]], [2, 0]), playMatch(t.id, two.id, [p[1], p[2]], [0, 1])]);
    now = await manage(t.id);
    const [final] = open(now);
    expect([final.label, final.a, final.b]).toEqual(["Final", p[0].entryId, p[2].entryId]);
    await playMatch(t.id, final.id, [p[0], p[2]], [2, 1]);
    now = await manage(t.id);
    expect([now.status, now.championId]).toEqual(["finished", p[0].entryId]);
    expect(now.standings.map((s: any) => [s.rank, now.entries.find((e: any) => e.id === s.entry).name])).toEqual([[1, "Ana"], [2, "Cat"], [3, "Ben"], [3, "Dan"]]);

    const before = (await h.call("GET", "profile", undefined, account)).data;
    expect((await cup(t.id, { action: "publish" })).status).toBe(200);
    expect((await cup(t.id, { action: "publish" })).data.error).toMatch(/Already published/);
    const after = (await h.call("GET", "profile", undefined, account)).data;
    expect(after.xp - before.xp).toBe(2 * 75 + 500 + 500); // two match wins, champion, the achievement
    expect(after.achievements.find((a: any) => a.code === "tournament_winner").at).toBeTruthy();
    expect(after.tournaments[0]).toMatchObject({ champion: true, entry: "Ana" });
    expect((await cup(t.id, { action: "result", matchId: final.id, winner: p[2].entryId, reason: "too late now" })).data.error).toMatch(/final/);
    expect((await cup(t.id, { action: "cancel" })).data.error).toMatch(/final/);
    await expect(h.pool.query(`update tournament_audit set action='x'`)).rejects.toThrow(/cannot be changed/);
  }, 90_000);
});

describe("disputes, corrections and withdrawals", () => {
  it("lets only a competitor dispute, and the organizer correct until something depends on it", async () => {
    const t = await create("single");
    const p: Competitor[] = [];
    for (const n of ["Ana", "Ben", "Cat", "Dan"]) p.push(await register(t.code, n));
    await cup(t.id, { action: "start" });
    const [one, two] = open(await manage(t.id));
    await playMatch(t.id, one.id, [p[0], p[3]], [2, 0]);
    const raise = (token: string, matchId: string) => fetchDispute(t.code, token, matchId);
    expect((await raise(p[1].token, one.id)).status).toBe(403);
    expect((await raise(p[3].token, one.id)).status).toBe(200);
    expect((await h.call("GET", `t/${t.code}`)).data.matches.find((m: any) => m.id === one.id)).toMatchObject({ disputed: true });

    expect((await cup(t.id, { action: "result", matchId: one.id, winner: p[3].entryId, reason: "x" })).status).toBe(400);
    expect((await cup(t.id, { action: "result", matchId: one.id, winner: p[3].entryId, reason: "Wrong key on question 2" })).status).toBe(200);
    let now = await manage(t.id);
    expect(now.matches.find((m: any) => m.key === "W2.0").a).toBe(p[3].entryId);
    expect(now.matches.find((m: any) => m.id === one.id)).toMatchObject({ winner: p[3].entryId, dispute: "" });

    // walkover for the second semifinal, then the final has been decided: the first can't flip any more
    await cup(t.id, { action: "remove", entryId: p[2].entryId });
    now = await manage(t.id);
    expect(now.matches.find((m: any) => m.id === two.id)).toMatchObject({ status: "bye", winner: p[1].entryId });
    const final = now.matches.find((m: any) => m.key === "W2.0");
    await playMatch(t.id, final.id, [p[3], p[1]], [0, 2]);
    expect((await cup(t.id, { action: "result", matchId: one.id, winner: p[0].entryId, reason: "changed my mind" })).data.error).toMatch(/later match/);
    now = await manage(t.id);
    expect(now.championId).toBe(p[1].entryId);
    expect(now.history.map((x: any) => x.action)).toEqual(expect.arrayContaining(["disputed", "result_set", "withdrawn", "match_finished", "finished"]));
  }, 90_000);
});
async function fetchDispute(code: string, token: string, matchId: string) {
  const api = await import("../app/api/[...path]/route");
  const req = new Request(`http://test/api/t/${code}/dispute`, { method: "POST", headers: { "x-entry": token, "content-type": "application/json", "x-client-ip": "1.1.1.1" }, body: JSON.stringify({ matchId, text: "Question 2 was wrong" }) });
  return api.POST(req, { params: Promise.resolve({ path: ["t", code, "dispute"] }) });
}

describe("other formats", () => {
  it("double elimination: a first loss drops to the losers' bracket", async () => {
    const t = await create("double");
    const p: Competitor[] = [];
    for (const n of ["Ana", "Ben", "Cat", "Dan"]) p.push(await register(t.code, n));
    await cup(t.id, { action: "start" });
    const by = (id: string) => p.find((x) => x.entryId === id)!;
    for (let guard = 0; guard < 10; guard++) {
      const [m] = open(await manage(t.id));
      if (!m) break;
      // the alphabetically earlier name always wins
      const [a, b] = [by(m.a), by(m.b)];
      await playMatch(t.id, m.id, [a, b], a.name < b.name ? [2, 0] : [0, 2]);
    }
    const end = await manage(t.id);
    expect([end.status, end.championId]).toEqual(["finished", p[0].entryId]);
    expect(end.matches.filter((m: any) => m.status === "done")).toHaveLength(6);
    expect(end.matches.find((m: any) => m.key === "F2.0").status).toBe("void");
  }, 120_000);

  it("round robin: draws count, and a withdrawal gives walkovers", async () => {
    const t = await create("round_robin");
    const p: Competitor[] = [];
    for (const n of ["Ana", "Ben", "Cat"]) p.push(await register(t.code, n));
    await cup(t.id, { action: "start" });
    const by = (id: string) => p.find((x) => x.entryId === id)!;
    const [first] = open(await manage(t.id));
    await playMatch(t.id, first.id, [by(first.a), by(first.b)], [0, 0]);
    let now = await manage(t.id);
    expect(now.standings.filter((s: any) => s.draws === 1)).toHaveLength(2);
    await cup(t.id, { action: "remove", entryId: p[2].entryId });
    now = await manage(t.id);
    for (const m of open(now)) await playMatch(t.id, m.id, [by(m.a), by(m.b)], m.a === p[0].entryId ? [2, 0] : [0, 2]);
    now = await manage(t.id);
    expect([now.status, now.championId]).toEqual(["finished", p[0].entryId]);
  }, 90_000);

  it("league: everyone plays each round and collects placing points", async () => {
    const t = await create("league", { rounds: 2 });
    const p = [await register(t.code, "Ana"), await register(t.code, "Ben"), await register(t.code, "Cat")];
    await cup(t.id, { action: "start" });
    let now = await manage(t.id);
    expect(now.matches.map((m: any) => m.status)).toEqual(["ready", "pending"]);
    await playMatch(t.id, now.matches[0].id, p, [2, 1, 0]);
    await playMatch(t.id, now.matches[1].id, p, [1, 2, 0]);
    now = await manage(t.id);
    expect(now.standings.map((s: any) => s.points)).toEqual([18, 18, 12]);
    expect(now.status).toBe("finished");
  }, 90_000);

  it("team championship: entries are teams and score as teams", async () => {
    const t = await create("team", { rounds: 1 });
    const red = await register(t.code, "Ana", { teamName: "Lions" });
    const red2 = await register(t.code, "Ben", { teamId: red.entryId });
    const blue = await register(t.code, "Cat", { teamName: "Hawks" });
    expect((await cup(t.id, { action: "start" })).data.error).toMatch(/at least 2/);
    const blue2 = await register(t.code, "Dan", { teamId: blue.entryId });
    await cup(t.id, { action: "start" });
    const [round] = (await manage(t.id)).matches;
    const { match } = await playMatch(t.id, round.id, [red, red2, blue, blue2], [2, 2, 1, 0]);
    expect(match.results.map((r: any) => [r.entry, r.points])).toEqual([[red.entryId, 10], [blue.entryId, 8]]);
    expect((await manage(t.id)).championId).toBe(red.entryId);
  }, 90_000);
});
