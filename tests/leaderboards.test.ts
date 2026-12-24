import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { harness, type Harness } from "./harness";

let h: Harness;
beforeAll(async () => { h = await harness(); }, 60_000);
afterAll(() => h.close());

const get = async (cookie: string, query = "") => (await h.call("GET", `leaderboard?${query}`, undefined, cookie)).data;
const names = (b: any) => b.rows.map((r: any) => r.nickname);

describe("leaderboards, privacy and cosmetics", () => {
  it("ranks finished games, respects privacy, filters and pages", async () => {
    const host = await h.account("Host"), a = await h.account("Asha"), b = await h.account("Bela"), stranger = await h.account("Zed");
    const game = await h.host(host, (await h.call("POST", "games", { quizId: await h.quiz(host, 2), rules: { teams: { list: [{ name: "Red", color: "#dc2626", avatar: 0 }, { name: "Blue", color: "#2563eb", avatar: 1 }] } } }, host)).data.gameId);
    const seats = [];
    for (const [n, cookie] of [["Asha", a], ["Bela", b], ["Gita", ""], ["Hari", ""]]) seats.push(await game.join(n, { cookie: cookie || undefined }));
    await game.command("start");
    for (let q = 0; q < 2; q++) { await game.ask(seats, [true, q === 0, false, false]); await game.next(); }
    await h.until(game.socket, (v) => v.phase === "finished");
    await new Promise((r) => setTimeout(r, 200));

    // nobody is listed publicly until they choose to be; you always see yourself
    expect(names(await get(stranger))).toEqual([]);
    expect(names(await get(a))).toEqual(["Asha"]);
    await h.call("PUT", "profile", { public: true }, a);
    expect(names(await get(stranger))).toEqual(["Asha"]);
    await h.call("PUT", "profile", { public: true }, b);
    for (const period of ["day", "week", "month", "all"]) expect(names(await get(stranger, `period=${period}`)), period).toEqual(["Asha", "Bela"]);
    expect(names(await get(stranger, "category=Science&competition=team"))).toEqual(["Asha", "Bela"]);
    expect(names(await get(stranger, "category=History"))).toEqual([]);
    expect(names(await get(stranger, "competition=solo"))).toEqual([]);
    expect(await get(stranger, "page=2")).toMatchObject({ rows: [], page: 2 });
    expect((await h.call("GET", "leaderboard?period=year", undefined, a)).status).toBe(400);
    expect((await h.call("GET", "leaderboard")).status).toBe(401);

    // friends: the code is the consent
    await h.call("PUT", "profile", { public: false }, b);
    const code = (await h.call("GET", "profile", undefined, b)).data.friendCode;
    expect(names(await get(a, "scope=friends"))).toEqual(["Asha"]);
    expect((await h.call("POST", "friends", { code: "NOPE00" }, a)).status).toBe(404);
    await h.call("POST", "friends", { code }, a);
    expect(names(await get(a, "scope=friends"))).toEqual(["Asha", "Bela"]);
    expect(names(await get(stranger, "scope=friends"))).toEqual([]);
    await h.call("DELETE", "friends", { code }, a);
    expect(names(await get(b, "scope=friends"))).toEqual(["Bela"]);

    // school or organisation
    expect(names(await get(a, "scope=org"))).toEqual([]);
    await h.call("POST", "organization", { name: "Sunrise School" }, a);
    const org = (await h.call("GET", "profile", undefined, a)).data.orgCode;
    await h.call("POST", "organization", { code: org }, b);
    expect(names(await get(b, "scope=org"))).toEqual(["Asha", "Bela"]);
    expect(names(await get(stranger, "scope=org"))).toEqual([]);

    // team names are only shown to people who were in the game
    expect(names(await get(a, "scope=teams"))).toEqual(["Red", "Blue"]);
    expect(names(await get(host, "scope=teams"))).toEqual(["Red", "Blue"]);
    expect(names(await get(stranger, "scope=teams"))).toEqual([]);

    const filters = (await h.call("GET", "leaderboard-filters", undefined, a)).data;
    expect(filters).toEqual({ categories: ["Science"], tournaments: [] });
  }, 90_000);

  it("only lets unlocked looks be worn, and guests can't pick them at all", async () => {
    const c = await h.account("Chi");
    const put = (body: object) => h.call("PUT", "profile", body, c);
    expect((await put({ avatar: 11 })).status).toBe(200);
    for (const body of [{ avatar: 12 }, { avatar: 17 }, { frame: "gold" }, { theme: "royal" }, { frame: "made-up" }]) expect((await put(body)).status, JSON.stringify(body)).toBe(403);
    const me = (await h.call("GET", "me", undefined, c)).data;
    await h.pool.query(`update player_profiles set xp=750 where user_id=$1`, [me.id]); // level 3
    expect((await put({ avatar: 12, frame: "bronze", theme: "sunrise" })).data).toMatchObject({ avatar: 12, frame: "bronze", theme: "sunrise", level: 3 });
    expect((await put({ avatar: 13 })).status).toBe(403);

    const host = await h.account("Host2");
    const game = await h.host(host, (await h.call("POST", "games", { quizId: await h.quiz(host, 1) }, host)).data.gameId);
    const guest = h.client(), member = h.client(c);
    await h.send(guest, "player:join", { pin: game.pin, nickname: "Guest", avatar: 14 });
    await h.send(member, "player:join", { pin: game.pin, nickname: "Chi", avatar: 1 });
    await h.until(game.socket, (v) => v.players?.length === 2);
    expect(game.socket.state.players.map((p: any) => [p.nickname, p.avatar, p.frame])).toEqual([["Guest", 0, "none"], ["Chi", 12, "bronze"]]);
  }, 60_000);
});
