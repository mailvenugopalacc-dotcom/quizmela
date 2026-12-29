// Everything about one child's learning, kept on this device only. Pure functions, so they can be tested.
import type { BrainStat } from "./brain";
import type { Quest, Skill } from "./engine";
import type { Stop } from "./road";
import type { Market } from "./market";
export type WordStat = { box: number; due: string; right: number; wrong: number };
export type Day = { seconds: number; xp: number; lessons: number; right: number; listen: number; spoken: number; goalPaid?: boolean };
export type Progress = {
  started: boolean; avatar: number; xp: number; coins: number;
  nodes: Record<string, number>; // node id -> best stars (1-3)
  words: Record<string, WordStat>; days: Record<string, Day>; sentences: number;
  owned: string[]; hat: string; scene: string;
  english: boolean; mic: boolean;
  face: string; best: number; // arena personal best
  scores: Record<string, number>; // best score per library game
  limit: number; // minutes a day, 0 = no limit
  earned: Record<string, string>; // badge -> day first earned
  times: Record<string, { n: number; seconds: number }>; // per kind of game
  fix: Record<string, { box: number; due: string }>; // grammar rounds that were missed, by "activity:round"
  stories: Record<string, StoryStat>;
  brain: Record<string, BrainStat>;
  letters: Record<string, string[]>; // planted letter -> days it was found first time
  signs: Record<string, { right: number; total: number; done: boolean }>;
  quests: Record<string, Quest>; skills: Record<string, Skill>;
  road?: { day: string; stops: Stop[]; done: number };
  market?: Market; // the market errand in progress, so it carries on after a reload
};
/** `at` is the scene to resume from; `words` says whether each was right first time, the latest time it was asked. */
export type StoryStat = { at: number; done: string; words: Record<string, boolean> };
export const EMPTY: Progress = { started: false, avatar: 0, xp: 0, coins: 0, nodes: {}, words: {}, days: {}, sentences: 0, owned: [], hat: "", scene: "", english: true, mic: false, face: "🧒", best: 0, scores: {}, limit: 0, earned: {}, times: {}, fix: {}, stories: {}, brain: {}, letters: {}, signs: {}, quests: {}, skills: {} };
const EMPTY_DAY: Day = { seconds: 0, xp: 0, lessons: 0, right: 0, listen: 0, spoken: 0 };

export const DAILY_GOAL = 30;
export const dayKey = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
export const addDays = (key: string, n: number) => { const [y, m, d] = key.split("-").map(Number); return dayKey(new Date(y, m - 1, d + n)); };
export const today = (p: Progress, key = dayKey()): Day => p.days[key] ?? EMPTY_DAY;

/** Leitner boxes: a right answer moves a word up and brings it back later; a wrong one brings it back today. */
const GAPS = [0, 1, 2, 4, 8, 16];
export function review(p: Progress, id: string, ok: boolean, listening = false, key = dayKey()): Progress {
  const s = p.words[id] ?? { box: 0, due: key, right: 0, wrong: 0 };
  // only one step up per day, so drilling a word in one sitting doesn't count as remembering it
  const box = !ok ? 0 : s.box > 0 && s.due > key ? s.box : Math.min(s.box + 1, GAPS.length - 1);
  const d = today(p, key);
  return {
    ...p,
    words: { ...p.words, [id]: { box, due: addDays(key, GAPS[box]), right: s.right + (ok ? 1 : 0), wrong: s.wrong + (ok ? 0 : 1) } },
    days: { ...p.days, [key]: { ...d, right: d.right + (ok ? 1 : 0), listen: d.listen + (ok && listening ? 1 : 0) } },
  };
}
/** A missed grammar round is due at once; each clean answer on its due day sends it further off, and the third retires it. */
export function fixRound(p: Progress, id: string, ok: boolean, key = dayKey()): Progress {
  const s = p.fix[id];
  if (ok && (!s || s.due > key)) return p;
  const box = ok ? s.box + 1 : 0;
  const fix = { ...p.fix, [id]: { box, due: addDays(key, GAPS[box]) } };
  if (box > 2) delete fix[id];
  return { ...p, fix };
}
export const dueWords = (p: Progress, key = dayKey()) => Object.entries(p.words).filter(([, s]) => s.due <= key).sort((a, b) => a[1].box - b[1].box || b[1].wrong - a[1].wrong).map(([id]) => id);
export const learned = (p: Progress) => Object.keys(p.words).filter((id) => p.words[id].box > 0);
export const weak = (p: Progress) => Object.keys(p.words).filter((id) => p.words[id].wrong > 0 && p.words[id].box < 2).sort((a, b) => p.words[b].wrong - p.words[a].wrong);

