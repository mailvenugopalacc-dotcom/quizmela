// The adventure map in Kannada: the same activity ids and engines as lib/hindi/grammar, with content written for Kannada.
// A Kannada speaker has not yet reviewed it.
import type { Clue, Match, Order, Punct, Spell } from "../hindi/adventure";
import type { Activity, Command, Matra, Repair, Sort, Transform } from "../hindi/grammar";

export const KN_TOPICS: { id: string; world: string; hi: string; en: string }[] = [
  { id: "akshar", world: "ಅಕ್ಷರ ನಗರ", hi: "ಅಕ್ಷರ", en: "Letters and spelling" },
  { id: "matra", world: "ಅಕ್ಷರ ನಗರ", hi: "ಕಾಗುಣಿತ", en: "Vowel signs" },
  { id: "bazaar", world: "ಮಾತಿನ ಪೇಟೆ", hi: "ಮಾತುಕತೆ", en: "Role-play" },
  { id: "friends", world: "ಮಾತಿನ ಪೇಟೆ", hi: "ನನ್ನ ಗೆಳೆಯರು", en: "Pet and parrot" },
  { id: "picture", world: "ಮಾತಿನ ಪೇಟೆ", hi: "ಚಿತ್ರ ವರ್ಣನೆ", en: "Describe your picture" },
  { id: "sthan", world: "ಮಾತಿನ ಪೇಟೆ", hi: "ಜಾಗ ಮತ್ತು ಅಪ್ಪಣೆ", en: "Places and instructions" },
  { id: "words", world: "ಪದಗಳ ಕಾಡು", hi: "ಪದ ಭಂಡಾರ", en: "Word power" },
  { id: "ling", world: "ವ್ಯಾಕರಣ ಅರಮನೆ", hi: "ಲಿಂಗ", en: "Gender" },
  { id: "vachan", world: "ವ್ಯಾಕರಣ ಅರಮನೆ", hi: "ವಚನ", en: "One and many" },
  { id: "shabd", world: "ವ್ಯಾಕರಣ ಅರಮನೆ", hi: "ನಾಮಪದ, ಕ್ರಿಯಾಪದ, ವಿಶೇಷಣ", en: "Kinds of words" },
  { id: "kaal", world: "ವ್ಯಾಕರಣ ಅರಮನೆ", hi: "ಕಾಲ", en: "Time (tense)" },
  { id: "rules", world: "ವ್ಯಾಕರಣ ಅರಮನೆ", hi: "ವಾಕ್ಯ ಮತ್ತು ಪದದ ನಿಯಮ", en: "Sentence and word rules" },
  { id: "reading", world: "ಕಥೆಯ ದ್ವೀಪ", hi: "ಓದು ಮತ್ತು ಬರೆ", en: "Reading and writing" },
  { id: "poetry", world: "ಸಾಹಿತ್ಯ ಲೋಕ", hi: "ಅಲಂಕಾರ", en: "Poetry" },
];

export const KN_THINGS: Record<string, string> = { "ಚೆಂಡು": "⚽", "ಪುಸ್ತಕ": "📕", "ಸೇಬು": "🍎", "ಬೆಕ್ಕು": "🐱" };
export const KN_PLACES: { id: string; label: string }[] = [
  { id: "table-top", label: "ಮೇಜಿನ ಮೇಲೆ" }, { id: "chair-top", label: "ಕುರ್ಚಿಯ ಮೇಲೆ" }, { id: "bed-top", label: "ಮಂಚದ ಮೇಲೆ" },
  { id: "table-under", label: "ಮೇಜಿನ ಕೆಳಗೆ" }, { id: "chair-under", label: "ಕುರ್ಚಿಯ ಕೆಳಗೆ" }, { id: "bed-under", label: "ಮಂಚದ ಕೆಳಗೆ" },
  { id: "box-in", label: "ಡಬ್ಬಿಯ ಒಳಗೆ" }, { id: "box-beside", label: "ಡಬ್ಬಿಯ ಪಕ್ಕ" },
];
export const KN_ACTS: [id: string, pic: string, word: string][] = [["milk", "🥛", "ಹಾಲು"], ["food", "🫓", "ರೊಟ್ಟಿ"], ["ball", "⚽", "ಚೆಂಡು"], ["bath", "🛁", "ಸ್ನಾನ"], ["sleep", "🛏️", "ನಿದ್ದೆ"], ["sit", "🪑", "ಕೂರು"], ["jump", "⬆️", "ನೆಗೆ"], ["dance", "🎵", "ಕುಣಿ"]];

export const KN_EXPLAIN: Record<string, [easy: string, more: string]> = {
  akshar: ["Letters are the building blocks. Join them and you get words.", "Kannada has vowels (ಸ್ವರ) that stand alone and consonants (ವ್ಯಂಜನ) that carry a vowel. A second consonant written small underneath is an ಒತ್ತಕ್ಷರ."],
  matra: ["A little mark changes a letter's sound: ಕ becomes ಕಾ.", "The ಕಾಗುಣಿತ signs are the short forms of the vowels, written above, beside or below the consonant."],
  bazaar: ["Ask nicely, listen well and count.", "ನೀವು is polite and ನೀನು is friendly. ನನಗೆ … ಬೇಕು means I want, and …ಕೊಡಿ is a polite request."],
  friends: ["Say it in Kannada and your friend listens.", "Commands change with politeness: ಕೂರು to a friend, ಕೂರಿ or ಕುಳಿತುಕೊಳ್ಳಿ to an elder."],
  picture: ["Say who is where.", "The order is: who, then the place with its ending (ಮರದ), then ಮೇಲೆ, ಕೆಳಗೆ or ಒಳಗೆ, then ಇದೆ."],
  sthan: ["ಮೇಲೆ is up, ಕೆಳಗೆ is down, ಒಳಗೆ is in.", "Place words follow the noun with its ending: ಮೇಜಿನ ಕೆಳಗೆ. The verb at the end gives the instruction."],
  words: ["Some words are friends and some are opposites.", "ವಿರುದ್ಧ words are opposites, ಸಮಾನಾರ್ಥಕ words share a meaning, and a ನುಡಿಗಟ್ಟು means something beyond its words."],
  ling: ["ಹುಡುಗ is a he word. ಹುಡುಗಿ is a she word.", "Kannada has ಪುಲ್ಲಿಂಗ (men), ಸ್ತ್ರೀಲಿಂಗ (women) and ನಪುಂಸಕಲಿಂಗ (animals and things). The verb ending changes to match."],
  vachan: ["One ಮರ, two ಮರಗಳು.", "ಏಕವಚನ is one and ಬಹುವಚನ is many. Things usually add ಗಳು and people often add ರು."],
  shabd: ["Names, doing words and describing words.", "ನಾಮಪದ names something, ಕ್ರಿಯಾಪದ is an action and ವಿಶೇಷಣ tells what a noun is like."],
  kaal: ["Before, now and later.", "The verb shows the time: ಹೋದನು (past), ಹೋಗುತ್ತಾನೆ (present), ಹೋಗುವನು (future)."],
  rules: ["Little pieces make a sentence say the right thing.", "ವಿಭಕ್ತಿ endings show who did what, ಉಪಸರ್ಗ go in front of a word, ಪ್ರತ್ಯಯ behind it, and ಸಂಧಿ melts two sounds together."],
  reading: ["Read, then look back to find the answer.", "Good readers point to the sentence that proves their answer instead of guessing."],
  poetry: ["Poems dress up words to make them pretty.", "ಅಲಂಕಾರ are ornaments: ಉಪಮಾ compares, ಅನುಪ್ರಾಸ repeats a sound and ಮಾನವೀಕರಣ treats a thing as a person."],
};

const t = (from: string, pic: string, to: string, parts: string, extra: string, why: string): Transform => ({ from, pic, to, parts: parts.split("|"), extra: extra.split("|"), why });
const m = (pic: string, en: string, slots: string): Matra => ({ pic, en, slots: slots.split("|").map((s) => s.split("+") as [string, string]) });
const r = (sentence: string, wrong: number, parts: string, extra: string, why: string): Repair => ({ words: sentence.split(" "), wrong, parts: parts.split("|"), extra: extra.split("|"), why });
const c = (say: string, thing: string, place: string, why: string): Command => ({ say, thing, place, why });
const basket = (baskets: string[], rows: [string, number, string][]): Sort => ({ baskets, items: rows.map(([text, b, why]) => ({ text, basket: b, why })) });
const order = (pic: string, ask: string, parts: string, extra: string, why: string, gap: "" | " " = "", say?: string): Order =>
  ({ pic, ask, parts: parts.split("|"), extra: extra ? extra.split("|") : [], why, gap, say });
