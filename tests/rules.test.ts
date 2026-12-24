import { describe, expect, it } from "vitest";
import { assignSpecials, DEFAULT_RULES, rulesSchema, scoreQuestion, teamTable, wagerLimit, type Entrant, type Given, type Rules } from "../lib/rules";
import { rank } from "../lib/scoring";
import type { SnapQuestion } from "../lib/types";

const set = { speedBonus: true, streakBonus: true };
const question = (patch: Partial<SnapQuestion> = {}): SnapQuestion => ({ type: "multiple", text: "q", imageUrl: "", videoUrl: "", timeLimit: 20, points: 1000, explanation: "", difficulty: "medium", options: [{ id: "a", text: "a" }, { id: "b", text: "b" }], correct: ["a"], ...patch });
const rules = (patch: object): Rules => rulesSchema.parse(patch);
const who = (id: string, patch: Partial<Entrant> = {}): Entrant => ({ id, score: 0, streak: 0, lives: null, outAt: null, ...patch });
const right = (ms = 0, wager?: number): Given => ({ answer: { optionIds: ["a"] }, ms, wager });
const wrong = (ms = 0, wager?: number): Given => ({ answer: { optionIds: ["b"] }, ms, wager });
const run = (r: Rules, x: SnapQuestion, players: Entrant[], answers: Record<string, Given>, behind: string[] = []) => scoreQuestion(r, set, x, 2, players, new Map(Object.entries(answers)), new Set(behind));
const points = (r: Rules, x: SnapQuestion, p: Entrant, a: Given, behind: string[] = []) => run(r, x, [p], { [p.id]: a }, behind).get(p.id)!.points;

describe("scoring modes", () => {
  it("classic keeps the original speed and streak rules", () => {
    expect(points(DEFAULT_RULES, question(), who("p"), right())).toBe(1000);
    expect(points(DEFAULT_RULES, question(), who("p"), right(20_000))).toBe(500);
    expect(points(DEFAULT_RULES, question(), who("p", { streak: 2 }), right())).toBe(1200);
    expect(points(DEFAULT_RULES, question(), who("p"), wrong())).toBe(0);
  });
  it("accuracy ignores speed and streaks", () => {
    expect(points(rules({ mode: "accuracy" }), question(), who("p", { streak: 6 }), right(19_000))).toBe(1000);
  });
  it("streak grows with each right answer and is capped", () => {
    const r = rules({ mode: "streak" });
    expect([0, 1, 3, 20].map((streak) => points(r, question(), who("p", { streak }), right(9000)))).toEqual([1000, 1250, 1750, 2500]);
  });
  it("survival takes a life for a miss or no answer and knocks out at zero", () => {
    const r = rules({ mode: "survival", lives: 2 });
    const out = run(r, question(), [who("a"), who("b", { lives: 1 }), who("c"), who("gone", { lives: 0, outAt: 0 })], { a: wrong(), b: wrong(), gone: right() });
    expect(out.get("a")).toMatchObject({ lives: 1, outAt: null });
    expect(out.get("b")).toMatchObject({ lives: 0, outAt: 2 });
    expect(out.get("c")).toMatchObject({ lives: 1, outAt: null });
    expect(out.get("gone")).toMatchObject({ points: 0, outAt: 0 });
  });
  it("survivors rank above bigger scores that were knocked out", () => {
    const p = (nickname: string, score: number, outAt: number | null) => ({ nickname, score, outAt });
    expect(rank([p("early", 9000, 1), p("alive", 10, null), p("late", 50, 4)]).map((x) => x.nickname)).toEqual(["alive", "late", "early"]);
  });
  it("high stakes adds or takes the bet, never below zero", () => {
    const r = rules({ mode: "stakes" });
    expect(points(r, question(), who("p", { score: 800 }), right(0, 300))).toBe(1300);
    expect(points(r, question(), who("p", { score: 800 }), wrong(0, 300))).toBe(-300);
    expect(points(r, question(), who("p", { score: 100 }), wrong(0, 200))).toBe(-100);
    expect([wagerLimit(r, 0), wagerLimit(r, 350), wagerLimit(r, 9000)]).toEqual([200, 350, 500]);
    expect(points(DEFAULT_RULES, question(), who("p", { score: 800 }), wrong(0, 300))).toBe(0); // bets mean nothing elsewhere
  });
  it("applies difficulty multipliers only when switched on", () => {
    const x = question({ difficulty: "hard" });
    expect(points(DEFAULT_RULES, x, who("p"), right())).toBe(1000);
    expect(points(rules({ difficulty: true }), x, who("p"), right())).toBe(1500);
  });
});

