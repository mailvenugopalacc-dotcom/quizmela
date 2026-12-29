// The adventure map in Malayalam: the same activity ids and engines as lib/hindi/grammar, with content written for Malayalam.
// Malayalam verbs do not change with gender or number, so the mending games practise pronouns, noun genders and plurals.
// A Malayalam speaker has not yet reviewed it.
import type { Clue, Match, Order, Punct, Spell } from "../hindi/adventure";
import type { Activity, Command, Matra, Repair, Sort, Transform } from "../hindi/grammar";

export const ML_TOPICS: { id: string; world: string; hi: string; en: string }[] = [
  { id: "akshar", world: "അക്ഷര നഗരം", hi: "അക്ഷരങ്ങൾ", en: "Letters and spelling" },
  { id: "matra", world: "അക്ഷര നഗരം", hi: "സ്വര ചിഹ്നങ്ങൾ", en: "Vowel signs" },
  { id: "bazaar", world: "സംസാരച്ചന്ത", hi: "സംഭാഷണം", en: "Role-play" },
  { id: "friends", world: "സംസാരച്ചന്ത", hi: "എൻ്റെ കൂട്ടുകാർ", en: "Pet and parrot" },
  { id: "picture", world: "സംസാരച്ചന്ത", hi: "ചിത്ര വിവരണം", en: "Describe your picture" },
  { id: "sthan", world: "സംസാരച്ചന്ത", hi: "സ്ഥലം, നിർദ്ദേശം", en: "Places and instructions" },
  { id: "words", world: "വാക്ക് കാട്", hi: "പദസമ്പത്ത്", en: "Word power" },
  { id: "ling", world: "വ്യാകരണക്കോട്ട", hi: "ലിംഗം", en: "Gender" },
  { id: "vachan", world: "വ്യാകരണക്കോട്ട", hi: "ഏകവചനം, ബഹുവചനം", en: "One and many" },
  { id: "shabd", world: "വ്യാകരണക്കോട്ട", hi: "നാമം, ക്രിയ, വിശേഷണം", en: "Kinds of words" },
  { id: "kaal", world: "വ്യാകരണക്കോട്ട", hi: "കാലം", en: "Time (tense)" },
  { id: "rules", world: "വ്യാകരണക്കോട്ട", hi: "വാക്യ, പദ നിയമങ്ങൾ", en: "Sentence and word rules" },
  { id: "reading", world: "കഥാദ്വീപ്", hi: "വായന, എഴുത്ത്", en: "Reading and writing" },
  { id: "poetry", world: "സാഹിത്യ ലോകം", hi: "അലങ്കാരങ്ങൾ", en: "Poetry" },
];

export const ML_THINGS: Record<string, string> = { "പന്ത്": "⚽", "പുസ്തകം": "📕", "ആപ്പിൾ": "🍎", "പൂച്ച": "🐱" };
export const ML_PLACES: { id: string; label: string }[] = [
  { id: "table-top", label: "മേശയുടെ മുകളിൽ" }, { id: "chair-top", label: "കസേരയുടെ മുകളിൽ" }, { id: "bed-top", label: "കട്ടിലിൻ്റെ മുകളിൽ" },
  { id: "table-under", label: "മേശയുടെ താഴെ" }, { id: "chair-under", label: "കസേരയുടെ താഴെ" }, { id: "bed-under", label: "കട്ടിലിൻ്റെ താഴെ" },
  { id: "box-in", label: "പെട്ടിയുടെ അകത്ത്" }, { id: "box-beside", label: "പെട്ടിയുടെ അരികിൽ" },
];
export const ML_ACTS: [id: string, pic: string, word: string][] = [["milk", "🥛", "പാൽ"], ["food", "🫓", "ചപ്പാത്തി"], ["ball", "⚽", "പന്ത്"], ["bath", "🛁", "കുളി"], ["sleep", "🛏️", "ഉറക്കം"], ["sit", "🪑", "ഇരിക്കൂ"], ["jump", "⬆️", "ചാടൂ"], ["dance", "🎵", "ആടൂ"]];

export const ML_EXPLAIN: Record<string, [easy: string, more: string]> = {
  akshar: ["Letters are the building blocks. Join them and you get words.", "Malayalam has vowels (സ്വരങ്ങൾ) and consonants (വ്യഞ്ജനങ്ങൾ). Five consonants have a chillu form with no vowel: ൺ ൻ ർ ൽ ൾ."],
  matra: ["A little mark changes a letter's sound: ക becomes കാ.", "Joining a consonant and a vowel sign makes a new sound. Some signs sit after the letter, some before it (കെ) and some on both sides (കൊ)."],
  bazaar: ["Ask nicely, listen well and count.", "നിങ്ങൾ is polite and നീ is friendly. എനിക്ക് … വേണം means I want, and …തരൂ is a request."],
  friends: ["Say it in Malayalam and your friend listens.", "Commands change with politeness: ഇരിക്ക് to a friend, ഇരിക്കൂ or ഇരുന്നാലും to be polite."],
  picture: ["Say who is where.", "The order is: who, then the place (മരത്തിൻ്റെ), then മുകളിൽ, താഴെ or അകത്ത്, then ഉണ്ട്."],
  sthan: ["മുകളിൽ is on, താഴെ is under, അകത്ത് is in.", "Place words follow the noun: മേശയുടെ താഴെ. The verb at the end gives the instruction."],
  words: ["Some words are friends and some are opposites.", "വിപരീതപദങ്ങൾ are opposites, പര്യായങ്ങൾ share one meaning, and a ശൈലി means something beyond its words."],
  ling: ["ആൺകുട്ടി is a he word. പെൺകുട്ടി is a she word.", "Malayalam has പുല്ലിംഗം (male), സ്ത്രീലിംഗം (female) and നപുംസകലിംഗം (things). Use അവൻ, അവൾ or അത്. The verb stays the same for all of them."],
  vachan: ["One മരം, two മരങ്ങൾ.", "ഏകവചനം is one and ബഹുവചനം is many. Most words add കൾ, words ending in ം change to ങ്ങൾ, and many words for people add മാർ."],
  shabd: ["Names, doing words and describing words.", "നാമം names something, ക്രിയ is an action and വിശേഷണം tells what a noun is like."],
  kaal: ["Before, now and later.", "The verb shows the time: പോയി (past), പോകുന്നു (present), പോകും (future)."],
  rules: ["Little pieces make a sentence say the right thing.", "വിഭക്തി endings show who did what, a പ്രത്യയം goes behind a word, and സന്ധി joins two words into one."],
  reading: ["Read, then look back to find the answer.", "Good readers point to the sentence that proves their answer instead of guessing."],
  poetry: ["Poems dress up words to make them pretty.", "അലങ്കാരങ്ങൾ are ornaments: ഉപമ compares, പ്രാസം repeats a sound, and a poem can make a thing act like a person."],
};

