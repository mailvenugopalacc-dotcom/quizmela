import { KN_ACTIVITIES, KN_EXPLAIN, KN_PLACES, KN_THINGS, KN_TOPICS } from "../kannada/grammar";
import { TE_ACTIVITIES, TE_EXPLAIN, TE_PLACES, TE_THINGS, TE_TOPICS } from "../telugu/grammar";
import { TA_ACTIVITIES, TA_EXPLAIN, TA_PLACES, TA_THINGS, TA_TOPICS } from "../tamil/grammar";
import { ML_ACTIVITIES, ML_EXPLAIN, ML_PLACES, ML_THINGS, ML_TOPICS } from "../malayalam/grammar";
import { tr } from "../lang";
// Grammar Palace content. Each activity is data for one of five game engines (components/hindi/Grammar.tsx),
// so a new lesson is a new entry here, not new game code.
import { type Clue, type Match, MORE, type Order, type Parrot, type Pet, type Punct, type Scene, type Spell, type Talk } from "./adventure";

export type Transform = { from: string; pic: string; to: string; parts: string[]; extra: string[]; why: string };
export type Sort = { baskets: string[]; items: { text: string; basket: number; why: string }[] };
export type Matra = { pic: string; en: string; slots: [consonant: string, matra: string][] };
export type Repair = { words: string[]; wrong: number; parts: string[]; extra: string[]; why: string };
export type Command = { say: string; thing: string; place: string; why: string };

type Base = { id: string; topic: string; title: string; goal: string; how: string; hint: string };
export type Activity = Base & (
  | { engine: "sort"; rounds: Sort[] }
  | { engine: "transform"; rounds: Transform[] }
  | { engine: "matra"; rounds: Matra[] }
  | { engine: "repair"; rounds: Repair[] }
  | { engine: "room"; rounds: Command[] }
  | { engine: "order"; rounds: Order[] }
  | { engine: "match"; rounds: Match[] }
  | { engine: "punct"; rounds: Punct[] }
  | { engine: "clue"; rounds: Clue[] }
  | { engine: "talk"; rounds: Talk[] }
  | { engine: "scene"; rounds: Scene[] }
  | { engine: "pet"; rounds: Pet[] }
  | { engine: "spell"; rounds: Spell[] }
  | { engine: "parrot"; rounds: Parrot[] }
);

const HINDI_TOPICS: { id: string; world: string; hi: string; en: string }[] = [
  { id: "akshar", world: "अक्षर नगर", hi: "अक्षर", en: "Letters and spelling" },
  { id: "matra", world: "अक्षर नगर", hi: "मात्राएँ", en: "Vowel signs" },
  { id: "bazaar", world: "संवाद बाज़ार", hi: "बातचीत", en: "Role-play" },
  { id: "friends", world: "संवाद बाज़ार", hi: "मेरे दोस्त", en: "Pet and parrot" },
  { id: "picture", world: "संवाद बाज़ार", hi: "चित्र वर्णन", en: "Describe your picture" },
  { id: "sthan", world: "संवाद बाज़ार", hi: "स्थान और आदेश", en: "Places and instructions" },
  { id: "words", world: "शब्द वन", hi: "शब्द भंडार", en: "Word power" },
  { id: "ling", world: "व्याकरण महल", hi: "लिंग", en: "Gender" },
  { id: "vachan", world: "व्याकरण महल", hi: "वचन", en: "One and many" },
  { id: "shabd", world: "व्याकरण महल", hi: "संज्ञा, क्रिया, विशेषण", en: "Kinds of words" },
  { id: "kaal", world: "व्याकरण महल", hi: "काल", en: "Time (tense)" },
  { id: "rules", world: "व्याकरण महल", hi: "वाक्य और शब्द के नियम", en: "Sentence and word rules" },
  { id: "reading", world: "कहानी द्वीप", hi: "पढ़ो और लिखो", en: "Reading and writing" },
  { id: "poetry", world: "साहित्य संसार", hi: "अलंकार", en: "Poetry" },
];

const HINDI_THINGS: Record<string, string> = { "गेंद": "⚽", "किताब": "📕", "सेब": "🍎", "बिल्ली": "🐱" };
const HINDI_PLACES: { id: string; label: string }[] = [
  { id: "table-top", label: "मेज़ के ऊपर" }, { id: "chair-top", label: "कुर्सी के ऊपर" }, { id: "bed-top", label: "पलंग के ऊपर" },
  { id: "table-under", label: "मेज़ के नीचे" }, { id: "chair-under", label: "कुर्सी के नीचे" }, { id: "bed-under", label: "पलंग के नीचे" },
  { id: "box-in", label: "डिब्बे के अंदर" }, { id: "box-beside", label: "डिब्बे के पास" },
];

