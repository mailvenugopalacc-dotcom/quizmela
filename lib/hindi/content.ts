import { KN_WORDS, KN_WORLDS } from "../kannada/content";
import { BN, KN, ML, MR, TA, TE, tr } from "../lang";
import { BN_WORDS, BN_WORLDS } from "../bengali/content";
import { MR_WORDS, MR_WORLDS } from "../marathi/content";
import { ML_WORDS, ML_WORLDS } from "../malayalam/content";
import { TA_WORDS, TA_WORLDS } from "../tamil/content";
import { TE_WORDS, TE_WORLDS } from "../telugu/content";
// The 12 worlds. `parts` are the tiles for word building (written out, because browsers split conjuncts differently).
export type Word = { id: string; hi: string; rom: string; en: string; pic: string; parts: string[] };
export type Sentence = { tiles: string[]; en: string; pic: string };
export type World = { id: string; name: string; hi: string; color: string; guide: Guide; words: Word[]; sentences: Sentence[] };
export type Guide = "mor" | "elephant" | "monkey" | "parrot" | "tiger" | "robot";

const w = (hi: string, parts: string, rom: string, en: string, pic: string): Word => ({ id: rom, hi, rom, en, pic, parts: parts.split("|") });
const s = (hi: string, en: string, pic: string): Sentence => ({ tiles: hi.split(" "), en, pic });
const world = (id: string, name: string, hi: string, color: string, guide: Guide, words: Word[], sentences: Sentence[]): World => ({ id, name, hi, color, guide, words, sentences });

