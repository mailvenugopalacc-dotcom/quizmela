// More Hindi games. Like grammar.ts this is only data; the engines are in components/hindi.
import { KN_ACTS } from "../kannada/grammar";
import { TE_ACTS } from "../telugu/grammar";
import { TA_ACTS } from "../tamil/grammar";
import { ML_ACTS } from "../malayalam/grammar";
import { tr } from "../lang";
import type { Activity, Repair, Sort, Transform } from "./grammar";

/** Put tiles in order. `say` makes it a dictation: the word is heard, not shown. */
export type Order = { pic: string; ask: string; say?: string; parts: string[]; extra: string[]; gap: "" | " "; why: string };
export type Match = { pairs: [word: string, partner: string][]; why: string };
export type Punct = { words: string[]; marks: string[]; why: string };
export type Clue = { sentences: string[]; ask: string; options: { pic: string; label: string }[]; answer: number; proof: number; why: string };
export type Talk = { who: string; say: string; why: string } & (
  | { kind: "give"; shelf: [pic: string, name: string][]; want: Record<string, number> }
  | { kind: "say"; parts: string[]; extra: string[] }
  | { kind: "pay"; amount: number }
);
/** Give the pet what the instruction asks for. */
export type Pet = { say: string; act: string; why: string };
export type Spell = { pic: string; en: string; letters: string[]; extra: string[] };
/** Say it to the parrot. Nothing here is ever marked wrong. */
export type Parrot = { pic: string; say: string; en: string };
const HINDI_ACTS: [id: string, pic: string, word: string][] = [["milk", "🥛", "दूध"], ["food", "🫓", "रोटी"], ["ball", "⚽", "गेंद"], ["bath", "🛁", "नहाना"], ["sleep", "🛏️", "सोना"], ["sit", "🪑", "बैठो"], ["jump", "⬆️", "कूदो"], ["dance", "🎵", "नाचो"]];
export const ACTS = tr(HINDI_ACTS, KN_ACTS, TE_ACTS, TA_ACTS, ML_ACTS);
export type Scene = { back: string; things: [pic: string, name: string][]; spots: [pic: string, noun: string, rel: string][] };

const order = (pic: string, ask: string, parts: string, extra: string, why: string, gap: "" | " " = "", say?: string): Order =>
  ({ pic, ask, parts: parts.split("|"), extra: extra ? extra.split("|") : [], why, gap, say });
const words = (pic: string, sentence: string, why: string) => order(pic, "शब्दों को सही क्रम में लगाओ।", sentence.replaceAll(" ", "|"), "", why, " ");
const hear = (pic: string, word: string, parts: string, extra: string) => order(pic, "सुनो और लिखो।", parts, extra, `${word}: सही लिखा!`, "", word);
const t = (from: string, pic: string, to: string, parts: string, extra: string, why: string): Transform => ({ from, pic, to, parts: parts.split("|"), extra: extra.split("|"), why });
const r = (sentence: string, wrong: number, parts: string, extra: string, why: string): Repair => ({ words: sentence.split(" "), wrong, parts: parts.split("|"), extra: extra.split("|"), why });
const basket = (baskets: string[], rows: [string, number, string][]): Sort => ({ baskets, items: rows.map(([text, b, why]) => ({ text, basket: b, why })) });
const match = (why: string, rows: string): Match => ({ why, pairs: rows.split(";").map((x) => x.split("=") as [string, string]) });
/** "राम घर गया ।" style: a mark written straight after a word belongs in the gap after it. */
const punct = (sentence: string, why: string): Punct => {
  const found = sentence.split(" ").map((w) => w.match(/^(.*?)([।?!,]?)$/)!);
  return { words: found.map((x) => x[1]), marks: found.map((x) => x[2]), why };
};

const SABZI: [string, string][] = [["🍅", "टमाटर"], ["🥔", "आलू"], ["🥕", "गाजर"], ["🧅", "प्याज़"], ["🍆", "बैंगन"]];
const DHABA: [string, string][] = [["🫓", "रोटी"], ["🍚", "चावल"], ["🍛", "दाल"], ["🥛", "लस्सी"], ["🍨", "कुल्फ़ी"]];
const TICKET: [string, string][] = [["🎫", "टिकट"], ["🧳", "बक्सा"], ["📰", "अख़बार"], ["🍌", "केला"]];