const t = (from: string, pic: string, to: string, parts: string, extra: string, why: string): Transform => ({ from, pic, to, parts: parts.split("|"), extra: extra.split("|"), why });
const m = (pic: string, en: string, slots: string): Matra => ({ pic, en, slots: slots.split("|").map((s) => s.split("+") as [string, string]) });
const r = (sentence: string, wrong: number, parts: string, extra: string, why: string): Repair => ({ words: sentence.split(" "), wrong, parts: parts.split("|"), extra: extra.split("|"), why });
const c = (say: string, thing: string, place: string, why: string): Command => ({ say, thing, place, why });
const basket = (baskets: string[], rows: [string, number, string][]): Sort => ({ baskets, items: rows.map(([text, b, why]) => ({ text, basket: b, why })) });
const order = (pic: string, ask: string, parts: string, extra: string, why: string, gap: "" | " " = "", say?: string): Order =>
  ({ pic, ask, parts: parts.split("|"), extra: extra ? extra.split("|") : [], why, gap, say });
const words = (pic: string, sentence: string, why: string) => order(pic, "വാക്കുകൾ ശരിയായ ക്രമത്തിൽ വെക്കൂ.", sentence.replaceAll(" ", "|"), "", why, " ");
const hear = (pic: string, word: string, parts: string, extra: string) => order(pic, "കേട്ട് എഴുതൂ.", parts, extra, `${word}: ശരിയായി എഴുതി!`, "", word);
const match = (why: string, rows: string): Match => ({ why, pairs: rows.split(";").map((x) => x.split("=") as [string, string]) });
const punct = (sentence: string, why: string): Punct => {
  const found = sentence.split(" ").map((w) => w.match(/^(.*?)([.?!,]?)$/)!);
  return { words: found.map((x) => x[1]), marks: found.map((x) => x[2]), why };
};
const spell = (pic: string, en: string, letters: string, extra: string): Spell => ({ pic, en, letters: letters.split("|"), extra: extra.split("|") });
const story = (sentences: string, ask: string, options: string, answer: number, proof: number, why: string): Clue =>
  ({ sentences: sentences.split("|"), ask, options: options.split("|").map((o) => { const [pic, label] = o.split("="); return { pic, label }; }), answer, proof, why });

const SABZI: [string, string][] = [["🍅", "തക്കാളി"], ["🥔", "ഉരുളക്കിഴങ്ങ്"], ["🥕", "കാരറ്റ്"], ["🧅", "ഉള്ളി"], ["🍆", "വഴുതന"]];
const HOTEL: [string, string][] = [["⚪", "ഇഡ്ഡലി"], ["🫓", "ദോശ"], ["🍩", "വട"], ["☕", "കാപ്പി"], ["🍨", "പായസം"]];
const TICKET: [string, string][] = [["🎫", "ടിക്കറ്റ്"], ["🧳", "ബാഗ്"], ["📰", "മാസിക"], ["🍌", "വാഴപ്പഴം"]];

