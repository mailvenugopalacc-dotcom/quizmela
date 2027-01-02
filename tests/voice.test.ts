import { existsSync } from "node:fs";
import { expect, test } from "vitest";
import how from "../lib/hindi/howto.json";
import { clipsFor, helpClip } from "../lib/hindi/speech";
import { KN_TASKS } from "../lib/kannada/content";
import { ML_TASKS } from "../lib/malayalam/content";
import { TA_TASKS } from "../lib/tamil/content";
import { TE_TASKS } from "../lib/telugu/content";
import south from "../lib/hindi/voice-south.json";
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

// written but not yet recorded: the device's own voice reads these until the clip is added
const WAITING = ["scene-find"];

test("every how-to line has its recording", () => {
  for (const [id, line] of Object.entries(how)) {
    if (WAITING.includes(id)) continue;
    expect(helpClip(line), id).toEqual([`/hindi/help/${id}.mp3`]);
    expect(existsSync(`public/hindi/help/${id}.mp3`), id).toBe(true);
  }
});

test("every instruction in the other four languages has its recording", () => {
  for (const line of [KN_TASKS, TE_TASKS, TA_TASKS, ML_TASKS].flatMap((t) => Object.values(t))) expect(clipsFor(line), line).toHaveLength(1);
  for (const [line, url] of Object.entries(south)) expect(existsSync(`public${url}`), line).toBe(true);
});