const words = (pic: string, sentence: string, why: string) => order(pic, "ಪದಗಳನ್ನು ಸರಿಯಾದ ಕ್ರಮದಲ್ಲಿ ಇಡು.", sentence.replaceAll(" ", "|"), "", why, " ");
const hear = (pic: string, word: string, parts: string, extra: string) => order(pic, "ಕೇಳಿ ಬರೆ.", parts, extra, `${word}: ಸರಿಯಾಗಿ ಬರೆದೆ!`, "", word);
const match = (why: string, rows: string): Match => ({ why, pairs: rows.split(";").map((x) => x.split("=") as [string, string]) });
const punct = (sentence: string, why: string): Punct => {
  const found = sentence.split(" ").map((w) => w.match(/^(.*?)([.?!,]?)$/)!);
  return { words: found.map((x) => x[1]), marks: found.map((x) => x[2]), why };
};
const spell = (pic: string, en: string, letters: string, extra: string): Spell => ({ pic, en, letters: letters.split("|"), extra: extra.split("|") });
const story = (sentences: string, ask: string, options: string, answer: number, proof: number, why: string): Clue =>
  ({ sentences: sentences.split("|"), ask, options: options.split("|").map((o) => { const [pic, label] = o.split("="); return { pic, label }; }), answer, proof, why });

const SABZI: [string, string][] = [["🍅", "ಟೊಮೆಟೊ"], ["🥔", "ಆಲೂಗಡ್ಡೆ"], ["🥕", "ಕ್ಯಾರೆಟ್"], ["🧅", "ಈರುಳ್ಳಿ"], ["🍆", "ಬದನೆಕಾಯಿ"]];
const HOTEL: [string, string][] = [["⚪", "ಇಡ್ಲಿ"], ["🫓", "ದೋಸೆ"], ["🍩", "ವಡೆ"], ["☕", "ಕಾಫಿ"], ["🍨", "ಪಾಯಸ"]];
const TICKET: [string, string][] = [["🎫", "ಟಿಕೆಟ್"], ["🧳", "ಪೆಟ್ಟಿಗೆ"], ["📰", "ಪತ್ರಿಕೆ"], ["🍌", "ಬಾಳೆಹಣ್ಣು"]];