export const ML_ACTIVITIES: Activity[] = [
  { id: "matra-build", topic: "matra", engine: "matra", title: "ചിഹ്ന ഫാക്ടറി", goal: "Put the right vowel signs on the letters to make the word for the picture.", how: "Tap a letter, then tap a vowel sign.", hint: "Say the word slowly. Which vowel do you hear after each letter?",
    rounds: [m("🦜", "parrot", "ക+ി|ള+ി"), m("🐅", "tiger", "പ+ു|ല+ി"), m("🐎", "horse", "ക+ു|ത+ി|ര+"), m("🐱", "cat", "പ+ൂ|ച്ച+"), m("🦚", "peacock", "മ+|യ+ി|ൽ+"), m("🐟", "fish", "മ+ീ|ൻ+"), m("🐒", "monkey", "ക+ു|ര+|ങ്ങ+|ൻ+")] },

  { id: "ling-sort", topic: "ling", engine: "sort", title: "മൂന്ന് കൊട്ടകൾ", goal: "Sort the words: പുല്ലിംഗം (a man or boy), സ്ത്രീലിംഗം (a woman or girl) or നപുംസകലിംഗം (a thing or plant).", how: "Drag each word into a basket, or tap the word and then the basket.", hint: "Is it a man or boy, a woman or girl, or neither?",
    rounds: [basket(["പുല്ലിംഗം", "സ്ത്രീലിംഗം", "നപുംസകലിംഗം"], [["ആൺകുട്ടി", 0, "ആൺകുട്ടി: അവൻ"], ["രാജ്ഞി", 1, "രാജ്ഞി: അവൾ"], ["കല്ല്", 2, "കല്ല്: അത്"], ["അച്ഛൻ", 0, "അച്ഛൻ: അവൻ"], ["ചേച്ചി", 1, "ചേച്ചി: അവൾ"], ["മരം", 2, "മരം: അത്"], ["അനിയൻ", 0, "അനിയൻ: അവൻ"], ["മുത്തശ്ശി", 1, "മുത്തശ്ശി: അവൾ"], ["പുസ്തകം", 2, "പുസ്തകം: അത്"]])] },
  { id: "ling-change", topic: "ling", engine: "transform", title: "മാന്ത്രിക വടി", goal: "Change each he word into its she word.", how: "Build the new word from the tiles.", hint: "Many she words end in ി.",
    rounds: [t("മകൻ", "👦", "മകൾ", "മ|കൾ", "കൻ|മാ", "മകൻ → മകൾ"), t("രാജാവ്", "🤴", "രാജ്ഞി", "രാ|ജ്ഞി", "ജി|ഞി", "രാജാവ് → രാജ്ഞി"), t("അനിയൻ", "🧒", "അനിയത്തി", "അനി|യത്തി", "യൻ|യതി", "അനിയൻ → അനിയത്തി"), t("കൂട്ടുകാരൻ", "🧑", "കൂട്ടുകാരി", "കൂട്ടു|കാരി", "കാരൻ|കരി", "കൂട്ടുകാരൻ → കൂട്ടുകാരി"), t("അധ്യാപകൻ", "🎒", "അധ്യാപിക", "അധ്യാ|പിക", "പകി|പക", "അധ്യാപകൻ → അധ്യാപിക"), t("ഗായകൻ", "🎤", "ഗായിക", "ഗാ|യിക", "യക|യകി", "ഗായകൻ → ഗായിക")] },

  { id: "vachan-change", topic: "vachan", engine: "transform", title: "ഒന്നിൽനിന്ന് പലത്", goal: "One has become many. Make the word for many.", how: "Build the word for many from the tiles.", hint: "Listen to the end of the word when you say രണ്ട് before it.",
    rounds: [t("ആൺകുട്ടി", "👦👦", "ആൺകുട്ടികൾ", "ആൺകുട്ടി|കൾ", "ക്കൾ|മാർ", "ഒരു ആൺകുട്ടി, രണ്ട് ആൺകുട്ടികൾ"), t("പുസ്തകം", "📕📕", "പുസ്തകങ്ങൾ", "പുസ്തക|ങ്ങൾ", "കൾ|ങൾ", "ഒരു പുസ്തകം, രണ്ട് പുസ്തകങ്ങൾ"), t("പൂച്ച", "🐱🐱", "പൂച്ചകൾ", "പൂച്ച|കൾ", "ക്കൾ|ങ്ങൾ", "രണ്ട് പൂച്ചകൾ"), t("പശു", "🐄🐄", "പശുക്കൾ", "പശു|ക്കൾ", "കൾ|മാർ", "രണ്ട് പശുക്കൾ"), t("മരം", "🌳🌳", "മരങ്ങൾ", "മര|ങ്ങൾ", "കൾ|ങൾ", "ം മാറി ങ്ങൾ: മരം → മരങ്ങൾ"), t("പൂവ്", "🌸🌸", "പൂക്കൾ", "പൂ|ക്കൾ", "കൾ|വ്കൾ", "ഒരു പൂവ്, രണ്ട് പൂക്കൾ")] },

  { id: "shabd-sort", topic: "shabd", engine: "sort", title: "വാക്ക് വീടുകൾ", goal: "Send each word home: a name (നാമം), an action (ക്രിയ) or a describing word (വിശേഷണം).", how: "Drag each word into a house, or tap the word and then the house.", hint: "Can you do it? Then it is a ക്രിയ. Does it tell what something is like? Then it is a വിശേഷണം.",
    rounds: [basket(["നാമം", "ക്രിയ", "വിശേഷണം"], [["മാമ്പഴം", 0, "മാമ്പഴം ഒരു പഴത്തിൻ്റെ പേര്"], ["ഓടുക", 1, "ഓടുക ഒരു പ്രവൃത്തി"], ["ചുവന്ന", 2, "ചുവന്ന നിറത്തെ പറയുന്നു"], ["പൂച്ച", 0, "പൂച്ച ഒരു മൃഗത്തിൻ്റെ പേര്"], ["വായിക്കുക", 1, "വായിക്കുക ഒരു പ്രവൃത്തി"], ["വലിയ", 2, "വലിയ വലുപ്പത്തെ പറയുന്നു"], ["സ്കൂൾ", 0, "സ്കൂൾ ഒരു സ്ഥലത്തിൻ്റെ പേര്"], ["ചിരിക്കുക", 1, "ചിരിക്കുക ഒരു പ്രവൃത്തി"], ["മധുരമുള്ള", 2, "മധുരമുള്ള രുചിയെ പറയുന്നു"]])] },

  { id: "kaal-sort", topic: "kaal", engine: "sort", title: "കാല വണ്ടി", goal: "Load each sentence on the right coach: past, present or future.", how: "Drag each sentence into a coach, or tap the sentence and then the coach.", hint: "Look at the last word: പോയി is past, പോകുന്നു is now, പോകും is later.",
    rounds: [basket(["ഭൂതകാലം", "വർത്തമാനകാലം", "ഭാവികാലം"], [["അവൻ കളിച്ചു.", 0, "കളിച്ചു: കഴിഞ്ഞ സമയം"], ["പക്ഷി പറക്കുന്നു.", 1, "പറക്കുന്നു: ഇപ്പോൾ"], ["ഞങ്ങൾ നാളെ ചന്തയിൽ പോകും.", 2, "പോകും: വരാനിരിക്കുന്ന സമയം"], ["ഞാൻ കത്തെഴുതി.", 0, "എഴുതി: പണി കഴിഞ്ഞു"], ["കുട്ടികൾ കളിക്കുന്നു.", 1, "കളിക്കുന്നു: ഇപ്പോൾ നടക്കുന്നു"], ["അവൾ നാളെ പാടും.", 2, "നാളെ പാടും: വരാനിരിക്കുന്ന സമയം"]])] },

  { id: "ling-repair", topic: "ling", engine: "repair", title: "വാക്യം നന്നാക്കൽ", goal: "One word in each sentence is broken. Find it and mend it.", how: "Tap the wrong word, then build the right one.", hint: "Who is the sentence about: a man, a woman, a group, or a thing?",
    rounds: [r("മീന വന്നു, അവൻ പാടി.", 2, "അ|വൾ", "വൻ|ത്", "മീന ആയതിനാൽ അവൾ"), r("രവി വന്നു, അവൾ ചിരിച്ചു.", 2, "അ|വൻ", "വൾ|ത്", "രവി ആയതിനാൽ അവൻ"), r("മരം വലുതാണ്, അവൻ പച്ചയാണ്.", 2, "അ|ത്", "വൻ|വൾ", "മരം വസ്തുവാണ്, അതിനാൽ അത്"), r("കുട്ടികൾ വന്നു, അവൻ കളിച്ചു.", 2, "അ|വർ", "വൻ|ത്", "കുട്ടികൾ പലരാണ്, അതിനാൽ അവർ"), r("രാജാവിൻ്റെ ഭാര്യ രാജാവാണ്.", 2, "രാജ്|ഞിയാണ്", "ജാവാണ്|കുമാരനാണ്", "ഭാര്യ സ്ത്രീയാണ്, അതിനാൽ രാജ്ഞി")] },
  { id: "vachan-repair", topic: "vachan", engine: "repair", title: "എണ്ണത്തിലെ കുഴപ്പം", goal: "One word does not match how many there are. Mend it.", how: "Tap the wrong word, then build the right one.", hint: "Is it one or more than one?",
    rounds: [r("തോട്ടത്തിൽ ഒരു മരങ്ങൾ ഉണ്ട്.", 2, "മ|രം", "രങ്ങൾ|രംകൾ", "ഒരു എന്നതിനാൽ മരം"), r("ഒരു പശുക്കൾ പുല്ല് തിന്നുന്നു.", 1, "പ|ശു", "ശുക്കൾ|ശുകൾ", "ഒരു എന്നതിനാൽ പശു"), r("എല്ലാ കുട്ടി വരിയായി നിന്നു.", 1, "കുട്ടി|കൾ", "ക്കൾ|മാർ", "എല്ലാ എന്നതിനാൽ കുട്ടികൾ"), r("എൻ്റെ രണ്ട് കൂട്ടുകാരൻ വന്നു.", 2, "കൂട്ടു|കാർ", "കാരൻ|കാരി", "രണ്ട് പേർ, അതിനാൽ കൂട്ടുകാർ")] },

  { id: "sthan-room", topic: "sthan", engine: "room", title: "മുറി അടുക്കൂ", goal: "Grandma is tidying the room. Do what she says.", how: "Drag a thing to its place, or tap the thing and then the place.", hint: "മുകളിൽ is on top, താഴെ is under, അകത്ത് is inside, അരികിൽ is beside.",
    rounds: [c("പന്ത് മേശയുടെ താഴെ വെക്കൂ.", "പന്ത്", "table-under", "താഴെ: under"), c("പുസ്തകം കസേരയുടെ മുകളിൽ വെക്കൂ.", "പുസ്തകം", "chair-top", "മുകളിൽ: on top"), c("ആപ്പിൾ പെട്ടിയുടെ അകത്ത് വെക്കൂ.", "ആപ്പിൾ", "box-in", "അകത്ത്: inside"), c("പൂച്ചയെ കട്ടിലിൻ്റെ മുകളിൽ ഇരുത്തൂ.", "പൂച്ച", "bed-top", "ഇരുത്തൂ: make it sit"), c("പന്ത് പെട്ടിയുടെ അരികിൽ വെക്കൂ.", "പന്ത്", "box-beside", "അരികിൽ: beside"), c("പുസ്തകം കട്ടിലിൻ്റെ താഴെ വെക്കൂ.", "പുസ്തകം", "bed-under", "താഴെ: under")] },

  { id: "pet", topic: "friends", engine: "pet", title: "എൻ്റെ നായ്ക്കുട്ടി", goal: "Look after your puppy. It does what you ask in Malayalam.", how: "Listen, then tap or drag the right thing to the puppy.", hint: "പാൽ is milk, കുളി is bath, ഉറക്കം is sleep, ഇരിക്ക് is sit.",
    rounds: [
      { say: "നായ്ക്കുട്ടിക്ക് പാൽ കൊടുക്കൂ.", act: "milk", why: "പാൽ കൊടുക്കൂ: give milk" },
      { say: "കുട്ടാ, ഇരിക്ക്!", act: "sit", why: "ഇരിക്ക്: sit" },
      { say: "പന്ത് കൊണ്ട് കളിക്കൂ.", act: "ball", why: "കളിക്കൂ: play" },
      { say: "നായ്ക്കുട്ടി ചെളിയിൽ വീണു. ഇനി എന്ത് ചെയ്യും?", act: "bath", why: "അഴുക്കായാൽ കുളി" },
      { say: "നായ്ക്കുട്ടിക്ക് വിശക്കുന്നു.", act: "food", why: "വിശപ്പ്: hunger" },
      { say: "നായ്ക്കുട്ടി വല്ലാതെ തളർന്നു.", act: "sleep", why: "തളർന്ന നായ്ക്കുട്ടി ഉറങ്ങും" },
    ] },
  { id: "parrot", topic: "friends", engine: "parrot", title: "സംസാരിക്കുന്ന തത്ത", goal: "Teach the parrot Malayalam words. It copies you in a funny voice.", how: "Hear the word, then say it to the parrot.", hint: "Press the speaker and listen once more.",
    rounds: [{ pic: "🙏", say: "നമസ്കാരം", en: "hello" }, { pic: "💧", say: "എനിക്ക് വെള്ളം വേണം", en: "I want water" }, { pic: "😊", say: "നിങ്ങൾക്ക് സുഖമാണോ", en: "how are you" }, { pic: "🌟", say: "വളരെ നന്നായി", en: "very good" }] },
  { id: "spell", topic: "akshar", engine: "spell", title: "അക്ഷരം പിടിക്കൂ", goal: "Spell the word one letter at a time. Every right letter wins a star.", how: "Tap the letters in order.", hint: "Say the word slowly and listen for the first sound.",
    rounds: [spell("🏠", "house", "വീ|ട്", "വി|ട"), spell("🥭", "mango", "മാ|മ്പ|ഴം", "മ|ളം"), spell("🐟", "fish", "മീ|ൻ", "മി|ൺ"), spell("🦚", "peacock", "മ|യി|ൽ", "യീ|ൾ"), spell("🐘", "elephant", "ആ|ന", "അ|ണ"), spell("🐄", "cow", "പ|ശു", "പാ|സു")] },
  { id: "kahani", topic: "reading", engine: "clue", title: "ചെറുകഥകൾ", goal: "Read a short story, answer, and show where the story says so.", how: "First tap your answer. Then tap the line that proves it.", hint: "Find the line that talks about the thing in the question.",
    rounds: [
      story("ഇന്ന് റിയയുടെ പിറന്നാളാണ്.|അമ്മ പായസം ഉണ്ടാക്കി.|അച്ഛൻ ഒരു ചുവന്ന സൈക്കിൾ വാങ്ങിവന്നു.|റിയ സന്തോഷംകൊണ്ട് തുള്ളിച്ചാടി.", "അച്ഛൻ എന്താണ് വാങ്ങിവന്നത്?", "🚲=സൈക്കിൾ|🪁=പട്ടം|📕=പുസ്തകം", 0, 2, "അച്ഛൻ ചുവന്ന സൈക്കിൾ വാങ്ങി"),
      story("രാവിലെ വലിയ മഴ പെയ്തു.|വഴിയിൽ വെള്ളം നിറഞ്ഞു.|സീനു കടലാസുവള്ളം ഉണ്ടാക്കി.|വള്ളം വെള്ളത്തിൽ ഒഴുകി.", "സീനു എന്താണ് ഉണ്ടാക്കിയത്?", "✈️=വിമാനം|⛵=വള്ളം|🏠=വീട്", 1, 2, "കടലാസുവള്ളം"),
      story("മുത്തച്ഛൻ തോട്ടത്തിൽ മാവിൻതൈ നട്ടു.|മീന ദിവസവും അതിന് വെള്ളം ഒഴിക്കുന്നു.|ഒരു ആട് ഇലകൾ തിന്നാൻ വന്നു.|മീന തൈയ്ക്കു ചുറ്റും വേലി കെട്ടി.", "ഇലകൾ തിന്നാൻ വന്നത് ആരാണ്?", "🐄=പശു|🐐=ആട്|🐒=കുരങ്ങൻ", 1, 2, "ആട് ഇലകൾ തിന്നാൻ വന്നു"),
      story("അലിക്ക് രാത്രി ആകാശം നോക്കാൻ ഇഷ്ടമാണ്.|ഇന്ന് ആകാശം തെളിഞ്ഞിരുന്നു.|അവൻ ഏഴ് നക്ഷത്രങ്ങൾ എണ്ണി.|പിന്നെ മേഘം വന്ന് നക്ഷത്രങ്ങളെ മറച്ചു.", "നക്ഷത്രങ്ങൾ കാണാതായത് എന്തുകൊണ്ട്?", "☀️=വെയിൽ|☁️=മേഘം|🌳=മരം", 1, 3, "മേഘം നക്ഷത്രങ്ങളെ മറച്ചു"),
      story("സ്കൂളിൽ കായികദിനമാണ്.|സോനു ഓടുന്നതിനിടെ വീണു.|ഗീത നിന്ന് അവനെ എഴുന്നേൽപ്പിച്ചു.|എല്ലാവരും ഗീതയ്ക്ക് കൈയടിച്ചു.", "സോനുവിനെ സഹായിച്ചത് ആരാണ്?", "👧=ഗീത|👦=സോനു|👨‍🏫=അധ്യാപകൻ", 0, 2, "ഗീത നിന്ന് എഴുന്നേൽപ്പിച്ചു"),
    ] },
  { id: "sabzi", topic: "bazaar", engine: "talk", title: "പച്ചക്കറിക്കട", goal: "Help at the vegetable shop: give what is asked for, speak politely and pay.", how: "Listen to the person, then do what they say.", hint: "രണ്ട് is 2, മൂന്ന് is 3, നാല് is 4.",
    rounds: [
      { kind: "say", who: "🧑‍🌾", say: "നമസ്കാരം! നിങ്ങൾക്ക് എന്താണ് വേണ്ടത്?", parts: ["എനിക്ക്", "പച്ചക്കറി", "വേണം"], extra: ["വെള്ളം"], why: "എനിക്ക് … വേണം: I want …" },
      { kind: "give", who: "👩", say: "എനിക്ക് രണ്ട് ഉരുളക്കിഴങ്ങും മൂന്ന് തക്കാളിയും തരൂ.", shelf: SABZI, want: { "ഉരുളക്കിഴങ്ങ്": 2, "തക്കാളി": 3 }, why: "രണ്ട് ഉരുളക്കിഴങ്ങ്, മൂന്ന് തക്കാളി" },
      { kind: "give", who: "👴", say: "നാല് കാരറ്റും ഒരു വഴുതനയും തരൂ, മോനേ.", shelf: SABZI, want: { "കാരറ്റ്": 4, "വഴുതന": 1 }, why: "നാല് കാരറ്റ്, ഒരു വഴുതന" },
      { kind: "say", who: "👴", say: "എത്ര രൂപയായി?", parts: ["പതിനേഴ്", "രൂപ", "ആയി"], extra: ["കിലോ"], why: "പതിനേഴ് is 17" },
      { kind: "pay", who: "👴", say: "പതിനേഴ് രൂപ വാങ്ങിക്കോളൂ. എണ്ണിത്തരൂ.", amount: 17, why: "നന്ദി! 17 രൂപ" },
    ] },
  { id: "station", topic: "bazaar", engine: "talk", title: "റെയിൽവേ സ്റ്റേഷൻ", goal: "Buy a ticket and get on the right train.", how: "Listen to the person, then do what they say.", hint: "എവിടെ asks where. എപ്പോൾ asks when.",
    rounds: [
      { kind: "say", who: "👨‍✈️", say: "നിങ്ങൾക്ക് എങ്ങോട്ടാണ് പോകേണ്ടത്?", parts: ["എനിക്ക്", "കൊച്ചിയിലേക്ക്", "പോകണം"], extra: ["ഭക്ഷണം"], why: "എങ്ങോട്ട് എന്നതിന് സ്ഥലം പറയണം" },
      { kind: "pay", who: "👨‍✈️", say: "ടിക്കറ്റിന് ഇരുപത്തിയഞ്ച് രൂപ.", amount: 25, why: "ഇരുപത്തിയഞ്ച് is 25" },
      { kind: "give", who: "👨‍✈️", say: "നിങ്ങളുടെ ടിക്കറ്റും മാസികയും എടുക്കൂ.", shelf: TICKET, want: { "ടിക്കറ്റ്": 1, "മാസിക": 1 }, why: "ടിക്കറ്റ്, മാസിക" },
      { kind: "say", who: "🧕", say: "ഒന്ന് സഹായിക്കാമോ? പ്ലാറ്റ്ഫോം എവിടെയാണ്?", parts: ["പ്ലാറ്റ്ഫോം", "പാലത്തിൻ്റെ", "അടുത്താണ്"], extra: ["തിന്നൂ"], why: "അടുത്ത്: near" },
    ] },
  { id: "dhaba", topic: "bazaar", engine: "talk", title: "ചായക്കട", goal: "You are the waiter. Take the orders and put a mistake right.", how: "Listen to the person, then do what they say.", hint: "Count the things in the order one by one.",
    rounds: [
      { kind: "say", who: "🧔", say: "മോനേ, എന്തൊക്കെ കിട്ടും?", parts: ["ഇഡ്ഡലിയും", "ദോശയും", "കിട്ടും"], extra: ["പോകും"], why: "ഭക്ഷണം: കിട്ടും" },
      { kind: "give", who: "🧔", say: "മൂന്ന് ഇഡ്ഡലിയും ഒരു വടയും തരൂ.", shelf: HOTEL, want: { "ഇഡ്ഡലി": 3, "വട": 1 }, why: "മൂന്ന് ഇഡ്ഡലി, ഒരു വട" },
      { kind: "give", who: "👧", say: "എനിക്ക് കാപ്പി വേണ്ട, രണ്ട് പായസം വേണം.", shelf: HOTEL, want: { "പായസം": 2 }, why: "വേണ്ട എന്നാൽ: കാപ്പി കൊണ്ടുവരരുത്" },
      { kind: "say", who: "👧", say: "അയ്യോ! ഞാൻ ദോശ ചോദിച്ചില്ല.", parts: ["ക്ഷമിക്കണം"], extra: ["കഴിക്കൂ", "പോകൂ"], why: "ക്ഷമിക്കണം: sorry" },
    ] },

  { id: "picture", topic: "picture", engine: "scene", title: "നിൻ്റെ ചിത്രം വരയ്ക്കൂ", goal: "Make your own picture, then say in Malayalam what you made.", how: "Drag or tap a friend into any place. Then build the sentence about your picture.", hint: "Start with who it is, then the place, then where, then ഉണ്ട്.",
    rounds: [0, 1, 2].map((n) => ({ back: ["🌳🏠", "⛰️🌊", "🏫🌻"][n], things: [["🐱", "പൂച്ച"], ["🐶", "നായ"], ["🐦", "കുരുവി"]] as [string, string][],
      spots: ([[["🌳", "മരത്തിൻ്റെ", "താഴെ"], ["🏠", "വീടിൻ്റെ", "അകത്ത്"], ["🚗", "വണ്ടിയുടെ", "മുകളിൽ"]], [["⛰️", "മലയുടെ", "മുകളിൽ"], ["🚤", "വള്ളത്തിൻ്റെ", "അകത്ത്"], ["🪨", "പാറയുടെ", "പിന്നിൽ"]], [["🏫", "സ്കൂളിൻ്റെ", "മുന്നിൽ"], ["🌻", "പൂവിൻ്റെ", "അരികിൽ"], ["🪑", "കസേരയുടെ", "താഴെ"]]] as [string, string, string][][])[n] })) },

  { id: "chor", topic: "reading", engine: "clue", title: "അന്വേഷണം: ലഡു തിന്നത് ആര്?", goal: "Read the story, find who did it, then point to the proof.", how: "First tap your answer. Then tap the line that proves it.", hint: "Read each line again. Which one is about only one of them?",
    rounds: [
      { sentences: ["അടുക്കളയിൽനിന്ന് ഒരു ലഡു കാണാതായി.", "മോനു പുറത്ത് കളിക്കുകയാണ്.", "മുത്തശ്ശി ഉറങ്ങുകയാണ്.", "പൂച്ചയുടെ മീശയിൽ ലഡുപ്പൊടി പറ്റിയിരിക്കുന്നു."], ask: "ലഡു തിന്നത് ആരാണ്?", options: [{ pic: "👦", label: "മോനു" }, { pic: "👵", label: "മുത്തശ്ശി" }, { pic: "🐱", label: "പൂച്ച" }], answer: 2, proof: 3, why: "മീശയിലെ പൊടി: അതാണ് തെളിവ്" },
      { sentences: ["ആരോ തോട്ടത്തിൽ വെള്ളം ഒഴിച്ചു.", "റീന ഇന്ന് സ്കൂളിലാണ്.", "അച്ഛൻ്റെ ചെരുപ്പിൽ ചെളി പറ്റിയിരിക്കുന്നു.", "അനിയൻ പനി പിടിച്ച് കിടക്കുകയാണ്."], ask: "ചെടികൾക്ക് വെള്ളം ഒഴിച്ചത് ആരാണ്?", options: [{ pic: "👧", label: "റീന" }, { pic: "👨", label: "അച്ഛൻ" }, { pic: "🧒", label: "അനിയൻ" }], answer: 1, proof: 2, why: "നനഞ്ഞ മണ്ണുകൊണ്ട് ചെരുപ്പിൽ ചെളി" },
      { sentences: ["ഉത്സവത്തിൽ ഒരു ചുവന്ന ബലൂൺ പറന്നുപോയി.", "അമറിൻ്റെ കൈയിൽ മഞ്ഞ ബലൂൺ ഉണ്ട്.", "നേഹ കരയുകയാണ്, അവളുടെ കൈയിൽ നൂൽ മാത്രം.", "രവി ജിലേബി തിന്നുന്നു."], ask: "ആരുടെ ബലൂണാണ് പറന്നത്?", options: [{ pic: "👦", label: "അമർ" }, { pic: "👧", label: "നേഹ" }, { pic: "🧒", label: "രവി" }], answer: 1, proof: 2, why: "കൈയിൽ നൂൽ മാത്രം ബാക്കി" },
    ] },
  { id: "story-order", topic: "reading", engine: "order", title: "കഥ കോർക്കൂ", goal: "The story is mixed up. Put it back in order.", how: "Tap the lines in the order they happened.", hint: "What must happen first for the next thing to happen?",
    rounds: [
      order("🌱", "ചെടി എങ്ങനെ വളർന്നു?", "കുഞ്ഞ് വിത്ത് നട്ടു.|പിന്നെ ദിവസവും വെള്ളം ഒഴിച്ചു.|ഒരു ദിവസം മുള വന്നു.|ഒടുവിൽ പൂ വിരിഞ്ഞു.", "", "ആദ്യം, പിന്നെ, ഒരു ദിവസം, ഒടുവിൽ: ഇവ ക്രമം പറയുന്നു", " "),
      order("🐦‍⬛", "ദാഹിച്ച കാക്ക", "ഒരു കാക്കയ്ക്ക് ദാഹിച്ചു.|അത് കുടത്തിൽ കുറച്ച് വെള്ളം കണ്ടു.|അത് കുടത്തിൽ കല്ലുകൾ ഇട്ടു.|വെള്ളം പൊങ്ങി, അത് കുടിച്ചു.", "", "ബുദ്ധികൊണ്ട് പ്രശ്നം തീർക്കാം", " "),
    ] },
  { id: "patra", topic: "reading", engine: "order", title: "കത്തെഴുതൂ", goal: "Put together a letter asking for a day off school.", how: "Tap the parts of the letter from top to bottom.", hint: "A letter starts with who it is for and ends with who wrote it.",
    rounds: [order("✉️", "അവധി അപേക്ഷ ഉണ്ടാക്കൂ.", "ബഹുമാനപ്പെട്ട പ്രധാനാധ്യാപകന്,|വിഷയം: ഒരു ദിവസത്തെ അവധി.|സർ, എനിക്ക് പനിയാണ്.|ദയവായി ഇന്ന് അവധി തരണം.|വിനീത വിദ്യാർത്ഥി, രവി", "", "ആർക്ക്, വിഷയം, കാര്യം, അപേക്ഷ, ആരിൽനിന്ന്", " ")] },

  { id: "varnamala", topic: "akshar", engine: "order", title: "അക്ഷര തീവണ്ടി", goal: "Hitch the letters to the train in the right order.", how: "Tap the letters in order.", hint: "Say the alphabet aloud from the start.",
    rounds: [order("🚂", "സ്വരങ്ങൾ ക്രമത്തിൽ വെക്കൂ.", "അ|ആ|ഇ|ഈ|ഉ|ഊ", "", "അ ആ ഇ ഈ ഉ ഊ"), order("🚃", "ക വർഗ്ഗം കോർക്കൂ.", "ക|ഖ|ഗ|ഘ|ങ", "", "ക ഖ ഗ ഘ ങ"), order("🚃", "ച വർഗ്ഗം കോർക്കൂ.", "ച|ഛ|ജ|ഝ|ഞ", "", "ച ഛ ജ ഝ ഞ"), order("🚋", "ക യുടെ രൂപങ്ങൾ കോർക്കൂ.", "ക|കാ|കി|കീ|കു|കൂ|കെ|കേ", "", "ക കാ കി കീ കു കൂ കെ കേ")] },
  { id: "swar-sort", topic: "akshar", engine: "sort", title: "സ്വരമോ വ്യഞ്ജനമോ?", goal: "Sort the letters into vowels and consonants.", how: "Drag each letter into a basket, or tap both.", hint: "A സ്വരം can be said on its own, for as long as you like. A വ്യഞ്ജനം starts by closing part of the mouth.",
    rounds: [basket(["സ്വരം", "വ്യഞ്ജനം"], [["അ", 0, "അ സ്വരമാണ്"], ["ക", 1, "ക വ്യഞ്ജനമാണ്"], ["ഈ", 0, "ഈ സ്വരമാണ്"], ["മ", 1, "മ വ്യഞ്ജനമാണ്"], ["ഓ", 0, "ഓ സ്വരമാണ്"], ["പ", 1, "പ വ്യഞ്ജനമാണ്"], ["ഏ", 0, "ഏ സ്വരമാണ്"], ["ല", 1, "ല വ്യഞ്ജനമാണ്"]])] },
  { id: "sanyukt", topic: "akshar", engine: "transform", title: "ഇരട്ടിപ്പ് കളി", goal: "Build words where one consonant is heard twice.", how: "Build the word from the tiles.", hint: "The doubled letter is written as one joined shape.",
    rounds: [t("അ + മ് + മ", "👩", "അമ്മ", "അ|മ്മ", "അമ|മാ", "മ് + മ = മ്മ"), t("ത + ത് + ത", "🦜", "തത്ത", "ത|ത്ത", "ത്|താ", "ത് + ത = ത്ത"), t("പ + ട് + ടം", "🪁", "പട്ടം", "പ|ട്ടം", "ട|ടം", "ട് + ട = ട്ട"), t("പ + ള് + ളി", "🏫", "പള്ളി", "പ|ള്ളി", "ള|ളി", "ള് + ള = ള്ള")] },
  { id: "shrutlekh", topic: "akshar", engine: "order", title: "കേട്ട് എഴുതൂ", goal: "Dictation: listen to the word and spell it.", how: "Press the speaker, then build the word.", hint: "Play it again and listen for each sound.",
    rounds: [hear("💧", "വെള്ളം", "വെ|ള്ളം", "ളളം|വേ"), hear("🪟", "ജനൽ", "ജ|ന|ൽ", "ണ|ൾ"), hear("🌙", "ചന്ദ്രൻ", "ച|ന്ദ്ര|ൻ", "ദ്ര|ൺ"), hear("🏫", "സ്കൂൾ", "സ്കൂ|ൾ", "സ്കു|ൽ")] },

  { id: "vilom", topic: "words", engine: "match", title: "വിപരീത പാലം", goal: "Build the bridge: give each word its opposite.", how: "Drag a plank onto its word, or tap the plank and then the word.", hint: "Think of hot and cold.",
    rounds: [match("വിപരീത അർത്ഥം", "പകൽ=രാത്രി;ചൂട്=തണുപ്പ്;ഉയരം=താഴ്ച;പുതിയ=പഴയ"), match("വിപരീത അർത്ഥം", "സത്യം=കള്ളം;സുഖം=ദുഃഖം;ധനികൻ=ദരിദ്രൻ;ജയം=തോൽവി;ആകാശം=ഭൂമി")] },
  { id: "paryay", topic: "words", engine: "match", title: "ഒരർത്ഥം, രണ്ടു വാക്ക്", goal: "Match words that mean the same.", how: "Drag each word onto its twin.", hint: "Which two could you swap in a sentence?",
    rounds: [match("ഒരേ അർത്ഥമുള്ള വാക്കുകൾ", "വെള്ളം=ജലം;വീട്=ഭവനം;സൂര്യൻ=ആദിത്യൻ;ചന്ദ്രൻ=അമ്പിളി;പൂവ്=മലർ")] },
  { id: "samuh", topic: "words", engine: "match", title: "പറ്റവും കുലയും", goal: "Find the group word for each set of things.", how: "Drag each group word onto what it holds.", hint: "Animals move in one kind of group, fruit hangs in another.",
    rounds: [match("കൂട്ടത്തിൻ്റെ പേരുകൾ", "ആട്ടിൻ=പറ്റം;മുന്തിരി=കുല;പൂ=ചെണ്ട്;വിറക്=കെട്ട്;ഉറുമ്പ്=വരി")] },
  { id: "tatsam", topic: "words", engine: "match", title: "ആരുടെ ശബ്ദം", goal: "Match each animal to the sound it makes.", how: "Drag the sound onto the animal.", hint: "Say each sound aloud.",
    rounds: [match("മൃഗങ്ങളുടെ ശബ്ദങ്ങൾ", "പൂച്ച=മ്യാവൂ;പശു=അമ്പേ;നായ=ബൗ ബൗ;പൂവൻകോഴി=കൊക്കരക്കോ;കാക്ക=കാ കാ")] },
  { id: "muhavare", topic: "words", engine: "match", title: "ശൈലി പാലം", goal: "Match each idiom to what it really means.", how: "Drag each meaning onto its idiom.", hint: "An idiom does not mean exactly what its words say.",
    rounds: [match("ശൈലിയുടെ അർത്ഥം വാക്കുകളിൽനിന്ന് വ്യത്യസ്തം", "കണ്ണിലുണ്ണി=ഏറെ പ്രിയപ്പെട്ടയാൾ;തടി തപ്പുക=ഒഴിഞ്ഞുമാറുക;ചെവികൊടുക്കുക=ശ്രദ്ധിക്കുക"), match("വളരെ നന്നായി!", "കൈകൊടുക്കുക=സഹായിക്കുക;പൊടിക്കൈ=ചെറിയ സൂത്രം;തലകുനിക്കുക=നാണിക്കുക")] },

  { id: "purush", topic: "rules", engine: "sort", title: "ആരാണ് സംസാരിക്കുന്നത്?", goal: "Sort the pronouns (സർവ്വനാമം) by person (പുരുഷൻ).", how: "Drag each word into a basket, or tap both.", hint: "ഉത്തമപുരുഷൻ is the speaker, മധ്യമപുരുഷൻ the listener, പ്രഥമപുരുഷൻ someone else.",
    rounds: [basket(["ഉത്തമപുരുഷൻ", "മധ്യമപുരുഷൻ", "പ്രഥമപുരുഷൻ"], [["ഞാൻ", 0, "സംസാരിക്കുന്നയാൾ"], ["ഞങ്ങൾ", 0, "സംസാരിക്കുന്നവർ"], ["നീ", 1, "കേൾക്കുന്നയാൾ"], ["നിങ്ങൾ", 1, "കേൾക്കുന്നവർ"], ["അവൻ", 2, "മറ്റൊരാൾ"], ["അവർ", 2, "മറ്റുള്ളവർ"]])] },
  { id: "karak", topic: "rules", engine: "repair", title: "ചെറിയ പ്രത്യയം, വലിയ പണി", goal: "One word has the wrong ending (വിഭക്തി). Mend it.", how: "Tap the wrong word, then build the right one.", hint: "കൊണ്ട് is with, ഇൽ is in, ഉടെ shows whose.",
    rounds: [r("രാമൻ മാമ്പഴത്തിന് തിന്നു.", 1, "മാമ്പ|ഴം", "ഴത്തിൽ|ഴത്തിൻ്റെ", "എന്ത് തിന്നു: മാമ്പഴം"), r("ഞാൻ പേനയുടെ എഴുതും.", 1, "പേന|കൊണ്ട്", "യിൽ|യെ", "എന്തുകൊണ്ട്: പേനകൊണ്ട്"), r("മീൻ വെള്ളത്തിൻ്റെ ജീവിക്കുന്നു.", 1, "വെള്ള|ത്തിൽ", "ത്തെ|ത്തിന്", "എവിടെ: വെള്ളത്തിൽ"), r("ഇത് സീതയെ വീടാണ്.", 1, "സീത|യുടെ", "യാൽ|യിൽ", "ആരുടെ വീട്: സീതയുടെ")] },
  { id: "upsarg", topic: "rules", engine: "transform", title: "വാക്ക് ഖജനാവ്", goal: "Add a word behind another to make a new word.", how: "Build the new word from the tiles.", hint: "Say the two pieces quickly, one after the other.",
    rounds: [t("പണി + ശാല", "🏭", "പണിശാല", "പണി|ശാല", "പനി|ശാള", "ശാല: ഒരു സ്ഥലം"), t("കട + കാരൻ", "🏪", "കടക്കാരൻ", "കട|ക്കാരൻ", "കാരൻ|ക്കാരി", "കാരൻ പ്രത്യയം"), t("പൂ + തോട്ടം", "🌷", "പൂന്തോട്ടം", "പൂ|ന്തോട്ടം", "തോട്ടം|ത്തോട്ടം", "ഇടയിൽ ന് വരും"), t("പാഠം + പുസ്തകം", "📗", "പാഠപുസ്തകം", "പാഠ|പുസ്തകം", "പാഠം|പ്പുസ്തകം", "ം പോകും"), t("പാട്ട് + കാരി", "🎤", "പാട്ടുകാരി", "പാട്ടു|കാരി", "പാട്ട്|കാരൻ", "കാരി: സ്ത്രീ")] },
  { id: "sandhi", topic: "rules", engine: "transform", title: "സന്ധി മാജിക്", goal: "Two words join into one. Make the new word.", how: "Build the joined word from the tiles.", hint: "Watch the sounds where the two words meet.",
    rounds: [t("വാഴ + പഴം", "🍌", "വാഴപ്പഴം", "വാഴ|പ്പഴം", "പഴം|വാള", "ഇടയിൽ പ് വരും"), t("തേൻ + ഈച്ച", "🐝", "തേനീച്ച", "തേ|നീച്ച", "തേൻ|ഈച്ച", "ൻ + ഈ = നീ"), t("മരം + കൊമ്പ്", "🌿", "മരക്കൊമ്പ്", "മര|ക്കൊമ്പ്", "മരം|കൊമ്പ്", "ം പോയി ക് വരും"), t("തിരു + ഓണം", "🌼", "തിരുവോണം", "തിരു|വോണം", "ഓണം|യോണം", "ഇടയിൽ വ് വരും"), t("മഴ + വില്ല്", "🌈", "മഴവില്ല്", "മഴ|വില്ല്", "മള|വില്", "രണ്ടും നേരെ ചേരും")] },
  { id: "samas", topic: "rules", engine: "match", title: "നീണ്ടത് ചുരുക്കി", goal: "Match each long phrase to its short joined word.", how: "Drag the short word onto the long phrase.", hint: "The short word keeps the most important sounds.",
    rounds: [match("പല വാക്കുകൾക്ക് പകരം ഒരു വാക്ക്", "രാജാവിൻ്റെ കൊട്ടാരം=രാജകൊട്ടാരം;തലയുടെ വേദന=തലവേദന;അച്ഛനും അമ്മയും=അച്ഛനമ്മമാർ;നീലനിറമുള്ള ആകാശം=നീലാകാശം;മൂന്നു കണ്ണുള്ളവൻ=മുക്കണ്ണൻ")] },
  { id: "viram", topic: "rules", engine: "punct", title: "ചിഹ്നങ്ങൾ ഇടൂ", goal: "The sentences have lost their punctuation marks. Put them back.", how: "Drag a mark into a box, or tap the mark and then the box. Then press Check.", hint: "A question ends with ?, a surprise with !, a plain sentence with a full stop.",
    rounds: [punct("എൻ്റെ പേര് രവി.", "വാക്യം തീർന്നു: പൂർണ്ണവിരാമം"), punct("നീ എവിടെ പോകുന്നു?", "ചോദ്യം: ചോദ്യചിഹ്നം"), punct("ഹായ്! എന്ത് ഭംഗിയുള്ള പൂവ്.", "അത്ഭുതം: ആശ്ചര്യചിഹ്നം"), punct("എനിക്ക് മാമ്പഴം, വാഴപ്പഴം, ആപ്പിൾ എന്നിവ ഇഷ്ടമാണ്.", "പട്ടികയിൽ അങ്കുശം")] },
  { id: "vakya", topic: "rules", engine: "order", title: "വാക്യ യന്ത്രം", goal: "Make sentences that run properly.", how: "Tap the words in order.", hint: "In Malayalam the action word usually comes last.",
    rounds: [words("🥭", "കുഞ്ഞ് മധുരമുള്ള മാമ്പഴം തിന്നുന്നു", "കർത്താവ്, പിന്നെ കർമ്മം, ഒടുവിൽ ക്രിയ"), words("🏫", "ഞങ്ങൾ രാവിലെ സ്കൂളിൽ പോകുന്നു", "ക്രിയ ഒടുവിൽ വരും"), words("📖", "മുത്തശ്ശി രാത്രിയിൽ കഥ പറയുന്നു", "ആര്, എപ്പോൾ, എന്ത്, ക്രിയ")] },
  { id: "alankar", topic: "poetry", engine: "sort", title: "കവിതയുടെ ആഭരണങ്ങൾ", goal: "Sort the lines by their ornament (അലങ്കാരം).", how: "Drag each line into a box, or tap both.", hint: "പോലെ compares. A repeated first sound is പ്രാസം. A thing acting like a person is ആൾരൂപം.",
    rounds: [basket(["ഉപമ", "പ്രാസം", "ആൾരൂപം"], [["ചന്ദ്രനെപ്പോലെ മുഖം", 0, "പോലെ എന്ന് താരതമ്യം: ഉപമ"], ["കണ്ണേ കരളേ കനിയേ", 1, "ക വീണ്ടും വീണ്ടും: പ്രാസം"], ["കാറ്റ് പാട്ട് പാടുന്നു", 2, "കാറ്റ് മനുഷ്യനെപ്പോലെ: ആൾരൂപം"], ["പൂപോലെ മൃദു", 0, "പോലെ എന്ന് താരതമ്യം: ഉപമ"], ["മഞ്ഞ മാങ്ങ മധുരം", 1, "മ വീണ്ടും വീണ്ടും: പ്രാസം"], ["സൂര്യൻ ചിരിച്ചു", 2, "സൂര്യൻ മനുഷ്യനെപ്പോലെ: ആൾരൂപം"]])] },
];
