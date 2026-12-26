import { describe, expect, it } from "vitest";
import { WORLDS } from "../lib/hindi/content";
import { worksheet } from "../lib/hindi/worksheet";

describe("printable worksheets", () => {
  it("builds a solvable sheet for every world", () => {
    for (let run = 0; run < 50; run++)
      for (const world of WORLDS) {
        const { trace, match, circle } = worksheet(world);
        const all = world.words.map((w) => w.id).sort();
        expect(trace).toEqual(world.words);
        expect(match.map((m) => m.picture.id).sort()).toEqual(all);
        expect(match.map((m) => m.word.id).sort()).toEqual(all);
        expect(match.every((m) => m.picture !== m.word)).toBe(true);
        expect(circle.map((c) => c.answer.id).sort()).toEqual(all);
        for (const c of circle) {
          expect(new Set(c.choices).size).toBe(3);
          expect(c.choices).toContain(c.answer);
        }
      }
  });
});
