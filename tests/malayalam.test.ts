import { readFileSync } from "node:fs";
import mlQuests from "../lib/malayalam/quests.json";
import taQuests from "../lib/tamil/quests.json";
import { ML_ACTIVITIES } from "../lib/malayalam/grammar";
import { TA_ACTIVITIES } from "../lib/tamil/grammar";
import mlGames from "../lib/malayalam/brain-games.json";
import taGames from "../lib/tamil/brain-games.json";
import { accepts, choicesFor, maze, parts, touching, type Game } from "../lib/hindi/brain-games";
import { expect, test } from "vitest";
import { ML_TASKS, ML_WORDS, ML_WORLDS } from "../lib/malayalam/content";
import { TA_TASKS, TA_WORDS, TA_WORLDS } from "../lib/tamil/content";

test("Malayalam lessons cover every word, sentence and instruction, in Malayalam script", () => {
  expect(Object.keys(ML_WORDS)).toEqual(Object.keys(TA_WORDS));
  for (const [word, parts] of Object.values(ML_WORDS)) {
    expect(parts.replaceAll("|", "")).toBe(word);
    expect(word).toMatch(/^[\u0d00-\u0d7f]+$/);
  }
  const words = Object.values(ML_WORDS).map((w) => w[0]);
  expect(new Set(words).size).toBe(words.length);
  for (const [id, list] of Object.entries(TA_WORLDS)) expect(ML_WORLDS[id]).toHaveLength(list.length);
  for (const text of Object.values(ML_WORLDS).flat()) expect(text).toMatch(/^[\u0d00-\u0d7f ]+$/);
  expect(Object.keys(ML_TASKS).sort()).toEqual(Object.keys(TA_TASKS).sort());
  for (const text of Object.values(ML_TASKS)) expect(text).toMatch(/[\u0d00-\u0d7f]/);
});

test("Malayalam brain games match the Tamil set and every item can be solved", () => {
  const games = mlGames as Game[];
  expect(games.map((g) => [g.id, g.skin, g.levels.length])).toEqual((taGames as Game[]).map((g) => [g.id, g.skin, g.levels.length]));
  const consonants = (w: string) => w.match(/[\u0d15-\u0d39]/g) ?? [];
  for (const g of games) for (const [n, level] of g.levels.entries()) {
    expect(level.items.length).toBe((taGames as Game[]).find((t) => t.id === g.id)!.levels[n].items.length);
    for (const item of level.items) {
      const answer = parts(item[3]), taken: string[] = [];
      if (g.skin !== "sign") expect(parts(item[4]).filter((w) => answer.includes(w))).toEqual([]);
      const choices = choicesFor(g.skin, item);
      for (const word of answer) {
        expect(choices).toContain(word);
        expect(accepts(g.skin, item, taken, word)).toBe(true);
        taken.push(word);
      }
      if (g.skin === "cauldron" || g.skin === "maze") expect(answer.join("")).toBe(item[2]);
      if (g.skin === "chain") expect(consonants(item[2]).at(-1)).toBe(consonants(item[3])[0]);
      if (g.skin === "sign") expect(item[6].split(" ").filter((w) => w === item[3])).toHaveLength(1);
      if (g.skin === "maze") {
        const size = level.items === g.levels[0].items ? 3 : 4, { cells, start } = maze(item, size);
        expect(cells).toHaveLength(size * size);
        expect(cells[start]).toBe(answer[0]);
        expect(cells.some((_, i) => touching(start, i, size))).toBe(true);
      }
    }
  }
});

test("Malayalam adventure games and Adventure Map match the other languages, piece for piece, with no Tamil left", () => {
  expect(mlQuests.games.map((g) => [g.id, g.levels.map((l) => l.items.length)])).toEqual(taQuests.games.map((g) => [g.id, g.levels.map((l) => l.items.length)]));
  expect(Object.keys(mlQuests.pics)).toHaveLength(Object.keys(taQuests.pics).length);
  expect(JSON.stringify([mlQuests, ML_ACTIVITIES])).not.toMatch(/[\u0b80-\u0bff]/);
  expect(ML_ACTIVITIES.map((a) => [a.id, a.engine, a.rounds.length])).toEqual(TA_ACTIVITIES.map((a) => [a.id, a.engine, a.rounds.length]));
  for (const a of ML_ACTIVITIES) for (const r of a.rounds as any[]) {
    if (a.engine === "repair") expect(r.words[r.wrong], `${a.id} ${r.words.join(" ")}`).toBeTruthy();
    if (a.engine === "order" || a.engine === "talk") if (r.parts) expect(r.extra.filter((x: string) => r.parts.includes(x)), a.id).toEqual([]);
  }
});

test("every word the adventure game screens look up by name exists for Malayalam too", () => {
  const screens = ["components/hindi/Quests.tsx", "components/hindi/QuestScenes.tsx"].map((f) => readFileSync(f, "utf8")).join("\n");
  const games = Object.fromEntries(mlQuests.games.map((g) => [g.id, g.levels.flatMap((l) => l.items as any[])]));
  const keyed = [...games.verb.flatMap((i) => i.a), ...games.karigar.flatMap((i) => i.a), ...games.haveli.filter((i) => i.clues).flatMap((i) => [...i.a, ...i.x])];
  for (const word of keyed) expect(screens, word).toContain(`"${word}":`);
});
