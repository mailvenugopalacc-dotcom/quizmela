// The adventure map in Telugu: the same activity ids and engines as lib/hindi/grammar, with content written for Telugu.
// A Telugu speaker has not yet reviewed it.
import type { Clue, Match, Order, Punct, Spell } from "../hindi/adventure";
import type { Activity, Command, Matra, Repair, Sort, Transform } from "../hindi/grammar";

export const TE_TOPICS: { id: string; world: string; hi: string; en: string }[] = [
  { id: "akshar", world: "అక్షర నగరం", hi: "అక్షరాలు", en: "Letters and spelling" },
  { id: "matra", world: "అక్షర నగరం", hi: "గుణింతాలు", en: "Vowel signs" },
  { id: "bazaar", world: "మాటల సంత", hi: "సంభాషణ", en: "Role-play" },
  { id: "friends", world: "మాటల సంత", hi: "నా నేస్తాలు", en: "Pet and parrot" },
  { id: "picture", world: "మాటల సంత", hi: "చిత్ర వర్ణన", en: "Describe your picture" },
  { id: "sthan", world: "మాటల సంత", hi: "స్థలం, ఆదేశం", en: "Places and instructions" },
  { id: "words", world: "పదాల అడవి", hi: "పద సంపద", en: "Word power" },
  { id: "ling", world: "వ్యాకరణ కోట", hi: "లింగం", en: "Gender" },
  { id: "vachan", world: "వ్యాకరణ కోట", hi: "వచనం", en: "One and many" },
  { id: "shabd", world: "వ్యాకరణ కోట", hi: "నామవాచకం, క్రియ, విశేషణం", en: "Kinds of words" },
  { id: "kaal", world: "వ్యాకరణ కోట", hi: "కాలం", en: "Time (tense)" },
  { id: "rules", world: "వ్యాకరణ కోట", hi: "వాక్యం, పదం నియమాలు", en: "Sentence and word rules" },
  { id: "reading", world: "కథల దీవి", hi: "చదవడం, రాయడం", en: "Reading and writing" },
  { id: "poetry", world: "సాహిత్య లోకం", hi: "అలంకారాలు", en: "Poetry" },
];

export const TE_THINGS: Record<string, string> = { "బంతి": "⚽", "పుస్తకం": "📕", "ఆపిల్": "🍎", "పిల్లి": "🐱" };
export const TE_PLACES: { id: string; label: string }[] = [
  { id: "table-top", label: "బల్ల మీద" }, { id: "chair-top", label: "కుర్చీ మీద" }, { id: "bed-top", label: "మంచం మీద" },
  { id: "table-under", label: "బల్ల కింద" }, { id: "chair-under", label: "కుర్చీ కింద" }, { id: "bed-under", label: "మంచం కింద" },
  { id: "box-in", label: "పెట్టె లోపల" }, { id: "box-beside", label: "పెట్టె పక్కన" },
];
export const TE_ACTS: [id: string, pic: string, word: string][] = [["milk", "🥛", "పాలు"], ["food", "🫓", "రొట్టె"], ["ball", "⚽", "బంతి"], ["bath", "🛁", "స్నానం"], ["sleep", "🛏️", "నిద్ర"], ["sit", "🪑", "కూర్చో"], ["jump", "⬆️", "గెంతు"], ["dance", "🎵", "ఆడు"]];

export const TE_EXPLAIN: Record<string, [easy: string, more: string]> = {
  akshar: ["Letters are the building blocks. Join them and you get words.", "Telugu has vowels (అచ్చులు) that stand alone and consonants (హల్లులు) that carry a vowel. A second consonant written small underneath is an ఒత్తు."],
  matra: ["A little mark changes a letter's sound: క becomes కా.", "The గుణింతం signs are the short forms of the vowels, written above or beside the consonant."],
  bazaar: ["Ask nicely, listen well and count.", "మీరు is polite and నువ్వు is friendly. నాకు … కావాలి means I want, and …ఇవ్వండి is a polite request."],
  friends: ["Say it in Telugu and your friend listens.", "Commands change with politeness: కూర్చో to a friend, కూర్చోండి to an elder."],
  picture: ["Say who is where.", "The order is: who, then the place (చెట్టు), then మీద, కింద or లోపల, then ఉంది."],
  sthan: ["మీద is on, కింద is under, లోపల is in.", "Place words follow the noun: బల్ల కింద. The verb at the end gives the instruction."],
  words: ["Some words are friends and some are opposites.", "వ్యతిరేక పదాలు are opposites, పర్యాయ పదాలు share a meaning, and a జాతీయం means something beyond its words."],
  ling: ["బాలుడు is a he word. బాలిక is a she word.", "Telugu has పుంలింగం (men), స్త్రీలింగం (women) and నపుంసకలింగం (animals and things). One man వచ్చాడు. One woman, animal or thing వచ్చింది."],
  vachan: ["One చెట్టు, two చెట్లు.", "ఏకవచనం is one and బహువచనం is many. Most words add లు, and some change a little: ఇల్లు becomes ఇళ్ళు."],
  shabd: ["Names, doing words and describing words.", "నామవాచకం names something, క్రియ is an action and విశేషణం tells what a noun is like."],
  kaal: ["Before, now and later.", "The verb shows the time: వెళ్ళాడు (past), వెళ్తున్నాడు (present), వెళ్తాడు (future)."],
  rules: ["Little pieces make a sentence say the right thing.", "విభక్తి endings show who did what, ఉపసర్గ goes in front of a word, ప్రత్యయం behind it, and సంధి melts two sounds together."],
  reading: ["Read, then look back to find the answer.", "Good readers point to the sentence that proves their answer instead of guessing."],
  poetry: ["Poems dress up words to make them pretty.", "అలంకారాలు are ornaments: ఉపమ compares, అనుప్రాసం repeats a sound and మానవీకరణ treats a thing as a person."],
};

