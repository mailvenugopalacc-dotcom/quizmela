// Hindi Treasure Hunt: what is hidden and what the clue says. The screens are components/hindi/Seek.tsx.
import { tr } from "../lang";
import { shuffle } from "./lesson";

// every word of the hunt, in the page's language
const HINDI = { red: "लाल", blue: "नीला", yellow: "पीला", green: "हरा", tree: "पेड़", table: "मेज़", chair: "कुर्सी", on: "ऊपर", under: "नीचे",
  mango: "आम", banana: "केला", apple: "सेब", cat: "बिल्ली", book: "किताब", ball: "गेंद", flower: "फूल", umbrella: "छाता", kite: "पतंग", fish: "मछली", lock: "ताला", stone: "पत्थर" };
const KANNADA: typeof HINDI = { red: "ಕೆಂಪು", blue: "ನೀಲಿ", yellow: "ಹಳದಿ", green: "ಹಸಿರು", tree: "ಮರ", table: "ಮೇಜು", chair: "ಕುರ್ಚಿ", on: "ಮೇಲೆ", under: "ಕೆಳಗೆ",
  mango: "ಮಾವು", banana: "ಬಾಳೆಹಣ್ಣು", apple: "ಸೇಬು", cat: "ಬೆಕ್ಕು", book: "ಪುಸ್ತಕ", ball: "ಚೆಂಡು", flower: "ಹೂವು", umbrella: "ಕೊಡೆ", kite: "ಗಾಳಿಪಟ", fish: "ಮೀನು", lock: "ಬೀಗ", stone: "ಕಲ್ಲು" };
const TELUGU: typeof HINDI = { red: "ఎర్ర", blue: "నీలం", yellow: "పసుపు", green: "పచ్చ", tree: "చెట్టు", table: "బల్ల", chair: "కుర్చీ", on: "పైన", under: "కింద",
  mango: "మామిడి", banana: "అరటిపండు", apple: "ఆపిల్", cat: "పిల్లి", book: "పుస్తకం", ball: "బంతి", flower: "పువ్వు", umbrella: "గొడుగు", kite: "గాలిపటం", fish: "చేప", lock: "తాళం", stone: "రాయి" };
const TAMIL: typeof HINDI = { red: "சிவப்பு", blue: "நீல", yellow: "மஞ்சள்", green: "பச்சை", tree: "மரம்", table: "மேசை", chair: "நாற்காலி", on: "மேலே", under: "கீழே",
  mango: "மாம்பழம்", banana: "வாழைப்பழம்", apple: "ஆப்பிள்", cat: "பூனை", book: "புத்தகம்", ball: "பந்து", flower: "பூ", umbrella: "குடை", kite: "பட்டம்", fish: "மீன்", lock: "பூட்டு", stone: "கல்" };
const MALAYALAM: typeof HINDI = { red: "ചുവന്ന", blue: "നീല", yellow: "മഞ്ഞ", green: "പച്ച", tree: "മരം", table: "മേശ", chair: "കസേര", on: "മുകളിൽ", under: "താഴെ",
  mango: "മാമ്പഴം", banana: "പഴം", apple: "ആപ്പിൾ", cat: "പൂച്ച", book: "പുസ്തകം", ball: "പന്ത്", flower: "പൂവ്", umbrella: "കുട", kite: "പട്ടം", fish: "മീൻ", lock: "പൂട്ട്", stone: "കല്ല്" };
export const W = tr(HINDI, KANNADA, TELUGU, TAMIL, MALAYALAM);

export const COLOURS: Record<string, string> = { [W.red]: "#d62828", [W.blue]: "#1d4ed8", [W.yellow]: "#ffd60a", [W.green]: "#15803d" };
export type Colour = string;
export type Anchor = string;
export type Where = string;
/** `name` is the word; `colour` and `at` are there only on the levels that ask about them. */
export type Thing = { name: string; pic?: string; colour?: Colour; at?: [Anchor, Where] };
export type Round = { clue: string; en: string; answer: number; things: Thing[] };