const t = (from: string, pic: string, to: string, parts: string, extra: string, why: string): Transform => ({ from, pic, to, parts: parts.split("|"), extra: extra.split("|"), why });
const m = (pic: string, en: string, slots: string): Matra => ({ pic, en, slots: slots.split("|").map((s) => s.split("+") as [string, string]) });
const r = (sentence: string, wrong: number, parts: string, extra: string, why: string): Repair => ({ words: sentence.split(" "), wrong, parts: parts.split("|"), extra: extra.split("|"), why });
const c = (say: string, thing: string, place: string, why: string): Command => ({ say, thing, place, why });
const basket = (baskets: string[], rows: [string, number, string][]): Sort => ({ baskets, items: rows.map(([text, b, why]) => ({ text, basket: b, why })) });

const HINDI_ACTIVITIES: Activity[] = [
  { id: "matra-build", topic: "matra", engine: "matra", title: "मात्रा कारखाना", goal: "Put the right vowel signs on the letters to make the word for the picture.", how: "Tap a letter, then tap a मात्रा.", hint: "Say the word slowly. Which vowel do you hear after each letter?",
    rounds: [m("🌸", "flower", "फ+ू|ल+"), m("🐄", "cow", "ग+ा|य+"), m("🦚", "peacock", "म+ो|र+"), m("📖", "book", "क+ि|त+ा|ब+"), m("🦋", "butterfly", "त+ि|त+|ल+ी"), m("🎎", "doll", "ग+ु|ड़+ि|य+ा"), m("⛵", "boat", "न+ौ|क+ा")] },

  { id: "ling-sort", topic: "ling", engine: "sort", title: "दो टोकरियाँ", goal: "Find out which words are पुल्लिंग (he words) and which are स्त्रीलिंग (she words).", how: "Drag each word into a basket, or tap the word and then the basket.", hint: "Try it with मेरा or मेरी. मेरा घर, but मेरी किताब.",
    rounds: [basket(["पुल्लिंग", "स्त्रीलिंग"], [["लड़का", 0, "मेरा लड़का: पुल्लिंग"], ["रानी", 1, "रानी आई: स्त्रीलिंग"], ["शेर", 0, "शेर आया: पुल्लिंग"], ["किताब", 1, "मेरी किताब: स्त्रीलिंग"], ["पेड़", 0, "बड़ा पेड़: पुल्लिंग"], ["नदी", 1, "लंबी नदी: स्त्रीलिंग"], ["घर", 0, "मेरा घर: पुल्लिंग"], ["कुर्सी", 1, "नई कुर्सी: स्त्रीलिंग"]])] },
  { id: "ling-change", topic: "ling", engine: "transform", title: "जादू की छड़ी", goal: "Change each he word into its she word.", how: "Build the new word from the tiles.", hint: "Listen to the ending: many she words end in ी or नी.",
    rounds: [t("लड़का", "👦", "लड़की", "लड़|की", "का|के", "आ की मात्रा ी बन जाती है: लड़का → लड़की"), t("मोर", "🦚", "मोरनी", "मो|र|नी", "रा|ने", "अंत में नी जुड़ता है: मोर → मोरनी"), t("शेर", "🦁", "शेरनी", "शे|र|नी", "रा|ना", "अंत में नी जुड़ता है: शेर → शेरनी"), t("घोड़ा", "🐴", "घोड़ी", "घो|ड़ी", "ड़ा|ड़े", "घोड़ा → घोड़ी"), t("राजा", "🤴", "रानी", "रा|नी", "जा|जी", "यह शब्द पूरा बदल जाता है: राजा → रानी"), t("माली", "🧑‍🌾", "मालिन", "मा|लि|न", "ली|नी", "माली → मालिन")] },

  { id: "vachan-change", topic: "vachan", engine: "transform", title: "एक से अनेक", goal: "One has become many. Make the word for many.", how: "Build the word for many from the tiles.", hint: "Listen to the end of the word when you say दो before it.",
    rounds: [t("लड़का", "👦👦", "लड़के", "लड़|के", "का|की", "एक लड़का, दो लड़के"), t("किताब", "📕📕", "किताबें", "कि|ता|बें", "बे|बों", "एक किताब, दो किताबें"), t("लड़की", "👧👧", "लड़कियाँ", "लड़|कि|याँ", "की|यों", "एक लड़की, दो लड़कियाँ"), t("कमरा", "🚪🚪", "कमरे", "कम|रे", "रा|रों", "एक कमरा, दो कमरे"), t("तितली", "🦋🦋", "तितलियाँ", "तित|लि|याँ", "ली|यों", "एक तितली, दो तितलियाँ"), t("आँख", "👀", "आँखें", "आँ|खें", "खे|खों", "एक आँख, दो आँखें")] },

  { id: "shabd-sort", topic: "shabd", engine: "sort", title: "शब्दों के घर", goal: "Send each word home: a name (संज्ञा), an action (क्रिया) or a describing word (विशेषण).", how: "Drag each word into a house, or tap the word and then the house.", hint: "Can you do it? Then it is a क्रिया. Does it tell what something is like? Then it is a विशेषण.",
    rounds: [basket(["संज्ञा", "क्रिया", "विशेषण"], [["आम", 0, "आम एक फल का नाम है"], ["दौड़ना", 1, "दौड़ना एक काम है"], ["लाल", 2, "लाल रंग बताता है"], ["बिल्ली", 0, "बिल्ली एक जानवर का नाम है"], ["पढ़ना", 1, "पढ़ना एक काम है"], ["बड़ा", 2, "बड़ा आकार बताता है"], ["स्कूल", 0, "स्कूल एक जगह का नाम है"], ["हँसना", 1, "हँसना एक काम है"], ["मीठा", 2, "मीठा स्वाद बताता है"]])] },

  { id: "kaal-sort", topic: "kaal", engine: "sort", title: "समय की गाड़ी", goal: "Load each sentence on the right coach: past, present or future.", how: "Drag each sentence into a coach, or tap the sentence and then the coach.", hint: "Look at the last word: था and थी are past, है is now, गा and गी are later.",
    rounds: [basket(["भूतकाल", "वर्तमान काल", "भविष्य काल"], [["वह खेलता था।", 0, "था: बीता हुआ समय"], ["चिड़िया उड़ती है।", 1, "है: अभी का समय"], ["हम बाज़ार जाएँगे।", 2, "जाएँगे: आने वाला समय"], ["मैंने चिट्ठी लिखी।", 0, "लिखी: काम हो चुका"], ["बच्चे खेल रहे हैं।", 1, "रहे हैं: काम अभी चल रहा है"], ["वह गाना गाएगी।", 2, "गाएगी: आने वाला समय"]])] },

  { id: "ling-repair", topic: "ling", engine: "repair", title: "वाक्य की मरम्मत", goal: "One word in each sentence is broken. Find it and mend it.", how: "Tap the wrong word, then build the right one.", hint: "Who is the sentence about, a he word or a she word?",
    rounds: [r("लड़की खाना खाता है।", 2, "खा|ती", "ता|ते", "लड़की स्त्रीलिंग है, इसलिए खाती"), r("मोर नाचती है।", 1, "नाच|ता", "ती|ते", "मोर पुल्लिंग है, इसलिए नाचता"), r("मेरा बहन गाती है।", 0, "मे|री", "रा|रे", "बहन स्त्रीलिंग है, इसलिए मेरी"), r("यह मेरी घर है।", 1, "मे|रा", "री|रे", "घर पुल्लिंग है, इसलिए मेरा"), r("दादी कहानी सुनाता हैं।", 2, "सुना|ती", "ता|ते", "दादी स्त्रीलिंग है, इसलिए सुनाती")] },
  { id: "vachan-repair", topic: "vachan", engine: "repair", title: "गिनती की गड़बड़", goal: "One word does not match how many there are. Mend it.", how: "Tap the wrong word, then build the right one.", hint: "Is it one or more than one?",
    rounds: [r("दो किताब मेज़ पर हैं।", 1, "कि|ता|बें", "ब|बों", "दो हैं, इसलिए किताबें"), r("दो बच्चा खेल रहे हैं।", 1, "बच्|चे", "चा|चों", "दो हैं, इसलिए बच्चे"), r("लड़के मैदान में खेलता हैं।", 3, "खेल|ते", "ता|ती", "लड़के बहुत हैं, इसलिए खेलते"), r("तीन लड़की आई हैं।", 1, "लड़|कि|याँ", "की|यों", "तीन हैं, इसलिए लड़कियाँ")] },

  { id: "sthan-room", topic: "sthan", engine: "room", title: "कमरा सजाओ", goal: "Dadi is tidying the room. Do what she says.", how: "Drag a thing to its place, or tap the thing and then the place.", hint: "ऊपर is on top, नीचे is under, अंदर is inside, पास is beside.",
    rounds: [c("गेंद को मेज़ के नीचे रखो।", "गेंद", "table-under", "नीचे: under"), c("किताब को कुर्सी के ऊपर रखो।", "किताब", "chair-top", "ऊपर: on top"), c("सेब को डिब्बे के अंदर रखो।", "सेब", "box-in", "अंदर: inside"), c("बिल्ली को पलंग के ऊपर बिठाओ।", "बिल्ली", "bed-top", "बिठाओ: make it sit"), c("गेंद को डिब्बे के पास रखो।", "गेंद", "box-beside", "पास: beside"), c("किताब को पलंग के नीचे रखो।", "किताब", "bed-under", "नीचे: under")] },
  ...MORE,
];

