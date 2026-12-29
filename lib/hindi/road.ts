// The reading road: letters, then vowel signs, and the planner behind the आज button. Data and pure functions only.
// A Hindi teacher has not yet reviewed the example words or the look-alikes.
import { tr } from "../lang";
import { dayKey, dueWords, type Progress } from "./progress";

/** `word` is built in the last step from `parts`; `like` are letters it is often mistaken for. */
export type Letter = { ch: string; example: string; pic: string; word: string; parts: string[]; wordPic: string; like: string[] };
const l = (ch: string, example: string, pic: string, word: string, parts: string, wordPic: string, like: string): Letter => ({ ch, example, pic, word, parts: parts.split("|"), wordPic, like: like.split("|") });
const HINDI_LETTERS: Letter[] = [
  // the first word shows ल a step early, so the first sitting reaches a two-letter word
  l("न", "नल", "🚰", "नल", "न|ल", "🚰", "म|त|ल"),
  l("ल", "लड़का", "👦", "नल", "न|ल", "🚰", "त|न|व"),
  l("म", "मछली", "🐟", "मन", "म|न", "❤️", "भ|न|स"),
  l("र", "रोटी", "🫓", "नर", "न|र", "👨", "स|ख|ल"),
  l("क", "केला", "🍌", "कमल", "क|म|ल", "🌸", "व|फ|र"),
  l("घ", "घर", "🏠", "घर", "घ|र", "🏠", "ध|छ|प"),
  l("प", "पतंग", "🪁", "पर", "प|र", "🪶", "ष|फ|य"),
  l("स", "सेब", "🍎", "रस", "र|स", "🧃", "र|म|ख"),
  l("अ", "अख़बार", "📰", "अमन", "अ|म|न", "🕊️", "आ|म|स"),
  l("आ", "आम", "🥭", "आम", "आ|म", "🥭", "अ|म|न"),
];
// Kannada: its own ten letters, chosen so that they make real words with no vowel signs
const KN_LETTERS: Letter[] = [
  l("ಮ", "ಮರ", "🌳", "ಮರ", "ಮ|ರ", "🌳", "ವ|ಯ|ಬ"),
  l("ರ", "ರಥ", "🛞", "ಮರ", "ಮ|ರ", "🌳", "ಠ|ತ|ಧ"),
  l("ನ", "ನರಿ", "🦊", "ಮನ", "ಮ|ನ", "❤️", "ವ|ಸ|ತ"),
  l("ದ", "ದನ", "🐄", "ದನ", "ದ|ನ", "🐄", "ಧ|ಥ|ಡ"),
  l("ಸ", "ಸರ", "📿", "ಸರ", "ಸ|ರ", "📿", "ನ|ಮ|ವ"),
  l("ಜ", "ಜಡೆ", "👧", "ಜನ", "ಜ|ನ", "👥", "ಚ|ಛ|ಟ"),
  l("ಲ", "ಲಂಗ", "👗", "ಜಲ", "ಜ|ಲ", "💧", "ಳ|ಉ|ಅ"),
  l("ಬ", "ಬಸ್", "🚌", "ಬಲ", "ಬ|ಲ", "💪", "ಭ|ವ|ಮ"),
  l("ಅ", "ಅನಾನಸ್", "🍍", "ಅರಸ", "ಅ|ರ|ಸ", "🤴", "ಆ|ಲ|ಉ"),
  l("ಆ", "ಆನೆ", "🐘", "ಆಸನ", "ಆ|ಸ|ನ", "🪑", "ಅ|ಈ|ಉ"),
];
// Telugu: ten letters of its own, again chosen so that they make real words with no vowel signs
const TE_LETTERS: Letter[] = [
  l("వ", "వల", "🥅", "వల", "వ|ల", "🥅", "ప|ఫ|మ"),
  l("ల", "లత", "🌿", "వల", "వ|ల", "🥅", "ళ|న|బ"),
  l("త", "తల", "👧", "తల", "త|ల", "👧", "ట|క|భ"),
  l("న", "నగ", "💍", "తన", "త|న", "🙋", "స|చ|వ"),
  l("గ", "గడప", "🚪", "నగ", "న|గ", "💍", "శ|ఠ|ర"),
  l("ద", "దండ", "📿", "గద", "గ|ద", "🏏", "ధ|థ|డ"),
  l("జ", "జడ", "👧", "గజ", "గ|జ", "🐘", "ఒ|ఙ|బ"),
  l("డ", "డబ్బా", "🥫", "జడ", "జ|డ", "👧", "ఢ|ద|ఠ"),
  l("అ", "అనాస", "🍍", "అల", "అ|ల", "🌊", "ఆ|ఒ|ఉ"),
  l("ఆ", "ఆవు", "🐄", "ఆవ", "ఆ|వ", "🌼", "అ|ఔ|ఈ"),
];
// Tamil: ten letters that make real words with no vowel signs (a dotted consonant is its own tile)
const TA_LETTERS: Letter[] = [
  l("ப", "பல்", "🦷", "பல்", "ப|ல்", "🦷", "ய|ட|ம"),
  l("ல", "லட்டு", "🟠", "பல்", "ப|ல்", "🦷", "வ|ன|ள"),
  l("ம", "மரம்", "🌳", "மரம்", "ம|ர|ம்", "🌳", "ப|ய|ழ"),
  l("ர", "ரயில்", "🚆", "மரம்", "ம|ர|ம்", "🌳", "ற|ந|ஈ"),
  l("ட", "டமாரம்", "🥁", "படம்", "ப|ட|ம்", "🖼️", "ப|ம|ய"),
  l("த", "தட்டு", "🍽️", "தடம்", "த|ட|ம்", "👣", "ந|க|ச"),
  l("க", "கண்", "👁️", "கடல்", "க|ட|ல்", "🌊", "ச|த|ந"),
  l("வ", "வலை", "🥅", "வனம்", "வ|ன|ம்", "🌲", "ல|ள|ய"),
  l("அ", "அணில்", "🐿️", "அகல்", "அ|க|ல்", "🪔", "ஆ|ஐ|எ"),
  l("ஆ", "ஆடு", "🐐", "ஆரம்", "ஆ|ர|ம்", "📿", "அ|ஐ|இ"),
];
const ML_LETTERS: Letter[] = [
  l("പ", "പന്ത്", "⚽", "പല്ല്", "പ|ല്ല്", "🦷", "വ|ഫ|ഖ"),
  l("ല", "ലഡു", "🟠", "പല്ല്", "പ|ല്ല്", "🦷", "ഖ|വ|ന"),
  l("മ", "മരം", "🌳", "മരം", "മ|രം", "🌳", "ഥ|സ|ശ"),
  l("ര", "രഥം", "🛕", "മരം", "മ|രം", "🌳", "ന|ത|റ"),
  l("ട", "ടവർ", "🗼", "പടം", "പ|ടം", "🖼️", "ഠ|ഗ|ഡ"),
  l("ത", "തവള", "🐸", "തട്ട്", "ത|ട്ട്", "🗄️", "ന|റ|ഭ"),
  l("ക", "കണ്ണ്", "👁️", "കടൽ", "ക|ട|ൽ", "🌊", "ഭ|ത|ഒ"),
  l("വ", "വല", "🥅", "വനം", "വ|നം", "🌲", "പ|ല|ച"),
  l("അ", "അണ്ണാൻ", "🐿️", "അല", "അ|ല", "🌊", "ആ|എ|ഞ"),
  l("ആ", "ആട്", "🐐", "ആമ", "ആ|മ", "🐢", "അ|ഈ|ഓ"),
];
export const LETTERS = tr(HINDI_LETTERS, KN_LETTERS, TE_LETTERS, TA_LETTERS, ML_LETTERS);
export const letterOf = (ch: string) => LETTERS.find((x) => x.ch === ch)!;
export const MASTERY_DAYS = 3;
/** 0 not planted, 1 sprout, 2 flower (found first time on three different days). */
export const stage = (p: Progress, ch: string) => (!p.letters[ch] ? 0 : p.letters[ch].length >= MASTERY_DAYS ? 2 : 1);
export const nextLetter = (p: Progress) => LETTERS.find((x) => !p.letters[x.ch]);
export function plant(p: Progress, ch: string, firstTry: boolean, key = dayKey()): Progress {
  const days = p.letters[ch] ?? [];
  return { ...p, letters: { ...p.letters, [ch]: firstTry && !days.includes(key) ? [...days, key] : days } };
}