const HINDI_WORLDS: World[] = [
  world("greetings", "Hello World", "नमस्ते", "#c4165c", "mor", [
    w("नमस्ते", "न|म|स्ते", "namaste", "hello", "🙏"), w("धन्यवाद", "ध|न्य|वा|द", "dhanyavaad", "thank you", "💐"),
    w("हाँ", "हाँ", "haan", "yes", "👍"), w("नहीं", "न|हीं", "nahin", "no", "👎"),
  ], [s("नमस्ते दोस्त", "Hello, friend", "🙏"), s("धन्यवाद दोस्त", "Thank you, friend", "💐")]),
  world("numbers", "Number Kingdom", "गिनती", "#1d4ed8", "robot", [
    w("एक", "ए|क", "ek", "one", "1️⃣"), w("दो", "दो", "do", "two", "2️⃣"), w("तीन", "ती|न", "teen", "three", "3️⃣"),
    w("चार", "चा|र", "chaar", "four", "4️⃣"), w("पाँच", "पाँ|च", "paanch", "five", "5️⃣"),
  ], [s("तीन आम", "Three mangoes", "🥭🥭🥭"), s("पाँच फूल", "Five flowers", "🌸🌸🌸🌸🌸")]),
  world("family", "My Family", "परिवार", "#7c3aed", "elephant", [
    w("माँ", "माँ", "maan", "mother", "👩"), w("पापा", "पा|पा", "papa", "father", "👨"), w("भाई", "भा|ई", "bhaai", "brother", "👦"),
    w("बहन", "ब|ह|न", "bahan", "sister", "👧"), w("दादी", "दा|दी", "daadi", "grandmother", "👵"),
  ], [s("यह मेरी माँ है", "This is my mother", "👩"), s("यह मेरा भाई है", "This is my brother", "👦")]),
  world("colours", "Colour Kingdom", "रंग", "#b45309", "parrot", [
    w("लाल", "ला|ल", "laal", "red", "🔴"), w("नीला", "नी|ला", "neela", "blue", "🔵"), w("हरा", "ह|रा", "hara", "green", "🟢"),
    w("पीला", "पी|ला", "peela", "yellow", "🟡"), w("काला", "का|ला", "kaala", "black", "⚫"),
  ], [s("यह लाल है", "This is red", "🔴"), s("यह नीला है", "This is blue", "🔵")]),
  world("animals", "Animal Safari", "जानवर", "#15803d", "tiger", [
    w("बिल्ली", "बि|ल्ली", "billi", "cat", "🐱"), w("कुत्ता", "कु|त्ता", "kutta", "dog", "🐶"), w("गाय", "गा|य", "gaay", "cow", "🐄"),
    w("शेर", "शे|र", "sher", "lion", "🦁"), w("मछली", "म|छ|ली", "machhli", "fish", "🐟"),
  ], [s("यह बिल्ली है", "This is a cat", "🐱"), s("कुत्ता काला है", "The dog is black", "🐕‍🦺")]),
  world("food", "Yummy World", "खाना", "#dc2626", "monkey", [
    w("आम", "आ|म", "aam", "mango", "🥭"), w("सेब", "से|ब", "seb", "apple", "🍎"),
    w("दूध", "दू|ध", "doodh", "milk", "🥛"), w("रोटी", "रो|टी", "roti", "roti", "🫓"), w("पानी", "पा|नी", "paani", "water", "💧"),
  ], [s("यह आम है", "This is a mango", "🥭"), s("मुझे पानी चाहिए", "I want water", "💧")]),
  world("school", "School Adventure", "स्कूल", "#0e7490", "robot", [
    w("किताब", "कि|ता|ब", "kitaab", "book", "📖"), w("कलम", "क|ल|म", "kalam", "pen", "🖊️"), w("बैग", "बै|ग", "bag", "school bag", "🎒"),
    w("कुर्सी", "कु|र्सी", "kursi", "chair", "🪑"), w("मेज़", "मे|ज़", "mez", "table", "🍽️"),
  ], [s("यह मेरी किताब है", "This is my book", "📖"), s("यह मेरा बैग है", "This is my school bag", "🎒")]),
  world("actions", "Action World", "काम", "#be185d", "monkey", [
    w("आओ", "आ|ओ", "aao", "come", "👋"), w("जाओ", "जा|ओ", "jaao", "go", "🚶"), w("बैठो", "बै|ठो", "baitho", "sit", "🧘"),
    w("उठो", "उ|ठो", "utho", "stand up", "🧍"), w("देखो", "दे|खो", "dekho", "look", "👀"),
  ], [s("यहाँ आओ", "Come here", "👋"), s("नीचे बैठो", "Sit down", "🧘")]),
  world("body", "Body Explorer", "शरीर", "#9d174d", "elephant", [
    w("आँख", "आँ|ख", "aankh", "eye", "👁️"), w("कान", "का|न", "kaan", "ear", "👂"), w("नाक", "ना|क", "naak", "nose", "👃"),
    w("पैर", "पै|र", "pair", "foot", "🦶"), w("हाथ", "हा|थ", "haath", "hand", "✋"),
  ], [s("यह मेरी नाक है", "This is my nose", "👃"), s("यह मेरा हाथ है", "This is my hand", "✋")]),
  world("nature", "Nature World", "प्रकृति", "#0369a1", "parrot", [
    w("सूरज", "सू|र|ज", "sooraj", "sun", "☀️"), w("चाँद", "चाँ|द", "chaand", "moon", "🌙"), w("बारिश", "बा|रि|श", "baarish", "rain", "🌧️"),
    w("पेड़", "पे|ड़", "ped", "tree", "🌳"), w("फूल", "फू|ल", "phool", "flower", "🌸"),
  ], [s("सूरज पीला है", "The sun is yellow", "☀️"), s("पेड़ हरा है", "The tree is green", "🌳")]),
  world("sentences", "Sentence Builder", "वाक्य", "#4338ca", "tiger", [
    w("यह", "य|ह", "yah", "this", "👉"), w("मेरा", "मे|रा", "mera", "my", "🙋"), w("मुझे", "मु|झे", "mujhe", "to me", "🤲"),
    w("मेरी", "मे|री", "meri", "my (she words)", "💁"), w("है", "है", "hai", "is", "✅"),
  ], [s("मुझे आम चाहिए", "I want a mango", "🥭"), s("यह अच्छा है", "This is good", "🌟"), s("यह मेरा कुत्ता है", "This is my dog", "🐶")]),
  world("show", "Hindi Champion", "तमाशा", "#a16207", "mor", [
    w("दोस्त", "दो|स्त", "dost", "friend", "🤝"), w("घर", "घ|र", "ghar", "home", "🏠"), w("खेल", "खे|ल", "khel", "game", "⚽"),
    w("गाना", "गा|ना", "gaana", "song", "🎵"), w("शाबाश", "शा|बा|श", "shaabaash", "well done", "👏"),
  ], [s("यह मेरा घर है", "This is my home", "🏠"), s("मुझे गाना अच्छा लगता है", "I like songs", "🎵")]),
];
/** The same words and sentences in another language, on that page. */
const kannada = (x: Word): Word => {
  const [hi, parts, rom, en] = (MR ? MR_WORDS : BN ? BN_WORDS : ML ? ML_WORDS : TA ? TA_WORDS : TE ? TE_WORDS : KN_WORDS)[x.id];
  return { ...x, hi, rom, en: en ?? x.en, parts: parts.split("|") };
};
export const WORLDS: World[] = !KN && !TE && !TA && !ML && !BN && !MR ? HINDI_WORLDS : HINDI_WORLDS.map((x) => {
  const [name, ...sentences] = (MR ? MR_WORLDS : BN ? BN_WORLDS : ML ? ML_WORLDS : TA ? TA_WORLDS : TE ? TE_WORLDS : KN_WORLDS)[x.id];
  return { ...x, name: x.id === "show" && (BN || MR) ? x.name.replace("Hindi", BN ? "Bengali" : "Marathi") : x.name, hi: name, words: x.words.map(kannada), sentences: x.sentences.map((y, i) => ({ ...y, tiles: sentences[i].split(" ") })) };
});
/** The story that links the worlds: each friend has lost something the child helps bring back. */
export const STORY: Record<string, string> = {
  greetings: "Mayura's village is waking up. Say hello to everyone!", numbers: "Robo's counting machine is stuck. Help count it going again.",
  family: "Gaju is looking for the family before lunch.", colours: "The rain washed Mithu's colours away. Bring them back!",
  animals: "Sheru's safari friends are hiding in the grass.", food: "Chiku's friend the monster is very, very hungry.",
  school: "Robo packed the school bag in a hurry. What is inside?", actions: "Chiku wants to play. Do what he says!",
  body: "Gaju drew a funny face and needs help naming it.", nature: "Mithu flies across the sky and the garden.",
  sentences: "Sheru's bridge is broken. Put words together to mend it.", show: "It is show night! Use everything you know.",
};
/** Extra fruit for the slicing game only; not part of any lesson. */
const HINDI_FRUIT = [w("केला", "के|ला", "kela", "banana", "🍌"), w("अंगूर", "अं|गू|र", "angoor", "grapes", "🍇"), w("संतरा", "सं|त|रा", "santara", "orange", "🍊")];
export const FRUIT_EXTRA = tr(HINDI_FRUIT, HINDI_FRUIT.map(kannada), TE ? HINDI_FRUIT.map(kannada) : undefined, TA ? HINDI_FRUIT.map(kannada) : undefined, ML ? HINDI_FRUIT.map(kannada) : undefined, BN ? HINDI_FRUIT.map(kannada) : undefined, MR ? HINDI_FRUIT.map(kannada) : undefined);
export const ALL_WORDS = [...WORLDS.flatMap((x) => x.words), ...FRUIT_EXTRA];
export const wordById = (id: string) => ALL_WORDS.find((x) => x.id === id)!;
/** Words that name a thing, so "this is …" and "where is …?" make sense. */
const NAMED = new Set(["family", "animals", "food", "school", "body", "nature"].flatMap((id) => WORLDS.find((x) => x.id === id)!.words).concat(FRUIT_EXTRA));
export const isThing = (x: Word) => NAMED.has(x);