export function bump(p: Progress, part: Partial<Pick<Day, "seconds" | "spoken">>, key = dayKey()): Progress {
  const d = today(p, key);
  return { ...p, days: { ...p.days, [key]: { ...d, seconds: d.seconds + (part.seconds ?? 0), spoken: d.spoken + (part.spoken ?? 0) } } };
}

/** XP, stars and coins for a finished lesson. Effort always earns something. */
export function finish(p: Progress, node: string, mistakes: number, key = dayKey()) {
  const stars = mistakes === 0 ? 3 : mistakes <= 3 ? 2 : 1;
  const xp = 10 + (mistakes === 0 ? 5 : 0);
  const d = today(p, key);
  const goalNow = !d.goalPaid && d.xp + xp >= DAILY_GOAL;
  const coins = 5 + stars + (goalNow ? 10 : 0);
  return {
    stars, xp, coins, goalNow,
    progress: {
      ...p, xp: p.xp + xp, coins: p.coins + coins,
      nodes: { ...p.nodes, [node]: Math.max(stars, p.nodes[node] ?? 0) },
      days: { ...p.days, [key]: { ...d, xp: d.xp + xp, lessons: d.lessons + 1, goalPaid: d.goalPaid || goalNow } },
    } as Progress,
  };
}

export function storyStep(p: Progress, id: string, part: Partial<StoryStat>): Progress {
  const old = p.stories[id] ?? { at: 0, done: "", words: {} };
  return { ...p, stories: { ...p.stories, [id]: { ...old, ...part, words: { ...old.words, ...part.words } } } };
}

/** Days in a row with a finished lesson. A day not yet played today does not break it. */
export function streak(p: Progress, key = dayKey()) {
  const played = (k: string) => (p.days[k]?.lessons ?? 0) > 0;
  let k = played(key) ? key : addDays(key, -1), n = 0;
  while (played(k)) { n++; k = addDays(k, -1); }
  return n;
}
export const level = (xp: number) => ({ level: 1 + Math.floor(xp / 100), into: xp % 100 });

export const BADGES: [string, string, (p: Progress) => boolean][] = [
  ["🌱", "First Hindi word", (p) => learned(p).length >= 1],
  ["🖐️", "First five words", (p) => learned(p).length >= 5],
  ["🗣️", "First full sentence", (p) => p.sentences >= 1],
  ["👂", "Listening champion", (p) => Object.values(p.days).reduce((n, d) => n + d.listen, 0) >= 30],
  ["🧭", "Hindi explorer", (p) => Object.keys(p.nodes).filter((n) => n.endsWith(":boss")).length >= 3],
  ["🦁", "Animal explorer", (p) => !!p.nodes["animals:boss"]],
  ["🏆", "Hindi superstar", (p) => Object.keys(p.nodes).filter((n) => n.endsWith(":boss")).length >= 12],
  ["🔥", "Seven days in a row", (p) => Object.keys(p.days).some((k) => streak(p, k) >= 7)],
];

/** Notes the day each badge was first earned. */
export function award(p: Progress, key = dayKey()): Progress {
  const fresh = BADGES.filter(([, name, got]) => !p.earned[name] && got(p));
  return fresh.length ? { ...p, earned: { ...p.earned, ...Object.fromEntries(fresh.map(([, name]) => [name, key])) } } : p;
}
export const timed = (p: Progress, kind: string, seconds: number): Progress => {
  const t = p.times[kind] ?? { n: 0, seconds: 0 };
  return { ...p, times: { ...p.times, [kind]: { n: t.n + 1, seconds: t.seconds + Math.min(600, seconds) } } };
};
