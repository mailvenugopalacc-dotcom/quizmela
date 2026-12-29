import { expect, test } from "vitest";
import { TE_TASKS, TE_WORDS, TE_WORLDS } from "../lib/telugu/content";
import { TA_TASKS, TA_WORDS, TA_WORLDS } from "../lib/tamil/content";
import teStory from "../lib/telugu/story.json";
import story from "../lib/tamil/story.json";
import brain from "../lib/tamil/brain.json";
import taGames from "../lib/tamil/brain-games.json";
import teGames from "../lib/telugu/brain-games.json";
import { accepts, choicesFor, maze, parts, touching, type Game } from "../lib/hindi/brain-games";
import market from "../lib/hindi/market.json";
import teVillage from "../lib/telugu/village.json";
import village from "../lib/tamil/village.json";
import taQuests from "../lib/tamil/quests.json";
import teQuests from "../lib/telugu/quests.json";
import { TE_ACTIVITIES, TE_TOPICS } from "../lib/telugu/grammar";
import { TA_ACTIVITIES, TA_EXPLAIN, TA_PLACES, TA_THINGS, TA_TOPICS } from "../lib/tamil/grammar";

test("Tamil lessons, village and market cover every word and line, in Tamil script", () => {
  expect(Object.keys(TA_WORDS)).toEqual(Object.keys(TE_WORDS));
  for (const [word, parts] of Object.values(TA_WORDS)) {
    expect(parts.replaceAll("|", "")).toBe(word);
    expect(word).toMatch(/^[\u0b80-\u0bff]+$/);
  }
  const words = Object.values(TA_WORDS).map((w) => w[0]);
  expect(new Set(words).size).toBe(words.length);
  for (const [id, list] of Object.entries(TE_WORLDS)) expect(TA_WORLDS[id]).toHaveLength(list.length);
  for (const text of Object.values(TA_WORLDS).flat()) expect(text).toMatch(/^[\u0b80-\u0bff ]+$/);
  for (const text of Object.values(TA_TASKS)) expect(text).toMatch(/[\u0b80-\u0bff]/);
  expect(Object.keys(village)).toEqual(Object.keys(teVillage));
  for (const text of [...Object.values(village), ...Object.values(market).map((m) => m.ta[0])]) expect(text).toMatch(/[\u0b80-\u0bff]/);
  // every lesson instruction has a Tamil line
  for (const id of Object.keys(TE_TASKS).filter((k) => !k.startsWith("map-") || k === "map-matra")) expect(TA_TASKS[id]).toBeDefined();
});

test("Tamil story and word game are complete and in Tamil script", () => {
  expect(Object.keys(story)).toEqual(Object.keys(teStory));
  for (const text of Object.values(story)) expect(text).toMatch(/^[^\u0900-\u097f\u0c00-\u0cff]*[\u0b80-\u0bff]/);
  for (const w of [...brain.words, ...brain.alike.flat()]) expect(w.hi).toMatch(/^[\u0b80-\u0bff]+$/);
  expect(new Set(brain.words.map((w) => w.hi)).size).toBe(20);
  for (const s of brain.sentences) for (const x of s.extra) expect(s.tiles).not.toContain(x);
});

test("Tamil brain games match the Telugu set and every item can be solved", () => {
  const games = taGames as Game[];
  expect(games.map((g) => [g.id, g.skin, g.levels.length])).toEqual((teGames as Game[]).map((g) => [g.id, g.skin, g.levels.length]));
  const consonants = (w: string) => w.match(/[\u0b85-\u0bb9]/g) ?? [];
  for (const g of games) for (const level of g.levels) for (const item of level.items) {
    const answer = parts(item[3]), wrong = parts(item[4]), name = `${g.id}: ${item[3]}`;
    expect(item.join(" "), name).not.toMatch(/[\u0900-\u097f\u0c00-\u0cff]/);
    expect(item[0] && item[5] && answer.length, name).toBeTruthy();
    for (const w of wrong) expect(answer, name).not.toContain(w);
    const choices = choicesFor(g.skin, item), taken: string[] = [];
    for (const word of answer) {
      expect(choices, name).toContain(word);
      expect(accepts(g.skin, item, taken, word), name).toBe(true);
      taken.push(word);
    }
    for (const w of wrong) expect(accepts(g.skin, item, [], w), name).toBe(false);
    if (g.skin === "cauldron" || g.skin === "maze") expect(answer.join("")).toBe(item[2]);
    if (g.skin === "sign") expect(item[6].split(" ").filter((w) => w === item[3])).toHaveLength(1);
    if (g.skin === "chain") {
      const last = consonants(item[1]).at(-1);
      expect(consonants(item[3])[0], name).toBe(last);
      for (const w of wrong) expect(consonants(w)[0], `${name} / ${w}`).not.toBe(last);
    }
    if (g.skin === "maze") {
      const size = answer.length > 3 ? 5 : answer.join("").length > 4 ? 4 : 3;
      const { cells, start } = maze(item, size);
      let at = start;
      for (const letter of answer.slice(1)) {
        at = cells.findIndex((c, i) => c === letter && touching(at, i, size));
        expect(at, name).toBeGreaterThanOrEqual(0);
      }
    }
  }
});

