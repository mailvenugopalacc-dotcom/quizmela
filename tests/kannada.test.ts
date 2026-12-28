// The Kannada content follows the same rules as the Hindi content.
import { describe, expect, it } from "vitest";
import mem from "../lib/kannada/brain.json";
import games from "../lib/kannada/brain-games.json";
import { accepts, choicesFor, maze, parts, touching, type Game } from "../lib/hindi/brain-games";
import { KN_WORDS, KN_WORLDS } from "../lib/kannada/content";
import { WORLDS } from "../lib/hindi/content";
import { ACTIVITIES, TOPICS } from "../lib/hindi/grammar";
import { KN_ACTIVITIES, KN_PLACES, KN_THINGS, KN_TOPICS } from "../lib/kannada/grammar";
import { KN_ACTS } from "../lib/kannada/grammar";

const all = (games as unknown as Game[]).flatMap((g) => g.levels.flatMap((l) => l.items.map((item) => ({ g, item }))));
const letters = (w: string) => w.match(/[\u0C85-\u0CB9]/g) ?? [];
const HINDI = /[\u0904-\u0939]/;

describe("Kannada lessons", () => {
  it("has every word and sentence of the 12 worlds", () => {
    for (const w of WORLDS) {
      expect(KN_WORLDS[w.id]).toHaveLength(1 + w.sentences.length);
      for (const x of w.words) expect(KN_WORDS[x.id][0], x.id).toBe(KN_WORDS[x.id][1].replaceAll("|", ""));
    }
  });
});

describe("Kannada brain games", () => {
  it("can solve every item, and no wrong choice is also right", () => {
    expect(games).toHaveLength(19);
    for (const { g, item } of all) {
      const answer = parts(item[3]), name = `${g.id}: ${item[3]}`, taken: string[] = [];
      expect(item[0] && item[5] && answer.length, name).toBeTruthy();
      expect(item.join(""), name).not.toMatch(HINDI);
      for (const w of parts(item[4])) expect(answer, name).not.toContain(w);
      for (const word of answer) {
        expect(choicesFor(g.skin, item), name).toContain(word);
        expect(accepts(g.skin, item, taken, word), name).toBe(true);
        taken.push(word);
      }
    }
  });
  it("spells, finds the one wrong word, chains and walks the maze", () => {
    for (const { g, item } of all) {
      if (g.skin === "cauldron" || g.skin === "maze") expect(parts(item[3]).join("")).toBe(item[2]);
      if (g.skin === "sign") expect(item[6].split(" ").filter((w) => w === item[3])).toHaveLength(1);
      if (g.skin === "chain") {
        const last = letters(item[1]).at(-1);
        expect(letters(item[3])[0], item[1]).toBe(last);
        for (const w of parts(item[4])) expect(letters(w)[0], `${item[1]} ${w}`).not.toBe(last);
      }
      if (g.skin === "maze") {
        const answer = parts(item[3]), size = answer.length > 3 ? 5 : answer.join("").length > 4 ? 4 : 3;
        const { cells, start } = maze(item, size);
        let at = start;
        const used = [start]; // a word can repeat a letter (ಗರಗಸ), and a stone is used once
        for (const letter of answer.slice(1)) {
          at = cells.findIndex((c, i) => c === letter && !used.includes(i) && touching(at, i, size));
          expect(at, item[2]).toBeGreaterThanOrEqual(0);
          used.push(at);
        }
      }
    }
  });
  it("has the memory game's words and sentences", () => {
    expect([mem.words.length, mem.alike.length, mem.sentences.length]).toEqual([20, 7, 8]);
    expect(new Set(mem.words.map((w) => w.hi)).size).toBe(20);
    for (const s of mem.sentences) expect(s.tiles).not.toContain(s.extra[0]);
  });
});

describe("Kannada adventure map", () => {
  it("has the same games as the Hindi map, and each can be completed", () => {
    expect(KN_ACTIVITIES.map((a) => `${a.id}:${a.engine}:${a.rounds.length}`)).toEqual(ACTIVITIES.map((a) => `${a.id}:${a.engine}:${a.rounds.length}`));
    expect(KN_TOPICS.map((t) => t.id)).toEqual(TOPICS.map((t) => t.id));
    expect(JSON.stringify([KN_ACTIVITIES, KN_TOPICS, KN_PLACES, KN_THINGS, KN_ACTS])).not.toMatch(HINDI);
    for (const a of KN_ACTIVITIES) {
      if (a.engine === "transform") for (const r of a.rounds) expect(r.parts.join("")).toBe(r.to);
      if (a.engine === "repair") for (const r of a.rounds) expect(r.words[r.wrong].replace(".", ""), r.why).not.toBe(r.parts.join(""));
      if (a.engine === "repair" || a.engine === "transform") for (const r of a.rounds) expect([...r.parts, ...r.extra].every(Boolean)).toBe(true);
      if (a.engine === "sort") for (const r of a.rounds) expect(new Set(r.items.map((i) => i.text)).size).toBe(r.items.length);
      if (a.engine === "match") for (const r of a.rounds) for (const side of [0, 1]) expect(new Set(r.pairs.map((p) => p[side])).size).toBe(r.pairs.length);
      if (a.engine === "punct") for (const r of a.rounds) expect(r.marks.filter(Boolean).length).toBeGreaterThan(0);
      if (a.engine === "clue") for (const r of a.rounds) expect(r.options[r.answer] && r.sentences[r.proof]).toBeTruthy();
      if (a.engine === "talk") for (const r of a.rounds) if (r.kind === "give") for (const n of Object.keys(r.want)) expect(r.shelf.map((x) => x[1])).toContain(n);
      if (a.engine === "spell") for (const r of a.rounds) expect(r.extra.every((x) => !r.letters.includes(x))).toBe(true);
      if (a.engine === "room") for (const r of a.rounds) {
        expect(r.say).toContain(r.thing);
        expect(r.say).toContain(KN_PLACES.find((p) => p.id === r.place)!.label);
      }
    }
  });
});
