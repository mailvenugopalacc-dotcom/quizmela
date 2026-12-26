import { describe, expect, it } from "vitest";
import { settle, NEW_STAT } from "../lib/hindi/brain";
import { accepts, BRAIN_GAMES, choicesFor, deal, maze, parts, touching } from "../lib/hindi/brain-games";

const letters = (w: string) => w.match(/[\u0904-\u0939\u0958-\u095F]/g) ?? [];
const all = BRAIN_GAMES.flatMap((g) => g.levels.flatMap((l) => l.items.map((item) => ({ g, item }))));

describe("brain games content", () => {
  it("has the 19 games, each with three levels of enough items", () => {
    expect(BRAIN_GAMES).toHaveLength(19);
    expect(new Set(BRAIN_GAMES.map((g) => g.id)).size).toBe(19);
    for (const g of BRAIN_GAMES) {
      expect(g.levels).toHaveLength(3);
      for (const l of g.levels) expect(l.items.length, `${g.id} ${l.name}`).toBeGreaterThanOrEqual(3);
      for (let level = 0; level < 3; level++) expect(deal(g, level).length).toBeGreaterThanOrEqual(3);
    }
  });

  it("can solve every item, and no wrong choice is also right", () => {
    for (const { g, item } of all) {
      const answer = parts(item[3]), wrong = parts(item[4]), name = `${g.id}: ${item[3]}`;
      expect(item[0] && item[5] && answer.length, name).toBeTruthy();
      for (const w of wrong) expect(answer, name).not.toContain(w);
      const choices = choicesFor(g.skin, item);
      const taken: string[] = [];
      for (const word of answer) {
        expect(choices, name).toContain(word);
        expect(accepts(g.skin, item, taken, word), name).toBe(true);
        taken.push(word);
      }
      for (const w of wrong) expect(accepts(g.skin, item, [], w), name).toBe(false);
    }
  });

  it("spells words from their parts", () => {
    for (const { g, item } of all) if (g.skin === "cauldron" || g.skin === "maze") expect(parts(item[3]).join("")).toBe(item[2]);
  });

  it("has exactly one wrongly spelled word on each signboard", () => {
    for (const { g, item } of all) if (g.skin === "sign") expect(item[6].split(" ").filter((w) => w === item[3])).toHaveLength(1);
  });

  it("chains words on the last letter only", () => {
    for (const { g, item } of all) {
      if (g.skin !== "chain") continue;
      const last = letters(item[1]).at(-1);
      expect(letters(item[3])[0], item[1]).toBe(last);
      for (const w of parts(item[4])) expect(letters(w)[0], w).not.toBe(last);
    }
  });

  it("lays each maze word along touching cells", () => {
    for (const { g, item } of all) {
      if (g.skin !== "maze") continue;
      const answer = parts(item[3]), size = answer.length > 3 ? 5 : answer.join("").length > 4 ? 4 : 3;
      for (const d of parts(item[4])) expect(answer).not.toContain(d);
      const { cells, start } = maze(item, size);
      let at = start;
      expect(cells[at]).toBe(answer[0]);
      for (const letter of answer.slice(1)) {
        at = cells.findIndex((c, i) => c === letter && touching(at, i, size));
        expect(at, item[2]).toBeGreaterThanOrEqual(0);
      }
    }
  });

  it("stops at a game's last level", () => {
    let stat = { ...NEW_STAT, level: 2 };
    for (let i = 0; i < 6; i++) stat = settle(stat, { misses: 0, seconds: 1, shown: [], missed: [] }, "d", 3);
    expect(stat.level).toBe(2);
  });
});