test("Tamil adventure map has every activity, can be solved, and uses no other script", () => {
  expect(TA_ACTIVITIES.map((a) => `${a.id}:${a.engine}`)).toEqual(TE_ACTIVITIES.map((a) => `${a.id}:${a.engine}`));
  expect(TA_TOPICS.map((t) => t.id)).toEqual(TE_TOPICS.map((t) => t.id));
  expect(JSON.stringify([TA_ACTIVITIES, TA_EXPLAIN, TA_PLACES, TA_THINGS, TA_TOPICS])).not.toMatch(/[\u0900-\u097f\u0c00-\u0cff]/);
  for (const a of TA_ACTIVITIES) {
    if (a.engine === "transform") for (const r of a.rounds) expect(r.parts.join("")).toBe(r.to);
    if (a.engine === "repair") for (const r of a.rounds) expect(r.words[r.wrong].replace(".", "")).not.toBe(r.parts.join(""));
    if (a.engine === "match") for (const r of a.rounds) for (const side of [0, 1]) expect(new Set(r.pairs.map((p) => p[side])).size).toBe(r.pairs.length);
    if (a.engine === "room") for (const r of a.rounds) expect(Object.keys(TA_THINGS)).toContain(r.thing);
    if (a.engine === "talk") for (const r of a.rounds) if (r.kind === "give") for (const name of Object.keys(r.want)) expect(r.shelf.map((x) => x[1])).toContain(name);
    if (a.engine === "spell") for (const r of a.rounds) expect(r.extra.every((x) => !r.letters.includes(x))).toBe(true);
  }
});

test("Tamil adventure games mirror the Telugu ones, every item can be answered, no other script", () => {
  type Item = { p: string; a: string[]; x: string[]; emoji?: boolean; bad?: number; letters?: string[]; signs?: string[]; pool?: string[]; start?: number; alt?: string[][] };
  const games = taQuests.games as unknown as { id: string; scene: string; levels: { items: Item[] }[] }[];
  const pics = taQuests.pics as Record<string, string>;
  expect(games.map((g) => [g.id, g.levels.map((l) => l.items.length)])).toEqual(teQuests.games.map((g) => [g.id, g.levels.map((l) => l.items.length)]));
  expect(JSON.stringify(taQuests)).not.toMatch(/[\u0900-\u097f\u0c00-\u0cff]/);
  const move: Record<string, [number, number]> = { "வலது": [0, 1], "இடது": [0, -1], "மேலே": [-1, 0], "கீழே": [1, 0] };
  for (const g of games) for (const l of g.levels) for (const it of l.items) {
    const where = `${g.id} ${it.p}`;
    expect(it.x, where).not.toContain(it.a[0]);
    expect(new Set(it.x).size, where).toBe(it.x.length);
    if (g.scene === "pick") expect(it.x.length, where).toBeGreaterThan(0);
    if (g.scene === "spot" || g.scene === "catch" || g.scene === "count" || it.emoji) for (const w of [...it.a, ...it.x]) expect(pics[w], `${where} ${w}`).toBeTruthy();
    if (g.scene === "repair") expect(it.p.split(" ")[it.bad!], where).toBeTruthy();
    if (g.scene === "grid") {
      let r = Math.floor(it.start! / 4), c = it.start! % 4;
      for (const m of it.a) { r += move[m][0]; c += move[m][1]; expect(r >= 0 && r < 4 && c >= 0 && c < 4, where).toBe(true); }
    }
    if (g.id === "matra") expect(it.signs, where).toContain(it.a[0].slice(1));
    if (g.id === "verb") expect(it.a.every((w) => it.pool!.includes(w)), where).toBe(true);
    if (g.id === "vakya") for (const o of it.alt ?? []) expect([...o].sort()).toEqual([...it.a].sort());
  }
});
