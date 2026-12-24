import { describe, expect, it } from "vitest";
import { champion, complete, generate, playedAfter, record, roundName, seedOrder, settle, standings, type Format, type Match } from "../lib/brackets";

const ids = (n: number) => Array.from({ length: n }, (_, i) => `p${i + 1}`);
/** Plays every open match; `win` picks the winner. Returns the losses each entry took. */
function playOut(all: Match[], win: (m: Match) => string, gone = new Set<string>()) {
  const losses: Record<string, number> = {};
  for (let guard = 0; guard < 500; guard++) {
    const m = all.find((x) => x.status === "ready");
    if (!m) return losses;
    const w = win(m);
    const l = w === m.a ? m.b! : m.a!;
    losses[l] = (losses[l] ?? 0) + 1;
    record(all, m.key, w, {}, gone);
  }
  throw new Error("did not finish");
}
const better = (m: Match) => [m.a!, m.b!].sort((x, y) => Number(x.slice(1)) - Number(y.slice(1)))[0];
const worse = (m: Match) => (better(m) === m.a ? m.b! : m.a!);

describe("single elimination", () => {
  it("seeds so the two best can only meet at the end", () => {
    expect(seedOrder(8)).toEqual([1, 8, 4, 5, 2, 7, 3, 6]);
    const all = generate("single", ids(8));
    expect(all).toHaveLength(7);
    playOut(all, better);
    const final = all.find((m) => m.key === "W3.0")!;
    expect([final.a, final.b, champion("single", all, ids(8))]).toEqual(["p1", "p2", "p1"]);
    expect([1, 2, 3].map((r) => roundName("W", r, 3))).toEqual(["Quarterfinals", "Semifinals", "Final"]);
  });
  it("handles every field size with byes, and nobody plays after losing", () => {
    for (let n = 2; n <= 33; n++) {
      const all = generate("single", ids(n));
      const losses = playOut(all, n % 2 ? better : worse);
      expect(complete(all), `${n}`).toBe(true);
      expect(Object.values(losses), `${n}`).toEqual(Array(n - 1).fill(1));
      expect(champion("single", all, ids(n))).toBeTruthy();
      expect(standings("single", all, ids(n))[0].entry).toBe(champion("single", all, ids(n)));
    }
  });
  it("gives a walkover when someone withdraws", () => {
    const all = generate("single", ids(4));
    settle(all, new Set(["p4"]));
    expect(all.find((m) => m.key === "W1.0")).toMatchObject({ status: "bye", winner: "p1" });
    expect(all.find((m) => m.key === "W2.0")!.a).toBe("p1");
  });
  it("refuses draws and results for matches that aren't open", () => {
    const all = generate("single", ids(4));
    expect(() => record(all, "W1.0", null)).toThrow(/winner/);
    expect(() => record(all, "W2.0", "p1")).toThrow(/waiting/);
    expect(() => record(all, "W1.0", "p2")).toThrow(/isn't in/);
    record(all, "W1.0", "p1");
    expect(() => record(all, "W1.0", "p1")).toThrow(/waiting/);
    record(all, "W1.1", "p2");
    record(all, "W2.0", "p1");
    expect(playedAfter(all, "W1.0").map((m) => m.key)).toEqual(["W2.0"]);
  });
});

describe("double elimination", () => {
  it("needs two losses to go out, at every size, whoever wins", () => {
    for (let n = 2; n <= 17; n++)
      for (const win of [better, worse]) {
        const all = generate("double", ids(n));
        const losses = playOut(all, win);
        const champ = champion("double", all, ids(n))!;
        expect(complete(all), `${n}`).toBe(true);
        expect(champ).toBeTruthy();
        for (const id of ids(n)) expect(losses[id] ?? 0, `${n} players, ${id}`).toBe(id === champ ? (losses[champ] ?? 0) : 2);
        expect(losses[champ] ?? 0).toBeLessThanOrEqual(1);
      }
  });
  it("plays the decider only when the losers' champion wins the first final", () => {
    const all = generate("double", ids(4));
    playOut(all, better);
    expect(all.find((m) => m.key === "F2.0")!.status).toBe("void");
    const upset = generate("double", ids(4));
    playOut(upset, (m) => (m.key === "F1.0" ? m.b! : better(m)));
    expect(upset.find((m) => m.key === "F2.0")!.status).toBe("done");
  });
  it("copes with a withdrawal in the middle", () => {
    const gone = new Set<string>();
    const all = generate("double", ids(8));
    for (const m of all.filter((x) => x.status === "ready")) record(all, m.key, better(m));
    gone.add("p1");
    settle(all, gone);
    playOut(all, better, gone);
    expect(complete(all)).toBe(true);
    expect(champion("double", all, ids(8))).toBe("p2");
  });
});

describe("round robin, league and table", () => {
  it("pairs everyone once, with nobody twice in a round", () => {
    for (let n = 2; n <= 12; n++) {
      const all = generate("round_robin", ids(n));
      expect(all).toHaveLength((n * (n - 1)) / 2);
      expect(new Set(all.map((m) => [m.a, m.b].sort().join())).size).toBe(all.length);
      for (const round of new Set(all.map((m) => m.round))) {
        const playing = all.filter((m) => m.round === round).flatMap((m) => [m.a, m.b]);
        expect(new Set(playing).size).toBe(playing.length);
      }
    }
  });
  it("ranks by 3 for a win and 1 for a draw, with shared places", () => {
    const all = generate("round_robin", ids(3));
    for (const m of [...all]) record(all, m.key, [m.a, m.b].includes("p1") ? "p1" : null, { a: 10, b: 10 });
    const table = standings("round_robin", all, ids(3));
    expect(table.map((r) => [r.entry, r.points, r.rank])).toEqual([["p1", 6, 1], ["p2", 1, 2], ["p3", 1, 2]]);
    expect(champion("round_robin", all, ids(3))).toBe("p1");
  });
  it("opens league rounds one at a time and adds up points", () => {
    for (const format of ["league", "team"] as Format[]) {
      const all = generate(format, ids(3), 2);
      expect(all.map((m) => m.status)).toEqual(["ready", "pending"]);
      record(all, "R1.0", "p2", { results: [{ entry: "p2", score: 900, correct: 3, points: 10 }, { entry: "p1", score: 500, correct: 2, points: 8 }] });
      expect(all[1].status).toBe("ready");
      record(all, "R2.0", "p1", { results: [{ entry: "p1", score: 900, correct: 3, points: 10 }, { entry: "p2", score: 100, correct: 0, points: 6 }] });
      expect(standings(format, all, ids(3)).map((r) => [r.entry, r.points])).toEqual([["p1", 18], ["p2", 16], ["p3", 0]]);
      expect(champion(format, all, ids(3))).toBe("p1");
    }
  });
});
