import { expect, test } from "vitest";
import { hintFor, passed, record, starsFor } from "../lib/hindi/engine";
import { EMPTY } from "../lib/hindi/progress";
import { clipsFor } from "../lib/hindi/speech";
import { deal, describe as words, LEVELS, ROUNDS, thisIs } from "../lib/hindi/treasure";

const seeded = (n: number) => () => ((n = (n * 16807) % 2147483647) - 1) / 2147483646;
const clean = { misses: 0, seconds: 3 };

test("hints grow with misses and stars fall", () => {
  expect([0, 1, 2, 3, 9].map(hintFor)).toEqual([0, 1, 2, 3, 3]);
  expect([0, 1, 2, 3].map(starsFor)).toEqual([3, 2, 2, 1]);
});

test("a level opens only when 4 of 5 are right first time", () => {
  const miss = { misses: 1, seconds: 3 };
  expect(passed([clean, clean, clean, clean, miss])).toBe(true);
  expect(passed([clean, clean, clean, miss, miss])).toBe(false);
  const p = record(EMPTY, "treasure", 0, 3, "shabd-naam", [clean, clean, clean, miss, miss]);
  expect(p.quests.treasure.open).toBe(0);
  const q = record(p, "treasure", 0, 3, "shabd-naam", [clean, clean, clean, clean, clean]);
  expect(q.quests.treasure).toEqual({ open: 1, stars: [3] });
  expect(q.skills["shabd-naam"]).toMatchObject({ right: 8, total: 10, misses: 2, hints: 2 });
  // replaying an earlier level never closes a later one, and the last level stays the last
  expect(record(q, "treasure", 0, 3, "shabd-naam", [miss, miss]).quests.treasure.open).toBe(1);
  expect(record(q, "treasure", 2, 3, "sthan", [clean]).quests.treasure.open).toBe(2);
});

test("every clue has exactly one right thing, and every line can be heard", () => {
  for (let level = 0; level < LEVELS.length; level++)
    for (let seed = 1; seed <= 200; seed++) {
      const rounds = deal(level, seeded(seed));
      expect(rounds).toHaveLength(ROUNDS);
      expect(new Set(rounds.map((r) => r.clue)).size).toBe(ROUNDS);
      for (const r of rounds) {
        const target = r.things[r.answer];
        expect(r.clue).toBe(`${words(target)} ढूँढो।`);
        expect(r.things.filter((t) => words(t) === words(target))).toHaveLength(1);
        for (const line of [r.clue, ...r.things.map(thisIs), ...r.things.map(words)]) expect(clipsFor(line).length, line).toBeGreaterThan(0);
      }
    }
});

test("colours and places cannot be answered from the noun alone", () => {
  for (let seed = 1; seed <= 200; seed++) {
    for (const r of deal(1, seeded(seed))) {
      const t = r.things[r.answer];
      expect(r.things.filter((x) => x.name === t.name).length).toBeGreaterThan(1);
      expect(r.things.filter((x) => x.colour === t.colour).length).toBeGreaterThan(1);
      expect(r.things).toHaveLength(8);
    }
    for (const r of deal(2, seeded(seed))) {
      expect(r.things.filter((x) => x.name === r.things[r.answer].name).length).toBeGreaterThanOrEqual(3);
      expect(new Set(r.things.map((x) => x.at!.join())).size).toBe(6);
    }
  }
});