const t = (from: string, pic: string, to: string, parts: string, extra: string, why: string): Transform => ({ from, pic, to, parts: parts.split("|"), extra: extra.split("|"), why });
const m = (pic: string, en: string, slots: string): Matra => ({ pic, en, slots: slots.split("|").map((s) => s.split("+") as [string, string]) });
const r = (sentence: string, wrong: number, parts: string, extra: string, why: string): Repair => ({ words: sentence.split(" "), wrong, parts: parts.split("|"), extra: extra.split("|"), why });
const c = (say: string, thing: string, place: string, why: string): Command => ({ say, thing, place, why });
const basket = (baskets: string[], rows: [string, number, string][]): Sort => ({ baskets, items: rows.map(([text, b, why]) => ({ text, basket: b, why })) });
const order = (pic: string, ask: string, parts: string, extra: string, why: string, gap: "" | " " = "", say?: string): Order =>
  ({ pic, ask, parts: parts.split("|"), extra: extra ? extra.split("|") : [], why, gap, say });
const words = (pic: string, sentence: string, why: string) => order(pic, "పదాలను సరైన వరుసలో పెట్టు.", sentence.replaceAll(" ", "|"), "", why, " ");
const hear = (pic: string, word: string, parts: string, extra: string) => order(pic, "విని రాయి.", parts, extra, `${word}: సరిగ్గా రాశావు!`, "", word);
const match = (why: string, rows: string): Match => ({ why, pairs: rows.split(";").map((x) => x.split("=") as [string, string]) });
const punct = (sentence: string, why: string): Punct => {
  const found = sentence.split(" ").map((w) => w.match(/^(.*?)([.?!,]?)$/)!);
  return { words: found.map((x) => x[1]), marks: found.map((x) => x[2]), why };
};
const spell = (pic: string, en: string, letters: string, extra: string): Spell => ({ pic, en, letters: letters.split("|"), extra: extra.split("|") });
const story = (sentences: string, ask: string, options: string, answer: number, proof: number, why: string): Clue =>
  ({ sentences: sentences.split("|"), ask, options: options.split("|").map((o) => { const [pic, label] = o.split("="); return { pic, label }; }), answer, proof, why });

const SABZI: [string, string][] = [["🍅", "టమాటా"], ["🥔", "బంగాళదుంప"], ["🥕", "క్యారెట్"], ["🧅", "ఉల్లిపాయ"], ["🍆", "వంకాయ"]];
const HOTEL: [string, string][] = [["⚪", "ఇడ్లీ"], ["🫓", "దోశ"], ["🍩", "వడ"], ["☕", "కాఫీ"], ["🍨", "పాయసం"]];
const TICKET: [string, string][] = [["🎫", "టికెట్"], ["🧳", "సంచి"], ["📰", "పత్రిక"], ["🍌", "అరటిపండు"]];

