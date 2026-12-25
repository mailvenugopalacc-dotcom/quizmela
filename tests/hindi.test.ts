import { describe, expect, it } from "vitest";
import { GAMES, gameScore } from "../components/hindi/Library";
import { SPOTS } from "../components/hindi/scene";
import { answer, MISSIONS, start, take, visit } from "../lib/hindi/village";
import { ALL_WORDS, isThing, WORLDS } from "../lib/hindi/content";
import { NODES, nextNode, PATH, plan, unlocked } from "../lib/hindi/lesson";
import { addDays, award, dueWords, timed, EMPTY, finish, learned, review, streak } from "../lib/hindi/progress";

describe("hindi content", () => {
  it("has 12 worlds with unique words whose tiles spell the word", () => {
    expect(WORLDS).toHaveLength(12);
    expect(new Set(ALL_WORDS.map((w) => w.id)).size).toBe(ALL_WORDS.length);
    expect(new Set(ALL_WORDS.map((w) => w.hi)).size).toBe(ALL_WORDS.length);
    for (const w of ALL_WORDS) expect(w.parts.join(""), w.id).toBe(w.hi);
  });
  it("builds a playable plan for every lesson", () => {
    for (const world of WORLDS)
      for (const node of NODES) {
        const list = plan(world, node.key, EMPTY);
        expect(list.length).toBeGreaterThan(0);
        for (const ex of list) {
          if (ex.kind === "sentence") expect(ex.sentence).toBeTruthy();
          else if (ex.kind !== "speak" || !ex.sentence) expect(ex.words.length, `${world.id} ${node.key} ${ex.kind}`).toBeGreaterThan(0);
          if (ex.kind === "monster") expect(world.id).toBe("food");
          if (ex.kind === "count") expect(world.id).toBe("numbers");
          if (ex.kind === "chat") expect(ex.words.every(isThing)).toBe(true);
        }
      }
  });
});

describe("hindi progress", () => {
  it("opens one lesson at a time", () => {
    expect(unlocked(EMPTY, PATH[0])).toBe(true);
    expect(unlocked(EMPTY, PATH[1])).toBe(false);
    const p = finish(EMPTY, PATH[0], 0, "2026-01-01").progress;
    expect(unlocked(p, PATH[1])).toBe(true);
    expect(nextNode(p)).toBe(PATH[1]);
  });
  it("brings missed words back the same day and known words later", () => {
    let p = review(EMPTY, "aam", true, true, "2026-01-01");
    p = review(p, "aam", true, true, "2026-01-01");
    expect(p.words.aam.box).toBe(1);
    expect(dueWords(p, "2026-01-01")).toEqual([]);
    p = review(p, "aam", false, false, "2026-01-02");
    expect(dueWords(p, "2026-01-02")).toEqual(["aam"]);
    expect(timed(p, "listen", 9).times.listen).toEqual({ n: 1, seconds: 9 });
    expect(learned(p)).toEqual([]);
  });
  it("remembers the day a badge was earned", () => {
    const p = award(review(EMPTY, "aam", true, false, "2026-01-01"), "2026-01-01");
    expect(p.earned["First Hindi word"]).toBe("2026-01-01");
    expect(award(p, "2026-02-02").earned["First Hindi word"]).toBe("2026-01-01");
  });
  it("pays the daily goal once and counts days in a row", () => {
    let p = EMPTY, paid = 0;
    for (let i = 0; i < 4; i++) { const r = finish(p, PATH[i], 0, "2026-01-01"); p = r.progress; if (r.goalNow) paid++; }
    expect(paid).toBe(1);
    p = finish(p, PATH[4], 5, "2026-01-02").progress;
    expect(streak(p, "2026-01-02")).toBe(2);
    expect(streak(p, addDays("2026-01-02", 1))).toBe(2);
    expect(streak(p, addDays("2026-01-02", 2))).toBe(0);
  });
});

describe("library games", () => {
  it("has nine games that build rounds from the lesson words, plus the game show", () => {
    expect(GAMES.map((g) => g.id)).toEqual(["jungle", "build", "slice", "monster", "memory", "race", "find", "sentence", "echo"]);
    for (const g of GAMES)
      for (const r of g.rounds(EMPTY)) expect(r.words.length || r.sentence, g.id).toBeTruthy();
    expect(gameScore(4, 0)).toBe(400);
    expect(gameScore(4, 20)).toBe(200);
  });
});

describe("village missions", () => {
  const spot = new Set(SPOTS.map((s) => s.key.split("#")[0]));
  it("can all be finished with what is in the village", () => {
    for (const m of MISSIONS) {
      let q = start();
      while (!q.done) {
        const s = m.steps[q.step];
        q = visit(m, q, s.who);
        if (s.type === "reply") q = answer(m, q, s.options.findIndex((o) => o.ok));
        else {
          const count = s.type === "collect" ? s.count : 1;
          expect(SPOTS.filter((x) => x.key.startsWith(`${s.item}#`)).length).toBeGreaterThanOrEqual(count);
          for (let i = 0; i < count; i++) q = take(m, q, s.item).q;
          if (s.type === "fetch") { expect(spot.has(s.to)).toBe(true); q = visit(m, q, s.to); }
        }
      }
      expect(q.mistakes).toBe(0);
    }
  });
  it("refuses the wrong thing and waits for the instruction", () => {
    const m = MISSIONS[1];
    expect(take(m, start(), "paani").ok).toBe(false);
    const q = visit(m, start(), "dadi");
    const wrong = take(m, q, "doodh");
    expect(wrong.ok).toBe(false);
    expect(wrong.q.mistakes).toBe(1);
    expect(visit(m, take(m, q, "paani").q, "ravi").step).toBe(0);
  });
});
