import { describe, expect, it } from "vitest";
import { EMPTY, storyStep } from "../lib/hindi/progress";
import { STORIES } from "../lib/hindi/stories";

describe("stories", () => {
  it("can be finished, scene by scene", () => {
    for (const s of STORIES) {
      const told = [...s.scenes, ...s.games].flatMap((x) => x.lines.map((l) => l.hi)).join(" ");
      for (const scene of [...s.scenes, ...s.games]) {
        expect(scene.lines.length).toBeGreaterThan(0);
        expect(scene.actions.length).toBeGreaterThan(0);
        for (const a of scene.actions) {
          if (a.kind === "tap") expect(a.things.some((t) => !t.wrong)).toBe(true);
          if (a.kind === "choose") {
            expect(new Set(a.options.map((o) => o.hi)).size).toBe(a.options.length);
            if (a.answer !== undefined) expect(a.options[a.answer]).toBeDefined();
          }
          if (a.kind === "drag") expect(a.things.filter((t) => t.size === a.want).every((t) => t.word)).toBe(true);
          for (const t of "things" in a ? a.things : "options" in a ? a.options : []) if (t.word) expect(Object.keys(s.words)).toContain(t.word);
        }
      }
      // every naming word is heard somewhere in the story
      for (const w of ["आम", "पेड़", "बंदर", "टोकरी"]) expect(told).toContain(w);
      // and each target word is asked at least once
      const asked = JSON.stringify(s.scenes);
      for (const w of Object.keys(s.words)) expect(asked).toContain(`"word":"${w}"`);
      // at least five different things to do
      expect(new Set([...s.scenes, ...s.games].flatMap((x) => x.actions.map((a) => a.kind))).size).toBeGreaterThanOrEqual(5);
    }
  });
  it("keeps the place and the words", () => {
    let p = storyStep(EMPTY, "hindi_001", { words: { आम: false } });
    p = storyStep(p, "hindi_001", { at: 2, words: { पेड़: true } });
    expect(p.stories.hindi_001).toEqual({ at: 2, done: "", words: { आम: false, पेड़: true } });
  });
});