/** How much of the letter the finger covered, and how much of the finger's trail stayed on it. */
export function traceScore(letter: ArrayLike<number>, near: ArrayLike<number>, ink: ArrayLike<number>) {
  let shape = 0, covered = 0, drawn = 0, inside = 0;
  for (let i = 3; i < ink.length; i += 4) {
    const on = ink[i] > 40;
    if (letter[i] > 128) { shape++; if (on) covered++; }
    if (on) { drawn++; if (near[i] > 40) inside++; }
  }
  const coverage = shape ? covered / shape : 0, accuracy = drawn ? inside / drawn : 0;
  return { coverage, accuracy, ok: coverage >= 0.7 && accuracy >= 0.65 };
}

/** A sign and the words that show what it changes: `word` matches the picture, `other` does not. */
export type Sign = { sign: string; vowel: string; dish: string; words: { word: string; other: string; pic: string }[] };
const s = (sign: string, vowel: string, dish: string, words: string): Sign => ({ sign, vowel, dish, words: words.split(" ").map((x) => { const [word, other, pic] = x.split("/"); return { word, other, pic }; }) });
const HINDI_SIGNS: Sign[] = [
  s("ा", "आ", "🍛", "कान/कन/👂 नाक/नक/👃 माला/मल/📿 घास/घस/🌿 काम/कम/💼"),
  s("ि", "इ", "🍲", "किला/कला/🏰 पिन/पान/📌 सिर/सर/🗣️"),
  s("ी", "ई", "🥘", "पीला/पिला/🟡 नीला/निला/🔵 पानी/पान/💧"),
  s("ु", "उ", "🍜", "पुल/पल/🌉 सुर/सर/🎵"),
  s("ू", "ऊ", "🥣", "सूप/सुप/🍲 घूम/घुम/🔄 सूरज/सुरज/☀️"),
];
const KN_SIGNS: Sign[] = [
  s("ಾ", "ಆ", "🍛", "ಹಾಲು/ಹಲು/🥛 ಮಾವು/ಮವು/🥭 ಕಾಗೆ/ಕಗೆ/🐦‍⬛ ನಾಯಿ/ನಯಿ/🐕 ಕಾಲು/ಕಲು/🦵"),
  s("ಿ", "ಇ", "🍲", "ಗಿಳಿ/ಗಳಿ/🦜 ಕಿವಿ/ಕವಿ/👂 ಗಿಡ/ಗಡ/🪴"),
  s("ೀ", "ಈ", "🥘", "ಮೀನು/ಮಿನು/🐟 ನೀರು/ನಿರು/💧 ಬೀಗ/ಬಿಗ/🔒"),
  s("ು", "ಉ", "🍜", "ಹುಲಿ/ಹಲಿ/🐅 ಗುಡಿ/ಗಡಿ/🛕"),
  s("ೂ", "ಊ", "🥣", "ಹೂವು/ಹುವು/🌸 ಸೂಜಿ/ಸುಜಿ/🪡 ಮೂಗು/ಮುಗು/👃"),
];
const TE_SIGNS: Sign[] = [
  s("ా", "ఆ", "🍛", "పాలు/పలు/🥛 కాకి/కకి/🐦‍⬛ తాళం/తళం/🔒 కాలు/కలు/🦵 జామ/జమ/🍈"),
  s("ి", "ఇ", "🍲", "చిలుక/చలుక/🦜 పిల్లి/పల్లి/🐈 గిన్నె/గన్నె/🥣"),
  s("ీ", "ఈ", "🥘", "చీమ/చిమ/🐜 వీణ/విణ/🪕 సీసా/సిసా/🍾"),
  s("ు", "ఉ", "🍜", "పులి/పలి/🐅 గుడి/గడి/🛕 కుండ/కండ/🏺"),
  s("ూ", "ఊ", "🥣", "పూలు/పులు/🌸 సూది/సుది/🪡 దూది/దుది/☁️"),
];
const TA_SIGNS: Sign[] = [
  s("ா", "ஆ", "🍛", "பால்/பல்/🥛 கால்/கல்/🦵 வாத்து/வத்து/🦆 மான்/மன்/🦌"),
  s("ி", "இ", "🍲", "கிளி/களி/🦜 விரல்/வரல்/☝️ சிங்கம்/சங்கம்/🦁"),
  s("ீ", "ஈ", "🥘", "மீன்/மின்/🐟 தீ/தி/🔥 கீரை/கிரை/🥬"),
  s("ு", "உ", "🍜", "புலி/பலி/🐅 குடை/கடை/☂️"),
  s("ூ", "ஊ", "🥣", "பூ/பு/🌸 மூக்கு/முக்கு/👃 நூல்/நுல்/🧵"),
];
const ML_SIGNS: Sign[] = [
  s("ാ", "ആ", "🍛", "പാൽ/പൽ/🥛 കാൽ/കൽ/🦵 മാല/മല/📿 മാൻ/മൻ/🦌"),
  s("ി", "ഇ", "🍲", "കിളി/കളി/🦜 വിരൽ/വരൽ/☝️ സിംഹം/സംഹം/🦁 ചിരി/ചരി/😄"),
  s("ീ", "ഈ", "🥘", "മീൻ/മിൻ/🐟 തീ/തി/🔥 ചീര/ചിര/🥬"),
  s("ു", "ഉ", "🍜", "പുലി/പലി/🐅 കുട/കട/☂️ പുഴ/പഴ/🏞️"),
  s("ൂ", "ഊ", "🥣", "പൂവ്/പുവ്/🌸 മൂക്ക്/മുക്ക്/👃 നൂൽ/നുൽ/🧵"),
];
export const SIGNS = tr(HINDI_SIGNS, KN_SIGNS, TE_SIGNS, TA_SIGNS, ML_SIGNS);
export const CONSONANTS = tr(["न", "ल", "म", "र", "क", "घ", "प", "स"], ["ಮ", "ರ", "ನ", "ದ", "ಸ", "ಜ", "ಲ", "ಬ"], ["వ", "ల", "త", "న", "గ", "ద", "జ", "డ"], ["ப", "ல", "ம", "ர", "ட", "த", "க", "வ"], ["പ", "ല", "മ", "ര", "ട", "ത", "ക", "വ"]);
export const signOf = (sign: string) => SIGNS.find((x) => x.sign === sign)!;
export const PASS = 0.8;
/** A sign is learned once a whole sitting was at least 80% right first time. */
export const signDone = (p: Progress, sign: string) => !!p.signs[sign]?.done;
export const signOpen = (p: Progress, i: number) => i === 0 || signDone(p, SIGNS[i - 1].sign);
export const nextSign = (p: Progress) => SIGNS.find((x) => !signDone(p, x.sign));
export function cooked(p: Progress, sign: string, right: number, total: number): Progress {
  const old = p.signs[sign];
  return { ...p, signs: { ...p.signs, [sign]: { right, total, done: !!old?.done || right / total >= PASS } } };
}