/** Every topic said twice: once for a young child, once for an older one. */
const HINDI_EXPLAIN: Record<string, [easy: string, more: string]> = {
  akshar: ["Letters are the building blocks. Join them and you get words.", "Hindi has vowels (स्वर) that stand alone and consonants (व्यंजन) that carry a vowel. A halant (्) joins two consonants."],
  matra: ["A little mark changes a letter's sound: क becomes का.", "A मात्रा is the short form of a vowel, written before, after, above or below its consonant. ि is written first but said second."],
  bazaar: ["Ask nicely, listen well and count.", "आप is polite and तुम is friendly. मुझे … चाहिए means I want, and …दीजिए is a polite request."],
  friends: ["Say it in Hindi and your friend listens.", "Commands change with politeness: बैठ, बैठो, बैठिए."],
  picture: ["Say who is where.", "The order is: who, then the place, then के, then ऊपर, नीचे or अंदर, then है."],
  sthan: ["ऊपर is up, नीचे is down, अंदर is in.", "Place words follow the noun with के: मेज़ के नीचे. The verb at the end gives the instruction."],
  words: ["Some words are friends and some are opposites.", "विलोम are opposites, पर्यायवाची share a meaning, and a मुहावरा means something beyond its words."],
  ling: ["लड़का is a he word. लड़की is a she word.", "Every Hindi noun is पुल्लिंग or स्त्रीलिंग, even things. Describing words and verbs change to agree with it."],
  vachan: ["One लड़का, two लड़के.", "एकवचन is one and बहुवचन is many. आ often becomes ए, and ई often becomes इयाँ."],
  shabd: ["Names, doing words and describing words.", "संज्ञा names something, क्रिया is an action and विशेषण tells what a noun is like."],
  kaal: ["Before, now and later.", "भूतकाल often ends in था or थी, वर्तमान काल in है, and भविष्य काल in गा, गी or गे."],
  rules: ["Little pieces make a sentence say the right thing.", "कारक words show who did what, उपसर्ग go in front of a word, प्रत्यय behind it, and संधि melts two sounds into one."],
  reading: ["Read, then look back to find the answer.", "Good readers point to the sentence that proves their answer instead of guessing."],
  poetry: ["Poems dress up words to make them pretty.", "अलंकार are ornaments: उपमा compares, अनुप्रास repeats a sound and मानवीकरण treats a thing as a person."],
};

export const TOPICS = tr(HINDI_TOPICS, KN_TOPICS, TE_TOPICS, TA_TOPICS, ML_TOPICS);
export const THINGS_IN_ROOM = tr(HINDI_THINGS, KN_THINGS, TE_THINGS, TA_THINGS, ML_THINGS);
export const PLACES = tr(HINDI_PLACES, KN_PLACES, TE_PLACES, TA_PLACES, ML_PLACES);
export const ACTIVITIES = tr(HINDI_ACTIVITIES, KN_ACTIVITIES, TE_ACTIVITIES, TA_ACTIVITIES, ML_ACTIVITIES);
export const EXPLAIN = tr(HINDI_EXPLAIN, KN_EXPLAIN, TE_EXPLAIN, TA_EXPLAIN, ML_EXPLAIN);
