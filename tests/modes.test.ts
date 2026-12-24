import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { harness, type Harness } from "./harness";

let h: Harness, cookie: string;
beforeAll(async () => { h = await harness(); cookie = await h.account("Host"); });
afterAll(() => h.close());

async function game(rules: object, count = 3, patch: object = {}) {
  const quizId = await h.quiz(cookie, count, patch);
  const r = await h.call("POST", "games", { quizId, rules }, cookie);
  expect(r.status, JSON.stringify(r.data)).toBe(200);
  return h.host(cookie, r.data.gameId);
}

describe("live game modes", () => {
  it("survival: lives run out, the knocked-out watch, and the game ends with one left", async () => {
    const g = await game({ mode: "survival", lives: 1 }, 5);
    const [a, b, c] = await Promise.all(["asha", "bala", "chitra"].map((n) => g.join(n)));
    await g.command("start");
    await g.ask([a, b, c], [true, true, false]);
    expect([a.state.lives, c.state.lives, c.state.out]).toEqual([1, 0, true]);
    await g.next();
    await h.until(c, (v) => v.phase === "question");
    expect((await h.send(c, "player:answer", { index: 1, answer: { optionIds: [c.state.question.options[0].id] } })).error).toMatch(/out/);
    await g.ask([a, b], [true, false]); // closes without waiting for the knocked-out player
    await g.command("next");
    await h.until(g.socket, (v) => v.phase === "finished");
    expect(g.socket.state.leaderboard.map((r: any) => r.nickname)).toEqual(["asha", "bala", "chitra"]);
  });

  it("high stakes: bets are checked and settled by the server", async () => {
    const g = await game({ mode: "stakes", wagerMax: 500 }, 2, { settings: { speedBonus: false, streakBonus: false } });
    const [a, b] = [await g.join("a"), await g.join("b")];
    await g.command("start");
    await h.until(a, (v) => v.phase === "question");
    expect(a.state.wagerMax).toBe(200);
    for (const wager of [201, -5, 1.5, "100"]) expect((await h.send(a, "player:answer", { index: 0, answer: { optionIds: [a.state.question.options[0].id] }, wager })).error).toBeTruthy();
    await g.ask([a, b], [true, false], [200, 200]);
    expect([a.state.score, b.state.score]).toEqual([1200, 0]);
    await g.next();
    await h.until(a, (v) => v.phase === "question" && v.index === 1);
    expect(a.state.wagerMax).toBe(500);
    await g.ask([a, b], [false, true], [500, 0]);
    expect([a.state.score, b.state.score]).toEqual([700, 1000]);
    const rows = await h.q(`select p.score, sum(x.points)::int summed from participants p join participant_answers x on x.participant_id=p.id where p.session_id=$1 group by p.id`, [g.gameId]);
    for (const r of rows) expect(r.score).toBe(r.summed);
  });

  it("special rounds and the perfect-round bonus are applied on the server, and the mystery stays hidden", async () => {
    const g = await game({ specials: ["mystery"], roundSize: 2, roundBonus: 300 }, 2, { settings: { speedBonus: false, streakBonus: false } });
    const a = await g.join("a");
    await g.command("start");
    await g.ask([a], [true]);
    expect(a.state.score).toBe(1000);
    await g.next();
    await h.until(a, (v) => v.phase === "question" && v.index === 1);
    expect(a.state.special).toBe("mystery");
    expect(a.state.multiplier).toBeNull();
    expect(JSON.stringify(a.state)).not.toContain('"mystery":');
    await g.ask([a], [true]);
    const times = a.state.multiplier;
    expect(times).toBeGreaterThanOrEqual(2);
    expect(a.state.score).toBe(1000 + 1000 * times + 300);
  });

  it("saves rule presets per host and refuses bad rules", async () => {
    expect((await h.call("POST", "presets", { name: "Friday", rules: { mode: "streak" } }, cookie)).status).toBe(200);
    const list = (await h.call("GET", "presets", undefined, cookie)).data;
    expect(list[0]).toMatchObject({ name: "Friday", rules: { mode: "streak" } });
    const other = await h.account("Other");
    expect((await h.call("GET", "presets", undefined, other)).data).toEqual([]);
    await h.call("DELETE", `presets/${list[0].id}`, undefined, other);
    expect((await h.call("GET", "presets", undefined, cookie)).data).toHaveLength(1);
    expect((await h.call("POST", "games", { quizId: await h.quiz(cookie), rules: { lives: 0 } }, cookie)).status).toBe(400);
  });
});
