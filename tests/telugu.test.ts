import { expect, test } from "vitest";
import mem from "../lib/telugu/brain.json";
import games from "../lib/telugu/brain-games.json";
import quests from "../lib/telugu/quests.json";
import knStory from "../lib/kannada/story.json";
import story from "../lib/telugu/story.json";
import knVillage from "../lib/kannada/village.json";
import village from "../lib/telugu/village.json";
import knMem from "../lib/kannada/brain.json";
import knGames from "../lib/kannada/brain-games.json";
import knQuests from "../lib/kannada/quests.json";
import { KN_ACTIVITIES } from "../lib/kannada/grammar";
import { TE_ACTIVITIES } from "../lib/telugu/grammar";
import { KN_TASKS, KN_WORDS, KN_WORLDS } from "../lib/kannada/content";
import { TE_TASKS, TE_WORDS, TE_WORLDS } from "../lib/telugu/content";

test("Telugu lessons cover every word, sentence and instruction, in Telugu script", () => {
  expect(Object.keys(TE_WORDS)).toEqual(Object.keys(KN_WORDS));
  for (const [word, parts] of Object.values(TE_WORDS)) {
    expect(parts.replaceAll("|", "")).toBe(word);
    expect(word).toMatch(/^[\u0c00-\u0c7f]+$/);
  }
  const words = Object.values(TE_WORDS).map((w) => w[0]);
  expect(new Set(words).size).toBe(words.length);
  for (const [id, list] of Object.entries(KN_WORLDS)) expect(TE_WORLDS[id]).toHaveLength(list.length);
  for (const text of Object.values(TE_WORLDS).flat()) expect(text).toMatch(/^[\u0c00-\u0c7f ]+$/);
  for (const id of Object.keys(KN_TASKS)) expect(TE_TASKS[id]).toMatch(/[\u0c00-\u0c7f]/);
});

test("Telugu games, stories and map match the Kannada ones in shape, with no other Indian script left in", () => {
  expect(TE_ACTIVITIES.map((a) => [a.id, a.engine])).toEqual(KN_ACTIVITIES.map((a) => [a.id, a.engine]));
  expect(Object.keys(story)).toEqual(Object.keys(knStory));
  expect(Object.keys(village)).toEqual(Object.keys(knVillage));
  expect(games).toHaveLength(knGames.length);
  expect(Object.keys(quests)).toEqual(Object.keys(knQuests));
  expect(mem.words).toHaveLength(knMem.words.length);
  // Hindi keys are how story and village lines are looked up, so only their Telugu values are checked
  const text = JSON.stringify([TE_ACTIVITIES, Object.values(story), Object.values(village), games, mem, quests]);
  expect(text.match(/[\u0900-\u0963\u0966-\u097f\u0c80-\u0cff]+/g)).toBeNull();
});
