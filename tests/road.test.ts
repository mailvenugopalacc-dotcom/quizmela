import { describe, expect, it } from "vitest";
import { LETTER_STORIES } from "../lib/hindi/letter-stories";
import { EMPTY } from "../lib/hindi/progress";
import { cooked, LETTERS, plant, roadFor, roadToday, signOpen, SIGNS, stage, traceScore } from "../lib/hindi/road";

const all = LETTERS.map((x) => x.ch);

describe("letters", () => {
  it("has four choices for each, and a word made of its parts", () => {
    for (const x of LETTERS) {
      expect(new Set([x.ch, ...x.like]).size).toBe(4);
      expect(x.parts.join("")).toBe(x.word);
    }
  });
  it("flowers only after three different days", () => {
    let p = plant(EMPTY, "न", true, "2026-01-01");
    p = plant(p, "न", true, "2026-01-01");
    p = plant(p, "न", false, "2026-01-02");
    expect(stage(p, "न")).toBe(1);
    p = plant(plant(p, "न", true, "2026-01-02"), "न", true, "2026-01-03");
    expect(stage(p, "न")).toBe(2);
  });
  it("passes a trace that follows the shape, not a scribble over everything", () => {
    const px = (on: number[]) => Array.from({ length: 40 }, (_, i) => (i % 4 === 3 && on.includes((i - 3) / 4) ? 255 : 0));
    const shape = px([0, 1, 2]), near = px([0, 1, 2, 3]);
    expect(traceScore(shape, near, px([0, 1, 2])).ok).toBe(true);
    expect(traceScore(shape, near, px([0])).ok).toBe(false);
    expect(traceScore(shape, near, px([0, 1, 2, 3, 4, 5, 6, 7, 8, 9])).ok).toBe(false);
  });
});

describe("vowel signs", () => {
  it("unlocks the next sign at 80% and never takes it back", () => {
    expect(signOpen(cooked(EMPTY, "ा", 4, 6), 1)).toBe(false);
    const p = cooked(EMPTY, "ा", 5, 6);
    expect(signOpen(p, 1)).toBe(true);
    expect(signOpen(cooked(p, "ा", 0, 6), 1)).toBe(true);
  });
  it("has a right and a wrong word for every picture", () => {
    for (const s of SIGNS) for (const w of s.words) { expect(w.word).toContain(s.sign); expect(w.other).not.toBe(w.word); expect(w.pic).toBeTruthy(); }
  });
});

describe("today's road", () => {
  it("starts a new child with a letter and a game", () => {
    expect(roadFor(EMPTY, LETTER_STORIES, "2026-01-01").map((s) => s.kind)).toEqual(["letter", "game"]);
  });
  it("always includes due words, and has at most four stops", () => {
    const p = { ...EMPTY, letters: Object.fromEntries(all.map((c) => [c, []])), words: { namaste: { box: 1, due: "2026-01-01", right: 1, wrong: 0 } } };
    const stops = roadFor(p, LETTER_STORIES, "2026-01-05");
    expect(stops.map((s) => s.kind)).toEqual(["review", "sign", "game", "story"]);
  });
  it("stays the same for the day", () => {
    const road = roadToday(EMPTY, LETTER_STORIES, "2026-01-01");
    const later = plant({ ...EMPTY, road }, "न", true, "2026-01-01");
    expect(roadToday(later, LETTER_STORIES, "2026-01-01").stops).toEqual(road.stops);
  });
});

describe("letter stories", () => {
  const known = new Set([...all, "ा", "ि", "ी", "ु", "ू"]);
  it.each(LETTER_STORIES)("$title can be read with what has been taught", (s) => {
    const words = s.scenes.flatMap((x) => x.lines.flatMap((l) => l.hi.split(" "))).map((w) => w.replace(/[^\u0900-\u0963]/g, "")).filter(Boolean);
    const readable = words.filter((w) => [...w].every((c) => known.has(c)));
    expect(readable.length / words.length).toBeGreaterThanOrEqual(0.8);
    // and only asks for letters that story actually unlocks with
    const used = new Set(readable.join("").split("").filter((c) => all.includes(c)));
    for (const c of used) expect(s.needs, `${s.title} uses ${c}`).toContain(c);
  });
});