export const KN_ACTIVITIES: Activity[] = [
  { id: "matra-build", topic: "matra", engine: "matra", title: "ಕಾಗುಣಿತ ಕಾರ್ಖಾನೆ", goal: "Put the right vowel signs on the letters to make the word for the picture.", how: "Tap a letter, then tap a vowel sign.", hint: "Say the word slowly. Which vowel do you hear after each letter?",
    rounds: [m("🌸", "flower", "ಹ+ೂ|ವ+ು"), m("🐄", "cow", "ಹ+|ಸ+ು"), m("🦚", "peacock", "ನ+|ವ+ಿ|ಲ+ು"), m("🐟", "fish", "ಮ+ೀ|ನ+ು"), m("🦜", "parrot", "ಗ+ಿ|ಳ+ಿ"), m("🎎", "doll", "ಗ+ೊ|ಬ+ೆ"), m("⛵", "boat", "ದ+ೋ|ಣ+ಿ")] },

  { id: "ling-sort", topic: "ling", engine: "sort", title: "ಮೂರು ಬುಟ್ಟಿ", goal: "Sort the words: ಪುಲ್ಲಿಂಗ (men and boys), ಸ್ತ್ರೀಲಿಂಗ (women and girls) or ನಪುಂಸಕಲಿಂಗ (animals and things).", how: "Drag each word into a basket, or tap the word and then the basket.", hint: "Would you say ಬಂದನು, ಬಂದಳು or ಬಂತು?",
    rounds: [basket(["ಪುಲ್ಲಿಂಗ", "ಸ್ತ್ರೀಲಿಂಗ", "ನಪುಂಸಕಲಿಂಗ"], [["ಹುಡುಗ", 0, "ಹುಡುಗ ಬಂದನು"], ["ರಾಣಿ", 1, "ರಾಣಿ ಬಂದಳು"], ["ನಾಯಿ", 2, "ನಾಯಿ ಬಂತು"], ["ಅಪ್ಪ", 0, "ಅಪ್ಪ ಬಂದನು"], ["ಅಕ್ಕ", 1, "ಅಕ್ಕ ಬಂದಳು"], ["ಮರ", 2, "ಮರ ಬೆಳೆಯಿತು"], ["ತಮ್ಮ", 0, "ತಮ್ಮ ಬಂದನು"], ["ಅಜ್ಜಿ", 1, "ಅಜ್ಜಿ ಬಂದಳು"], ["ಪುಸ್ತಕ", 2, "ಪುಸ್ತಕ ಬಿತ್ತು"]])] },
  { id: "ling-change", topic: "ling", engine: "transform", title: "ಮಾಯಾ ಕೋಲು", goal: "Change each he word into its she word.", how: "Build the new word from the tiles.", hint: "Many she words end in ಿ, ಳು or ತಿ.",
    rounds: [t("ಹುಡುಗ", "👦", "ಹುಡುಗಿ", "ಹುಡು|ಗಿ", "ಗ|ಗೆ", "ಹುಡುಗ → ಹುಡುಗಿ"), t("ರಾಜ", "🤴", "ರಾಣಿ", "ರಾ|ಣಿ", "ಜಿ|ಜ", "ರಾಜ → ರಾಣಿ"), t("ಅಜ್ಜ", "👴", "ಅಜ್ಜಿ", "ಅ|ಜ್ಜಿ", "ಜ್ಜ|ಜ್ಜೆ", "ಅಜ್ಜ → ಅಜ್ಜಿ"), t("ಗೆಳೆಯ", "🧑", "ಗೆಳತಿ", "ಗೆಳ|ತಿ", "ತ|ಯಿ", "ಗೆಳೆಯ → ಗೆಳತಿ"), t("ಅರಸ", "👑", "ಅರಸಿ", "ಅರ|ಸಿ", "ಸ|ಸು", "ಅರಸ → ಅರಸಿ"), t("ತೋಟಗಾರ", "🧑‍🌾", "ತೋಟಗಾರ್ತಿ", "ತೋಟ|ಗಾರ್ತಿ", "ಗಾರಿ|ಗಾರ", "ತೋಟಗಾರ → ತೋಟಗಾರ್ತಿ")] },

  { id: "vachan-change", topic: "vachan", engine: "transform", title: "ಒಂದರಿಂದ ಹಲವು", goal: "One has become many. Make the word for many.", how: "Build the word for many from the tiles.", hint: "Listen to the end of the word when you say ಎರಡು before it.",
    rounds: [t("ಹುಡುಗ", "👦👦", "ಹುಡುಗರು", "ಹುಡು|ಗರು", "ಗಳು|ಗನು", "ಒಬ್ಬ ಹುಡುಗ, ಇಬ್ಬರು ಹುಡುಗರು"), t("ಪುಸ್ತಕ", "📕📕", "ಪುಸ್ತಕಗಳು", "ಪುಸ್ತಕ|ಗಳು", "ರು|ದ", "ಒಂದು ಪುಸ್ತಕ, ಎರಡು ಪುಸ್ತಕಗಳು"), t("ಹುಡುಗಿ", "👧👧", "ಹುಡುಗಿಯರು", "ಹುಡುಗಿ|ಯರು", "ಗಳು|ಯಳು", "ಇಬ್ಬರು ಹುಡುಗಿಯರು"), t("ಮನೆ", "🏠🏠", "ಮನೆಗಳು", "ಮನೆ|ಗಳು", "ಯರು|ಯ", "ಎರಡು ಮನೆಗಳು"), t("ಮಗು", "👶👶", "ಮಕ್ಕಳು", "ಮ|ಕ್ಕಳು", "ಗುಗಳು|ಗುರು", "ಈ ಪದ ಪೂರ್ತಿ ಬದಲಾಗುತ್ತದೆ: ಮಗು → ಮಕ್ಕಳು"), t("ಕಣ್ಣು", "👀", "ಕಣ್ಣುಗಳು", "ಕಣ್ಣು|ಗಳು", "ರು|ಯರು", "ಎರಡು ಕಣ್ಣುಗಳು")] },

  { id: "shabd-sort", topic: "shabd", engine: "sort", title: "ಪದಗಳ ಮನೆ", goal: "Send each word home: a name (ನಾಮಪದ), an action (ಕ್ರಿಯಾಪದ) or a describing word (ವಿಶೇಷಣ).", how: "Drag each word into a house, or tap the word and then the house.", hint: "Can you do it? Then it is a ಕ್ರಿಯಾಪದ. Does it tell what something is like? Then it is a ವಿಶೇಷಣ.",
    rounds: [basket(["ನಾಮಪದ", "ಕ್ರಿಯಾಪದ", "ವಿಶೇಷಣ"], [["ಮಾವು", 0, "ಮಾವು ಒಂದು ಹಣ್ಣಿನ ಹೆಸರು"], ["ಓಡು", 1, "ಓಡು ಒಂದು ಕೆಲಸ"], ["ಕೆಂಪು", 2, "ಕೆಂಪು ಬಣ್ಣ ಹೇಳುತ್ತದೆ"], ["ಬೆಕ್ಕು", 0, "ಬೆಕ್ಕು ಒಂದು ಪ್ರಾಣಿಯ ಹೆಸರು"], ["ಓದು", 1, "ಓದು ಒಂದು ಕೆಲಸ"], ["ದೊಡ್ಡ", 2, "ದೊಡ್ಡ ಗಾತ್ರ ಹೇಳುತ್ತದೆ"], ["ಶಾಲೆ", 0, "ಶಾಲೆ ಒಂದು ಜಾಗದ ಹೆಸರು"], ["ನಗು", 1, "ನಗು ಒಂದು ಕೆಲಸ"], ["ಸಿಹಿ", 2, "ಸಿಹಿ ರುಚಿ ಹೇಳುತ್ತದೆ"]])] },

  { id: "kaal-sort", topic: "kaal", engine: "sort", title: "ಸಮಯದ ಬಂಡಿ", goal: "Load each sentence on the right coach: past, present or future.", how: "Drag each sentence into a coach, or tap the sentence and then the coach.", hint: "Look at the last word: ಹೋದನು is past, ಹೋಗುತ್ತಾನೆ is now, ಹೋಗುವನು is later.",
    rounds: [basket(["ಭೂತಕಾಲ", "ವರ್ತಮಾನಕಾಲ", "ಭವಿಷ್ಯತ್ಕಾಲ"], [["ಅವನು ಆಡಿದನು.", 0, "ಆಡಿದನು: ಕಳೆದ ಸಮಯ"], ["ಹಕ್ಕಿ ಹಾರುತ್ತದೆ.", 1, "ಹಾರುತ್ತದೆ: ಈಗ"], ["ನಾವು ಪೇಟೆಗೆ ಹೋಗುವೆವು.", 2, "ಹೋಗುವೆವು: ಬರುವ ಸಮಯ"], ["ನಾನು ಪತ್ರ ಬರೆದೆ.", 0, "ಬರೆದೆ: ಕೆಲಸ ಮುಗಿದಿದೆ"], ["ಮಕ್ಕಳು ಆಡುತ್ತಿದ್ದಾರೆ.", 1, "ಆಡುತ್ತಿದ್ದಾರೆ: ಈಗ ನಡೆಯುತ್ತಿದೆ"], ["ಅವಳು ಹಾಡುವಳು.", 2, "ಹಾಡುವಳು: ಬರುವ ಸಮಯ"]])] },

  { id: "ling-repair", topic: "ling", engine: "repair", title: "ವಾಕ್ಯ ರಿಪೇರಿ", goal: "One word in each sentence is broken. Find it and mend it.", how: "Tap the wrong word, then build the right one.", hint: "Who is the sentence about: a man, a woman, or an animal or thing?",
    rounds: [r("ಹುಡುಗಿ ಊಟ ಮಾಡುತ್ತಾನೆ.", 2, "ಮಾಡು|ತ್ತಾಳೆ", "ತ್ತದೆ|ತ್ತಾರೆ", "ಹುಡುಗಿ ಸ್ತ್ರೀಲಿಂಗ, ಆದ್ದರಿಂದ ಮಾಡುತ್ತಾಳೆ"), r("ನವಿಲು ಕುಣಿಯುತ್ತಾಳೆ.", 1, "ಕುಣಿಯು|ತ್ತದೆ", "ತ್ತಾನೆ|ತ್ತಾರೆ", "ನವಿಲು ನಪುಂಸಕಲಿಂಗ, ಆದ್ದರಿಂದ ಕುಣಿಯುತ್ತದೆ"), r("ಅಣ್ಣ ಹಾಡುತ್ತಾಳೆ.", 1, "ಹಾಡು|ತ್ತಾನೆ", "ತ್ತದೆ|ತ್ತಾರೆ", "ಅಣ್ಣ ಪುಲ್ಲಿಂಗ, ಆದ್ದರಿಂದ ಹಾಡುತ್ತಾನೆ"), r("ಹಸು ಹುಲ್ಲು ತಿನ್ನುತ್ತಾನೆ.", 2, "ತಿನ್ನು|ತ್ತದೆ", "ತ್ತಾಳೆ|ತ್ತಾರೆ", "ಹಸು ಎಂದಾಗ ತಿನ್ನುತ್ತದೆ"), r("ಅಜ್ಜಿ ಕಥೆ ಹೇಳುತ್ತಾನೆ.", 2, "ಹೇಳು|ತ್ತಾರೆ", "ತ್ತದೆ|ತ್ತೇನೆ", "ಹಿರಿಯರಿಗೆ ಹೇಳುತ್ತಾರೆ")] },
  { id: "vachan-repair", topic: "vachan", engine: "repair", title: "ಎಣಿಕೆಯ ಗೊಂದಲ", goal: "One word does not match how many there are. Mend it.", how: "Tap the wrong word, then build the right one.", hint: "Is it one or more than one?",
    rounds: [r("ಮೇಜಿನ ಮೇಲೆ ಎರಡು ಪುಸ್ತಕ ಇವೆ.", 3, "ಪುಸ್ತಕ|ಗಳು", "ರು|ದ", "ಇವೆ ಎಂದಾಗ ಪುಸ್ತಕಗಳು"), r("ಇಬ್ಬರು ಹುಡುಗ ಆಡುತ್ತಿದ್ದಾರೆ.", 1, "ಹುಡು|ಗರು", "ಗನು|ಗಳು", "ಇಬ್ಬರು, ಆದ್ದರಿಂದ ಹುಡುಗರು"), r("ಮಕ್ಕಳು ಮೈದಾನದಲ್ಲಿ ಆಡುತ್ತಾನೆ.", 2, "ಆಡು|ತ್ತಾರೆ", "ತ್ತಾಳೆ|ತ್ತದೆ", "ಮಕ್ಕಳು ಹಲವರು, ಆದ್ದರಿಂದ ಆಡುತ್ತಾರೆ"), r("ಮೂರು ಹಕ್ಕಿ ಹಾರುತ್ತಿವೆ.", 1, "ಹಕ್ಕಿ|ಗಳು", "ಯರು|ರು", "ಮೂರು, ಆದ್ದರಿಂದ ಹಕ್ಕಿಗಳು")] },

  { id: "sthan-room", topic: "sthan", engine: "room", title: "ಕೋಣೆ ಸಿಂಗರಿಸು", goal: "Ajji is tidying the room. Do what she says.", how: "Drag a thing to its place, or tap the thing and then the place.", hint: "ಮೇಲೆ is on top, ಕೆಳಗೆ is under, ಒಳಗೆ is inside, ಪಕ್ಕ is beside.",
    rounds: [c("ಚೆಂಡು ಮೇಜಿನ ಕೆಳಗೆ ಇಡು.", "ಚೆಂಡು", "table-under", "ಕೆಳಗೆ: under"), c("ಪುಸ್ತಕ ಕುರ್ಚಿಯ ಮೇಲೆ ಇಡು.", "ಪುಸ್ತಕ", "chair-top", "ಮೇಲೆ: on top"), c("ಸೇಬು ಡಬ್ಬಿಯ ಒಳಗೆ ಇಡು.", "ಸೇಬು", "box-in", "ಒಳಗೆ: inside"), c("ಬೆಕ್ಕು ಮಂಚದ ಮೇಲೆ ಕೂರಿಸು.", "ಬೆಕ್ಕು", "bed-top", "ಕೂರಿಸು: make it sit"), c("ಚೆಂಡು ಡಬ್ಬಿಯ ಪಕ್ಕ ಇಡು.", "ಚೆಂಡು", "box-beside", "ಪಕ್ಕ: beside"), c("ಪುಸ್ತಕ ಮಂಚದ ಕೆಳಗೆ ಇಡು.", "ಪುಸ್ತಕ", "bed-under", "ಕೆಳಗೆ: under")] },

  { id: "pet", topic: "friends", engine: "pet", title: "ನನ್ನ ನಾಯಿಮರಿ", goal: "Look after your puppy. It does what you ask in Kannada.", how: "Listen, then tap or drag the right thing to the puppy.", hint: "ಹಾಲು is milk, ಸ್ನಾನ is bath, ನಿದ್ದೆ is sleep, ಕೂರು is sit.",
    rounds: [
      { say: "ನಾಯಿಮರಿಗೆ ಹಾಲು ಕುಡಿಸು.", act: "milk", why: "ಕುಡಿಸು: give a drink" },
      { say: "ಮರಿ, ಕೂರು!", act: "sit", why: "ಕೂರು: sit" },
      { say: "ಚೆಂಡಿನಿಂದ ಆಟ ಆಡು.", act: "ball", why: "ಆಟ ಆಡು: play" },
      { say: "ಮರಿ ಕೆಸರಿನಲ್ಲಿ ಬಿತ್ತು. ಈಗ ಏನು ಮಾಡುತ್ತೀಯ?", act: "bath", why: "ಕೊಳಕಾದ ಮರಿಗೆ ಸ್ನಾನ" },
      { say: "ಮರಿಗೆ ಹಸಿವಾಗಿದೆ.", act: "food", why: "ಹಸಿವು: hunger" },
      { say: "ಮರಿಗೆ ತುಂಬಾ ಸುಸ್ತಾಗಿದೆ.", act: "sleep", why: "ಸುಸ್ತಾದ ಮರಿ ನಿದ್ದೆ ಮಾಡುತ್ತದೆ" },
    ] },
  { id: "parrot", topic: "friends", engine: "parrot", title: "ಮಾತನಾಡುವ ಗಿಳಿ", goal: "Teach the parrot Kannada words. It copies you in a funny voice.", how: "Hear the word, then say it to the parrot.", hint: "Press the speaker and listen once more.",
    rounds: [{ pic: "🙏", say: "ನಮಸ್ಕಾರ", en: "hello" }, { pic: "💧", say: "ನನಗೆ ನೀರು ಬೇಕು", en: "I want water" }, { pic: "😊", say: "ನೀವು ಹೇಗಿದ್ದೀರಿ", en: "how are you" }, { pic: "🌟", say: "ತುಂಬಾ ಚೆನ್ನಾಗಿದೆ", en: "very good" }] },
  { id: "spell", topic: "akshar", engine: "spell", title: "ಅಕ್ಷರ ಹಿಡಿ", goal: "Spell the word one letter at a time. Every right letter wins a star.", how: "Tap the letters in order.", hint: "Say the word slowly and listen for the first sound.",
    rounds: [spell("🏠", "house", "ಮ|ನೆ", "ನ|ವ"), spell("🥭", "mango", "ಮಾ|ವು", "ಮ|ಪು"), spell("🐟", "fish", "ಮೀ|ನು", "ಮಿ|ನೂ"), spell("🦚", "peacock", "ನ|ವಿ|ಲು", "ವೀ|ಲೂ"), spell("🐘", "elephant", "ಆ|ನೆ", "ಅ|ನ"), spell("🐄", "cow", "ಹ|ಸು", "ಸೂ|ಹಾ")] },
  { id: "kahani", topic: "reading", engine: "clue", title: "ಚಿಕ್ಕ ಕಥೆಗಳು", goal: "Read a short story, answer, and show where the story says so.", how: "First tap your answer. Then tap the line that proves it.", hint: "Find the line that talks about the thing in the question.",
    rounds: [
      story("ಇಂದು ರಿಯಾಳ ಹುಟ್ಟುಹಬ್ಬ.|ಅಮ್ಮ ಪಾಯಸ ಮಾಡಿದರು.|ಅಪ್ಪ ಒಂದು ಕೆಂಪು ಸೈಕಲ್ ತಂದರು.|ರಿಯಾ ಖುಷಿಯಿಂದ ಕುಣಿದಳು.", "ಅಪ್ಪ ಏನು ತಂದರು?", "🚲=ಸೈಕಲ್|🪁=ಗಾಳಿಪಟ|📕=ಪುಸ್ತಕ", 0, 2, "ಅಪ್ಪ ಕೆಂಪು ಸೈಕಲ್ ತಂದರು"),
      story("ಬೆಳಿಗ್ಗೆ ಜೋರು ಮಳೆ ಬಂತು.|ಬೀದಿಯಲ್ಲಿ ನೀರು ತುಂಬಿತು.|ಚೀಕು ಕಾಗದದ ದೋಣಿ ಮಾಡಿದ.|ದೋಣಿ ನೀರಿನ ಮೇಲೆ ತೇಲಿತು.", "ಚೀಕು ಏನು ಮಾಡಿದ?", "✈️=ವಿಮಾನ|⛵=ದೋಣಿ|🏠=ಮನೆ", 1, 2, "ಕಾಗದದ ದೋಣಿ"),
      story("ಅಜ್ಜ ತೋಟದಲ್ಲಿ ಮಾವಿನ ಸಸಿ ನೆಟ್ಟರು.|ಮೀನಾ ದಿನವೂ ಅದಕ್ಕೆ ನೀರು ಹಾಕುತ್ತಾಳೆ.|ಒಂದು ಆಡು ಎಲೆ ತಿನ್ನಲು ಬಂತು.|ಮೀನಾ ಸಸಿಯ ಸುತ್ತ ಬೇಲಿ ಹಾಕಿದಳು.", "ಎಲೆ ತಿನ್ನಲು ಯಾರು ಬಂದರು?", "🐄=ಹಸು|🐐=ಆಡು|🐒=ಮಂಗ", 1, 2, "ಆಡು ಎಲೆ ತಿನ್ನಲು ಬಂತು"),
      story("ಅಲಿಗೆ ರಾತ್ರಿ ಆಕಾಶ ನೋಡುವುದು ಇಷ್ಟ.|ಇಂದು ಆಕಾಶ ತಿಳಿಯಾಗಿತ್ತು.|ಅವನು ಏಳು ನಕ್ಷತ್ರ ಎಣಿಸಿದ.|ನಂತರ ಮೋಡ ಬಂದು ನಕ್ಷತ್ರಗಳು ಮರೆಯಾದವು.", "ನಕ್ಷತ್ರಗಳು ಏಕೆ ಮರೆಯಾದವು?", "☀️=ಬಿಸಿಲು|☁️=ಮೋಡ|🌳=ಮರ", 1, 3, "ಮೋಡ ನಕ್ಷತ್ರಗಳನ್ನು ಮುಚ್ಚಿತು"),
      story("ಶಾಲೆಯಲ್ಲಿ ಆಟದ ದಿನ.|ಸೋನು ಓಡುವಾಗ ಬಿದ್ದ.|ಗೀತಾ ನಿಂತು ಅವನನ್ನು ಎಬ್ಬಿಸಿದಳು.|ಎಲ್ಲರೂ ಗೀತಾಗೆ ಚಪ್ಪಾಳೆ ತಟ್ಟಿದರು.", "ಸೋನುಗೆ ಸಹಾಯ ಮಾಡಿದ್ದು ಯಾರು?", "👧=ಗೀತಾ|👦=ಸೋನು|👨‍🏫=ಶಿಕ್ಷಕ", 0, 2, "ಗೀತಾ ನಿಂತು ಎಬ್ಬಿಸಿದಳು"),
    ] },
  { id: "sabzi", topic: "bazaar", engine: "talk", title: "ತರಕಾರಿ ಅಂಗಡಿ", goal: "Help at the vegetable shop: give what is asked for, speak politely and pay.", how: "Listen to the person, then do what they say.", hint: "ಎರಡು is 2, ಮೂರು is 3, ನಾಲ್ಕು is 4.",
    rounds: [
      { kind: "say", who: "🧑‍🌾", say: "ನಮಸ್ಕಾರ! ನಿಮಗೆ ಏನು ಬೇಕು?", parts: ["ನನಗೆ", "ತರಕಾರಿ", "ಬೇಕು"], extra: ["ನೀರು"], why: "ನನಗೆ … ಬೇಕು: I want …" },
      { kind: "give", who: "👩", say: "ನನಗೆ ಎರಡು ಆಲೂಗಡ್ಡೆ ಮತ್ತು ಮೂರು ಟೊಮೆಟೊ ಕೊಡಿ.", shelf: SABZI, want: { "ಆಲೂಗಡ್ಡೆ": 2, "ಟೊಮೆಟೊ": 3 }, why: "ಎರಡು ಆಲೂಗಡ್ಡೆ, ಮೂರು ಟೊಮೆಟೊ" },
      { kind: "give", who: "👴", say: "ನಾಲ್ಕು ಕ್ಯಾರೆಟ್ ಮತ್ತು ಒಂದು ಬದನೆಕಾಯಿ ಕೊಡು, ಮಗು.", shelf: SABZI, want: { "ಕ್ಯಾರೆಟ್": 4, "ಬದನೆಕಾಯಿ": 1 }, why: "ನಾಲ್ಕು ಕ್ಯಾರೆಟ್, ಒಂದು ಬದನೆಕಾಯಿ" },
      { kind: "say", who: "👴", say: "ಎಷ್ಟು ರೂಪಾಯಿ ಆಯಿತು?", parts: ["ಹದಿನೇಳು", "ರೂಪಾಯಿ", "ಆಯಿತು"], extra: ["ಕಿಲೋ"], why: "ಹದಿನೇಳು is 17" },
      { kind: "pay", who: "👴", say: "ಹದಿನೇಳು ರೂಪಾಯಿ ತೆಗೆದುಕೊಳ್ಳಿ. ಎಣಿಸಿ ಕೊಡು.", amount: 17, why: "ಧನ್ಯವಾದ! 17 ರೂಪಾಯಿ" },
    ] },
  { id: "station", topic: "bazaar", engine: "talk", title: "ರೈಲು ನಿಲ್ದಾಣ", goal: "Buy a ticket and get on the right train.", how: "Listen to the person, then do what they say.", hint: "ಎಲ್ಲಿಗೆ asks where. ಯಾವಾಗ asks when.",
    rounds: [
      { kind: "say", who: "👨‍✈️", say: "ನೀವು ಎಲ್ಲಿಗೆ ಹೋಗಬೇಕು?", parts: ["ನಾನು", "ಮೈಸೂರಿಗೆ", "ಹೋಗಬೇಕು"], extra: ["ಊಟ"], why: "ಎಲ್ಲಿಗೆ ಎಂದರೆ ಉತ್ತರ ಒಂದು ಊರು" },
      { kind: "pay", who: "👨‍✈️", say: "ಟಿಕೆಟ್ ಇಪ್ಪತ್ತೈದು ರೂಪಾಯಿ.", amount: 25, why: "ಇಪ್ಪತ್ತೈದು is 25" },
      { kind: "give", who: "👨‍✈️", say: "ನಿಮ್ಮ ಟಿಕೆಟ್ ಮತ್ತು ಪತ್ರಿಕೆ ತೆಗೆದುಕೊಳ್ಳಿ.", shelf: TICKET, want: { "ಟಿಕೆಟ್": 1, "ಪತ್ರಿಕೆ": 1 }, why: "ಟಿಕೆಟ್ ಮತ್ತು ಪತ್ರಿಕೆ" },
      { kind: "say", who: "🧕", say: "ಸಹಾಯ ಮಾಡುತ್ತೀರಾ? ಪ್ಲಾಟ್‌ಫಾರ್ಮ್ ಎಲ್ಲಿದೆ?", parts: ["ಪ್ಲಾಟ್‌ಫಾರ್ಮ್", "ಸೇತುವೆಯ", "ಪಕ್ಕ", "ಇದೆ"], extra: ["ತಿನ್ನು"], why: "ಪಕ್ಕ: near" },
    ] },
  { id: "dhaba", topic: "bazaar", engine: "talk", title: "ತಿಂಡಿ ಹೋಟೆಲ್", goal: "You are the waiter. Take the orders and put a mistake right.", how: "Listen to the person, then do what they say.", hint: "Count the things in the order one by one.",
    rounds: [
      { kind: "say", who: "🧔", say: "ಅಣ್ಣ, ಏನೇನು ಸಿಗುತ್ತದೆ?", parts: ["ಇಡ್ಲಿ", "ಮತ್ತು", "ದೋಸೆ", "ಸಿಗುತ್ತವೆ"], extra: ["ಸಿಗುತ್ತಾನೆ"], why: "ಎರಡು ತಿಂಡಿ: ಸಿಗುತ್ತವೆ" },
      { kind: "give", who: "🧔", say: "ಮೂರು ಇಡ್ಲಿ ಮತ್ತು ಒಂದು ವಡೆ ಕೊಡಿ.", shelf: HOTEL, want: { "ಇಡ್ಲಿ": 3, "ವಡೆ": 1 }, why: "ಮೂರು ಇಡ್ಲಿ, ಒಂದು ವಡೆ" },
      { kind: "give", who: "👧", say: "ನನಗೆ ಕಾಫಿ ಬೇಡ, ಎರಡು ಪಾಯಸ ಬೇಕು.", shelf: HOTEL, want: { "ಪಾಯಸ": 2 }, why: "ಬೇಡ ಎಂದರೆ: ಕಾಫಿ ತರಬೇಡ" },
      { kind: "say", who: "👧", say: "ಅರೆ! ನಾನು ದೋಸೆ ಕೇಳಿರಲಿಲ್ಲ.", parts: ["ಕ್ಷಮಿಸಿ"], extra: ["ತಿನ್ನಿ", "ಹೋಗಿ"], why: "ಕ್ಷಮಿಸಿ: sorry" },
    ] },

  { id: "picture", topic: "picture", engine: "scene", title: "ನಿನ್ನ ಚಿತ್ರ ಮಾಡು", goal: "Make your own picture, then say in Kannada what you made.", how: "Drag or tap a friend into any place. Then build the sentence about your picture.", hint: "Start with who it is, then the place, then where, then ಇದೆ.",
    rounds: [0, 1, 2].map((n) => ({ back: ["🌳🏠", "⛰️🌊", "🏫🌻"][n], things: [["🐱", "ಬೆಕ್ಕು"], ["🐶", "ನಾಯಿ"], ["🐦", "ಹಕ್ಕಿ"]] as [string, string][],
      spots: ([[["🌳", "ಮರದ", "ಕೆಳಗೆ"], ["🏠", "ಮನೆಯ", "ಒಳಗೆ"], ["🚗", "ಗಾಡಿಯ", "ಮೇಲೆ"]], [["⛰️", "ಬೆಟ್ಟದ", "ಮೇಲೆ"], ["🚤", "ದೋಣಿಯ", "ಒಳಗೆ"], ["🪨", "ಕಲ್ಲಿನ", "ಹಿಂದೆ"]], [["🏫", "ಶಾಲೆಯ", "ಮುಂದೆ"], ["🌻", "ಹೂವಿನ", "ಪಕ್ಕ"], ["🪑", "ಕುರ್ಚಿಯ", "ಕೆಳಗೆ"]]] as [string, string, string][][])[n] })) },

  { id: "chor", topic: "reading", engine: "clue", title: "ಪತ್ತೇದಾರ: ಲಾಡು ತಿಂದದ್ದು ಯಾರು?", goal: "Read the story, find who did it, then point to the proof.", how: "First tap your answer. Then tap the line that proves it.", hint: "Read each line again. Which one is about only one of them?",
    rounds: [
      { sentences: ["ಅಡುಗೆಮನೆಯಿಂದ ಒಂದು ಲಾಡು ಕಾಣೆಯಾಗಿದೆ.", "ಮೋನು ಹೊರಗೆ ಆಡುತ್ತಿದ್ದ.", "ಅಜ್ಜಿ ಮಲಗಿದ್ದರು.", "ಬೆಕ್ಕಿನ ಮೀಸೆಯಲ್ಲಿ ಲಾಡಿನ ಪುಡಿ ಇತ್ತು."], ask: "ಲಾಡು ತಿಂದದ್ದು ಯಾರು?", options: [{ pic: "👦", label: "ಮೋನು" }, { pic: "👵", label: "ಅಜ್ಜಿ" }, { pic: "🐱", label: "ಬೆಕ್ಕು" }], answer: 2, proof: 3, why: "ಮೀಸೆಯಲ್ಲಿ ಪುಡಿ: ಇದೇ ಸಾಕ್ಷಿ" },
      { sentences: ["ತೋಟಕ್ಕೆ ಯಾರೋ ನೀರು ಹಾಕಿದ್ದಾರೆ.", "ರೀನಾ ಇಂದು ಶಾಲೆಯಲ್ಲಿದ್ದಳು.", "ಅಪ್ಪನ ಚಪ್ಪಲಿಗೆ ಕೆಸರು ಅಂಟಿದೆ.", "ತಮ್ಮ ಜ್ವರ ಬಂದು ಮಲಗಿದ್ದಾನೆ."], ask: "ಗಿಡಗಳಿಗೆ ನೀರು ಹಾಕಿದ್ದು ಯಾರು?", options: [{ pic: "👧", label: "ರೀನಾ" }, { pic: "👨", label: "ಅಪ್ಪ" }, { pic: "🧒", label: "ತಮ್ಮ" }], answer: 1, proof: 2, why: "ಒದ್ದೆ ಮಣ್ಣಿನಿಂದ ಚಪ್ಪಲಿಗೆ ಕೆಸರು" },
      { sentences: ["ಜಾತ್ರೆಯಲ್ಲಿ ಒಂದು ಕೆಂಪು ಬಲೂನ್ ಹಾರಿಹೋಯಿತು.", "ಅಮರನ ಕೈಯಲ್ಲಿ ಹಳದಿ ಬಲೂನ್ ಇದೆ.", "ನೇಹಾ ಅಳುತ್ತಿದ್ದಾಳೆ, ಅವಳ ಕೈಯಲ್ಲಿ ದಾರ ಮಾತ್ರ ಇದೆ.", "ರವಿ ಜಿಲೇಬಿ ತಿನ್ನುತ್ತಿದ್ದಾನೆ."], ask: "ಯಾರ ಬಲೂನ್ ಹಾರಿತು?", options: [{ pic: "👦", label: "ಅಮರ" }, { pic: "👧", label: "ನೇಹಾ" }, { pic: "🧒", label: "ರವಿ" }], answer: 1, proof: 2, why: "ಕೈಯಲ್ಲಿ ದಾರ ಮಾತ್ರ ಉಳಿದಿದೆ" },
    ] },
  { id: "story-order", topic: "reading", engine: "order", title: "ಕಥೆ ಜೋಡಿಸು", goal: "The story is mixed up. Put it back in order.", how: "Tap the lines in the order they happened.", hint: "What must happen first for the next thing to happen?",
    rounds: [
      order("🌱", "ಗಿಡ ಹೇಗೆ ಬೆಳೆಯಿತು?", "ಮಗು ಬೀಜ ಬಿತ್ತಿತು.|ನಂತರ ದಿನವೂ ನೀರು ಹಾಕಿತು.|ಒಂದು ದಿನ ಮೊಳಕೆ ಬಂತು.|ಕೊನೆಗೆ ಹೂವು ಅರಳಿತು.", "", "ಮೊದಲು, ನಂತರ, ಒಂದು ದಿನ, ಕೊನೆಗೆ: ಇವು ಕ್ರಮ ಹೇಳುತ್ತವೆ", " "),
      order("🐦‍⬛", "ಬಾಯಾರಿದ ಕಾಗೆ", "ಒಂದು ಕಾಗೆಗೆ ಬಾಯಾರಿಕೆಯಾಗಿತ್ತು.|ಅದು ಮಡಕೆಯಲ್ಲಿ ಸ್ವಲ್ಪ ನೀರು ನೋಡಿತು.|ಅದು ಮಡಕೆಗೆ ಕಲ್ಲು ಹಾಕಿತು.|ನೀರು ಮೇಲೆ ಬಂತು, ಅದು ಕುಡಿಯಿತು.", "", "ಉಪಾಯದಿಂದ ಕಷ್ಟ ಬಗೆಹರಿಯುತ್ತದೆ", " "),
    ] },
  { id: "patra", topic: "reading", engine: "order", title: "ಪತ್ರ ಬರೆ", goal: "Put together a letter asking for a day off school.", how: "Tap the parts of the letter from top to bottom.", hint: "A letter starts with who it is for and ends with who wrote it.",
    rounds: [order("✉️", "ರಜೆ ಪತ್ರ ಮಾಡು.", "ಗೆ, ಮುಖ್ಯ ಶಿಕ್ಷಕರು,|ವಿಷಯ: ಒಂದು ದಿನದ ರಜೆ.|ಮಾನ್ಯರೇ, ನನಗೆ ಜ್ವರ ಬಂದಿದೆ.|ದಯವಿಟ್ಟು ಇಂದು ರಜೆ ಕೊಡಿ.|ನಿಮ್ಮ ವಿಧೇಯ ವಿದ್ಯಾರ್ಥಿ, ರವಿ", "", "ಯಾರಿಗೆ, ವಿಷಯ, ಸಂಗತಿ, ವಿನಂತಿ, ಯಾರಿಂದ", " ")] },

  { id: "varnamala", topic: "akshar", engine: "order", title: "ಅಕ್ಷರ ರೈಲು", goal: "Hitch the letters to the train in the right order.", how: "Tap the letters in order.", hint: "Say the alphabet aloud from the start.",
    rounds: [order("🚂", "ಸ್ವರಗಳನ್ನು ಕ್ರಮವಾಗಿ ಇಡು.", "ಅ|ಆ|ಇ|ಈ|ಉ|ಊ", "", "ಅ ಆ ಇ ಈ ಉ ಊ"), order("🚃", "ಕ ವರ್ಗ ಜೋಡಿಸು.", "ಕ|ಖ|ಗ|ಘ|ಙ", "", "ಕ ಖ ಗ ಘ ಙ"), order("🚃", "ಚ ವರ್ಗ ಜೋಡಿಸು.", "ಚ|ಛ|ಜ|ಝ|ಞ", "", "ಚ ಛ ಜ ಝ ಞ"), order("🚋", "ಕ ಕಾಗುಣಿತ ಜೋಡಿಸು.", "ಕ|ಕಾ|ಕಿ|ಕೀ|ಕು|ಕೂ|ಕೆ|ಕೇ", "", "ಕ ಕಾ ಕಿ ಕೀ ಕು ಕೂ ಕೆ ಕೇ")] },
  { id: "swar-sort", topic: "akshar", engine: "sort", title: "ಸ್ವರವೋ ವ್ಯಂಜನವೋ", goal: "Sort the letters into vowels and consonants.", how: "Drag each letter into a basket, or tap both.", hint: "A ಸ್ವರ can be said on its own, for as long as you like.",
    rounds: [basket(["ಸ್ವರ", "ವ್ಯಂಜನ"], [["ಅ", 0, "ಅ ಸ್ವರ"], ["ಕ", 1, "ಕ ವ್ಯಂಜನ"], ["ಈ", 0, "ಈ ಸ್ವರ"], ["ಮ", 1, "ಮ ವ್ಯಂಜನ"], ["ಓ", 0, "ಓ ಸ್ವರ"], ["ಪ", 1, "ಪ ವ್ಯಂಜನ"], ["ಏ", 0, "ಏ ಸ್ವರ"], ["ಸ", 1, "ಸ ವ್ಯಂಜನ"]])] },
  { id: "sanyukt", topic: "akshar", engine: "transform", title: "ಒತ್ತಕ್ಷರ", goal: "Join letters to make words with joined letters.", how: "Build the word from the tiles.", hint: "ಕ್ and ಷ together make ಕ್ಷ.",
    rounds: [t("ಕ್ + ಷ + ಮೆ", "🙏", "ಕ್ಷಮೆ", "ಕ್ಷ|ಮೆ", "ಛ|ಮ", "ಕ್ + ಷ = ಕ್ಷ"), t("ಪ + ತ್ + ರ", "✉️", "ಪತ್ರ", "ಪ|ತ್ರ", "ತರ|ತ", "ತ್ + ರ = ತ್ರ"), t("ಜ್ + ಞಾ + ನ", "🧠", "ಜ್ಞಾನ", "ಜ್ಞಾ|ನ", "ಗಾ|ಣ", "ಜ್ + ಞ = ಜ್ಞ"), t("ಅ + ಮ್ + ಮ", "👩", "ಅಮ್ಮ", "ಅ|ಮ್ಮ", "ಮ|ಮ್ಮಿ", "ಮ್ + ಮ = ಮ್ಮ")] },
  { id: "shrutlekh", topic: "akshar", engine: "order", title: "ಕೇಳಿ ಬರೆ", goal: "Dictation: listen to the word and spell it.", how: "Press the speaker, then build the word.", hint: "Play it again and listen for each sound.",
    rounds: [hear("💧", "ನೀರು", "ನೀ|ರು", "ನಿ|ರೂ"), hear("🪟", "ಕಿಟಕಿ", "ಕಿ|ಟ|ಕಿ", "ಕೀ|ಠ"), hear("🌙", "ಚಂದ್ರ", "ಚಂ|ದ್ರ", "ಚ|ಧ್ರ"), hear("🏫", "ಶಾಲೆ", "ಶಾ|ಲೆ", "ಸಾ|ಲೇ")] },

  { id: "vilom", topic: "words", engine: "match", title: "ವಿರುದ್ಧ ಪದಗಳ ಸೇತುವೆ", goal: "Build the bridge: give each word its opposite.", how: "Drag a plank onto its word, or tap the plank and then the word.", hint: "Think of hot and cold.",
    rounds: [match("ವಿರುದ್ಧ ಅರ್ಥ", "ಹಗಲು=ರಾತ್ರಿ;ಬಿಸಿ=ತಂಪು;ಎತ್ತರ=ತಗ್ಗು;ಹೊಸ=ಹಳೆಯ"), match("ವಿರುದ್ಧ ಅರ್ಥ", "ಸತ್ಯ=ಸುಳ್ಳು;ಆಸೆ=ನಿರಾಸೆ;ಶ್ರೀಮಂತ=ಬಡವ;ಗೆಲುವು=ಸೋಲು;ಆಕಾಶ=ಪಾತಾಳ")] },
  { id: "paryay", topic: "words", engine: "match", title: "ಒಂದೇ ಅರ್ಥ, ಎರಡು ಪದ", goal: "Match words that mean the same.", how: "Drag each word onto its twin.", hint: "Which two could you swap in a sentence?",
    rounds: [match("ಸಮಾನಾರ್ಥಕ: ಒಂದೇ ಅರ್ಥ", "ನೀರು=ಜಲ;ಮನೆ=ಗೃಹ;ಸೂರ್ಯ=ರವಿ;ಭೂಮಿ=ಧರೆ;ಹೂವು=ಪುಷ್ಪ")] },
  { id: "samuh", topic: "words", engine: "match", title: "ಹಿಂಡು ಮತ್ತು ಗೊಂಚಲು", goal: "Find the group word for each set of things.", how: "Drag each group word onto what it holds.", hint: "Animals move in one kind of group, fruit hangs in another.",
    rounds: [match("ಗುಂಪಿನ ಪದಗಳು", "ಕುರಿಗಳ=ಹಿಂಡು;ದ್ರಾಕ್ಷಿಯ=ಗೊಂಚಲು;ಸೈನಿಕರ=ಪಡೆ;ಕಟ್ಟಿಗೆಯ=ಹೊರೆ;ಇರುವೆಗಳ=ಸಾಲು")] },
  { id: "tatsam", topic: "words", engine: "match", title: "ತತ್ಸಮ ಮತ್ತು ತದ್ಭವ", goal: "Match each Sanskrit word (ತತ್ಸಮ) to its Kannada form (ತದ್ಭವ).", how: "Drag the Kannada form onto the old word.", hint: "Say both. They often sound a little alike.",
    rounds: [match("ತತ್ಸಮದಿಂದ ತದ್ಭವ", "ಆಕಾಶ=ಆಗಸ;ಪಕ್ಷಿ=ಹಕ್ಕಿ;ಶ್ರೀ=ಸಿರಿ;ಯಜ್ಞ=ಜನ್ನ;ಕಾರ್ಯ=ಕಜ್ಜ")] },
  { id: "muhavare", topic: "words", engine: "match", title: "ನುಡಿಗಟ್ಟುಗಳ ಸೇತುವೆ", goal: "Match each idiom to what it really means.", how: "Drag each meaning onto its idiom.", hint: "An idiom does not mean exactly what its words say.",
    rounds: [match("ನುಡಿಗಟ್ಟಿನ ಅರ್ಥ ಪದಗಳಿಗಿಂತ ಬೇರೆ", "ಕಣ್ಣಿನ ಮಣಿ=ತುಂಬಾ ಪ್ರೀತಿಯವರು;ಕಾಲಿಗೆ ಬುದ್ಧಿ ಹೇಳು=ಓಡಿಹೋಗು;ಅಮಾವಾಸ್ಯೆಯ ಚಂದ್ರ=ಅಪರೂಪಕ್ಕೆ ಕಾಣುವವರು"), match("ತುಂಬಾ ಚೆನ್ನಾಗಿದೆ!", "ಕೈ ಕೊಡು=ಮೋಸ ಮಾಡು;ಸೊಂಟ ಕಟ್ಟು=ಸಿದ್ಧವಾಗು;ತಲೆ ತಗ್ಗಿಸು=ನಾಚಿಕೆ ಪಡು")] },

  { id: "purush", topic: "rules", engine: "sort", title: "ಯಾರು ಮಾತನಾಡುತ್ತಿದ್ದಾರೆ?", goal: "Sort the pronouns (ಸರ್ವನಾಮ) by person (ಪುರುಷ).", how: "Drag each word into a basket, or tap both.", hint: "ಉತ್ತಮ is the speaker, ಮಧ್ಯಮ the listener, ಪ್ರಥಮ someone else.",
    rounds: [basket(["ಉತ್ತಮ ಪುರುಷ", "ಮಧ್ಯಮ ಪುರುಷ", "ಪ್ರಥಮ ಪುರುಷ"], [["ನಾನು", 0, "ಮಾತನಾಡುವವನು"], ["ನಾವು", 0, "ಮಾತನಾಡುವವರು"], ["ನೀನು", 1, "ಕೇಳುವವನು"], ["ನೀವು", 1, "ಕೇಳುವವರು"], ["ಅವನು", 2, "ಬೇರೆಯವನು"], ["ಅವರು", 2, "ಬೇರೆಯವರು"]])] },
  { id: "karak", topic: "rules", engine: "repair", title: "ಚಿಕ್ಕ ಪ್ರತ್ಯಯ, ದೊಡ್ಡ ಕೆಲಸ", goal: "One word has the wrong ending (ವಿಭಕ್ತಿ). Mend it.", how: "Tap the wrong word, then build the right one.", hint: "ಅನ್ನು shows what, ಇಂದ with or from, ಅಲ್ಲಿ in, ಗೆ to, ನ whose.",
    rounds: [r("ರಾಮ ಮಾವಿಗೆ ತಿಂದನು.", 1, "ಮಾ|ವನ್ನು", "ವಿನಲ್ಲಿ|ವಿಗೆ", "ಏನನ್ನು ತಿಂದನು: ಮಾವನ್ನು"), r("ನಾನು ಲೇಖನಿಗೆ ಬರೆಯುತ್ತೇನೆ.", 1, "ಲೇಖನಿ|ಯಿಂದ", "ಯಲ್ಲಿ|ಯನ್ನು", "ಯಾವುದರಿಂದ: ಲೇಖನಿಯಿಂದ"), r("ಮೀನು ನೀರಿಗೆ ವಾಸಿಸುತ್ತದೆ.", 1, "ನೀರಿನ|ಲ್ಲಿ", "ಗೆ|ನ್ನು", "ಎಲ್ಲಿ: ನೀರಿನಲ್ಲಿ"), r("ಇದು ಸೀತಾಗೆ ಮನೆ.", 1, "ಸೀತಾ|ಳ", "ಳನ್ನು|ಳಿಂದ", "ಯಾರ ಮನೆ: ಸೀತಾಳ")] },
  { id: "upsarg", topic: "rules", engine: "transform", title: "ಪದಗಳ ಕೊಪ್ಪರಿಗೆ", goal: "Add a piece in front (ಉಪಸರ್ಗ) or behind (ಪ್ರತ್ಯಯ) to brew a new word.", how: "Build the new word from the tiles.", hint: "Say the two pieces quickly, one after the other.",
    rounds: [t("ಅ + ಸತ್ಯ", "🤥", "ಅಸತ್ಯ", "ಅ|ಸತ್ಯ", "ಆ|ಸತ್ತ", "ಅ ಉಪಸರ್ಗ: ವಿರುದ್ಧ ಅರ್ಥ"), t("ಸು + ಗಂಧ", "🌹", "ಸುಗಂಧ", "ಸು|ಗಂಧ", "ಸೂ|ಗಂದ", "ಸು ಉಪಸರ್ಗ: ಒಳ್ಳೆಯ"), t("ವಿ + ದೇಶ", "✈️", "ವಿದೇಶ", "ವಿ|ದೇಶ", "ವೀ|ದೆಶ", "ವಿ ಉಪಸರ್ಗ"), t("ಅಂಗಡಿ + ಕಾರ", "🏪", "ಅಂಗಡಿಕಾರ", "ಅಂಗಡಿ|ಕಾರ", "ಕರ|ಗಾರ", "ಕಾರ ಪ್ರತ್ಯಯ"), t("ಬುದ್ಧಿ + ವಂತ", "🧠", "ಬುದ್ಧಿವಂತ", "ಬುದ್ಧಿ|ವಂತ", "ವಂತೆ|ಮಂತ", "ವಂತ ಪ್ರತ್ಯಯ")] },
  { id: "sandhi", topic: "rules", engine: "transform", title: "ಸಂಧಿಯ ಜಾದೂ", goal: "Two words melt into one (ಸಂಧಿ). Make the new word.", how: "Build the joined word from the tiles.", hint: "Watch the sounds where the two words meet.",
    rounds: [t("ಊರು + ಅಲ್ಲಿ", "🏘️", "ಊರಲ್ಲಿ", "ಊ|ರಲ್ಲಿ", "ರುಅಲ್ಲಿ|ರಿನಲ್ಲಿ", "ಲೋಪ ಸಂಧಿ: ಉ ಬಿಟ್ಟುಹೋಗುತ್ತದೆ"), t("ಮನೆ + ಅನ್ನು", "🏠", "ಮನೆಯನ್ನು", "ಮನೆ|ಯನ್ನು", "ವನ್ನು|ಅನ್ನು", "ಆಗಮ ಸಂಧಿ: ಯ ಸೇರುತ್ತದೆ"), t("ಮಳೆ + ಕಾಲ", "🌧️", "ಮಳೆಗಾಲ", "ಮಳೆ|ಗಾಲ", "ಕಾಲ|ಖಾಲ", "ಆದೇಶ ಸಂಧಿ: ಕ → ಗ"), t("ಸೂರ್ಯ + ಉದಯ", "🌅", "ಸೂರ್ಯೋದಯ", "ಸೂ|ರ್ಯೋ|ದಯ", "ರ್ಯು|ರ್ಯಾ", "ಅ + ಉ = ಓ"), t("ಮಹಾ + ಋಷಿ", "🧙", "ಮಹರ್ಷಿ", "ಮ|ಹರ್ಷಿ", "ಹೃಷಿ|ಹಾರಿ", "ಆ + ಋ = ಅರ್")] },
  { id: "samas", topic: "rules", engine: "match", title: "ಉದ್ದದಿಂದ ಚಿಕ್ಕದು", goal: "Match each long phrase to its short joined word (ಸಮಾಸ).", how: "Drag the short word onto the long phrase.", hint: "The short word keeps the most important sounds.",
    rounds: [match("ಸಮಾಸ: ಹಲವು ಪದಗಳಿಂದ ಒಂದು ಚಿಕ್ಕ ಪದ", "ಅರಸನ ಮನೆ=ಅರಮನೆ;ತಲೆಯಲ್ಲಿ ನೋವು=ತಲೆನೋವು;ತಂದೆ ಮತ್ತು ತಾಯಿ=ತಂದೆತಾಯಿ;ಹಿರಿದಾದ ಮರ=ಹೆಮ್ಮರ;ಮೂರು ಕಣ್ಣುಳ್ಳವನು=ಮುಕ್ಕಣ್ಣ")] },
  { id: "viram", topic: "rules", engine: "punct", title: "ಚಿಹ್ನೆ ಹಾಕು", goal: "The sentences have lost their punctuation marks. Put them back.", how: "Drag a mark into a box, or tap the mark and then the box. Then press Check.", hint: "A question ends with ?, a surprise with !, a plain sentence with a full stop.",
    rounds: [punct("ನನ್ನ ಹೆಸರು ರವಿ.", "ಮಾತು ಮುಗಿಯಿತು: ಪೂರ್ಣ ವಿರಾಮ"), punct("ನೀನು ಎಲ್ಲಿಗೆ ಹೋಗುತ್ತಿದ್ದೀಯ?", "ಪ್ರಶ್ನೆ: ಪ್ರಶ್ನಾರ್ಥಕ ಚಿಹ್ನೆ"), punct("ಆಹಾ! ಎಷ್ಟು ಸುಂದರ ಹೂವು.", "ಆಶ್ಚರ್ಯ: ಆಶ್ಚರ್ಯ ಸೂಚಕ ಚಿಹ್ನೆ"), punct("ನನಗೆ ಮಾವು, ಬಾಳೆ ಮತ್ತು ಸೇಬು ಇಷ್ಟ.", "ಪಟ್ಟಿಯಲ್ಲಿ ಅಲ್ಪ ವಿರಾಮ")] },
  { id: "vakya", topic: "rules", engine: "order", title: "ವಾಕ್ಯ ಯಂತ್ರ", goal: "Make sentences that run properly.", how: "Tap the words in order.", hint: "In Kannada the action word usually comes last.",
    rounds: [words("🥭", "ಮಗು ಸಿಹಿ ಮಾವು ತಿನ್ನುತ್ತದೆ", "ಕರ್ತೃ, ನಂತರ ಕರ್ಮ, ಕೊನೆಗೆ ಕ್ರಿಯೆ"), words("🏫", "ನಾವು ಬೆಳಿಗ್ಗೆ ಶಾಲೆಗೆ ಹೋಗುತ್ತೇವೆ", "ಕ್ರಿಯೆ ಕೊನೆಯಲ್ಲಿ"), words("📖", "ಅಜ್ಜಿ ರಾತ್ರಿ ಕಥೆ ಹೇಳುತ್ತಾರೆ", "ಯಾರು, ಯಾವಾಗ, ಏನು, ಕ್ರಿಯೆ")] },
  { id: "alankar", topic: "poetry", engine: "sort", title: "ಕವಿತೆಯ ಆಭರಣ", goal: "Sort the lines by their ornament (ಅಲಂಕಾರ).", how: "Drag each line into a box, or tap both.", hint: "ಅಂತೆ or ಹಾಗೆ compares. Repeated first sounds are ಅನುಪ್ರಾಸ. A thing acting like a person is ಮಾನವೀಕರಣ.",
    rounds: [basket(["ಉಪಮಾ", "ಅನುಪ್ರಾಸ", "ಮಾನವೀಕರಣ"], [["ಚಂದ್ರನಂತೆ ಮುಖ", 0, "ಅಂತೆ ಎಂದು ಹೋಲಿಕೆ: ಉಪಮಾ"], ["ಕಪ್ಪು ಕೋಗಿಲೆ ಕೂಗಿತು", 1, "ಕ ಮತ್ತೆ ಮತ್ತೆ: ಅನುಪ್ರಾಸ"], ["ಗಾಳಿ ಹಾಡುತ್ತಿದೆ", 2, "ಗಾಳಿ ಮನುಷ್ಯನ ಹಾಗೆ: ಮಾನವೀಕರಣ"], ["ಹೂವಿನ ಹಾಗೆ ಮೃದು", 0, "ಹಾಗೆ ಎಂದು ಹೋಲಿಕೆ: ಉಪಮಾ"], ["ತಂಗಿ ತಂದಳು ತಂಪು", 1, "ತ ಮತ್ತೆ ಮತ್ತೆ: ಅನುಪ್ರಾಸ"], ["ಸೂರ್ಯ ನಕ್ಕನು", 2, "ಸೂರ್ಯ ಮನುಷ್ಯನ ಹಾಗೆ: ಮಾನವೀಕರಣ"]])] },
];
