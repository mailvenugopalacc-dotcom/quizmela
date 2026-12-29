// The other 19 brain games. Content is in brain-games.json; every item is "choose these, from among those".
import knGames from "../kannada/brain-games.json";
import mlGames from "../malayalam/brain-games.json";
import teGames from "../telugu/brain-games.json";
import taGames from "../tamil/brain-games.json";
import { tr } from "../lang";
import hiGames from "./brain-games.json";
import { shuffle } from "./lesson";

export type Skin = "cauldron" | "fall" | "bridge" | "train" | "wheel" | "stamp" | "sign" | "drum" | "bins" | "lanes" | "film" | "plate" | "tree" | "room" | "birds" | "maze" | "chain" | "board" | "clues";
/** [question, what is shown, what is read aloud, answer parts, wrong choices, why, sentence or story] — parts are joined with | */
export type Item = string[];
export type Game = { id: string; name: string; en: string; icon: string; color: string; skin: Skin; how: string; levels: { name: string; items: Item[] }[] };
export const BRAIN_GAMES = tr(hiGames, knGames, teGames, taGames, mlGames) as Game[];

export const parts = (s: string) => (s ? s.split("|") : []);
/** These take their answers in any order; the rest must be chosen first to last. */
export const anyOrder = (skin: Skin) => skin === "fall" || skin === "tree" || skin === "plate";
/** Building games ask fewer, longer items in one play. */
export const perPlay = (items: Item[]) => (items.every((i) => parts(i[3]).length > 1) ? 3 : 5);
export const deal = (game: Game, level: number, rand = Math.random): Item[] => {
  const pool = game.levels[level].items;
  // the sorting game's last level changes its rule as it goes, so it keeps its order
  if (game.id === "sort" && level === 2) return pool;
  return shuffle(pool, rand).slice(0, perPlay(pool));
};

/** The wrong words of a signboard stay where they are; everything else is mixed up. */
export function choicesFor(skin: Skin, item: Item, rand = Math.random): string[] {
  const answer = parts(item[3]), all = [...answer, ...parts(item[4])];
  if (skin === "sign") return item[6].split(" ");
  if (skin === "plate") return shuffle([...new Set(all)], rand);
  return shuffle(all, rand);
}

/** Whether `word` can be taken next, given what has been taken already. */
export function accepts(skin: Skin, item: Item, taken: string[], word: string): boolean {
  const answer = parts(item[3]);
  if (!anyOrder(skin)) return answer[taken.length] === word;
  const count = (list: string[]) => list.filter((x) => x === word).length;
  return count(taken) < count(answer);
}

/** A square grid with the word laid along a path of touching cells, starting at `start`. */
export function maze(item: Item, size: number, rand = Math.random): { cells: string[]; start: number } {
  const answer = parts(item[3]), decoys = parts(item[4]);
  const near = (i: number) => [...Array(size * size).keys()].filter((j) => touching(i, j, size));
  for (;;) {
    const path = [Math.floor(rand() * size * size)];
    while (path.length < answer.length) {
      const next = shuffle(near(path[path.length - 1]).filter((j) => !path.includes(j)), rand)[0];
      if (next === undefined) break;
      path.push(next);
    }
    if (path.length < answer.length) continue;
    const cells = [...Array(size * size).keys()].map((i) => (path.includes(i) ? answer[path.indexOf(i)] : decoys[Math.floor(rand() * decoys.length)]));
    return { cells, start: path[0] };
  }
}
export const touching = (a: number, b: number, size: number) => Math.abs(Math.floor(a / size) - Math.floor(b / size)) + Math.abs((a % size) - (b % size)) === 1;
