import { expect, test } from "vitest";
import { CONTENT, LEVELS, NEW_STAT, round, roundScore, settle } from "../lib/hindi/brain";

test("content is complete and has no duplicates", () => {
  const words = [...CONTENT.words, ...CONTENT.alike.flat()];
  for (const w of words) for (const f of [w.hi, w.en, w.pic, w.category]) expect(f.trim(), JSON.stringify(w)).not.toBe("");
  expect(new Set(CONTENT.words.map((w) => w.hi)).size).toBe(CONTENT.words.length);
  expect(new Set(CONTENT.alike.flat().map((w) => w.hi)).size).toBe(CONTENT.alike.flat().length);
  for (const p of CONTENT.alike) expect(p).toHaveLength(2);
  for (const s of CONTENT.sentences) {
    expect(s.tiles.length).toBeGreaterThanOrEqual(3);
    expect(s.extra.some((x) => s.tiles.includes(x))).toBe(false);
  }
});

test("every level deals the right number of different words", () => {
  LEVELS.forEach((l, i) => {
    for (let n = 0; n < 50; n++) {
      const r = round(i);
      if (l.kind === "sentence") { expect(r.sentence).toBeDefined(); continue; }
      expect(r.show).toHaveLength(l.show);
      expect(new Set(r.jars.map((w) => w.hi)).size).toBe(l.jars);
      for (const w of r.show) expect(r.jars).toContain(w);
      // a look-alike round always offers the partner as a trap
      if (l.kind === "alike") for (const w of r.show) expect(r.jars).toContain(CONTENT.alike.find((p) => p.includes(w))!.find((x) => x !== w));
    }
  });
});

const play = (misses: number, seconds = 5) => ({ misses, seconds, shown: ["आम"], missed: misses ? ["आम"] : [] });

test("three clean rounds move up, two weak rounds move down, slow ones hold", () => {
  let s = NEW_STAT;
  for (let i = 0; i < 3; i++) s = settle(s, play(0));
  expect(s.level).toBe(1);
  s = settle(settle(s, play(2)), play(3));
  expect(s.level).toBe(0);
  for (let i = 0; i < 5; i++) s = settle(s, play(0, 100));
  expect(s.level).toBe(0);
  expect(settle(settle(NEW_STAT, play(5)), play(5)).level).toBe(0);
});

test("a missed word comes back until it is found on three later days", () => {
  let s = settle(NEW_STAT, play(1), "2026-01-01");
  expect(round(0, s.again, "2026-01-01").show.map((w) => w.hi)).toContain("आम");
  s = settle(s, play(0), "2026-01-01");
  expect(s.again["आम"]).toEqual({ box: 1, due: "2026-01-03" });
  s = settle(settle(s, play(0), "2026-01-03"), play(0), "2026-01-08");
  expect(s.again["आम"]).toBeUndefined();
});

test("speed only ever adds points", () => {
  expect(roundScore(3, 0, 5)).toBe(350);
  expect(roundScore(3, 0, 60)).toBe(300);
  expect(roundScore(3, 9, 60)).toBe(150);
});
