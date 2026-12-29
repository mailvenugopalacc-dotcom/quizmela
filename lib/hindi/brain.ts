// Brain games: levels, rounds and the difficulty rules. Pure, so they can be tested. Words live in brain.json.
import knContent from "../kannada/brain.json";
import teContent from "../telugu/brain.json";
import taContent from "../tamil/brain.json";
import { tr } from "../lang";
import mlContent from "../malayalam/brain.json";
import hiContent from "./brain.json";
import { shuffle } from "./lesson";
import { addDays, dayKey } from "./progress";

export type BrainWord = { hi: string; en: string; pic: string; category: string };
export type BrainSentence = { tiles: string[]; en: string; pic: string; extra: string[] };
export const CONTENT: { words: BrainWord[]; alike: BrainWord[][]; sentences: BrainSentence[] } = tr(hiContent, knContent, teContent, taContent, mlContent);

/** `show` words to remember among `jars` choices. */
export const LEVELS = [
  { kind: "words", show: 3, jars: 6, name: "3 words" },
  { kind: "words", show: 5, jars: 8, name: "5 words" },
  { kind: "words", show: 7, jars: 10, name: "7 words" },
  { kind: "alike", show: 4, jars: 8, name: "Look-alike words" },
  { kind: "meaning", show: 4, jars: 8, name: "Words and meanings" },
  { kind: "sentence", show: 1, jars: 0, name: "Sentences" },
] as const;

/** `again` holds missed words: each comes back until it has been found on three later days. */
export type BrainStat = { level: number; clean: number; weak: number; best: number; plays: number; again: Record<string, { box: number; due: string }> };
export const NEW_STAT: BrainStat = { level: 0, clean: 0, weak: 0, best: 0, plays: 0, again: {} };

export type Round = { show: BrainWord[]; jars: BrainWord[]; sentence?: BrainSentence };
export function round(level: number, again: BrainStat["again"] = {}, key = dayKey(), rand = Math.random): Round {
  const l = LEVELS[level];
  if (l.kind === "sentence") return { show: [], jars: [], sentence: shuffle(CONTENT.sentences, rand)[0] };
  if (l.kind === "alike") {
    const pairs = shuffle(CONTENT.alike, rand).slice(0, l.jars / 2).map((p) => shuffle(p, rand));
    return { show: pairs.slice(0, l.show).map((p) => p[0]), jars: shuffle(pairs.flat(), rand) };
  }
  const mixed = shuffle(CONTENT.words, rand);
  const due = mixed.filter((w) => again[w.hi] && again[w.hi].due <= key).slice(0, 2);
  const pool = [...due, ...mixed.filter((w) => !due.includes(w))];
  return { show: shuffle(pool.slice(0, l.show), rand), jars: shuffle(pool.slice(0, l.jars), rand) };
}

const GAPS = [0, 2, 5];
/** `seconds` is the time spent answering; slow but right keeps the level without any penalty. */
export function settle(s: BrainStat, r: { misses: number; seconds: number; shown: string[]; missed: string[] }, key = dayKey(), levels: number = LEVELS.length) {
  const again = { ...s.again };
  for (const w of r.shown) {
    const old = again[w];
    if (r.missed.includes(w)) again[w] = { box: 0, due: key };
    else if (old && old.due <= key) {
      if (old.box + 1 >= GAPS.length) delete again[w];
      else again[w] = { box: old.box + 1, due: addDays(key, GAPS[old.box + 1]) };
    }
  }
  const slow = r.seconds > 8 * Math.max(3, r.shown.length);
  let clean = r.misses === 0 ? s.clean + (slow ? 0 : 1) : 0;
  let weak = r.misses >= 2 ? s.weak + 1 : 0;
  let level = s.level;
  if (clean >= 3 && level < levels - 1) level++;
  if (weak >= 2 && level > 0) level--;
  if (level !== s.level) { clean = 0; weak = 0; }
  return { ...s, level, clean, weak, again };
}

/** 100 for each right answer and less after mistakes, plus a bonus for a quick clean round. */
export const roundScore = (right: number, misses: number, seconds: number) => Math.max(right * 50, right * 100 - misses * 25) + (!misses && seconds <= 4 * Math.max(3, right) ? 50 : 0);