export const NAMES: Record<string, [pic: string, en: string]> = {
  [W.mango]: ["🥭", "mango"], [W.banana]: ["🍌", "banana"], [W.apple]: ["🍎", "apple"], [W.cat]: ["🐱", "cat"], [W.book]: ["📕", "book"],
  [W.ball]: ["⚽", "ball"], [W.flower]: ["🌸", "flower"], [W.umbrella]: ["☂️", "umbrella"], [W.kite]: ["🪁", "kite"], [W.fish]: ["🐟", "fish"],
  [W.lock]: ["🔒", "lock"], [W.stone]: ["🪨", "stone"],
};
const COLOUR_EN: Record<Colour, string> = { [W.red]: "red", [W.blue]: "blue", [W.yellow]: "yellow", [W.green]: "green" };
const ANCHOR_EN: Record<Anchor, string> = { [W.tree]: "tree", [W.table]: "table", [W.chair]: "chair" };
/** Drawn in any colour. गेंद is only ever लाल, which does not change with gender; the rest take masculine नीला, पीला, हरा. */
const DRAWN: [string, Colour[]][] = [[W.ball, [W.red]], [W.flower, [W.red, W.blue, W.yellow]], [W.umbrella, [W.red, W.blue, W.yellow, W.green]], [W.lock, [W.red, W.blue, W.yellow, W.green]], [W.stone, [W.red, W.blue, W.yellow, W.green]]];

export const LEVELS = [
  { label: tr("नाम", "ಹೆಸರು", "పేర్లు", "பெயர்கள்", "പേരുകൾ"), en: "Names", skill: "shabd-naam" },
  { label: tr("रंग", "ಬಣ್ಣ", "రంగులు", "நிறங்கள்", "നിറങ്ങൾ"), en: "Colours", skill: "rang" },
  { label: tr("जगह", "ಜಾಗ", "చోటు", "இடம்", "സ്ഥലം"), en: "Places", skill: "sthan" },
];
export const ROUNDS = 5;

// Kannada changes the end of a word: "of the tree", and the thing that is being looked for
const KN_OF: Record<string, string> = { "ಮರ": "ಮರದ", "ಮೇಜು": "ಮೇಜಿನ", "ಕುರ್ಚಿ": "ಕುರ್ಚಿಯ" };
const KN_FIND: Record<string, string> = { "ಮಾವು": "ಮಾವನ್ನು", "ಬಾಳೆಹಣ್ಣು": "ಬಾಳೆಹಣ್ಣನ್ನು", "ಸೇಬು": "ಸೇಬನ್ನು", "ಬೆಕ್ಕು": "ಬೆಕ್ಕನ್ನು", "ಪುಸ್ತಕ": "ಪುಸ್ತಕವನ್ನು", "ಚೆಂಡು": "ಚೆಂಡನ್ನು", "ಹೂವು": "ಹೂವನ್ನು", "ಕೊಡೆ": "ಕೊಡೆಯನ್ನು", "ಗಾಳಿಪಟ": "ಗಾಳಿಪಟವನ್ನು", "ಮೀನು": "ಮೀನನ್ನು", "ಬೀಗ": "ಬೀಗವನ್ನು", "ಕಲ್ಲು": "ಕಲ್ಲನ್ನು" };
const TE_FIND: Record<string, string> = { "మామిడి": "మామిడిని", "అరటిపండు": "అరటిపండును", "ఆపిల్": "ఆపిల్‌ను", "పిల్లి": "పిల్లిని", "పుస్తకం": "పుస్తకాన్ని", "బంతి": "బంతిని", "పువ్వు": "పువ్వును", "గొడుగు": "గొడుగును", "గాలిపటం": "గాలిపటాన్ని", "చేప": "చేపను", "తాళం": "తాళాన్ని", "రాయి": "రాయిని" };
const TA_OF: Record<string, string> = { "மரம்": "மரத்தின்", "மேசை": "மேசையின்", "நாற்காலி": "நாற்காலியின்" };
const TA_FIND: Record<string, string> = { "மாம்பழம்": "மாம்பழத்தை", "வாழைப்பழம்": "வாழைப்பழத்தை", "ஆப்பிள்": "ஆப்பிளை", "பூனை": "பூனையை", "புத்தகம்": "புத்தகத்தை", "பந்து": "பந்தை", "பூ": "பூவை", "குடை": "குடையை", "பட்டம்": "பட்டத்தை", "மீன்": "மீனை", "பூட்டு": "பூட்டை", "கல்": "கல்லை" };
const ML_OF: Record<string, string> = { "മരം": "മരത്തിൻ്റെ", "മേശ": "മേശയുടെ", "കസേര": "കസേരയുടെ" };
// Malayalam changes the end of the word only for a living thing that is looked for
const ML_FIND: Record<string, string> = { "മാമ്പഴം": "മാമ്പഴം", "പഴം": "പഴം", "ആപ്പിൾ": "ആപ്പിൾ", "പൂച്ച": "പൂച്ചയെ", "പുസ്തകം": "പുസ്തകം", "പന്ത്": "പന്ത്", "പൂവ്": "പൂവ്", "കുട": "കുട", "പട്ടം": "പട്ടം", "മീൻ": "മീനിനെ", "പൂട്ട്": "പൂട്ട്", "കല്ല്": "കല്ല്" };
const where = (t: Thing) => tr(`${t.at![0]} के ${t.at![1]}`, `${KN_OF[t.at![0]]} ${t.at![1]}`, `${t.at![0]} ${t.at![1]}`, `${TA_OF[t.at![0]]} ${t.at![1]}`, `${ML_OF[t.at![0]]} ${t.at![1]}`);