const spell = (pic: string, en: string, letters: string, extra: string): Spell => ({ pic, en, letters: letters.split("|"), extra: extra.split("|") });
const story = (sentences: string, ask: string, options: string, answer: number, proof: number, why: string): Clue =>
  ({ sentences: sentences.split("|"), ask, options: options.split("|").map((o) => { const [pic, label] = o.split("="); return { pic, label }; }), answer, proof, why });

export const MORE: Activity[] = [
  { id: "pet", topic: "friends", engine: "pet", title: "मेरा पिल्ला", goal: "Look after your puppy. It does what you ask in Hindi.", how: "Listen, then tap or drag the right thing to the puppy.", hint: "दूध is milk, नहलाओ is bathe, सुलाओ is put to sleep, बैठो is sit.",
    rounds: [
      { say: "पिल्ले को दूध पिलाओ।", act: "milk", why: "पिलाओ: give a drink" },
      { say: "पिल्ला, बैठो!", act: "sit", why: "बैठो: sit" },
      { say: "गेंद से खेलो।", act: "ball", why: "खेलो: play" },
      { say: "पिल्ला कीचड़ में गिर गया। अब क्या करोगे?", act: "bath", why: "गंदा पिल्ला नहाएगा" },
      { say: "पिल्ले को भूख लगी है।", act: "food", why: "भूख: hunger" },
      { say: "पिल्ला बहुत थक गया है।", act: "sleep", why: "थका पिल्ला सोएगा" },
    ] },
  { id: "parrot", topic: "friends", engine: "parrot", title: "बोलता तोता", goal: "Teach the parrot Hindi words. It copies you in a funny voice.", how: "Hear the word, then say it to the parrot.", hint: "Press the speaker and listen once more.",
    rounds: [{ pic: "🙏", say: "नमस्ते", en: "hello" }, { pic: "💧", say: "मुझे पानी चाहिए", en: "I want water" }, { pic: "😊", say: "आप कैसे हैं", en: "how are you" }, { pic: "🌟", say: "बहुत बढ़िया", en: "very good" }] },
  { id: "spell", topic: "akshar", engine: "spell", title: "अक्षर पकड़ो", goal: "Spell the word one letter at a time. Every right letter wins a star.", how: "Tap the letters in order.", hint: "Say the word slowly and listen for the first sound.",
    rounds: [spell("🏠", "house", "घ|र", "ध|प"), spell("🥭", "mango", "आ|म", "अ|भ"), spell("🐟", "fish", "म|छ|ली", "च|लि"), spell("🪁", "kite", "प|तं|ग", "त|फ"), spell("🐘", "elephant", "हा|थी", "ह|ती"), spell("🍌", "banana", "के|ला", "कै|खा")] },
  { id: "kahani", topic: "reading", engine: "clue", title: "छोटी कहानियाँ", goal: "Read a short story, answer, and show where the story says so.", how: "First tap your answer. Then tap the line that proves it.", hint: "Find the line that talks about the thing in the question.",
    rounds: [
      story("आज रिया का जन्मदिन है।|माँ ने खीर बनाई।|पापा एक लाल साइकिल लाए।|रिया खुशी से नाच उठी।", "पापा क्या लाए?", "🚲=साइकिल|🪁=पतंग|📕=किताब", 0, 2, "पापा लाल साइकिल लाए"),
      story("सुबह तेज़ बारिश हुई।|गली में पानी भर गया।|चीकू ने काग़ज़ की नाव बनाई।|नाव पानी पर तैरने लगी।", "चीकू ने क्या बनाया?", "✈️=जहाज़|⛵=नाव|🏠=घर", 1, 2, "काग़ज़ की नाव"),
      story("दादाजी ने बगीचे में आम का पौधा लगाया।|मीना रोज़ उसमें पानी डालती है।|एक बकरी पत्ते खाने आई।|मीना ने पौधे के चारों ओर बाड़ लगा दी।", "पत्ते खाने कौन आया?", "🐄=गाय|🐐=बकरी|🐒=बंदर", 1, 2, "बकरी पत्ते खाने आई"),
      story("अली को रात में आसमान देखना पसंद है।|आज आसमान साफ़ था।|उसने सात तारे गिने।|फिर बादल आ गए और तारे छिप गए।", "तारे क्यों छिप गए?", "☀️=धूप|☁️=बादल|🌳=पेड़", 1, 3, "बादलों ने तारे ढक लिए"),
      story("स्कूल में खेल का दिन था।|सोनू दौड़ते हुए गिर गया।|गीता रुकी और उसे उठाया।|सबने गीता के लिए ताली बजाई।", "सोनू की मदद किसने की?", "👧=गीता|👦=सोनू|👨‍🏫=अध्यापक", 0, 2, "गीता ने रुककर उठाया"),
    ] },
  { id: "sabzi", topic: "bazaar", engine: "talk", title: "सब्ज़ी की दुकान", goal: "Help at the vegetable shop: give what is asked for, speak politely and pay.", how: "Listen to the person, then do what they say.", hint: "दो is 2, तीन is 3, चार is 4.",
    rounds: [
      { kind: "say", who: "🧑‍🌾", say: "नमस्ते! आपको क्या चाहिए?", parts: ["मुझे", "सब्ज़ी", "चाहिए"], extra: ["पानी"], why: "मुझे … चाहिए: I want …" },
      { kind: "give", who: "👩", say: "मुझे दो आलू और तीन टमाटर दीजिए।", shelf: SABZI, want: { "आलू": 2, "टमाटर": 3 }, why: "दो आलू, तीन टमाटर" },
      { kind: "give", who: "👴", say: "चार गाजर और एक बैंगन दे दो, बेटा।", shelf: SABZI, want: { "गाजर": 4, "बैंगन": 1 }, why: "चार गाजर, एक बैंगन" },
      { kind: "say", who: "👴", say: "कितने रुपये हुए?", parts: ["सत्रह", "रुपये", "हुए"], extra: ["किलो"], why: "सत्रह is 17" },
      { kind: "pay", who: "👴", say: "सत्रह रुपये लीजिए। पैसे गिनकर दो।", amount: 17, why: "धन्यवाद! 17 रुपये" },
    ] },
  { id: "station", topic: "bazaar", engine: "talk", title: "रेलवे स्टेशन", goal: "Buy a ticket and get on the right train.", how: "Listen to the person, then do what they say.", hint: "कहाँ asks where. कब asks when.",
    rounds: [
      { kind: "say", who: "👨‍✈️", say: "आपको कहाँ जाना है?", parts: ["मुझे", "जयपुर", "जाना", "है"], extra: ["खाना"], why: "कहाँ का जवाब एक जगह है" },
      { kind: "pay", who: "👨‍✈️", say: "टिकट पच्चीस रुपये का है।", amount: 25, why: "पच्चीस is 25" },
      { kind: "give", who: "👨‍✈️", say: "यह लीजिए, अपना टिकट और अख़बार उठाइए।", shelf: TICKET, want: { "टिकट": 1, "अख़बार": 1 }, why: "टिकट और अख़बार" },
      { kind: "say", who: "🧕", say: "क्या आप मेरी मदद करेंगे? प्लेटफ़ॉर्म कहाँ है?", parts: ["प्लेटफ़ॉर्म", "पुल", "के", "पास", "है"], extra: ["खाता"], why: "के पास: near" },
    ] },
  { id: "dhaba", topic: "bazaar", engine: "talk", title: "ढाबा", goal: "You are the waiter. Take the orders and put a mistake right.", how: "Listen to the person, then do what they say.", hint: "Count the things in the order one by one.",
    rounds: [
      { kind: "say", who: "🧔", say: "भैया, क्या-क्या मिलेगा?", parts: ["दाल", "और", "रोटी", "मिलेगी"], extra: ["मिलेगा"], why: "रोटी स्त्रीलिंग है: मिलेगी" },
      { kind: "give", who: "🧔", say: "तीन रोटी और एक दाल लाइए।", shelf: DHABA, want: { "रोटी": 3, "दाल": 1 }, why: "तीन रोटी, एक दाल" },
      { kind: "give", who: "👧", say: "मुझे लस्सी नहीं, दो कुल्फ़ी चाहिए।", shelf: DHABA, want: { "कुल्फ़ी": 2 }, why: "नहीं का मतलब: लस्सी मत लाओ" },
      { kind: "say", who: "👧", say: "अरे! मैंने चावल नहीं मँगाया था।", parts: ["माफ़", "कीजिए"], extra: ["खाइए", "जाइए"], why: "माफ़ कीजिए: sorry" },
    ] },

  { id: "picture", topic: "picture", engine: "scene", title: "अपना चित्र बनाओ", goal: "Make your own picture, then say in Hindi what you made.", how: "Drag or tap a friend into any place. Then build the sentence about your picture.", hint: "Start with who it is, then the place, then के, then where, then है.",
    rounds: [0, 1, 2].map((n) => ({ back: ["🌳🏠", "⛰️🌊", "🏫🌻"][n], things: [["🐱", "बिल्ली"], ["🐶", "कुत्ता"], ["🐦", "चिड़िया"]] as [string, string][],
      spots: ([[["🌳", "पेड़", "के नीचे"], ["🏠", "घर", "के अंदर"], ["🚗", "गाड़ी", "के ऊपर"]], [["⛰️", "पहाड़", "के ऊपर"], ["🚤", "नाव", "के अंदर"], ["🪨", "पत्थर", "के पीछे"]], [["🏫", "स्कूल", "के सामने"], ["🌻", "फूल", "के पास"], ["🪑", "कुर्सी", "के नीचे"]]] as [string, string, string][][])[n] })) },

  { id: "chor", topic: "reading", engine: "clue", title: "जासूस: लड्डू किसने खाया?", goal: "Read the story, find who did it, then point to the proof.", how: "First tap your answer. Then tap the line that proves it.", hint: "Read each line again. Which one is about only one of them?",
    rounds: [
      { sentences: ["रसोई से एक लड्डू गायब है।", "मोनू बाहर खेल रहा था।", "दादी सो रही थीं।", "बिल्ली की मूँछों पर लड्डू का चूरा था।"], ask: "लड्डू किसने खाया?", options: [{ pic: "👦", label: "मोनू" }, { pic: "👵", label: "दादी" }, { pic: "🐱", label: "बिल्ली" }], answer: 2, proof: 3, why: "मूँछों पर चूरा: यही सबूत है" },
      { sentences: ["बगीचे में पानी किसी ने डाला है।", "रीना आज स्कूल में थी।", "पापा के जूते कीचड़ से भरे हैं।", "भैया बीमार होकर लेटा है।"], ask: "पौधों को पानी किसने दिया?", options: [{ pic: "👧", label: "रीना" }, { pic: "👨", label: "पापा" }, { pic: "🧒", label: "भैया" }], answer: 1, proof: 2, why: "गीली मिट्टी से जूतों पर कीचड़ लगा" },
      { sentences: ["मेले में एक लाल गुब्बारा उड़ गया।", "अमन के हाथ में पीला गुब्बारा है।", "नेहा रो रही है और उसके हाथ में सिर्फ़ धागा है।", "रवि जलेबी खा रहा है।"], ask: "गुब्बारा किसका उड़ा?", options: [{ pic: "👦", label: "अमन" }, { pic: "👧", label: "नेहा" }, { pic: "🧒", label: "रवि" }], answer: 1, proof: 2, why: "हाथ में सिर्फ़ धागा बचा" },
    ] },
  { id: "story-order", topic: "reading", engine: "order", title: "कहानी जोड़ो", goal: "The story is mixed up. Put it back in order.", how: "Tap the lines in the order they happened.", hint: "What must happen first for the next thing to happen?",
    rounds: [
      order("🌱", "पौधा कैसे बना?", "बच्चे ने बीज बोया।|फिर रोज़ पानी दिया।|एक दिन अंकुर निकला।|अंत में फूल खिले।", "", "पहले, फिर, एक दिन, अंत में: ये क्रम बताते हैं", " "),
      order("🐦‍⬛", "प्यासा कौआ", "एक कौआ प्यासा था।|उसने घड़े में थोड़ा पानी देखा।|उसने घड़े में कंकड़ डाले।|पानी ऊपर आया और उसने पी लिया।", "", "सूझ-बूझ से हर मुश्किल हल होती है", " "),
    ] },
  { id: "patra", topic: "reading", engine: "order", title: "चिट्ठी लिखो", goal: "Put together a letter asking for a day off school.", how: "Tap the parts of the letter from top to bottom.", hint: "A letter starts with who it is for and ends with who wrote it.",
    rounds: [order("✉️", "छुट्टी का पत्र बनाओ।", "सेवा में, प्रधानाचार्य जी,|विषय: एक दिन की छुट्टी।|महोदय, मुझे बुखार है।|कृपया मुझे आज की छुट्टी दें।|आपका आज्ञाकारी छात्र, रवि", "", "पाने वाला, विषय, बात, निवेदन, भेजने वाला", " ")] },

  { id: "varnamala", topic: "akshar", engine: "order", title: "अक्षरों की रेलगाड़ी", goal: "Hitch the letters to the train in the right order.", how: "Tap the letters in order.", hint: "Say the alphabet aloud from the start.",
    rounds: [order("🚂", "स्वर क्रम से लगाओ।", "अ|आ|इ|ई|उ|ऊ", "", "अ आ इ ई उ ऊ"), order("🚃", "क-वर्ग लगाओ।", "क|ख|ग|घ|ङ", "", "क ख ग घ ङ"), order("🚃", "च-वर्ग लगाओ।", "च|छ|ज|झ|ञ", "", "च छ ज झ ञ"), order("🚋", "क की बारहखड़ी लगाओ।", "क|का|कि|की|कु|कू|के|कै", "", "क का कि की कु कू के कै")] },
  { id: "swar-sort", topic: "akshar", engine: "sort", title: "स्वर या व्यंजन", goal: "Sort the letters into vowels and consonants.", how: "Drag each letter into a basket, or tap both.", hint: "A स्वर can be said on its own, for as long as you like.",
    rounds: [basket(["स्वर", "व्यंजन"], [["अ", 0, "अ स्वर है"], ["क", 1, "क व्यंजन है"], ["ई", 0, "ई स्वर है"], ["म", 1, "म व्यंजन है"], ["ओ", 0, "ओ स्वर है"], ["प", 1, "प व्यंजन है"], ["ए", 0, "ए स्वर है"], ["स", 1, "स व्यंजन है"]])] },
  { id: "sanyukt", topic: "akshar", engine: "transform", title: "जुड़वाँ अक्षर", goal: "Join letters to make words with joined letters.", how: "Build the word from the tiles.", hint: "क् and ष together make क्ष.",
    rounds: [t("क् + ष + मा", "🙏", "क्षमा", "क्ष|मा", "छ|म", "क् + ष = क्ष"), t("प + त् + र", "✉️", "पत्र", "प|त्र", "तर|त", "त् + र = त्र"), t("ज् + ञा + न", "🧠", "ज्ञान", "ज्ञा|न", "गा|ण", "ज् + ञ = ज्ञ"), t("ब + च् + चा", "👶", "बच्चा", "ब|च्चा", "चा|च्छा", "च् + च = च्च")] },
  { id: "shrutlekh", topic: "akshar", engine: "order", title: "सुनो और लिखो", goal: "Dictation: listen to the word and spell it.", how: "Press the speaker, then build the word.", hint: "Play it again and listen for each sound.",
    rounds: [hear("💧", "पानी", "पा|नी", "नि|प"), hear("🪟", "खिड़की", "खि|ड़|की", "खी|कि"), hear("🌙", "चाँद", "चाँ|द", "चा|ध"), hear("🏫", "विद्यालय", "वि|द्या|ल|य", "वी|ध्या")] },

  { id: "vilom", topic: "words", engine: "match", title: "उलटे शब्दों का पुल", goal: "Build the bridge: give each word its opposite (विलोम).", how: "Drag a plank onto its word, or tap the plank and then the word.", hint: "विलोम means opposite: hot and cold.",
    rounds: [match("विलोम: उलटा अर्थ", "दिन=रात;गरम=ठंडा;ऊँचा=नीचा;नया=पुराना"), match("विलोम: उलटा अर्थ", "सच=झूठ;आशा=निराशा;अमीर=ग़रीब;जीत=हार;आकाश=पाताल")] },
  { id: "paryay", topic: "words", engine: "match", title: "एक अर्थ, दो शब्द", goal: "Match words that mean the same (पर्यायवाची).", how: "Drag each word onto its twin.", hint: "Which two could you swap in a sentence?",
    rounds: [match("पर्यायवाची: एक जैसा अर्थ", "पानी=जल;घर=मकान;सूरज=सूर्य;धरती=पृथ्वी;फूल=पुष्प")] },
  { id: "samuh", topic: "words", engine: "match", title: "झुंड और गुच्छे", goal: "Find the group word for each set of things (समूहवाचक).", how: "Drag each group word onto what it holds.", hint: "Animals move in one kind of group, fruit hangs in another.",
    rounds: [match("समूहवाचक संज्ञा", "भेड़ों का=झुंड;अंगूर का=गुच्छा;सैनिकों की=टुकड़ी;लकड़ियों का=गट्ठर;ताश की=गड्डी")] },
  { id: "tatsam", topic: "words", engine: "match", title: "पुराना और नया रूप", goal: "Match each Sanskrit word (तत्सम) to the everyday word (तद्भव).", how: "Drag the everyday word onto the old one.", hint: "Say both. They sound a little alike.",
    rounds: [match("तत्सम से तद्भव", "दुग्ध=दूध;हस्त=हाथ;अग्नि=आग;दंत=दाँत;कर्ण=कान")] },
  { id: "muhavare", topic: "words", engine: "match", title: "मुहावरों का पुल", goal: "Match each idiom to what it really means.", how: "Drag each meaning onto its idiom.", hint: "An idiom does not mean exactly what its words say.",
    rounds: [match("मुहावरे का अर्थ शब्दों से अलग होता है", "आँखों का तारा=बहुत प्यारा;नौ दो ग्यारह होना=भाग जाना;ईद का चाँद होना=बहुत दिनों बाद दिखना"), match("बहुत अच्छे!", "अंगूठा दिखाना=साफ़ मना करना;कमर कसना=तैयार होना;पानी-पानी होना=बहुत शर्मिंदा होना")] },

  { id: "purush", topic: "rules", engine: "sort", title: "कौन बोल रहा है?", goal: "Sort the pronouns (सर्वनाम) by person (पुरुष).", how: "Drag each word into a basket, or tap both.", hint: "उत्तम is the speaker, मध्यम the listener, अन्य someone else.",
    rounds: [basket(["उत्तम पुरुष", "मध्यम पुरुष", "अन्य पुरुष"], [["मैं", 0, "बोलने वाला"], ["हम", 0, "बोलने वाले"], ["तुम", 1, "सुनने वाला"], ["आप", 1, "सुनने वाला"], ["वह", 2, "कोई और"], ["वे", 2, "कोई और"]])] },
  { id: "karak", topic: "rules", engine: "repair", title: "छोटे शब्द, बड़ा काम", goal: "A little joining word (कारक) is wrong. Mend it.", how: "Tap the wrong word, then build the right one.", hint: "ने does it, से is with, पर is on, का shows whose.",
    rounds: [r("राम को आम खाया।", 1, "ने", "से|पर", "करने वाले के साथ ने"), r("मैं कलम में लिखता हूँ।", 2, "से", "ने|का", "साधन के साथ से"), r("किताब मेज़ को है।", 2, "पर", "से|ने", "ऊपर रखी चीज़ के लिए पर"), r("यह सीता से घर है।", 2, "का", "की|को", "किसका घर? सीता का")] },
  { id: "upsarg", topic: "rules", engine: "transform", title: "शब्दों का कड़ाह", goal: "Add a piece in front (उपसर्ग) or behind (प्रत्यय) to brew a new word.", how: "Build the new word from the tiles.", hint: "Say the two pieces quickly, one after the other.",
    rounds: [t("अन + पढ़", "📚", "अनपढ़", "अन|पढ़", "पड़|आन", "अन उपसर्ग है"), t("सु + गंध", "🌹", "सुगंध", "सु|गंध", "सू|गंद", "सु उपसर्ग है: अच्छा"), t("वि + देश", "✈️", "विदेश", "वि|देश", "वी|देस", "वि उपसर्ग है"), t("दुकान + दार", "🏪", "दुकानदार", "दुकान|दार", "वाला|दर", "दार प्रत्यय है"), t("सुंदर + ता", "🌈", "सुंदरता", "सुंदर|ता", "ती|पन", "ता प्रत्यय है")] },
  { id: "sandhi", topic: "rules", engine: "transform", title: "संधि का जादू", goal: "Two words melt into one (संधि). Make the new word.", how: "Build the joined word from the tiles.", hint: "Watch the sounds where the two words meet.",
    rounds: [t("हिम + आलय", "🏔️", "हिमालय", "हि|मा|लय", "म|आ", "अ + आ = आ"), t("विद्या + आलय", "🏫", "विद्यालय", "वि|द्या|लय", "द्य|आ", "आ + आ = आ"), t("सूर्य + उदय", "🌅", "सूर्योदय", "सूर्|यो|दय", "यु|यौ", "अ + उ = ओ"), t("महा + ईश", "🕉️", "महेश", "म|हे|श", "ही|है", "आ + ई = ए"), t("महा + ऋषि", "🧙", "महर्षि", "म|हर्|षि", "हृ|रि", "आ + ऋ = अर्")] },
  { id: "samas", topic: "rules", engine: "match", title: "लंबे से छोटा", goal: "Match each long phrase to its short joined word (समास).", how: "Drag the short word onto the long phrase.", hint: "The short word keeps the most important sounds.",
    rounds: [match("समास: कई शब्दों से एक छोटा शब्द", "राजा का पुत्र=राजपुत्र;रसोई के लिए घर=रसोईघर;माता और पिता=माता-पिता;नीला है जो कमल=नीलकमल;तीन लोकों का समूह=त्रिलोक")] },
  { id: "viram", topic: "rules", engine: "punct", title: "चिह्न लगाओ", goal: "The sentences have lost their punctuation marks. Put them back.", how: "Drag a mark into a box, or tap the mark and then the box. Then press Check.", hint: "A question ends with ?, a surprise with !, a plain sentence with ।",
    rounds: [punct("मेरा नाम रवि है।", "बात पूरी हुई: पूर्ण विराम"), punct("तुम कहाँ जा रहे हो?", "सवाल: प्रश्न चिह्न"), punct("वाह! कितना सुंदर फूल है।", "हैरानी: विस्मय चिह्न"), punct("मुझे आम, केला और सेब पसंद हैं।", "सूची में अल्प विराम")] },
  { id: "vakya", topic: "rules", engine: "order", title: "वाक्य मशीन", goal: "Make sentences that run properly.", how: "Tap the words in order.", hint: "In Hindi the action word usually comes last.",
    rounds: [words("🥭", "बच्चा मीठा आम खाता है", "कर्ता, फिर कर्म, अंत में क्रिया"), words("🏫", "हम सुबह स्कूल जाते हैं", "क्रिया अंत में"), words("📖", "दादी रात को कहानी सुनाती हैं", "कौन, कब, क्या, क्रिया")] },
  { id: "alankar", topic: "poetry", engine: "sort", title: "कविता के गहने", goal: "Sort the lines by their ornament (अलंकार).", how: "Drag each line into a box, or tap both.", hint: "सा or जैसा compares. Repeated first sounds are अनुप्रास. A thing acting like a person is मानवीकरण.",
    rounds: [basket(["उपमा", "अनुप्रास", "मानवीकरण"], [["चाँद सा मुख", 0, "सा से तुलना: उपमा"], ["काली कोयल कूक रही", 1, "क बार-बार: अनुप्रास"], ["हवा गुनगुनाती है", 2, "हवा इंसान जैसी: मानवीकरण"], ["फूल जैसा कोमल", 0, "जैसा से तुलना: उपमा"], ["चंदू के चाचा चले", 1, "च बार-बार: अनुप्रास"], ["सूरज मुस्कुराया", 2, "सूरज इंसान जैसा: मानवीकरण"]])] },
];
