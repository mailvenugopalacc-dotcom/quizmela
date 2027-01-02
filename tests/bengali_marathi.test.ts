import { expect, test } from "vitest";
import { BN_TASKS, BN_WORDS, BN_WORLDS } from "../lib/bengali/content";
import { ML_TASKS, ML_WORDS, ML_WORLDS } from "../lib/malayalam/content";
import { MR_TASKS, MR_WORDS, MR_WORLDS } from "../lib/marathi/content";

test.each([
  ["Bengali", BN_WORDS, BN_WORLDS, BN_TASKS, /^[\u0980-\u09ff]+$/],
  ["Marathi", MR_WORDS, MR_WORLDS, MR_TASKS, /^[\u0900-\u0963\u0966-\u097f]+$/],
] as const)("%s lessons cover every word, sentence and instruction, in their own script", (_, WORDS, WORLDS, TASKS, script) => {
  expect(Object.keys(WORDS)).toEqual(Object.keys(ML_WORDS));
  for (const [word, parts] of Object.values(WORDS)) {
    expect(parts.replaceAll("|", "")).toBe(word);
    expect(word).toMatch(script);
  }
  const words = Object.values(WORDS).map((w) => w[0]);
  expect(new Set(words).size).toBe(words.length);
  for (const [id, list] of Object.entries(ML_WORLDS)) expect(WORLDS[id]).toHaveLength(list.length);
  for (const text of Object.values(WORLDS).flat()) for (const word of text.split(" ")) expect(word).toMatch(script);
  expect(Object.keys(TASKS).sort()).toEqual(Object.keys(ML_TASKS).filter((k) => !k.startsWith("map-")).sort());
});