describe("special rounds", () => {
  it("double, mystery, bonus and comeback change the points", () => {
    expect(points(DEFAULT_RULES, question({ special: "double" }), who("p"), right())).toBe(2000);
    expect(points(DEFAULT_RULES, question({ special: "mystery", mystery: 3 }), who("p"), right())).toBe(3000);
    expect(points(DEFAULT_RULES, question({ special: "bonus" }), who("p"), right())).toBe(1500);
    expect(points(DEFAULT_RULES, question({ special: "comeback" }), who("p"), right(), ["p"])).toBe(1500);
    expect(points(DEFAULT_RULES, question({ special: "comeback" }), who("p"), right())).toBe(1000);
  });
  it("sudden death pays only the fastest right answer", () => {
    const out = run(DEFAULT_RULES, question({ special: "sudden" }), [who("slow"), who("fast"), who("faster-but-wrong")], { slow: right(5000), fast: right(2000), "faster-but-wrong": wrong(100) });
    expect([...out.values()].map((o) => o.points)).toEqual([0, 2850, 0]);
    expect(out.get("slow")!.correct).toBe(true);
  });
  it("last player standing knocks out on one miss", () => {
    expect(run(DEFAULT_RULES, question({ special: "standing" }), [who("p")], { p: wrong() }).get("p")).toMatchObject({ lives: 0, outAt: 2 });
  });
  it("gives each chosen round its own question, never the first", () => {
    const all = ["double", "lightning", "sudden", "mystery", "bonus", "comeback", "standing"] as const;
    const out = assignSpecials(Array.from({ length: 12 }, () => question()), [...all], (n) => n - 1);
    expect(out[0].special).toBeUndefined();
    for (const s of all.filter((s) => s !== "standing")) expect(out.filter((x) => x.special === s)).toHaveLength(1);
    expect(out.filter((x) => x.special === "standing")).toHaveLength(4);
    expect(out.find((x) => x.special === "lightning")!.timeLimit).toBe(10);
    expect(out.find((x) => x.special === "mystery")!.mystery).toBeGreaterThanOrEqual(2);
    expect(assignSpecials([question()], [...all], () => 0)[0].special).toBe("standing");
  });
});

describe("rules and teams", () => {
  it("rejects rules outside the limits", () => {
    for (const bad of [{ mode: "cheat" }, { lives: 99 }, { multipliers: { easy: 50, medium: 1, hard: 1 } }, { teams: { list: [{ name: "A", color: "#000000", avatar: 0 }] } }, { teams: { list: [1, 2].map(() => ({ name: "Same", color: "#000000", avatar: 0 })) } }])
      expect(rulesSchema.safeParse(bad).success, JSON.stringify(bad)).toBe(false);
  });
  it("averages members so a smaller team isn't punished, or sums them", () => {
    const teams = ["x", "y"].map((id) => ({ id, name: id, color: "#000000", avatar: 0, captain: null, bonus: id === "y" ? 100 : 0 }));
    const players = [{ team: "x", score: 1000 }, { team: "x", score: 1000 }, { team: "x", score: 1000 }, { team: "y", score: 950 }];
    expect(teamTable("average", teams, players).map((t) => [t.id, t.score, t.rank])).toEqual([["y", 1050, 1], ["x", 1000, 2]]);
    expect(teamTable("sum", teams, players).map((t) => [t.id, t.score])).toEqual([["x", 3000], ["y", 1050]]);
  });
});