export const TE_ACTIVITIES: Activity[] = [
  { id: "matra-build", topic: "matra", engine: "matra", title: "గుణింతాల కర్మాగారం", goal: "Put the right vowel signs on the letters to make the word for the picture.", how: "Tap a letter, then tap a vowel sign.", hint: "Say the word slowly. Which vowel do you hear after each letter?",
    rounds: [m("🌸", "flower", "ప+ూ|వ+ు"), m("🐒", "monkey", "క+ో|త+ి"), m("🦚", "peacock", "న+ె|మ+|ల+ి"), m("🐟", "fish", "చ+ే|ప+"), m("🦜", "parrot", "చ+ి|ల+ు|క+"), m("🐅", "tiger", "ప+ు|ల+ి"), m("🐐", "goat", "మ+ే|క+")] },

  { id: "ling-sort", topic: "ling", engine: "sort", title: "మూడు బుట్టలు", goal: "Sort the words: పుంలింగం (men and boys), స్త్రీలింగం (women and girls) or నపుంసకలింగం (animals and things).", how: "Drag each word into a basket, or tap the word and then the basket.", hint: "Is it a man or boy, a woman or girl, or an animal or thing?",
    rounds: [basket(["పుంలింగం", "స్త్రీలింగం", "నపుంసకలింగం"], [["బాలుడు", 0, "బాలుడు వచ్చాడు"], ["రాణి", 1, "రాణి ఒక స్త్రీ"], ["కుక్క", 2, "కుక్క ఒక జంతువు"], ["నాన్న", 0, "నాన్న వచ్చాడు"], ["అక్క", 1, "అక్క ఒక అమ్మాయి"], ["చెట్టు", 2, "చెట్టు ఒక మొక్క"], ["తమ్ముడు", 0, "తమ్ముడు వచ్చాడు"], ["అవ్వ", 1, "అవ్వ ఒక స్త్రీ"], ["పుస్తకం", 2, "పుస్తకం ఒక వస్తువు"]])] },
  { id: "ling-change", topic: "ling", engine: "transform", title: "మాయా కర్ర", goal: "Change each he word into its she word.", how: "Build the new word from the tiles.", hint: "Many she words end in ి, క or రాలు.",
    rounds: [t("బాలుడు", "👦", "బాలిక", "బాలి|క", "కు|డి", "బాలుడు → బాలిక"), t("రాజు", "🤴", "రాణి", "రా|ణి", "జి|జ", "రాజు → రాణి"), t("అన్న", "👨", "అక్క", "అ|క్క", "న్ని|న్న", "అన్న → అక్క"), t("స్నేహితుడు", "🧑", "స్నేహితురాలు", "స్నేహితు|రాలు", "డి|డు", "స్నేహితుడు → స్నేహితురాలు"), t("నటుడు", "🎭", "నటి", "న|టి", "టు|టీ", "నటుడు → నటి"), t("రచయిత", "✍️", "రచయిత్రి", "రచయి|త్రి", "తి|త", "రచయిత → రచయిత్రి")] },

  { id: "vachan-change", topic: "vachan", engine: "transform", title: "ఒకటి నుంచి చాలా", goal: "One has become many. Make the word for many.", how: "Build the word for many from the tiles.", hint: "Listen to the end of the word when you say రెండు before it.",
    rounds: [t("బాలుడు", "👦👦", "బాలురు", "బాలు|రు", "డు|లు", "ఒక బాలుడు, ఇద్దరు బాలురు"), t("పుస్తకం", "📕📕", "పుస్తకాలు", "పుస్త|కాలు", "కంలు|కము", "ఒక పుస్తకం, రెండు పుస్తకాలు"), t("బాలిక", "👧👧", "బాలికలు", "బాలిక|లు", "రు|ళు", "ఇద్దరు బాలికలు"), t("ఇల్లు", "🏠🏠", "ఇళ్ళు", "ఇ|ళ్ళు", "ల్లులు|ల్లు", "ఒక ఇల్లు, రెండు ఇళ్ళు"), t("చెట్టు", "🌳🌳", "చెట్లు", "చె|ట్లు", "ట్టులు|ట్టు", "ఒక చెట్టు, రెండు చెట్లు"), t("కన్ను", "👀", "కళ్ళు", "క|ళ్ళు", "న్నులు|న్నలు", "ఈ పదం మారిపోతుంది: కన్ను → కళ్ళు")] },

  { id: "shabd-sort", topic: "shabd", engine: "sort", title: "పదాల ఇళ్ళు", goal: "Send each word home: a name (నామవాచకం), an action (క్రియ) or a describing word (విశేషణం).", how: "Drag each word into a house, or tap the word and then the house.", hint: "Can you do it? Then it is a క్రియ. Does it tell what something is like? Then it is a విశేషణం.",
    rounds: [basket(["నామవాచకం", "క్రియ", "విశేషణం"], [["మామిడి", 0, "మామిడి ఒక పండు పేరు"], ["పరుగెత్తు", 1, "పరుగెత్తు ఒక పని"], ["ఎర్రని", 2, "ఎర్రని రంగు చెప్తుంది"], ["పిల్లి", 0, "పిల్లి ఒక జంతువు పేరు"], ["చదువు", 1, "చదవడం ఒక పని"], ["పెద్ద", 2, "పెద్ద పరిమాణం చెప్తుంది"], ["బడి", 0, "బడి ఒక చోటు పేరు"], ["నవ్వు", 1, "నవ్వడం ఒక పని"], ["తియ్యని", 2, "తియ్యని రుచి చెప్తుంది"]])] },

  { id: "kaal-sort", topic: "kaal", engine: "sort", title: "కాలం బండి", goal: "Load each sentence on the right coach: past, present or future.", how: "Drag each sentence into a coach, or tap the sentence and then the coach.", hint: "Look at the last word: వెళ్ళాడు is past, వెళ్తున్నాడు is now, వెళ్తాడు is later.",
    rounds: [basket(["భూతకాలం", "వర్తమానకాలం", "భవిష్యత్కాలం"], [["అతడు ఆడాడు.", 0, "ఆడాడు: గడిచిన సమయం"], ["పక్షి ఎగురుతోంది.", 1, "ఎగురుతోంది: ఇప్పుడు"], ["మేము రేపు సంతకు వెళ్తాము.", 2, "వెళ్తాము: రాబోయే సమయం"], ["నేను ఉత్తరం రాశాను.", 0, "రాశాను: పని అయిపోయింది"], ["పిల్లలు ఆడుతున్నారు.", 1, "ఆడుతున్నారు: ఇప్పుడు జరుగుతోంది"], ["ఆమె రేపు పాడుతుంది.", 2, "రేపు పాడుతుంది: రాబోయే సమయం"]])] },

  { id: "ling-repair", topic: "ling", engine: "repair", title: "వాక్యం మరమ్మతు", goal: "One word in each sentence is broken. Find it and mend it.", how: "Tap the wrong word, then build the right one.", hint: "Who is the sentence about: a man, a woman, or an animal or thing?",
    rounds: [r("అమ్మాయి అన్నం తింటున్నాడు.", 2, "తింటు|న్నది", "న్నాడు|న్నారు", "అమ్మాయి కాబట్టి తింటున్నది"), r("నెమలి నాట్యం చేస్తాడు.", 2, "చే|స్తుంది", "స్తాడు|స్తారు", "నెమలి పక్షి, కాబట్టి చేస్తుంది"), r("అన్నయ్య పాట పాడుతుంది.", 2, "పాడు|తాడు", "తుంది|తారు", "అన్నయ్య పుంలింగం, కాబట్టి పాడుతాడు"), r("ఆవు గడ్డి తింటాడు.", 2, "తిం|టుంది", "టాడు|టారు", "ఆవు కాబట్టి తింటుంది"), r("అవ్వ కథ చెప్తాడు.", 2, "చె|ప్తుంది", "ప్తాడు|ప్తాను", "అవ్వ స్త్రీ, కాబట్టి చెప్తుంది")] },
  { id: "vachan-repair", topic: "vachan", engine: "repair", title: "లెక్కల గందరగోళం", goal: "One word does not match how many there are. Mend it.", how: "Tap the wrong word, then build the right one.", hint: "Is it one or more than one?",
    rounds: [r("బల్ల మీద రెండు పుస్తకం ఉన్నాయి.", 3, "పుస్త|కాలు", "కంలు|కము", "ఉన్నాయి కాబట్టి పుస్తకాలు"), r("ఇద్దరు బాలుడు ఆడుతున్నారు.", 1, "బాలు|రు", "డు|లు", "ఇద్దరు కాబట్టి బాలురు"), r("పిల్లలు మైదానంలో ఆడుతున్నాడు.", 2, "ఆడుతు|న్నారు", "న్నాడు|న్నది", "పిల్లలు చాలామంది, కాబట్టి ఆడుతున్నారు"), r("మూడు పక్షి ఎగురుతున్నాయి.", 1, "పక్షు|లు", "రు|ళ్ళు", "మూడు కాబట్టి పక్షులు")] },

  { id: "sthan-room", topic: "sthan", engine: "room", title: "గది సర్దు", goal: "Grandma is tidying the room. Do what she says.", how: "Drag a thing to its place, or tap the thing and then the place.", hint: "మీద is on top, కింద is under, లోపల is inside, పక్కన is beside.",
    rounds: [c("బంతిని బల్ల కింద పెట్టు.", "బంతి", "table-under", "కింద: under"), c("పుస్తకాన్ని కుర్చీ మీద పెట్టు.", "పుస్తకం", "chair-top", "మీద: on top"), c("ఆపిల్‌ను పెట్టె లోపల పెట్టు.", "ఆపిల్", "box-in", "లోపల: inside"), c("పిల్లిని మంచం మీద కూర్చోబెట్టు.", "పిల్లి", "bed-top", "కూర్చోబెట్టు: make it sit"), c("బంతిని పెట్టె పక్కన పెట్టు.", "బంతి", "box-beside", "పక్కన: beside"), c("పుస్తకాన్ని మంచం కింద పెట్టు.", "పుస్తకం", "bed-under", "కింద: under")] },

  { id: "pet", topic: "friends", engine: "pet", title: "నా కుక్కపిల్ల", goal: "Look after your puppy. It does what you ask in Telugu.", how: "Listen, then tap or drag the right thing to the puppy.", hint: "పాలు is milk, స్నానం is bath, నిద్ర is sleep, కూర్చో is sit.",
    rounds: [
      { say: "కుక్కపిల్లకు పాలు తాగించు.", act: "milk", why: "తాగించు: give a drink" },
      { say: "బుజ్జీ, కూర్చో!", act: "sit", why: "కూర్చో: sit" },
      { say: "బంతితో ఆట ఆడు.", act: "ball", why: "ఆట ఆడు: play" },
      { say: "కుక్కపిల్ల బురదలో పడింది. ఇప్పుడు ఏం చేస్తావు?", act: "bath", why: "మురికి అయితే స్నానం" },
      { say: "కుక్కపిల్లకు ఆకలిగా ఉంది.", act: "food", why: "ఆకలి: hunger" },
      { say: "కుక్కపిల్ల బాగా అలసిపోయింది.", act: "sleep", why: "అలసిన కుక్కపిల్ల నిద్రపోతుంది" },
    ] },
  { id: "parrot", topic: "friends", engine: "parrot", title: "మాట్లాడే చిలుక", goal: "Teach the parrot Telugu words. It copies you in a funny voice.", how: "Hear the word, then say it to the parrot.", hint: "Press the speaker and listen once more.",
    rounds: [{ pic: "🙏", say: "నమస్కారం", en: "hello" }, { pic: "💧", say: "నాకు నీళ్ళు కావాలి", en: "I want water" }, { pic: "😊", say: "మీరు ఎలా ఉన్నారు", en: "how are you" }, { pic: "🌟", say: "చాలా బాగుంది", en: "very good" }] },
  { id: "spell", topic: "akshar", engine: "spell", title: "అక్షరం పట్టు", goal: "Spell the word one letter at a time. Every right letter wins a star.", how: "Tap the letters in order.", hint: "Say the word slowly and listen for the first sound.",
    rounds: [spell("🏠", "house", "ఇ|ల్లు", "ఈ|లు"), spell("🥭", "mango", "మా|మి|డి", "మ|డీ"), spell("🐟", "fish", "చే|ప", "చె|బ"), spell("🦚", "peacock", "నె|మ|లి", "నే|లీ"), spell("🐘", "elephant", "ఏ|ను|గు", "ఎ|నూ"), spell("🐄", "cow", "ఆ|వు", "అ|వూ")] },
  { id: "kahani", topic: "reading", engine: "clue", title: "చిన్న కథలు", goal: "Read a short story, answer, and show where the story says so.", how: "First tap your answer. Then tap the line that proves it.", hint: "Find the line that talks about the thing in the question.",
    rounds: [
      story("ఈరోజు రియా పుట్టినరోజు.|అమ్మ పాయసం చేసింది.|నాన్న ఒక ఎర్ర సైకిల్ తెచ్చాడు.|రియా సంతోషంతో గెంతింది.", "నాన్న ఏం తెచ్చాడు?", "🚲=సైకిల్|🪁=గాలిపటం|📕=పుస్తకం", 0, 2, "నాన్న ఎర్ర సైకిల్ తెచ్చాడు"),
      story("ఉదయం పెద్ద వాన పడింది.|వీధిలో నీళ్ళు నిండాయి.|చీకూ కాగితపు పడవ చేశాడు.|పడవ నీటి మీద తేలింది.", "చీకూ ఏం చేశాడు?", "✈️=విమానం|⛵=పడవ|🏠=ఇల్లు", 1, 2, "కాగితపు పడవ"),
      story("తాత తోటలో మామిడి మొక్క నాటాడు.|మీనా రోజూ దానికి నీళ్ళు పోస్తుంది.|ఒక మేక ఆకులు తినడానికి వచ్చింది.|మీనా మొక్క చుట్టూ కంచె వేసింది.", "ఆకులు తినడానికి ఎవరు వచ్చారు?", "🐄=ఆవు|🐐=మేక|🐒=కోతి", 1, 2, "మేక ఆకులు తినడానికి వచ్చింది"),
      story("అలీకి రాత్రి ఆకాశం చూడటం ఇష్టం.|ఈరోజు ఆకాశం నిర్మలంగా ఉంది.|అతడు ఏడు నక్షత్రాలు లెక్కపెట్టాడు.|తర్వాత మబ్బు వచ్చి నక్షత్రాలు కనిపించకుండా పోయాయి.", "నక్షత్రాలు ఎందుకు కనిపించలేదు?", "☀️=ఎండ|☁️=మబ్బు|🌳=చెట్టు", 1, 3, "మబ్బు నక్షత్రాలను కప్పేసింది"),
      story("బడిలో ఆటల రోజు.|సోనూ పరుగెత్తుతూ పడిపోయాడు.|గీత ఆగి అతన్ని లేపింది.|అందరూ గీతకు చప్పట్లు కొట్టారు.", "సోనూకు సాయం చేసింది ఎవరు?", "👧=గీత|👦=సోనూ|👨‍🏫=మాస్టారు", 0, 2, "గీత ఆగి లేపింది"),
    ] },
  { id: "sabzi", topic: "bazaar", engine: "talk", title: "కూరగాయల దుకాణం", goal: "Help at the vegetable shop: give what is asked for, speak politely and pay.", how: "Listen to the person, then do what they say.", hint: "రెండు is 2, మూడు is 3, నాలుగు is 4.",
    rounds: [
      { kind: "say", who: "🧑‍🌾", say: "నమస్కారం! మీకు ఏం కావాలి?", parts: ["నాకు", "కూరగాయలు", "కావాలి"], extra: ["నీళ్ళు"], why: "నాకు … కావాలి: I want …" },
      { kind: "give", who: "👩", say: "నాకు రెండు బంగాళదుంపలు, మూడు టమాటాలు ఇవ్వండి.", shelf: SABZI, want: { "బంగాళదుంప": 2, "టమాటా": 3 }, why: "రెండు బంగాళదుంపలు, మూడు టమాటాలు" },
      { kind: "give", who: "👴", say: "నాలుగు క్యారెట్లు, ఒక వంకాయ ఇవ్వు, బాబూ.", shelf: SABZI, want: { "క్యారెట్": 4, "వంకాయ": 1 }, why: "నాలుగు క్యారెట్లు, ఒక వంకాయ" },
      { kind: "say", who: "👴", say: "ఎన్ని రూపాయలు అయింది?", parts: ["పదిహేడు", "రూపాయలు", "అయింది"], extra: ["కిలో"], why: "పదిహేడు is 17" },
      { kind: "pay", who: "👴", say: "పదిహేడు రూపాయలు తీసుకోండి. లెక్కపెట్టి ఇవ్వు.", amount: 17, why: "ధన్యవాదాలు! 17 రూపాయలు" },
    ] },
  { id: "station", topic: "bazaar", engine: "talk", title: "రైలు స్టేషన్", goal: "Buy a ticket and get on the right train.", how: "Listen to the person, then do what they say.", hint: "ఎక్కడికి asks where. ఎప్పుడు asks when.",
    rounds: [
      { kind: "say", who: "👨‍✈️", say: "మీరు ఎక్కడికి వెళ్ళాలి?", parts: ["నేను", "విజయవాడ", "వెళ్ళాలి"], extra: ["భోజనం"], why: "ఎక్కడికి అంటే జవాబు ఒక ఊరు" },
      { kind: "pay", who: "👨‍✈️", say: "టికెట్ ఇరవై ఐదు రూపాయలు.", amount: 25, why: "ఇరవై ఐదు is 25" },
      { kind: "give", who: "👨‍✈️", say: "మీ టికెట్, పత్రిక తీసుకోండి.", shelf: TICKET, want: { "టికెట్": 1, "పత్రిక": 1 }, why: "టికెట్, పత్రిక" },
      { kind: "say", who: "🧕", say: "సాయం చేస్తారా? ప్లాట్‌ఫాం ఎక్కడ ఉంది?", parts: ["ప్లాట్‌ఫాం", "వంతెన", "పక్కన", "ఉంది"], extra: ["తిను"], why: "పక్కన: near" },
    ] },
  { id: "dhaba", topic: "bazaar", engine: "talk", title: "టిఫిన్ హోటల్", goal: "You are the waiter. Take the orders and put a mistake right.", how: "Listen to the person, then do what they say.", hint: "Count the things in the order one by one.",
    rounds: [
      { kind: "say", who: "🧔", say: "బాబూ, ఏమేమి దొరుకుతాయి?", parts: ["ఇడ్లీ", "మరియు", "దోశ", "దొరుకుతాయి"], extra: ["దొరుకుతాడు"], why: "రెండు వంటకాలు: దొరుకుతాయి" },
      { kind: "give", who: "🧔", say: "మూడు ఇడ్లీలు, ఒక వడ ఇవ్వండి.", shelf: HOTEL, want: { "ఇడ్లీ": 3, "వడ": 1 }, why: "మూడు ఇడ్లీలు, ఒక వడ" },
      { kind: "give", who: "👧", say: "నాకు కాఫీ వద్దు, రెండు పాయసాలు కావాలి.", shelf: HOTEL, want: { "పాయసం": 2 }, why: "వద్దు అంటే: కాఫీ తేవద్దు" },
      { kind: "say", who: "👧", say: "అరే! నేను దోశ అడగలేదు.", parts: ["క్షమించండి"], extra: ["తినండి", "వెళ్ళండి"], why: "క్షమించండి: sorry" },
    ] },

  { id: "picture", topic: "picture", engine: "scene", title: "నీ బొమ్మ చేయి", goal: "Make your own picture, then say in Telugu what you made.", how: "Drag or tap a friend into any place. Then build the sentence about your picture.", hint: "Start with who it is, then the place, then where, then ఉంది.",
    rounds: [0, 1, 2].map((n) => ({ back: ["🌳🏠", "⛰️🌊", "🏫🌻"][n], things: [["🐱", "పిల్లి"], ["🐶", "కుక్క"], ["🐦", "పిట్ట"]] as [string, string][],
      spots: ([[["🌳", "చెట్టు", "కింద"], ["🏠", "ఇంటి", "లోపల"], ["🚗", "బండి", "మీద"]], [["⛰️", "కొండ", "మీద"], ["🚤", "పడవ", "లోపల"], ["🪨", "రాయి", "వెనుక"]], [["🏫", "బడి", "ముందు"], ["🌻", "పువ్వు", "పక్కన"], ["🪑", "కుర్చీ", "కింద"]]] as [string, string, string][][])[n] })) },

  { id: "chor", topic: "reading", engine: "clue", title: "గూఢచారి: లడ్డూ తిన్నది ఎవరు?", goal: "Read the story, find who did it, then point to the proof.", how: "First tap your answer. Then tap the line that proves it.", hint: "Read each line again. Which one is about only one of them?",
    rounds: [
      { sentences: ["వంటగదిలో ఒక లడ్డూ కనిపించడం లేదు.", "మోనూ బయట ఆడుతున్నాడు.", "అవ్వ నిద్రపోతోంది.", "పిల్లి మీసాలకు లడ్డూ పొడి అంటింది."], ask: "లడ్డూ తిన్నది ఎవరు?", options: [{ pic: "👦", label: "మోనూ" }, { pic: "👵", label: "అవ్వ" }, { pic: "🐱", label: "పిల్లి" }], answer: 2, proof: 3, why: "మీసాలకు పొడి: ఇదే సాక్ష్యం" },
      { sentences: ["తోటకు ఎవరో నీళ్ళు పోశారు.", "రీనా ఈరోజు బడిలో ఉంది.", "నాన్న చెప్పులకు బురద అంటింది.", "తమ్ముడు జ్వరంతో పడుకున్నాడు."], ask: "మొక్కలకు నీళ్ళు పోసింది ఎవరు?", options: [{ pic: "👧", label: "రీనా" }, { pic: "👨", label: "నాన్న" }, { pic: "🧒", label: "తమ్ముడు" }], answer: 1, proof: 2, why: "తడి మట్టి వల్ల చెప్పులకు బురద" },
      { sentences: ["జాతరలో ఒక ఎర్ర బుడగ ఎగిరిపోయింది.", "అమర్ చేతిలో పసుపు బుడగ ఉంది.", "నేహా ఏడుస్తోంది, ఆమె చేతిలో దారం మాత్రమే ఉంది.", "రవి జిలేబీ తింటున్నాడు."], ask: "ఎవరి బుడగ ఎగిరిపోయింది?", options: [{ pic: "👦", label: "అమర్" }, { pic: "👧", label: "నేహా" }, { pic: "🧒", label: "రవి" }], answer: 1, proof: 2, why: "చేతిలో దారం మాత్రమే మిగిలింది" },
    ] },
  { id: "story-order", topic: "reading", engine: "order", title: "కథ కూర్చు", goal: "The story is mixed up. Put it back in order.", how: "Tap the lines in the order they happened.", hint: "What must happen first for the next thing to happen?",
    rounds: [
      order("🌱", "మొక్క ఎలా పెరిగింది?", "పాప విత్తనం నాటింది.|తర్వాత రోజూ నీళ్ళు పోసింది.|ఒక రోజు మొలక వచ్చింది.|చివరికి పువ్వు పూసింది.", "", "ముందు, తర్వాత, ఒక రోజు, చివరికి: ఇవి వరుస చెప్తాయి", " "),
      order("🐦‍⬛", "దాహంతో ఉన్న కాకి", "ఒక కాకికి దాహం వేసింది.|అది కుండలో కొంచెం నీరు చూసింది.|అది కుండలో రాళ్ళు వేసింది.|నీరు పైకి వచ్చింది, అది తాగింది.", "", "ఉపాయంతో కష్టం తీరుతుంది", " "),
    ] },
  { id: "patra", topic: "reading", engine: "order", title: "ఉత్తరం రాయి", goal: "Put together a letter asking for a day off school.", how: "Tap the parts of the letter from top to bottom.", hint: "A letter starts with who it is for and ends with who wrote it.",
    rounds: [order("✉️", "సెలవు చీటీ చేయి.", "ప్రధానోపాధ్యాయులు గారికి,|విషయం: ఒక రోజు సెలవు.|అయ్యా, నాకు జ్వరం వచ్చింది.|దయచేసి ఈరోజు సెలవు ఇవ్వండి.|మీ విధేయ విద్యార్థి, రవి", "", "ఎవరికి, విషయం, సంగతి, విన్నపం, ఎవరి నుంచి", " ")] },

  { id: "varnamala", topic: "akshar", engine: "order", title: "అక్షరాల రైలు", goal: "Hitch the letters to the train in the right order.", how: "Tap the letters in order.", hint: "Say the alphabet aloud from the start.",
    rounds: [order("🚂", "అచ్చులను వరుసగా పెట్టు.", "అ|ఆ|ఇ|ఈ|ఉ|ఊ", "", "అ ఆ ఇ ఈ ఉ ఊ"), order("🚃", "క వర్గం కూర్చు.", "క|ఖ|గ|ఘ|ఙ", "", "క ఖ గ ఘ ఙ"), order("🚃", "చ వర్గం కూర్చు.", "చ|ఛ|జ|ఝ|ఞ", "", "చ ఛ జ ఝ ఞ"), order("🚋", "క గుణింతం కూర్చు.", "క|కా|కి|కీ|కు|కూ|కె|కే", "", "క కా కి కీ కు కూ కె కే")] },
  { id: "swar-sort", topic: "akshar", engine: "sort", title: "అచ్చా, హల్లా?", goal: "Sort the letters into vowels and consonants.", how: "Drag each letter into a basket, or tap both.", hint: "An అచ్చు can be said on its own, for as long as you like.",
    rounds: [basket(["అచ్చు", "హల్లు"], [["అ", 0, "అ అచ్చు"], ["క", 1, "క హల్లు"], ["ఈ", 0, "ఈ అచ్చు"], ["మ", 1, "మ హల్లు"], ["ఓ", 0, "ఓ అచ్చు"], ["ప", 1, "ప హల్లు"], ["ఏ", 0, "ఏ అచ్చు"], ["స", 1, "స హల్లు"]])] },
  { id: "sanyukt", topic: "akshar", engine: "transform", title: "ఒత్తుల ఆట", goal: "Join letters to make words with joined letters.", how: "Build the word from the tiles.", hint: "క్ and ష together make క్ష.",
    rounds: [t("క్ + ష + మ", "🙏", "క్షమ", "క్ష|మ", "ఛ|మా", "క్ + ష = క్ష"), t("ప + త్ + రం", "✉️", "పత్రం", "ప|త్రం", "తరం|తం", "త్ + ర = త్ర"), t("జ్ + ఞా + నం", "🧠", "జ్ఞానం", "జ్ఞా|నం", "గ్నా|ణం", "జ్ + ఞ = జ్ఞ"), t("అ + మ్ + మ", "👩", "అమ్మ", "అ|మ్మ", "మ|మ్మి", "మ్ + మ = మ్మ")] },
  { id: "shrutlekh", topic: "akshar", engine: "order", title: "విని రాయి", goal: "Dictation: listen to the word and spell it.", how: "Press the speaker, then build the word.", hint: "Play it again and listen for each sound.",
    rounds: [hear("💧", "నీళ్ళు", "నీ|ళ్ళు", "ని|లు"), hear("🪟", "కిటికీ", "కి|టి|కీ", "టీ|డి"), hear("🌙", "చంద్రుడు", "చం|ద్రు|డు", "చ|ధ్రు"), hear("🏫", "పాఠశాల", "పా|ఠ|శా|ల", "సా|ట")] },

  { id: "vilom", topic: "words", engine: "match", title: "వ్యతిరేక పదాల వంతెన", goal: "Build the bridge: give each word its opposite.", how: "Drag a plank onto its word, or tap the plank and then the word.", hint: "Think of hot and cold.",
    rounds: [match("వ్యతిరేక అర్థం", "పగలు=రాత్రి;వేడి=చలి;ఎత్తు=పల్లం;కొత్త=పాత"), match("వ్యతిరేక అర్థం", "సత్యం=అసత్యం;ఆశ=నిరాశ;ధనికుడు=పేదవాడు;గెలుపు=ఓటమి;ఆకాశం=పాతాళం")] },
  { id: "paryay", topic: "words", engine: "match", title: "ఒకే అర్థం, రెండు పదాలు", goal: "Match words that mean the same.", how: "Drag each word onto its twin.", hint: "Which two could you swap in a sentence?",
    rounds: [match("పర్యాయ పదాలు: ఒకే అర్థం", "నీరు=జలం;ఇల్లు=గృహం;సూర్యుడు=రవి;భూమి=ధరణి;పువ్వు=పుష్పం")] },
  { id: "samuh", topic: "words", engine: "match", title: "మంద, గుత్తి", goal: "Find the group word for each set of things.", how: "Drag each group word onto what it holds.", hint: "Animals move in one kind of group, fruit hangs in another.",
    rounds: [match("గుంపు పదాలు", "గొర్రెల=మంద;ద్రాక్ష పళ్ళ=గుత్తి;సైనికుల=దళం;కట్టెల=మోపు;చీమల=బారు")] },
  { id: "tatsam", topic: "words", engine: "match", title: "ప్రకృతి, వికృతి", goal: "Match each Sanskrit word (ప్రకృతి) to its Telugu form (వికృతి).", how: "Drag the Telugu form onto the old word.", hint: "Say both. They often sound a little alike.",
    rounds: [match("ప్రకృతి నుంచి వికృతి", "ఆకాశం=ఆకసం;పక్షి=పక్కి;శ్రీ=సిరి;యజ్ఞం=జన్నం;కార్యం=కర్జం")] },
  { id: "muhavare", topic: "words", engine: "match", title: "జాతీయాల వంతెన", goal: "Match each idiom to what it really means.", how: "Drag each meaning onto its idiom.", hint: "An idiom does not mean exactly what its words say.",
    rounds: [match("జాతీయం అర్థం పదాల కంటే వేరు", "కంటి పాప=చాలా ఇష్టమైన వారు;కాలికి బుద్ధి చెప్పు=పారిపోవు;అమావాస్య చంద్రుడు=అరుదుగా కనిపించేవారు"), match("చాలా బాగుంది!", "చేతులెత్తేయు=ఓటమి ఒప్పుకొను;నడుం బిగించు=సిద్ధపడు;తలదించుకొను=సిగ్గుపడు")] },

  { id: "purush", topic: "rules", engine: "sort", title: "ఎవరు మాట్లాడుతున్నారు?", goal: "Sort the pronouns (సర్వనామం) by person (పురుష).", how: "Drag each word into a basket, or tap both.", hint: "ఉత్తమ is the speaker, మధ్యమ the listener, ప్రథమ someone else.",
    rounds: [basket(["ఉత్తమ పురుష", "మధ్యమ పురుష", "ప్రథమ పురుష"], [["నేను", 0, "మాట్లాడే వ్యక్తి"], ["మేము", 0, "మాట్లాడేవారు"], ["నువ్వు", 1, "వినే వ్యక్తి"], ["మీరు", 1, "వినేవారు"], ["అతడు", 2, "వేరే వ్యక్తి"], ["వారు", 2, "వేరేవారు"]])] },
  { id: "karak", topic: "rules", engine: "repair", title: "చిన్న ప్రత్యయం, పెద్ద పని", goal: "One word has the wrong ending (విభక్తి). Mend it.", how: "Tap the wrong word, then build the right one.", hint: "ని shows what, తో with, లో in, కి to.",
    rounds: [r("రాముడు మామిడికి తిన్నాడు.", 1, "మామి|డిని", "డికి|డిలో", "ఏం తిన్నాడు: మామిడిని"), r("నేను కలంకు రాస్తాను.", 1, "కలం|తో", "లో|ని", "దేనితో: కలంతో"), r("చేప నీటికి ఉంటుంది.", 1, "నీటి|లో", "కి|ని", "ఎక్కడ: నీటిలో"), r("ఇది సీతకు ఇల్లు.", 1, "సీ|త", "తను|తతో", "ఎవరి ఇల్లు: సీత ఇల్లు")] },
  { id: "upsarg", topic: "rules", engine: "transform", title: "పదాల ఖజానా", goal: "Add a piece in front (ఉపసర్గ) or behind (ప్రత్యయం) to brew a new word.", how: "Build the new word from the tiles.", hint: "Say the two pieces quickly, one after the other.",
    rounds: [t("అ + సత్యం", "🤥", "అసత్యం", "అ|సత్యం", "ఆ|సత్తం", "అ ఉపసర్గ: వ్యతిరేక అర్థం"), t("సు + గంధం", "🌹", "సుగంధం", "సు|గంధం", "సూ|గందం", "సు ఉపసర్గ: మంచి"), t("వి + దేశం", "✈️", "విదేశం", "వి|దేశం", "వీ|దెశం", "వి ఉపసర్గ"), t("దుకాణం + దారుడు", "🏪", "దుకాణదారుడు", "దుకాణ|దారుడు", "ధారుడు|కాడు", "దారుడు ప్రత్యయం"), t("బుద్ధి + మంతుడు", "🧠", "బుద్ధిమంతుడు", "బుద్ధి|మంతుడు", "వంతుడు|మంతము", "మంతుడు ప్రత్యయం")] },
  { id: "sandhi", topic: "rules", engine: "transform", title: "సంధి మాయ", goal: "Two words melt into one (సంధి). Make the new word.", how: "Build the joined word from the tiles.", hint: "Watch the sounds where the two words meet.",
    rounds: [t("రామ + అయ్య", "👨", "రామయ్య", "రా|మయ్య", "మఅయ్య|మాయ్య", "అత్వ సంధి: ఒక అ పోతుంది"), t("ఏమి + అంటివి", "💬", "ఏమంటివి", "ఏ|మంటివి", "మిఅంటివి|మింటివి", "ఇత్వ సంధి: ఇ పోతుంది"), t("కూర + కాయలు", "🥦", "కూరగాయలు", "కూర|గాయలు", "కాయలు|ఖాయలు", "క → గ అవుతుంది"), t("సూర్య + ఉదయం", "🌅", "సూర్యోదయం", "సూ|ర్యో|దయం", "ర్యు|ర్యా", "అ + ఉ = ఓ"), t("మహా + ఋషి", "🧙", "మహర్షి", "మ|హర్షి", "హృషి|హారి", "ఆ + ఋ = అర్")] },
  { id: "samas", topic: "rules", engine: "match", title: "పొడవు నుంచి పొట్టి", goal: "Match each long phrase to its short joined word (సమాసం).", how: "Drag the short word onto the long phrase.", hint: "The short word keeps the most important sounds.",
    rounds: [match("సమాసం: చాలా పదాల నుంచి ఒక చిన్న పదం", "రాజు యొక్క భవనం=రాజభవనం;తలలో నొప్పి=తలనొప్పి;తల్లి మరియు తండ్రి=తల్లిదండ్రులు;నల్లని కలువ=నల్లకలువ;మూడు కన్నులు కలవాడు=ముక్కంటి")] },
  { id: "viram", topic: "rules", engine: "punct", title: "గుర్తులు పెట్టు", goal: "The sentences have lost their punctuation marks. Put them back.", how: "Drag a mark into a box, or tap the mark and then the box. Then press Check.", hint: "A question ends with ?, a surprise with !, a plain sentence with a full stop.",
    rounds: [punct("నా పేరు రవి.", "మాట పూర్తయింది: పూర్ణ విరామం"), punct("నువ్వు ఎక్కడికి వెళ్తున్నావు?", "ప్రశ్న: ప్రశ్నార్థకం"), punct("ఆహా! ఎంత అందమైన పువ్వు.", "ఆశ్చర్యం: ఆశ్చర్యార్థకం"), punct("నాకు మామిడి, అరటి మరియు ఆపిల్ ఇష్టం.", "జాబితాలో స్వల్ప విరామం")] },
  { id: "vakya", topic: "rules", engine: "order", title: "వాక్య యంత్రం", goal: "Make sentences that run properly.", how: "Tap the words in order.", hint: "In Telugu the action word usually comes last.",
    rounds: [words("🥭", "పాప తీపి మామిడి తింటుంది", "కర్త, తర్వాత కర్మ, చివర క్రియ"), words("🏫", "మేము ఉదయం బడికి వెళ్తాము", "క్రియ చివర ఉంటుంది"), words("📖", "అవ్వ రాత్రి కథ చెప్తుంది", "ఎవరు, ఎప్పుడు, ఏమిటి, క్రియ")] },
  { id: "alankar", topic: "poetry", engine: "sort", title: "కవిత నగలు", goal: "Sort the lines by their ornament (అలంకారం).", how: "Drag each line into a box, or tap both.", hint: "వంటి or లాగా compares. Repeated sounds are అనుప్రాసం. A thing acting like a person is మానవీకరణ.",
    rounds: [basket(["ఉపమ", "అనుప్రాసం", "మానవీకరణ"], [["చంద్రుని వంటి ముఖం", 0, "వంటి అని పోలిక: ఉపమ"], ["కాకి కావు కావు కూసింది", 1, "క మళ్ళీ మళ్ళీ: అనుప్రాసం"], ["గాలి పాట పాడుతోంది", 2, "గాలి మనిషిలా: మానవీకరణ"], ["పువ్వు లాగా మెత్తగా", 0, "లాగా అని పోలిక: ఉపమ"], ["తాత తెచ్చాడు తీపి తాటి", 1, "త మళ్ళీ మళ్ళీ: అనుప్రాసం"], ["సూర్యుడు నవ్వాడు", 2, "సూర్యుడు మనిషిలా: మానవీకరణ"]])] },
];
