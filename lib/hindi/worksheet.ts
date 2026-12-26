// What goes on one printed worksheet. Pure, so it can be tested.
import type { Word, World } from "./content";
import { ACTIVITIES } from "./grammar";
import { shuffle } from "./lesson";

/** A practice sheet drawn from the adventure games: opposites, word changes and punctuation. */
export function grammarSheet() {
  const rounds = <E extends (typeof ACTIVITIES)[number]["engine"]>(id: string, engine: E) => ACTIVITIES.find((a) => a.id === id && a.engine === engine)!.rounds as Extract<(typeof ACTIVITIES)[number], { engine: E }>["rounds"];
  const pairs = shuffle(rounds("vilom", "match").flatMap((r) => r.pairs)).slice(0, 6);
  // never in the same row as its partner
  const cut = 1 + Math.floor(Math.random() * (pairs.length - 1));
  return {
    match: pairs.map(([word], i) => ({ word, other: pairs[(i + cut) % pairs.length][1] })),
    change: [...shuffle(rounds("ling-change", "transform")).slice(0, 4), ...shuffle(rounds("vachan-change", "transform")).slice(0, 4)].map((r) => ({ from: r.from, to: r.to, many: rounds("vachan-change", "transform").includes(r) })),
    punct: rounds("viram", "punct").map((r) => r.words),
  };
}

export function worksheet(world: World) {
  const words = world.words;
  // the word column never lines up row for row with the pictures
  const cut = 1 + Math.floor(Math.random() * (words.length - 1));
  const pictures = shuffle(words);
  const match: { picture: Word; word: Word }[] = pictures.map((picture, i) => ({ picture, word: pictures[(i + cut) % pictures.length] }));
  const circle = shuffle(words).map((answer) => ({ answer, choices: shuffle([answer, ...shuffle(words.filter((w) => w !== answer)).slice(0, 2)]) }));
  return { trace: words, match, circle };
}
