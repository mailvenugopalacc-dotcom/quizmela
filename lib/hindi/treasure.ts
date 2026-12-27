// Hindi Treasure Hunt: what is hidden and what the clue says. The screens are components/hindi/Seek.tsx.
import { shuffle } from "./lesson";

export const COLOURS = { "लाल": "#d62828", "नीला": "#1d4ed8", "पीला": "#ffd60a", "हरा": "#15803d" };
export type Colour = keyof typeof COLOURS;
export type Anchor = "पेड़" | "मेज़" | "कुर्सी";
export type Where = "ऊपर" | "नीचे";
/** `name` is the word; `colour` and `at` are there only on the levels that ask about them. */
export type Thing = { name: string; pic?: string; colour?: Colour; at?: [Anchor, Where] };
export type Round = { clue: string; en: string; answer: number; things: Thing[] };

export const NAMES: Record<string, [pic: string, en: string]> = {
  "आम": ["🥭", "mango"], "केला": ["🍌", "banana"], "सेब": ["🍎", "apple"], "बिल्ली": ["🐱", "cat"], "किताब": ["📕", "book"],
  "गेंद": ["⚽", "ball"], "फूल": ["🌸", "flower"], "छाता": ["☂️", "umbrella"], "पतंग": ["🪁", "kite"], "मछली": ["🐟", "fish"],
  "ताला": ["🔒", "lock"], "पत्थर": ["🪨", "stone"],
};
const COLOUR_EN: Record<Colour, string> = { "लाल": "red", "नीला": "blue", "पीला": "yellow", "हरा": "green" };
const ANCHOR_EN: Record<Anchor, string> = { "पेड़": "tree", "मेज़": "table", "कुर्सी": "chair" };
/** Drawn in any colour. गेंद is only ever लाल, which does not change with gender; the rest take masculine नीला, पीला, हरा. */
const DRAWN: [string, Colour[]][] = [["गेंद", ["लाल"]], ["फूल", ["लाल", "नीला", "पीला"]], ["छाता", ["लाल", "नीला", "पीला", "हरा"]], ["ताला", ["लाल", "नीला", "पीला", "हरा"]], ["पत्थर", ["लाल", "नीला", "पीला", "हरा"]]];

export const LEVELS = [
  { label: "नाम", en: "Names", skill: "shabd-naam" },
  { label: "रंग", en: "Colours", skill: "rang" },
  { label: "जगह", en: "Places", skill: "sthan" },
];
export const ROUNDS = 5;

export const describe = (t: Thing) => (t.at ? `${t.at[0]} के ${t.at[1]} ${t.name}` : t.colour ? `${t.colour} ${t.name}` : t.name);
/** Said after a wrong pick: what the child touched, in a whole sentence. */
export const thisIs = (t: Thing) => (t.at ? `यह ${t.name} ${t.at[0]} के ${t.at[1]} है।` : `यह ${describe(t)} है।`);
const english = (t: Thing) => (t.at ? `the ${NAMES[t.name][1]} ${t.at[1] === "ऊपर" ? "on" : "under"} the ${ANCHOR_EN[t.at[0]]}` : t.colour ? `the ${COLOUR_EN[t.colour]} ${NAMES[t.name][1]}` : `the ${NAMES[t.name][1]}`);

function round(things: Thing[], target: Thing, rand: () => number): Round {
  const mixed = shuffle(things, rand);
  return { clue: `${describe(target)} ढूँढो।`, en: `Find ${english(target)}.`, answer: mixed.indexOf(target), things: mixed };
}

const same = (a: Thing, b: Thing) => describe(a) === describe(b);

export function deal(level: number, rand: () => number = Math.random): Round[] {
  const pick = <T,>(list: T[]) => list[Math.floor(rand() * list.length)];
  if (level === 0)
    return shuffle(Object.keys(NAMES).filter((n) => n !== "पत्थर"), rand).slice(0, ROUNDS).map((name) => {
      const target = { name, pic: NAMES[name][0] };
      const others = shuffle(Object.keys(NAMES).filter((n) => n !== name && n !== "पत्थर"), rand).slice(0, 7).map((n) => ({ name: n, pic: NAMES[n][0] }));
      return round([target, ...others], target, rand);
    });
  if (level === 1) {
    const all: Thing[] = DRAWN.flatMap(([name, colours]) => colours.map((colour) => ({ name, colour })));
    // targets have a second colour, so the noun alone is never enough
    return shuffle(all.filter((t) => t.name !== "गेंद"), rand).slice(0, ROUNDS).map((target) => {
      const sameName = shuffle(all.filter((t) => t.name === target.name && !same(t, target)), rand).slice(0, 2);
      const sameColour = shuffle(all.filter((t) => t.colour === target.colour && t.name !== target.name), rand).slice(0, 2);
      const taken = [target, ...sameName, ...sameColour];
      const rest = shuffle(all.filter((t) => !taken.some((x) => same(x, t))), rand).slice(0, 8 - taken.length);
      return round([...taken, ...rest], target, rand);
    });
  }
  const spots = (["पेड़", "मेज़", "कुर्सी"] as Anchor[]).flatMap((a) => (["ऊपर", "नीचे"] as Where[]).map((w): [Anchor, Where] => [a, w]));
  const names = ["गेंद", "आम", "किताब", "सेब", "फूल", "ताला"];
  return shuffle(spots, rand).slice(0, ROUNDS).map((spot) => {
    const name = pick(names), others = shuffle(spots.filter((s) => s !== spot), rand);
    const target: Thing = { name, pic: NAMES[name][0], at: spot };
    // the same thing sits in two other places too, so the place has to be understood
    const decoys = others.map((at, i): Thing => { const n = i < 2 ? name : pick(names.filter((x) => x !== name)); return { name: n, pic: NAMES[n][0], at }; });
    return round([target, ...decoys], target, rand);
  });
}
