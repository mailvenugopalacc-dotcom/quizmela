import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { harness, type Harness } from "./harness";

let h: Harness, host: string;
beforeAll(async () => { h = await harness(); host = await h.account("Host"); });
afterAll(() => h.close());

const list = [{ name: "Tigers", color: "#c4165c", avatar: 1 }, { name: "Foxes", color: "#1d5fd1", avatar: 10 }];
async function game(teams: object = {}) {
  const quizId = await h.quiz(host, 2, { settings: { speedBonus: false, streakBonus: false } });
  const r = await h.call("POST", "games", { quizId, rules: { teams: { list, ...teams } } }, host);
  expect(r.status, JSON.stringify(r.data)).toBe(200);
  return h.host(host, r.data.gameId);
}

describe("team battles", () => {
  it("shares players out, names captains, locks teams at the start, and scores by team", async () => {
    const g = await game();
    const [a, b, c] = [await g.join("a"), await g.join("b"), await g.join("c")];
    await h.until(g.socket, (v) => v.players.length === 3);
    expect((await g.command("start")).error).toMatch(/at least 2/);
    const d = await g.join("d");
    await h.until(g.socket, (v) => v.players.length === 4);
    const [tigers, foxes] = ["Tigers", "Foxes"].map((n) => g.socket.state.teams.find((t: any) => t.name === n));
    expect([tigers.size, foxes.size]).toEqual([2, 2]);
    expect([a.state.team, b.state.team, c.state.team, d.state.team]).toEqual([tigers.id, foxes.id, tigers.id, foxes.id]);
    expect([tigers.captain, a.state.captain, c.state.captain]).toEqual([a.state.id, true, false]);
    await g.command("captain", c.state.id);
    await h.until(c, (v) => v.captain);
    // players can't switch on their own unless the host allows it
    expect((await h.send(a, "player:team", { team: foxes.id })).error).toMatch(/hasn't allowed/);

    await g.command("start");
    await g.ask([a, b, c, d], [true, true, true, false]);
    const table = () => Object.fromEntries(g.socket.state.teams.map((t: any) => [t.name, t.score]));
    expect(table()).toEqual({ Tigers: 1100, Foxes: 500 }); // average, plus the all-correct bonus
    expect((await g.command("team", `${a.state.id}:${foxes.id}`)).error).toMatch(/locked/);
    await g.command("teamSwitch");
    await h.until(a, (v) => v.canSwitch);
    expect((await h.send(c, "player:team", { team: foxes.id })).ok).toBe(true);
    await h.until(c, (v) => v.team === foxes.id);
    await h.until(a, (v) => v.captain); // the captaincy passes on
    await g.next();
    await g.ask([a, b, c, d], [true, true, true, true]);
    await g.command("next");
    await h.until(a, (v) => v.phase === "finished");
    expect(a.state.teams[0]).toMatchObject({ rank: 1 });
    const stored = await h.q(`select name, bonus, captain_id from game_teams where session_id=$1 order by position`, [g.gameId]);
    expect(stored.map((t) => t.captain_id !== null)).toEqual([true, true]);
  });

  it("lets the host assign teams by hand and keeps to the size limit", async () => {
    const g = await game({ assign: "manual", maxSize: 2 });
    const players = [];
    for (const n of ["a", "b", "c", "d"]) players.push(await g.join(n));
    expect(players.map((p) => p.state.team)).toEqual([null, null, null, null]);
    expect((await g.command("start")).error).toMatch(/in a team/);
    await h.until(g.socket, (v) => v.players.length === 4);
    const [first, second] = g.socket.state.teams;
    for (const [i, p] of players.entries()) await g.command("team", `${p.state.id}:${i < 2 ? first.id : second.id}`);
    expect((await g.command("team", `${players[2].state.id}:${first.id}`)).error).toMatch(/full/);
    expect((await h.send(h.client(), "player:join", { pin: g.pin, nickname: "e" })).error).toMatch(/full/);
    expect((await g.command("start")).ok).toBe(true);
  });

  it("team members with accounts earn the team achievement", async () => {
    const g = await game({ bonus: 0 });
    const cookie = await h.account("Winner");
    const a = await g.join("a", { cookie });
    const rest = [await g.join("b"), await g.join("c"), await g.join("d")];
    await g.command("start");
    for (let i = 0; i < 2; i++) {
      await g.ask([a, ...rest], [true, false, true, false]);
      await g.next();
    }
    await h.until(a, (v) => v.phase === "finished");
    expect(a.state.reward.unlocked.map((u: any) => u.code)).toContain("team_player");
    expect((await h.q(`select competition, won from player_games`))).toEqual([{ competition: "team", won: true }]);
  });
});
