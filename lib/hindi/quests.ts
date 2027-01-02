// The quest games after Treasure Hunt: content lives in quests.json, this deals rounds and picks what to practise.
import mlData from "../malayalam/quests.json";
import knData from "../kannada/quests.json";
import hiData from "./quests.json";
import taData from "../tamil/quests.json";
import teData from "../telugu/quests.json";
import { tr } from "../lang";
import { shuffle } from "./lesson";
import type { Progress } from "./progress";

export type Item = {
  p: string; pic: string; a: string[]; x: string[]; why: string; clue: string;
  /** other word orders that are also right */ alt?: string[][];
  /** wrong choices are drawn from these */ pool?: string[];
  /** how many choices to show */ n?: number;
  after?: string; letters?: string[]; signs?: string[]; pics?: string[]; clues?: string[]; found?: string;
  /** a passage to read before the question */ show?: string;
  /** heard, never written */ hide?: boolean;
  /** a reading round. It is still said aloud: most players cannot read yet */ quiet?: boolean;
  /** the choices have pictures */ emoji?: boolean;
  /** repair: which word is wrong */ bad?: number;
  /** maze: one turning after another */ steps?: { clue: string; a: string; x: string[] }[];
  /** treasure map: the square to start from */ start?: number;
  /** village: how many to build */ count?: number;
  /** create: the sentence with gaps, and what can go in each */ tmpl?: string; slots?: string[][];
};
export type Level = { label: string; en: string; skill: string; items: Item[]; /** this level is played differently from the rest */ scene?: string; /** said for a wrong word in a sentence, {w} being the word */ wrong?: string };
export type Game = {
  id: string; title: string; en: string; icon: string; story: string; scene: string; rounds: number; fixed: boolean; levels: Level[];
  /** number in the catalogue, and the shelf it sits on */ n: number; group: string;
  /** speaking and making games have no wrong answer, so nothing is scored as a skill */ free: boolean;
  /** this game's own sky and props */ back: string; deco: string;
  /** a full module: shows each new level first, and goes over misses again */ module?: boolean;
  /** a picture for each gate */ gates?: Record<string, string>;
};
const data = tr<{ games: unknown; pics: unknown }>(hiData, knData, teData, taData, mlData);
export const GAMES = data.games as unknown as Game[];
export const PICS = data.pics as Record<string, string>;

/** A play's rounds, taking turns between the kinds of answer so every gate or folder is used. */
export function deal(game: Game, level: number, rand: () => number = Math.random): Item[] {
  const items = game.levels[level].items;
  if (game.fixed) return items;
  const groups = new Map<string, Item[]>();
  for (const it of shuffle(items, rand)) groups.set(it.a[0], [...(groups.get(it.a[0]) ?? []), it]);
  const picked: Item[] = [], piles = [...groups.values()];
  while (picked.length < game.rounds && piles.some((g) => g.length))
    for (const g of piles) if (g.length && picked.length < game.rounds) picked.push(g.shift()!);
  return shuffle(picked, rand);
}

/** The same choices for the whole level: every answer it can have. */
export const bins = (level: Level) => [...new Set(level.items.map((i) => i.a[0]))];

/** Skill names for grown-ups: the game and level, unless a better name is given below. */
export const SKILLS: Record<string, string> = {
  ...Object.fromEntries(GAMES.flatMap((g) => g.levels.map((l) => [l.skill, `${g.en}: ${l.en}`]))),
  "shabd-naam": "Names of things", rang: "Colours", sthan: "Above and below", sangya: tr("Nouns (संज्ञा)", "Nouns (ನಾಮಪದ)", "Nouns (నామవాచకం)", "Nouns (பெயர்ச்சொல்)", "Nouns (നാമം)"), ling: tr("Gender (लिंग)", "Gender (ಲಿಂಗ)", "Gender (లింగం)", "Gender (பால்)", "Gender (ലിംഗം)"),
  kriya: "Action words", "kriya-vastu": "Action with a thing", "kriya-kram": "Two actions in order", vachan: tr("One and many (वचन)", "One and many (ವಚನ)", "One and many (వచనం)", "One and many (ஒருமை, பன்மை)", "One and many (ഏകവചനം, ബഹുവചനം)"), vilom: tr("Opposites (विलोम)", "Opposites (ವಿರುದ್ಧ ಪದ)", "Opposites (వ్యతిరేక పదాలు)", "Opposites (எதிர்ச்சொல்)", "Opposites (വിപരീതപദം)"),
  "matra-aa": tr("Vowel sign ा", "Vowel sign ಾ", "Vowel sign ా", "Vowel sign ா", "Vowel sign ാ"), "matra-i": tr("Vowel signs ि ी", "Vowel signs ಿ ೀ", "Vowel signs ి ీ", "Vowel signs ி ீ", "Vowel signs ി ീ"), "matra-u": tr("Vowel signs ु ू", "Vowel signs ು ೂ", "Vowel signs ు ూ", "Vowel signs ு ூ", "Vowel signs ു ൂ"), vakya: "Word order", "vakya-visheshan": "Sentences with describing words",
  "vakya-sanyukt": "Two-part sentences", "padhna-sthan": "Reading place words", "padhna-nahin": "Reading 'not this, that'", "padhna-anuman": "Reading and working it out",
  "kahani-kram": "Order of events", "kahani-padhna": "Ordering written lines",
};

/** The game to suggest: the weakest skill that has had a fair try, else the first one never played. */
export function suggest(p: Progress, games: Game[] = GAMES): { id: string; why: "practise" | "new" } | null {
  const weak = games.flatMap((g) => g.levels.map((l) => ({ id: g.id, s: p.skills[l.skill] })))
    .filter((x) => x.s && x.s.total >= 4 && x.s.right < x.s.total * 0.8)
    .sort((a, b) => a.s.right / a.s.total - b.s.right / b.s.total)[0];
  if (weak) return { id: weak.id, why: "practise" };
  const fresh = games.find((g) => !p.quests[g.id]);
  return fresh ? { id: fresh.id, why: "new" } : null;
}