export const describe = (t: Thing) => (t.at ? `${where(t)} ${tr("", "ಇರುವ ", "ఉన్న ", "இருக்கும் ", "ഉള്ള ")}${t.name}` : t.colour ? `${t.colour} ${t.name}` : t.name);
/** Said after a wrong pick: what the child touched, in a whole sentence. */
export const thisIs = (t: Thing) => tr(t.at ? `यह ${t.name} ${where(t)} है।` : `यह ${describe(t)} है।`, `ಇದು ${describe(t)}.`, `ఇది ${describe(t)}.`, `இது ${describe(t)}.`, `ഇത് ${describe(t)}.`);
export const thisIsInEnglish = (t: Thing) => `This is ${english(t)}.`;
const seek = (t: Thing) => tr(`${describe(t)} ढूँढो।`, `${describe(t).slice(0, -t.name.length)}${KN_FIND[t.name]} ಹುಡುಕು.`, `${describe(t).slice(0, -t.name.length)}${TE_FIND[t.name]} వెతుకు.`, `${describe(t).slice(0, -t.name.length)}${TA_FIND[t.name]} தேடு.`, `${describe(t).slice(0, -t.name.length)}${ML_FIND[t.name]} കണ്ടുപിടിക്കൂ.`);
const english = (t: Thing) => (t.at ? `the ${NAMES[t.name][1]} ${t.at[1] === W.on ? "on" : "under"} the ${ANCHOR_EN[t.at[0]]}` : t.colour ? `the ${COLOUR_EN[t.colour]} ${NAMES[t.name][1]}` : `the ${NAMES[t.name][1]}`);

function round(things: Thing[], target: Thing, rand: () => number): Round {
  const mixed = shuffle(things, rand);
  return { clue: seek(target), en: `Find ${english(target)}.`, answer: mixed.indexOf(target), things: mixed };
}

const same = (a: Thing, b: Thing) => describe(a) === describe(b);

export function deal(level: number, rand: () => number = Math.random): Round[] {
  const pick = <T,>(list: T[]) => list[Math.floor(rand() * list.length)];
  if (level === 0)
    return shuffle(Object.keys(NAMES).filter((n) => n !== W.stone), rand).slice(0, ROUNDS).map((name) => {
      const target = { name, pic: NAMES[name][0] };
      const others = shuffle(Object.keys(NAMES).filter((n) => n !== name && n !== W.stone), rand).slice(0, 7).map((n) => ({ name: n, pic: NAMES[n][0] }));
      return round([target, ...others], target, rand);
    });
  if (level === 1) {
    const all: Thing[] = DRAWN.flatMap(([name, colours]) => colours.map((colour) => ({ name, colour })));
    // targets have a second colour, so the noun alone is never enough
    return shuffle(all.filter((t) => t.name !== W.ball), rand).slice(0, ROUNDS).map((target) => {
      const sameName = shuffle(all.filter((t) => t.name === target.name && !same(t, target)), rand).slice(0, 2);
      const sameColour = shuffle(all.filter((t) => t.colour === target.colour && t.name !== target.name), rand).slice(0, 2);
      const taken = [target, ...sameName, ...sameColour];
      const rest = shuffle(all.filter((t) => !taken.some((x) => same(x, t))), rand).slice(0, 8 - taken.length);
      return round([...taken, ...rest], target, rand);
    });
  }
  const spots = [W.tree, W.table, W.chair].flatMap((a) => [W.on, W.under].map((w): [Anchor, Where] => [a, w]));
  const names = [W.ball, W.mango, W.book, W.apple, W.flower, W.lock];
  return shuffle(spots, rand).slice(0, ROUNDS).map((spot) => {
    const name = pick(names), others = shuffle(spots.filter((s) => s !== spot), rand);
    const target: Thing = { name, pic: NAMES[name][0], at: spot };
    // the same thing sits in two other places too, so the place has to be understood
    const decoys = others.map((at, i): Thing => { const n = i < 2 ? name : pick(names.filter((x) => x !== name)); return { name: n, pic: NAMES[n][0], at }; });
    return round([target, ...decoys], target, rand);
  });
}
