// The learning path and what happens inside each lesson.
import { ALL_WORDS, isThing, WORLDS, wordById, type Sentence, type Word, type World } from "./content";
import { dueWords, type Progress } from "./progress";

export const NODES = [
  { key: "learn", name: "Meet the story", icon: "📖" }, { key: "words", name: "New words", icon: "✨" }, { key: "listen", name: "Listening", icon: "👂" },
  { key: "play", name: "Find and know", icon: "🎮" }, { key: "build", name: "Word building", icon: "🧱" }, { key: "speak", name: "Speaking", icon: "🗣️" },
  { key: "review", name: "Revision", icon: "🔁" }, { key: "boss", name: "Boss battle", icon: "👑" },
] as const;
export type NodeKey = (typeof NODES)[number]["key"];
export const PATH = WORLDS.flatMap((w) => NODES.map((n) => `${w.id}:${n.key}`));
/** A node opens when the one before it is done. */
export const unlocked = (p: Progress, id: string) => PATH.indexOf(id) === 0 || !!p.nodes[PATH[PATH.indexOf(id) - 1]] || !!p.nodes[id];
export const nextNode = (p: Progress) => PATH.find((id) => !p.nodes[id]) ?? PATH[PATH.length - 1];

export type Kind = "intro" | "listen" | "match" | "memory" | "build" | "missing" | "read" | "sentence" | "speak" | "chat" | "speed" | "bubbles" | "catch" | "monster" | "race" | "simon" | "treasure" | "count" | "adventure" | "puzzle" | "detective";
export type Exercise = { kind: Kind; words: Word[]; pool: Word[]; sentence?: Sentence };

export const shuffle = <T,>(a: readonly T[], rand = Math.random): T[] => {
  const x = [...a];
  for (let i = x.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [x[i], x[j]] = [x[j], x[i]]; }
  return x;
};

/** The game that suits each world; the others rotate so lessons don't all feel alike. */
const SIGNATURE: Record<string, Kind> = { numbers: "count", colours: "bubbles", animals: "race", food: "monster", actions: "simon", school: "catch", body: "catch", nature: "bubbles" };
const ARCADE: Kind[] = ["race", "catch", "bubbles", "speed"];

export function plan(world: World, node: NodeKey, p: Progress): Exercise[] {
  const at = WORLDS.indexOf(world);
  const earlier = WORLDS.slice(0, at).flatMap((w) => w.words);
  const mine = world.words;
  const pool = [...mine, ...earlier];
  // words the child is due to see again, preferring ones met before this world
  const due = dueWords(p).map(wordById).filter(Boolean);
  const old = (n: number) => [...due.filter((w) => !mine.includes(w)), ...shuffle(earlier)].filter((w, i, a) => a.indexOf(w) === i).slice(0, n);
  const some = (n: number, extra = 0) => shuffle([...shuffle(mine).slice(0, n), ...old(extra)]);
  const ex = (kind: Kind, words: Word[], sentence?: Sentence): Exercise => ({ kind, words, pool: pool.length >= 4 ? pool : ALL_WORDS.slice(0, 5), sentence });
  const signature = SIGNATURE[world.id] ?? ARCADE[at % ARCADE.length];
  const rotate = ARCADE.filter((k) => k !== signature);
  const sent = (i: number) => world.sentences[i % world.sentences.length];
  // building letter by letter needs a word of two tiles or more
  const long = shuffle(mine.filter((w) => w.parts.length > 1)).slice(0, 3);

  switch (node) {
    case "learn": return [ex("intro", mine), ex("adventure", some(3))];
    case "words": return [ex("listen", some(4)), ex("match", shuffle(mine).slice(0, 4)), ex("memory", shuffle(mine).slice(0, 3))];
    case "listen": return [ex("listen", some(3, 2)), ex("detective", some(3)), ex(signature, some(4, 1))];
    case "play": return [ex("treasure", some(3, 1)), ex("puzzle", shuffle(mine).slice(0, 4)), ex(rotate[at % rotate.length], some(4, 1))];
    case "build": return [ex("build", long), ex("missing", long), ex("sentence", [], sent(0))];
    case "speak": return [ex("speak", shuffle(mine).slice(0, 3)), ex("speak", [], sent(0)), mine.every(isThing) ? ex("chat", shuffle(mine).slice(0, 3)) : ex("read", some(3))];
    case "review": {
      // the weakest and longest-unseen words first
      const back = [...due, ...shuffle(pool)].filter((w, i, a) => a.indexOf(w) === i).slice(0, 5);
      return [ex("listen", back.slice(0, 3)), ex(rotate[(at + 2) % rotate.length], back.slice(0, 4)), ex("match", back.slice(0, 4))];
    }
    case "boss": return [ex("read", some(3, 1)), ex(signature, some(3, 1)), ex("build", long.slice(0, 2)), ex("sentence", [], sent(1)), ex("speed", some(4, 2)), ex("speak", shuffle(mine).slice(0, 1))];
  }
}
