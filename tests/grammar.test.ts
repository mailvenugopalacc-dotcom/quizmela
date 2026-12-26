import { describe, expect, it } from "vitest";
import { addDays, EMPTY, fixRound } from "../lib/hindi/progress";
import { ACTS } from "../lib/hindi/adventure";
import { grammarSheet } from "../lib/hindi/worksheet";
import { ACTIVITIES, EXPLAIN, PLACES, THINGS_IN_ROOM, TOPICS } from "../lib/hindi/grammar";

describe("grammar palace content", () => {
  it("can be completed, round by round", () => {
    expect(new Set(ACTIVITIES.map((a) => a.id)).size).toBe(ACTIVITIES.length);
    for (const a of ACTIVITIES) {
      expect(TOPICS.map((t) => t.id)).toContain(a.topic);
      expect(a.rounds.length).toBeGreaterThan(0);
      if (a.engine === "transform") for (const r of a.rounds) expect(r.parts.join("")).toBe(r.to);
      if (a.engine === "repair")
        for (const r of a.rounds) {
          const broken = r.words[r.wrong].replace("।", "");
          expect(broken).not.toBe(r.parts.join(""));
          // a word to fix must exist and every tile must be real text
          expect([...r.parts, ...r.extra].every(Boolean)).toBe(true);
        }
      if (a.engine === "sort")
        for (const r of a.rounds) {
          expect(new Set(r.items.map((i) => i.text)).size).toBe(r.items.length);
          expect(r.items.every((i) => i.basket >= 0 && i.basket < r.baskets.length)).toBe(true);
        }
      if (a.engine === "order") for (const r of a.rounds) expect(r.parts.length).toBeGreaterThan(1);
      if (a.engine === "match")
        for (const r of a.rounds) {
          // each word and each partner appears once, or two answers would look right
          for (const side of [0, 1]) expect(new Set(r.pairs.map((p) => p[side])).size).toBe(r.pairs.length);
          expect(r.pairs.every((p) => p[0] && p[1])).toBe(true);
        }
      if (a.engine === "punct") for (const r of a.rounds) expect(r.marks.filter(Boolean).length).toBeGreaterThan(0);
      if (a.engine === "clue")
        for (const r of a.rounds) {
          expect(r.options[r.answer]).toBeDefined();
          expect(r.sentences[r.proof]).toBeDefined();
        }
      if (a.engine === "talk")
        for (const r of a.rounds) {
          if (r.kind === "give") for (const name of Object.keys(r.want)) expect(r.shelf.map((x) => x[1])).toContain(name);
          if (r.kind === "pay") expect(r.amount).toBeGreaterThan(0);
        }
      if (a.engine === "pet") for (const r of a.rounds) expect(ACTS.map((x) => x[0])).toContain(r.act);
      if (a.engine === "spell") for (const r of a.rounds) expect(r.extra.every((x) => !r.letters.includes(x))).toBe(true);
      expect(EXPLAIN[a.topic]).toHaveLength(2);
      if (a.engine === "room")
        for (const r of a.rounds) {
          expect(Object.keys(THINGS_IN_ROOM)).toContain(r.thing);
          expect(PLACES.map((p) => p.id)).toContain(r.place);
          expect(r.say).toContain(r.thing);
          expect(r.say).toContain(PLACES.find((p) => p.id === r.place)!.label);
        }
    }
  });
  it("spells the matra words", () => {
    const words = ACTIVITIES.flatMap((a) => (a.engine === "matra" ? a.rounds : [])).map((r) => r.slots.map(([c, m]) => c + m).join(""));
    expect(words.map((w) => w.normalize())).toEqual(["फूल", "गाय", "मोर", "किताब", "तितली", "गुड़िया", "नौका"].map((w) => w.normalize()));
  });
  it("brings a missed round back on a widening schedule, then retires it", () => {
    let day = "2026-01-01";
    let p = fixRound(EMPTY, "a:0", true, day);
    expect(p.fix).toEqual({}); // never missed, nothing to practise
    p = fixRound(p, "a:0", false, day);
    for (const gap of [1, 2]) {
      expect(p.fix["a:0"].due).toBe(day);
      p = fixRound(p, "a:0", true, day);
      expect(fixRound(p, "a:0", true, day)).toBe(p); // twice in one sitting counts once
      day = addDays(day, gap);
    }
    expect(fixRound(p, "a:0", true, day).fix).toEqual({});
  });
  it("makes a practice sheet where no opposite sits beside its partner", () => {
    const vilom = ACTIVITIES.flatMap((a) => (a.id === "vilom" && a.engine === "match" ? a.rounds : [])).flatMap((r) => r.pairs);
    for (let n = 0; n < 50; n++) {
      const s = grammarSheet();
      expect(s.match).toHaveLength(6);
      for (const row of s.match) expect(vilom.find((p) => p[0] === row.word)![1]).not.toBe(row.other);
      expect(s.change.filter((c) => c.many)).toHaveLength(4);
    }
  });
});
