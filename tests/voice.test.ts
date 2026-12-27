import { existsSync } from "node:fs";
import { expect, test } from "vitest";
import { clipsFor } from "../lib/hindi/speech";
import { TASKS } from "../lib/hindi/tasks";
import clips from "../lib/hindi/voice.json";

test("every recorded line has its file", () => {
  for (const [text, id] of Object.entries(clips)) expect(existsSync(`public/hindi/voice/${id}.mp3`), text).toBe(true);
});

test("a line is read from its clip, or word by word, and never only in part", () => {
  const all = clips as Record<string, number>;
  const [a, b] = Object.keys(all).filter((k) => !k.includes(" "));
  expect(clipsFor(`${a}!`)).toEqual([`/hindi/voice/${all[a]}.mp3`]);
  expect(clipsFor(`${b}, ${b}, ${a}`)).toHaveLength(3);
  expect(clipsFor(`${a} ज्ञज्ञज्ञ`)).toEqual([]);
  expect(clipsFor("Read this in English")).toEqual([]);
  expect(clipsFor("।")).toEqual([`/hindi/voice/${all["।"]}.mp3`]);
});

test("every spoken instruction has a recording", () => {
  for (const [line] of Object.values(TASKS)) expect(clipsFor(line), line).toHaveLength(1);
});