export type Stop =
  | { kind: "review"; words: string[] } | { kind: "find"; letter: string }
  | { kind: "letter"; letter: string } | { kind: "sign"; sign: string }
  | { kind: "game"; game: "listen" | "bubbles" | "race" | "monster" } | { kind: "story"; id: string };
const GAMES = ["listen", "bubbles", "race", "monster"] as const;

/** Up to four stops: look back, one new thing, one game, one story page. */
export function roadFor(p: Progress, stories: { id: string; needs: string[] }[], key = dayKey()): Stop[] {
  const stops: Stop[] = [];
  const due = dueWords(p, key);
  const stale = LETTERS.find((x) => stage(p, x.ch) === 1 && !p.letters[x.ch].includes(key));
  if (due.length) stops.push({ kind: "review", words: due.slice(0, 4) });
  else if (stale) stops.push({ kind: "find", letter: stale.ch });
  const letter = nextLetter(p), sign = nextSign(p);
  if (letter) stops.push({ kind: "letter", letter: letter.ch });
  else if (sign) stops.push({ kind: "sign", sign: sign.sign });
  stops.push({ kind: "game", game: GAMES[Object.keys(p.days).length % GAMES.length] });
  // a story only once its letters are known, the unread ones first
  const ready = stories.filter((x) => x.needs.every((c) => p.letters[c]));
  const story = ready.find((x) => !p.stories[x.id]?.done) ?? ready[Object.keys(p.days).length % (ready.length || 1)];
  if (story) stops.push({ kind: "story", id: story.id });
  return stops;
}
/** Today's road, kept for the day so it does not change as the child learns. */
export const roadToday = (p: Progress, stories: { id: string; needs: string[] }[], key = dayKey()) =>
  p.road?.day === key ? p.road : { day: key, stops: roadFor(p, stories, key), done: 0 };
export const walked = (p: Progress, key = dayKey()) => (p.road?.day === key && p.road.done >= p.road.stops.length ? true : false);
