import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { harness, type Harness } from "./harness";

let h: Harness, host: string;
beforeAll(async () => { h = await harness(); host = await h.account("Host"); });
afterAll(() => h.close());

const { levelOf, xpForLevel } = await import("../lib/achievements");
const profile = async (cookie: string) => (await h.call("GET", "profile", undefined, cookie)).data;

async function play(players: { name: string; cookie?: string; answers: (boolean | null)[] }[], count = 5) {
  const quizId = await h.quiz(host, count);
  const { gameId } = (await h.call("POST", "games", { quizId }, host)).data;
  const g = await h.host(host, gameId);
  const seats = await Promise.all(players.map((p) => g.join(p.name, { cookie: p.cookie })));
  await g.command("start");
  for (let i = 0; i < count; i++) {
    await g.ask(seats, players.map((p) => p.answers[i]));
    await g.next();
  }
  await h.until(g.socket, (v) => v.phase === "finished");
  await Promise.all(seats.map((s) => h.until(s, (v) => v.phase === "finished")));
  return { g, seats, gameId };
}

describe("levels", () => {
  it("need 250 XP more each time", () => {
    expect([1, 2, 3, 4].map(xpForLevel)).toEqual([0, 250, 750, 1500]);
    expect([0, 249, 250, 749, 750, 1499, 1500].map(levelOf)).toEqual([1, 1, 2, 2, 3, 3, 4]);
  });
});

describe("progression", () => {
  it("pays XP and unlocks achievements once, keeps history, and leaves guests and the host out", async () => {
    const asha = await h.account("Asha"), bala = await h.account("Bala");
    const yes = [true, true, true, true, true];
    const { seats, gameId } = await play([
      { name: "asha", cookie: asha, answers: yes },
      { name: "bala", cookie: bala, answers: [true, false, false, false, false] },
      { name: "guest", answers: yes.map(() => false) },
      { name: "boss", cookie: host, answers: yes },
    ]);
    const [a, b, guest, boss] = seats;
    expect(a.state.account).toBe(true);
    expect([guest.state.account, guest.state.reward, boss.state.account, boss.state.reward]).toEqual([false, null, false, null]);
    expect(a.state.reward.unlocked.map((u: any) => u.code).sort()).toEqual(expect.arrayContaining(["first_game", "perfect_score", "speed_demon"]));
    const mine = await profile(asha);
    // participation 50 + 5 right 50 + place bonus, plus achievement XP
    const fromAchievements = a.state.reward.unlocked.reduce((n: number, u: any) => n + u.xp, 0);
    expect(mine.xp).toBe(a.state.reward.total);
    expect(mine.xp - fromAchievements).toBeGreaterThanOrEqual(150);
    expect(mine.level).toBe(levelOf(mine.xp));
    expect(mine.stats).toMatchObject({ games: 1, accuracy: 100, bestStreak: 5 });
    expect(mine.recent[0]).toMatchObject({ title: "P5", players: 4, correct: 5 });
    expect((await profile(bala)).stats).toMatchObject({ games: 1, accuracy: 20, wins: 0 });
    expect(await h.q(`select 1 from player_games where user_id = (select host_id from game_sessions where id=$1)`, [gameId])).toHaveLength(0);
    expect(b.state.reward.xp).toBeGreaterThanOrEqual(60);

    // settling again, even many at once, changes nothing
    const { settleGame } = await import("../lib/progress");
    await h.q(`update game_sessions set settled_at=null where id=$1`, [gameId]);
    await Promise.all(Array.from({ length: 5 }, () => settleGame(gameId)));
    const after = await profile(asha);
    expect([after.xp, after.stats.games]).toEqual([mine.xp, 1]);
    const [{ total }] = await h.q(`select sum(amount)::int total from xp_ledger l join player_profiles p on p.user_id=l.user_id where p.friend_code=$1`, [after.friendCode]);
    expect(total).toBe(after.xp);

    // a second game: history grows, one-time achievements don't pay again
    const again = await play([{ name: "asha", cookie: asha, answers: yes }, { name: "x", answers: yes.map(() => false) }]);
    expect(again.seats[0].state.reward.unlocked.map((u: any) => u.code)).not.toContain("first_game");
    expect((await profile(asha)).stats.games).toBe(2);
  }, 60_000);

  it("gives an account one seat per game and settles games the server missed", async () => {
    const chitra = await h.account("Chitra");
    const quizId = await h.quiz(host, 1);
    const { gameId } = (await h.call("POST", "games", { quizId }, host)).data;
    const g = await h.host(host, gameId);
    await g.join("chitra", { cookie: chitra });
    const second = await g.join("another name", { cookie: chitra });
    expect(second.state.nickname).toBe("chitra");
    await h.until(g.socket, (v) => v.players.length === 1);
    await g.command("start");
    await g.ask([second], [true]);
    await h.q(`update game_sessions set phase='finished', ended_at=now() where id=$1`, [gameId]);
    await h.app.engine.expire();
    expect((await profile(chitra)).stats.games).toBe(1);
  });

  it("caps ordinary-game XP per day", async () => {
    const d = await h.account("Dev");
    await profile(d);
    await h.q(`insert into xp_ledger(user_id,amount,reason,key) select user_id, 4990, 'test', 'game:seed' from player_profiles where nickname='Dev'`);
    await h.q(`update player_profiles set xp=4990 where nickname='Dev'`);
    const { seats } = await play([{ name: "dev", cookie: d, answers: [true] }], 1);
    const fromAchievements = seats[0].state.reward.unlocked.reduce((n: number, u: any) => n + u.xp, 0);
    expect(seats[0].state.reward.xp - fromAchievements).toBe(10);
  });
});
