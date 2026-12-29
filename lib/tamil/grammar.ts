// The adventure map in Tamil: the same activity ids and engines as lib/hindi/grammar, with content written for Tamil.
// A Tamil speaker has not yet reviewed it.
import type { Clue, Match, Order, Punct, Spell } from "../hindi/adventure";
import type { Activity, Command, Matra, Repair, Sort, Transform } from "../hindi/grammar";

export const TA_TOPICS: { id: string; world: string; hi: string; en: string }[] = [
  { id: "akshar", world: "எழுத்து நகரம்", hi: "எழுத்துகள்", en: "Letters and spelling" },
  { id: "matra", world: "எழுத்து நகரம்", hi: "உயிர்மெய்க் குறிகள்", en: "Vowel signs" },
  { id: "bazaar", world: "பேச்சுச் சந்தை", hi: "உரையாடல்", en: "Role-play" },
  { id: "friends", world: "பேச்சுச் சந்தை", hi: "என் நண்பர்கள்", en: "Pet and parrot" },
  { id: "picture", world: "பேச்சுச் சந்தை", hi: "பட விளக்கம்", en: "Describe your picture" },
  { id: "sthan", world: "பேச்சுச் சந்தை", hi: "இடம், கட்டளை", en: "Places and instructions" },
  { id: "words", world: "சொல் காடு", hi: "சொல் வளம்", en: "Word power" },
  { id: "ling", world: "இலக்கணக் கோட்டை", hi: "பால்", en: "Gender" },
  { id: "vachan", world: "இலக்கணக் கோட்டை", hi: "ஒருமை, பன்மை", en: "One and many" },
  { id: "shabd", world: "இலக்கணக் கோட்டை", hi: "பெயர், வினை, பண்பு", en: "Kinds of words" },
  { id: "kaal", world: "இலக்கணக் கோட்டை", hi: "காலம்", en: "Time (tense)" },
  { id: "rules", world: "இலக்கணக் கோட்டை", hi: "வாக்கிய, சொல் விதிகள்", en: "Sentence and word rules" },
  { id: "reading", world: "கதைத் தீவு", hi: "படித்தல், எழுதுதல்", en: "Reading and writing" },
  { id: "poetry", world: "இலக்கிய உலகம்", hi: "அணிகள்", en: "Poetry" },
];

export const TA_THINGS: Record<string, string> = { "பந்து": "⚽", "புத்தகம்": "📕", "ஆப்பிள்": "🍎", "பூனை": "🐱" };
export const TA_PLACES: { id: string; label: string }[] = [
  { id: "table-top", label: "மேசை மேல்" }, { id: "chair-top", label: "நாற்காலி மேல்" }, { id: "bed-top", label: "கட்டில் மேல்" },
  { id: "table-under", label: "மேசை கீழே" }, { id: "chair-under", label: "நாற்காலி கீழே" }, { id: "bed-under", label: "கட்டில் கீழே" },
  { id: "box-in", label: "பெட்டி உள்ளே" }, { id: "box-beside", label: "பெட்டி பக்கத்தில்" },
];
export const TA_ACTS: [id: string, pic: string, word: string][] = [["milk", "🥛", "பால்"], ["food", "🫓", "ரொட்டி"], ["ball", "⚽", "பந்து"], ["bath", "🛁", "குளியல்"], ["sleep", "🛏️", "தூக்கம்"], ["sit", "🪑", "உட்கார்"], ["jump", "⬆️", "குதி"], ["dance", "🎵", "ஆடு"]];

export const TA_EXPLAIN: Record<string, [easy: string, more: string]> = {
  akshar: ["Letters are the building blocks. Join them and you get words.", "Tamil has vowels (உயிர் எழுத்துகள்) and consonants (மெய் எழுத்துகள்). A dot on top (புள்ளி) makes a consonant with no vowel."],
  matra: ["A little mark changes a letter's sound: க becomes கா.", "Joining a consonant and a vowel gives an உயிர்மெய் letter. Some marks sit after the letter, some before it (கெ) and some on both sides (கொ)."],
  bazaar: ["Ask nicely, listen well and count.", "நீங்கள் is polite and நீ is friendly. எனக்கு … வேண்டும் means I want, and …கொடுங்கள் is a polite request."],
  friends: ["Say it in Tamil and your friend listens.", "Commands change with politeness: உட்கார் to a friend, உட்காருங்கள் to an elder."],
  picture: ["Say who is where.", "The order is: who, then the place (மரம்), then மேல், கீழே or உள்ளே, then இருக்கிறது."],
  sthan: ["மேல் is on, கீழே is under, உள்ளே is in.", "Place words follow the noun: மேசை கீழே. The verb at the end gives the instruction."],
  words: ["Some words are friends and some are opposites.", "எதிர்ச்சொற்கள் are opposites, பல சொற்கள் can share one meaning, and a மரபுத்தொடர் means something beyond its words."],
  ling: ["சிறுவன் is a he word. சிறுமி is a she word.", "Tamil has ஆண்பால் (one man), பெண்பால் (one woman), பலர்பால் (people) and ஒன்றன்பால் (an animal or thing). One man வந்தான், one woman வந்தாள், one animal or thing வந்தது."],
  vachan: ["One மரம், two மரங்கள்.", "ஒருமை is one and பன்மை is many. Most words add கள், and some change a little: கல் becomes கற்கள்."],
  shabd: ["Names, doing words and describing words.", "பெயர்ச்சொல் names something, வினைச்சொல் is an action and பண்புச்சொல் tells what a noun is like."],
  kaal: ["Before, now and later.", "The verb shows the time: சென்றான் (past), செல்கிறான் (present), செல்வான் (future)."],
  rules: ["Little pieces make a sentence say the right thing.", "வேற்றுமை endings show who did what, a பகுதி takes a விகுதி behind it, and புணர்ச்சி joins two words into one."],
  reading: ["Read, then look back to find the answer.", "Good readers point to the sentence that proves their answer instead of guessing."],
  poetry: ["Poems dress up words to make them pretty.", "அணிகள் are ornaments: உவமை compares, மோனை repeats a first sound and ஆளுமை makes a thing act like a person."],
};

const t = (from: string, pic: string, to: string, parts: string, extra: string, why: string): Transform => ({ from, pic, to, parts: parts.split("|"), extra: extra.split("|"), why });
const m = (pic: string, en: string, slots: string): Matra => ({ pic, en, slots: slots.split("|").map((s) => s.split("+") as [string, string]) });
const r = (sentence: string, wrong: number, parts: string, extra: string, why: string): Repair => ({ words: sentence.split(" "), wrong, parts: parts.split("|"), extra: extra.split("|"), why });
const c = (say: string, thing: string, place: string, why: string): Command => ({ say, thing, place, why });
const basket = (baskets: string[], rows: [string, number, string][]): Sort => ({ baskets, items: rows.map(([text, b, why]) => ({ text, basket: b, why })) });
const order = (pic: string, ask: string, parts: string, extra: string, why: string, gap: "" | " " = "", say?: string): Order =>
  ({ pic, ask, parts: parts.split("|"), extra: extra ? extra.split("|") : [], why, gap, say });
const words = (pic: string, sentence: string, why: string) => order(pic, "சொற்களைச் சரியான வரிசையில் வை.", sentence.replaceAll(" ", "|"), "", why, " ");
const hear = (pic: string, word: string, parts: string, extra: string) => order(pic, "கேட்டு எழுது.", parts, extra, `${word}: சரியாக எழுதினாய்!`, "", word);
const match = (why: string, rows: string): Match => ({ why, pairs: rows.split(";").map((x) => x.split("=") as [string, string]) });
const punct = (sentence: string, why: string): Punct => {
  const found = sentence.split(" ").map((w) => w.match(/^(.*?)([.?!,]?)$/)!);
  return { words: found.map((x) => x[1]), marks: found.map((x) => x[2]), why };
};
const spell = (pic: string, en: string, letters: string, extra: string): Spell => ({ pic, en, letters: letters.split("|"), extra: extra.split("|") });
const story = (sentences: string, ask: string, options: string, answer: number, proof: number, why: string): Clue =>
  ({ sentences: sentences.split("|"), ask, options: options.split("|").map((o) => { const [pic, label] = o.split("="); return { pic, label }; }), answer, proof, why });

const SABZI: [string, string][] = [["🍅", "தக்காளி"], ["🥔", "உருளைக்கிழங்கு"], ["🥕", "கேரட்"], ["🧅", "வெங்காயம்"], ["🍆", "கத்தரிக்காய்"]];
const HOTEL: [string, string][] = [["⚪", "இட்லி"], ["🫓", "தோசை"], ["🍩", "வடை"], ["☕", "காபி"], ["🍨", "பாயசம்"]];
const TICKET: [string, string][] = [["🎫", "பயணச்சீட்டு"], ["🧳", "பை"], ["📰", "இதழ்"], ["🍌", "வாழைப்பழம்"]];

export const TA_ACTIVITIES: Activity[] = [
  { id: "matra-build", topic: "matra", engine: "matra", title: "குறித் தொழிற்சாலை", goal: "Put the right vowel signs on the letters to make the word for the picture.", how: "Tap a letter, then tap a vowel sign.", hint: "Say the word slowly. Which vowel do you hear after each letter?",
    rounds: [m("🦜", "parrot", "க+ி|ள+ி"), m("🐅", "tiger", "ப+ு|ல+ி"), m("🐘", "elephant", "ய+ா|ன+ை"), m("🐱", "cat", "ப+ூ|ன+ை"), m("🦚", "peacock", "ம+|ய+ி|ல+்"), m("🐟", "fish", "ம+ீ|ன+்"), m("🐒", "monkey", "க+ு|ர+|ங+்|க+ு")] },

  { id: "ling-sort", topic: "ling", engine: "sort", title: "மூன்று கூடைகள்", goal: "Sort the words: ஆண்பால் (a man or boy), பெண்பால் (a woman or girl) or ஒன்றன்பால் (an animal or thing).", how: "Drag each word into a basket, or tap the word and then the basket.", hint: "Is it a man or boy, a woman or girl, or an animal or thing?",
    rounds: [basket(["ஆண்பால்", "பெண்பால்", "ஒன்றன்பால்"], [["சிறுவன்", 0, "சிறுவன் வந்தான்"], ["அரசி", 1, "அரசி ஒரு பெண்"], ["நாய்", 2, "நாய் ஒரு விலங்கு"], ["அப்பா", 0, "அப்பா ஓர் ஆண்"], ["அக்கா", 1, "அக்கா ஒரு பெண்"], ["மரம்", 2, "மரம் ஒரு தாவரம்"], ["தம்பி", 0, "தம்பி வந்தான்"], ["பாட்டி", 1, "பாட்டி ஒரு பெண்"], ["புத்தகம்", 2, "புத்தகம் ஒரு பொருள்"]])] },
  { id: "ling-change", topic: "ling", engine: "transform", title: "மந்திரக் கோல்", goal: "Change each he word into its she word.", how: "Build the new word from the tiles.", hint: "Many she words end in ி.",
    rounds: [t("சிறுவன்", "👦", "சிறுமி", "சிறு|மி", "வி|மீ", "சிறுவன் → சிறுமி"), t("அரசன்", "🤴", "அரசி", "அர|சி", "சீ|ச", "அரசன் → அரசி"), t("அண்ணன்", "👨", "அக்கா", "அக்|கா", "க|கீ", "அண்ணன் → அக்கா"), t("தோழன்", "🧑", "தோழி", "தோ|ழி", "ளி|லி", "தோழன் → தோழி"), t("மாணவன்", "🎒", "மாணவி", "மாண|வி", "வீ|பி", "மாணவன் → மாணவி"), t("தலைவன்", "🎤", "தலைவி", "தலை|வி", "வீ|வா", "தலைவன் → தலைவி")] },

  { id: "vachan-change", topic: "vachan", engine: "transform", title: "ஒன்றிலிருந்து பல", goal: "One has become many. Make the word for many.", how: "Build the word for many from the tiles.", hint: "Listen to the end of the word when you say இரண்டு before it.",
    rounds: [t("சிறுவன்", "👦👦", "சிறுவர்கள்", "சிறுவர்|கள்", "வன்|கல்", "ஒரு சிறுவன், இரு சிறுவர்கள்"), t("புத்தகம்", "📕📕", "புத்தகங்கள்", "புத்தகங்|கள்", "கம்|கல்", "ஒரு புத்தகம், இரண்டு புத்தகங்கள்"), t("பூனை", "🐱🐱", "பூனைகள்", "பூனை|கள்", "களை|கல்", "இரண்டு பூனைகள்"), t("கல்", "🪨🪨", "கற்கள்", "கற்|கள்", "கல்|கல்கள்", "ல் மாறும்: கல் → கற்கள்"), t("மரம்", "🌳🌳", "மரங்கள்", "மரங்|கள்", "மரம்|கல்", "ஒரு மரம், இரண்டு மரங்கள்"), t("பூ", "🌸🌸", "பூக்கள்", "பூக்|கள்", "பூ|கல்", "ஒரு பூ, இரண்டு பூக்கள்")] },

  { id: "shabd-sort", topic: "shabd", engine: "sort", title: "சொல் வீடுகள்", goal: "Send each word home: a name (பெயர்ச்சொல்), an action (வினைச்சொல்) or a describing word (பண்புச்சொல்).", how: "Drag each word into a house, or tap the word and then the house.", hint: "Can you do it? Then it is a வினைச்சொல். Does it tell what something is like? Then it is a பண்புச்சொல்.",
    rounds: [basket(["பெயர்ச்சொல்", "வினைச்சொல்", "பண்புச்சொல்"], [["மாம்பழம்", 0, "மாம்பழம் ஒரு பழத்தின் பெயர்"], ["ஓடு", 1, "ஓடுதல் ஒரு செயல்"], ["சிவந்த", 2, "சிவந்த நிறத்தைச் சொல்கிறது"], ["பூனை", 0, "பூனை ஒரு விலங்கின் பெயர்"], ["படி", 1, "படித்தல் ஒரு செயல்"], ["பெரிய", 2, "பெரிய அளவைச் சொல்கிறது"], ["பள்ளி", 0, "பள்ளி ஓர் இடத்தின் பெயர்"], ["சிரி", 1, "சிரித்தல் ஒரு செயல்"], ["இனிய", 2, "இனிய சுவையைச் சொல்கிறது"]])] },

  { id: "kaal-sort", topic: "kaal", engine: "sort", title: "கால வண்டி", goal: "Load each sentence on the right coach: past, present or future.", how: "Drag each sentence into a coach, or tap the sentence and then the coach.", hint: "Look at the last word: சென்றான் is past, செல்கிறான் is now, செல்வான் is later.",
    rounds: [basket(["இறந்தகாலம்", "நிகழ்காலம்", "எதிர்காலம்"], [["அவன் விளையாடினான்.", 0, "விளையாடினான்: முடிந்த நேரம்"], ["பறவை பறக்கிறது.", 1, "பறக்கிறது: இப்போது"], ["நாங்கள் நாளை சந்தைக்குச் செல்வோம்.", 2, "செல்வோம்: வரப்போகும் நேரம்"], ["நான் கடிதம் எழுதினேன்.", 0, "எழுதினேன்: வேலை முடிந்தது"], ["குழந்தைகள் விளையாடுகிறார்கள்.", 1, "விளையாடுகிறார்கள்: இப்போது நடக்கிறது"], ["அவள் நாளை பாடுவாள்.", 2, "நாளை பாடுவாள்: வரப்போகும் நேரம்"]])] },

  { id: "ling-repair", topic: "ling", engine: "repair", title: "வாக்கியப் பழுது", goal: "One word in each sentence is broken. Find it and mend it.", how: "Tap the wrong word, then build the right one.", hint: "Who is the sentence about: a man, a woman, or an animal or thing?",
    rounds: [r("சிறுமி சோறு சாப்பிடுகிறான்.", 2, "சாப்பிடு|கிறாள்", "கிறான்|கிறது", "சிறுமி என்பதால் சாப்பிடுகிறாள்"), r("மயில் அழகாக ஆடுகிறான்.", 2, "ஆடு|கிறது", "கிறான்|கிறாள்", "மயில் பறவை, ஆகவே ஆடுகிறது"), r("அண்ணன் பாட்டு பாடுகிறாள்.", 2, "பாடு|கிறான்", "கிறாள்|கிறது", "அண்ணன் ஆண், ஆகவே பாடுகிறான்"), r("பசு புல் தின்கிறான்.", 2, "தின்|கிறது", "கிறான்|கிறாள்", "பசு என்பதால் தின்கிறது"), r("பாட்டி கதை சொல்கிறது.", 2, "சொல்|கிறார்", "கிறது|கிறேன்", "பாட்டி பெரியவர், ஆகவே சொல்கிறார்")] },
  { id: "vachan-repair", topic: "vachan", engine: "repair", title: "எண்ணிக்கைக் குழப்பம்", goal: "One word does not match how many there are. Mend it.", how: "Tap the wrong word, then build the right one.", hint: "Is it one or more than one?",
    rounds: [r("மேசை மேல் இரண்டு புத்தகம் உள்ளன.", 3, "புத்தகங்|கள்", "கம்|கல்", "இரண்டு, உள்ளன: புத்தகங்கள்"), r("இரண்டு சிறுவன் விளையாடுகிறார்கள்.", 1, "சிறுவர்|கள்", "வன்|கல்", "இரண்டு என்பதால் சிறுவர்கள்"), r("குழந்தைகள் திடலில் விளையாடுகிறான்.", 2, "விளையாடு|கிறார்கள்", "கிறான்|கிறது", "குழந்தைகள் பலர், ஆகவே விளையாடுகிறார்கள்"), r("மூன்று பறவை பறக்கின்றன.", 1, "பறவை|கள்", "களை|கல்", "மூன்று என்பதால் பறவைகள்")] },

  { id: "sthan-room", topic: "sthan", engine: "room", title: "அறையை ஒழுங்குபடுத்து", goal: "Grandma is tidying the room. Do what she says.", how: "Drag a thing to its place, or tap the thing and then the place.", hint: "மேல் is on top, கீழே is under, உள்ளே is inside, பக்கத்தில் is beside.",
    rounds: [c("பந்தை மேசை கீழே வை.", "பந்து", "table-under", "கீழே: under"), c("புத்தகத்தை நாற்காலி மேல் வை.", "புத்தகம்", "chair-top", "மேல்: on top"), c("ஆப்பிளைப் பெட்டி உள்ளே வை.", "ஆப்பிள்", "box-in", "உள்ளே: inside"), c("பூனையைக் கட்டில் மேல் உட்காரவை.", "பூனை", "bed-top", "உட்காரவை: make it sit"), c("பந்தைப் பெட்டி பக்கத்தில் வை.", "பந்து", "box-beside", "பக்கத்தில்: beside"), c("புத்தகத்தைக் கட்டில் கீழே வை.", "புத்தகம்", "bed-under", "கீழே: under")] },

  { id: "pet", topic: "friends", engine: "pet", title: "என் நாய்க்குட்டி", goal: "Look after your puppy. It does what you ask in Tamil.", how: "Listen, then tap or drag the right thing to the puppy.", hint: "பால் is milk, குளியல் is bath, தூக்கம் is sleep, உட்கார் is sit.",
    rounds: [
      { say: "நாய்க்குட்டிக்குப் பால் கொடு.", act: "milk", why: "பால் கொடு: give milk" },
      { say: "செல்லமே, உட்கார்!", act: "sit", why: "உட்கார்: sit" },
      { say: "பந்தை வைத்து விளையாடு.", act: "ball", why: "விளையாடு: play" },
      { say: "நாய்க்குட்டி சேற்றில் விழுந்தது. இப்போது என்ன செய்வாய்?", act: "bath", why: "அழுக்கானால் குளியல்" },
      { say: "நாய்க்குட்டிக்குப் பசிக்கிறது.", act: "food", why: "பசி: hunger" },
      { say: "நாய்க்குட்டி மிகவும் களைத்துவிட்டது.", act: "sleep", why: "களைத்த நாய்க்குட்டி தூங்கும்" },
    ] },
  { id: "parrot", topic: "friends", engine: "parrot", title: "பேசும் கிளி", goal: "Teach the parrot Tamil words. It copies you in a funny voice.", how: "Hear the word, then say it to the parrot.", hint: "Press the speaker and listen once more.",
    rounds: [{ pic: "🙏", say: "வணக்கம்", en: "hello" }, { pic: "💧", say: "எனக்குத் தண்ணீர் வேண்டும்", en: "I want water" }, { pic: "😊", say: "நீங்கள் எப்படி இருக்கிறீர்கள்", en: "how are you" }, { pic: "🌟", say: "மிகவும் நன்று", en: "very good" }] },
  { id: "spell", topic: "akshar", engine: "spell", title: "எழுத்தைப் பிடி", goal: "Spell the word one letter at a time. Every right letter wins a star.", how: "Tap the letters in order.", hint: "Say the word slowly and listen for the first sound.",
    rounds: [spell("🏠", "house", "வீ|டு", "வி|டூ"), spell("🥭", "mango", "மா|ம்|ப|ழ|ம்", "ம|ள"), spell("🐟", "fish", "மீ|ன்", "மி|ண்"), spell("🦚", "peacock", "ம|யி|ல்", "யீ|ள்"), spell("🐘", "elephant", "யா|னை", "ய|னே"), spell("🐄", "cow", "ப|சு", "பா|சூ")] },
  { id: "kahani", topic: "reading", engine: "clue", title: "சிறு கதைகள்", goal: "Read a short story, answer, and show where the story says so.", how: "First tap your answer. Then tap the line that proves it.", hint: "Find the line that talks about the thing in the question.",
    rounds: [
      story("இன்று ரியாவின் பிறந்தநாள்.|அம்மா பாயசம் செய்தார்.|அப்பா ஒரு சிவப்பு மிதிவண்டி வாங்கி வந்தார்.|ரியா மகிழ்ச்சியில் குதித்தாள்.", "அப்பா என்ன வாங்கி வந்தார்?", "🚲=மிதிவண்டி|🪁=பட்டம்|📕=புத்தகம்", 0, 2, "அப்பா சிவப்பு மிதிவண்டி வாங்கினார்"),
      story("காலையில் பெரிய மழை பெய்தது.|தெருவில் தண்ணீர் நிறைந்தது.|சீனு காகிதப் படகு செய்தான்.|படகு தண்ணீரில் மிதந்தது.", "சீனு என்ன செய்தான்?", "✈️=விமானம்|⛵=படகு|🏠=வீடு", 1, 2, "காகிதப் படகு"),
      story("தாத்தா தோட்டத்தில் மாங்கன்று நட்டார்.|மீனா தினமும் அதற்குத் தண்ணீர் ஊற்றுகிறாள்.|ஓர் ஆடு இலைகளைத் தின்ன வந்தது.|மீனா செடியைச் சுற்றி வேலி போட்டாள்.", "இலைகளைத் தின்ன வந்தது யார்?", "🐄=பசு|🐐=ஆடு|🐒=குரங்கு", 1, 2, "ஆடு இலைகளைத் தின்ன வந்தது"),
      story("அலிக்கு இரவு வானத்தைப் பார்க்கப் பிடிக்கும்.|இன்று வானம் தெளிவாக இருந்தது.|அவன் ஏழு விண்மீன்களை எண்ணினான்.|பிறகு மேகம் வந்து விண்மீன்களை மறைத்தது.", "விண்மீன்கள் ஏன் தெரியவில்லை?", "☀️=வெயில்|☁️=மேகம்|🌳=மரம்", 1, 3, "மேகம் விண்மீன்களை மறைத்தது"),
      story("பள்ளியில் விளையாட்டு நாள்.|சோனு ஓடும்போது விழுந்தான்.|கீதா நின்று அவனைத் தூக்கினாள்.|எல்லோரும் கீதாவுக்குக் கைதட்டினார்கள்.", "சோனுவுக்கு உதவியது யார்?", "👧=கீதா|👦=சோனு|👨‍🏫=ஆசிரியர்", 0, 2, "கீதா நின்று தூக்கினாள்"),
    ] },
  { id: "sabzi", topic: "bazaar", engine: "talk", title: "காய்கறிக் கடை", goal: "Help at the vegetable shop: give what is asked for, speak politely and pay.", how: "Listen to the person, then do what they say.", hint: "இரண்டு is 2, மூன்று is 3, நான்கு is 4.",
    rounds: [
      { kind: "say", who: "🧑‍🌾", say: "வணக்கம்! உங்களுக்கு என்ன வேண்டும்?", parts: ["எனக்கு", "காய்கறிகள்", "வேண்டும்"], extra: ["தண்ணீர்"], why: "எனக்கு … வேண்டும்: I want …" },
      { kind: "give", who: "👩", say: "எனக்கு இரண்டு உருளைக்கிழங்கு, மூன்று தக்காளி கொடுங்கள்.", shelf: SABZI, want: { "உருளைக்கிழங்கு": 2, "தக்காளி": 3 }, why: "இரண்டு உருளைக்கிழங்கு, மூன்று தக்காளி" },
      { kind: "give", who: "👴", say: "நான்கு கேரட், ஒரு கத்தரிக்காய் கொடு, கண்ணா.", shelf: SABZI, want: { "கேரட்": 4, "கத்தரிக்காய்": 1 }, why: "நான்கு கேரட், ஒரு கத்தரிக்காய்" },
      { kind: "say", who: "👴", say: "எவ்வளவு ரூபாய் ஆனது?", parts: ["பதினேழு", "ரூபாய்", "ஆனது"], extra: ["கிலோ"], why: "பதினேழு is 17" },
      { kind: "pay", who: "👴", say: "பதினேழு ரூபாய் வாங்கிக்கொள். எண்ணிக் கொடு.", amount: 17, why: "நன்றி! 17 ரூபாய்" },
    ] },
  { id: "station", topic: "bazaar", engine: "talk", title: "தொடர்வண்டி நிலையம்", goal: "Buy a ticket and get on the right train.", how: "Listen to the person, then do what they say.", hint: "எங்கே asks where. எப்போது asks when.",
    rounds: [
      { kind: "say", who: "👨‍✈️", say: "நீங்கள் எங்கே செல்ல வேண்டும்?", parts: ["நான்", "மதுரைக்குச்", "செல்ல வேண்டும்"], extra: ["சாப்பாடு"], why: "எங்கே என்றால் பதில் ஓர் ஊர்" },
      { kind: "pay", who: "👨‍✈️", say: "பயணச்சீட்டு இருபத்தைந்து ரூபாய்.", amount: 25, why: "இருபத்தைந்து is 25" },
      { kind: "give", who: "👨‍✈️", say: "உங்கள் பயணச்சீட்டு, இதழ் எடுத்துக்கொள்ளுங்கள்.", shelf: TICKET, want: { "பயணச்சீட்டு": 1, "இதழ்": 1 }, why: "பயணச்சீட்டு, இதழ்" },
      { kind: "say", who: "🧕", say: "உதவுவீர்களா? நடைமேடை எங்கே இருக்கிறது?", parts: ["நடைமேடை", "பாலத்தின்", "பக்கத்தில்", "இருக்கிறது"], extra: ["சாப்பிடு"], why: "பக்கத்தில்: near" },
    ] },
  { id: "dhaba", topic: "bazaar", engine: "talk", title: "சிற்றுண்டிக் கடை", goal: "You are the waiter. Take the orders and put a mistake right.", how: "Listen to the person, then do what they say.", hint: "Count the things in the order one by one.",
    rounds: [
      { kind: "say", who: "🧔", say: "தம்பி, என்னென்ன கிடைக்கும்?", parts: ["இட்லி", "மற்றும்", "தோசை", "கிடைக்கும்"], extra: ["கிடைப்பான்"], why: "உணவுகள்: கிடைக்கும்" },
      { kind: "give", who: "🧔", say: "மூன்று இட்லி, ஒரு வடை கொடுங்கள்.", shelf: HOTEL, want: { "இட்லி": 3, "வடை": 1 }, why: "மூன்று இட்லி, ஒரு வடை" },
      { kind: "give", who: "👧", say: "எனக்குக் காபி வேண்டாம், இரண்டு பாயசம் வேண்டும்.", shelf: HOTEL, want: { "பாயசம்": 2 }, why: "வேண்டாம் என்றால்: காபி கொண்டுவராதே" },
      { kind: "say", who: "👧", say: "அடடா! நான் தோசை கேட்கவில்லை.", parts: ["மன்னிக்கவும்"], extra: ["சாப்பிடுங்கள்", "போங்கள்"], why: "மன்னிக்கவும்: sorry" },
    ] },

  { id: "picture", topic: "picture", engine: "scene", title: "உன் படத்தை உருவாக்கு", goal: "Make your own picture, then say in Tamil what you made.", how: "Drag or tap a friend into any place. Then build the sentence about your picture.", hint: "Start with who it is, then the place, then where, then இருக்கிறது.",
    rounds: [0, 1, 2].map((n) => ({ back: ["🌳🏠", "⛰️🌊", "🏫🌻"][n], things: [["🐱", "பூனை"], ["🐶", "நாய்"], ["🐦", "குருவி"]] as [string, string][],
      spots: ([[["🌳", "மரத்தின்", "கீழே"], ["🏠", "வீட்டின்", "உள்ளே"], ["🚗", "வண்டி", "மேல்"]], [["⛰️", "மலை", "மேல்"], ["🚤", "படகின்", "உள்ளே"], ["🪨", "பாறையின்", "பின்னால்"]], [["🏫", "பள்ளியின்", "முன்னால்"], ["🌻", "பூவின்", "பக்கத்தில்"], ["🪑", "நாற்காலி", "கீழே"]]] as [string, string, string][][])[n] })) },

  { id: "chor", topic: "reading", engine: "clue", title: "துப்பறிவு: லட்டு சாப்பிட்டது யார்?", goal: "Read the story, find who did it, then point to the proof.", how: "First tap your answer. Then tap the line that proves it.", hint: "Read each line again. Which one is about only one of them?",
    rounds: [
      { sentences: ["சமையலறையில் ஒரு லட்டு காணவில்லை.", "மோனு வெளியே விளையாடுகிறான்.", "பாட்டி தூங்குகிறார்.", "பூனையின் மீசையில் லட்டுத் தூள் ஒட்டியிருக்கிறது."], ask: "லட்டு சாப்பிட்டது யார்?", options: [{ pic: "👦", label: "மோனு" }, { pic: "👵", label: "பாட்டி" }, { pic: "🐱", label: "பூனை" }], answer: 2, proof: 3, why: "மீசையில் தூள்: இதுவே சான்று" },
      { sentences: ["தோட்டத்துக்கு யாரோ தண்ணீர் ஊற்றினார்கள்.", "ரீனா இன்று பள்ளியில் இருக்கிறாள்.", "அப்பாவின் செருப்பில் சேறு ஒட்டியிருக்கிறது.", "தம்பி காய்ச்சலில் படுத்திருக்கிறான்."], ask: "செடிகளுக்குத் தண்ணீர் ஊற்றியது யார்?", options: [{ pic: "👧", label: "ரீனா" }, { pic: "👨", label: "அப்பா" }, { pic: "🧒", label: "தம்பி" }], answer: 1, proof: 2, why: "ஈர மண்ணால் செருப்பில் சேறு" },
      { sentences: ["திருவிழாவில் ஒரு சிவப்புப் பலூன் பறந்துவிட்டது.", "அமர் கையில் மஞ்சள் பலூன் இருக்கிறது.", "நேகா அழுகிறாள், அவள் கையில் நூல் மட்டுமே இருக்கிறது.", "ரவி ஜிலேபி சாப்பிடுகிறான்."], ask: "யாருடைய பலூன் பறந்தது?", options: [{ pic: "👦", label: "அமர்" }, { pic: "👧", label: "நேகா" }, { pic: "🧒", label: "ரவி" }], answer: 1, proof: 2, why: "கையில் நூல் மட்டுமே மிஞ்சியது" },
    ] },
  { id: "story-order", topic: "reading", engine: "order", title: "கதையைக் கோர்", goal: "The story is mixed up. Put it back in order.", how: "Tap the lines in the order they happened.", hint: "What must happen first for the next thing to happen?",
    rounds: [
      order("🌱", "செடி எப்படி வளர்ந்தது?", "பாப்பா விதை நட்டாள்.|பிறகு தினமும் தண்ணீர் ஊற்றினாள்.|ஒரு நாள் முளை வந்தது.|கடைசியில் பூ பூத்தது.", "", "முதலில், பிறகு, ஒரு நாள், கடைசியில்: இவை வரிசையைச் சொல்கின்றன", " "),
      order("🐦‍⬛", "தாகமான காகம்", "ஒரு காகத்துக்குத் தாகம் எடுத்தது.|அது பானையில் கொஞ்சம் தண்ணீர் பார்த்தது.|அது பானையில் கற்களைப் போட்டது.|தண்ணீர் மேலே வந்தது, அது குடித்தது.", "", "அறிவால் சிக்கல் தீரும்", " "),
    ] },
  { id: "patra", topic: "reading", engine: "order", title: "கடிதம் எழுது", goal: "Put together a letter asking for a day off school.", how: "Tap the parts of the letter from top to bottom.", hint: "A letter starts with who it is for and ends with who wrote it.",
    rounds: [order("✉️", "விடுப்புக் கடிதம் உருவாக்கு.", "தலைமை ஆசிரியர் அவர்களுக்கு,|பொருள்: ஒரு நாள் விடுப்பு.|ஐயா, எனக்குக் காய்ச்சல்.|தயவுசெய்து இன்று விடுப்பு தாருங்கள்.|தங்கள் கீழ்ப்படிந்த மாணவன், ரவி", "", "யாருக்கு, பொருள், செய்தி, வேண்டுகோள், யாரிடமிருந்து", " ")] },

  { id: "varnamala", topic: "akshar", engine: "order", title: "எழுத்து ரயில்", goal: "Hitch the letters to the train in the right order.", how: "Tap the letters in order.", hint: "Say the alphabet aloud from the start.",
    rounds: [order("🚂", "உயிர் எழுத்துகளை வரிசையாக வை.", "அ|ஆ|இ|ஈ|உ|ஊ", "", "அ ஆ இ ஈ உ ஊ"), order("🚃", "மெய் எழுத்துகளின் தொடக்கத்தைக் கோர்.", "க்|ங்|ச்|ஞ்|ட்|ண்", "", "க் ங் ச் ஞ் ட் ண்"), order("🚃", "அடுத்த மெய் எழுத்துகளைக் கோர்.", "த்|ந்|ப்|ம்|ய்|ர்", "", "த் ந் ப் ம் ய் ர்"), order("🚋", "க வரிசையைக் கோர்.", "க|கா|கி|கீ|கு|கூ|கெ|கே", "", "க கா கி கீ கு கூ கெ கே")] },
  { id: "swar-sort", topic: "akshar", engine: "sort", title: "உயிரா, மெய்யா?", goal: "Sort the letters into vowels and consonants.", how: "Drag each letter into a basket, or tap both.", hint: "An உயிர் letter can be said on its own, for as long as you like. A மெய் letter has a dot.",
    rounds: [basket(["உயிர்", "மெய்"], [["அ", 0, "அ உயிர் எழுத்து"], ["க்", 1, "க் மெய் எழுத்து"], ["ஈ", 0, "ஈ உயிர் எழுத்து"], ["ம்", 1, "ம் மெய் எழுத்து"], ["ஓ", 0, "ஓ உயிர் எழுத்து"], ["ப்", 1, "ப் மெய் எழுத்து"], ["ஏ", 0, "ஏ உயிர் எழுத்து"], ["ல்", 1, "ல் மெய் எழுத்து"]])] },
  { id: "sanyukt", topic: "akshar", engine: "transform", title: "இரட்டை எழுத்து விளையாட்டு", goal: "Build words where one consonant is heard twice.", how: "Build the word from the tiles.", hint: "The dotted letter comes first, then the same letter with a vowel.",
    rounds: [t("ப + க் + க + ம்", "📄", "பக்கம்", "பக்|கம்", "பாக்|கன்", "க் + க = க்க"), t("அ + ம் + மா", "👩", "அம்மா", "அம்|மா", "அன்|ம", "ம் + மா = ம்மா"), t("த + ட் + டு", "🍽️", "தட்டு", "தட்|டு", "தத்|டூ", "ட் + டு = ட்டு"), t("வா + த் + து", "🦆", "வாத்து", "வாத்|து", "வத்|தூ", "த் + து = த்து")] },
  { id: "shrutlekh", topic: "akshar", engine: "order", title: "கேட்டு எழுது", goal: "Dictation: listen to the word and spell it.", how: "Press the speaker, then build the word.", hint: "Play it again and listen for each sound.",
    rounds: [hear("💧", "தண்ணீர்", "த|ண்|ணீ|ர்", "ன்|ணி"), hear("🪟", "ஜன்னல்", "ஜ|ன்|ன|ல்", "ண்|ள்"), hear("🌙", "நிலா", "நி|லா", "னி|ளா"), hear("🏫", "பள்ளி", "ப|ள்|ளி", "ல்|லி")] },

  { id: "vilom", topic: "words", engine: "match", title: "எதிர்ச்சொல் பாலம்", goal: "Build the bridge: give each word its opposite.", how: "Drag a plank onto its word, or tap the plank and then the word.", hint: "Think of hot and cold.",
    rounds: [match("எதிர்ப்பொருள்", "பகல்=இரவு;சூடு=குளிர்;மேடு=பள்ளம்;புதிய=பழைய"), match("எதிர்ப்பொருள்", "உண்மை=பொய்;இன்பம்=துன்பம்;செல்வன்=ஏழை;வெற்றி=தோல்வி;வானம்=பூமி")] },
  { id: "paryay", topic: "words", engine: "match", title: "ஒரு பொருள், இரு சொல்", goal: "Match words that mean the same.", how: "Drag each word onto its twin.", hint: "Which two could you swap in a sentence?",
    rounds: [match("ஒரே பொருள் தரும் சொற்கள்", "நீர்=தண்ணீர்;வீடு=இல்லம்;சூரியன்=கதிரவன்;நிலா=திங்கள்;பூ=மலர்")] },
  { id: "samuh", topic: "words", engine: "match", title: "மந்தையும் குலையும்", goal: "Find the group word for each set of things.", how: "Drag each group word onto what it holds.", hint: "Animals move in one kind of group, fruit hangs in another.",
    rounds: [match("கூட்டப் பெயர்கள்", "ஆட்டு=மந்தை;திராட்சைக்=கொத்து;வாழைக்=குலை;விறகுக்=கட்டு;எறும்பு=வரிசை")] },
  { id: "tatsam", topic: "words", engine: "match", title: "இளமைப் பெயர்கள்", goal: "Match each animal to the Tamil word for its young.", how: "Drag the young one's word onto the animal.", hint: "A tiger's young and a parrot's young have different names.",
    rounds: [match("விலங்கின் குட்டிக்கு உரிய பெயர்", "பூனை=குட்டி;பசு=கன்று;கோழி=குஞ்சு;சிங்கம்=குருளை;அணில்=பிள்ளை")] },
  { id: "muhavare", topic: "words", engine: "match", title: "மரபுத்தொடர் பாலம்", goal: "Match each idiom to what it really means.", how: "Drag each meaning onto its idiom.", hint: "An idiom does not mean exactly what its words say.",
    rounds: [match("மரபுத்தொடரின் பொருள் சொற்களிலிருந்து வேறு", "கண்ணின் மணி=மிகவும் அன்புக்குரியவர்;கம்பி நீட்டு=ஓடிவிடு;அத்தி பூத்தாற்போல=மிக அரிதாக"), match("மிக நன்று!", "கை கொடு=உதவி செய்;காது குத்து=ஏமாற்று;தலை குனி=வெட்கப்படு")] },

  { id: "purush", topic: "rules", engine: "sort", title: "யார் பேசுகிறார்?", goal: "Sort the pronouns (மாற்றுப்பெயர்) by person (இடம்).", how: "Drag each word into a basket, or tap both.", hint: "தன்மை is the speaker, முன்னிலை the listener, படர்க்கை someone else.",
    rounds: [basket(["தன்மை", "முன்னிலை", "படர்க்கை"], [["நான்", 0, "பேசுபவர்"], ["நாங்கள்", 0, "பேசுபவர்கள்"], ["நீ", 1, "கேட்பவர்"], ["நீங்கள்", 1, "கேட்பவர்கள்"], ["அவன்", 2, "வேறு ஒருவர்"], ["அவர்கள்", 2, "வேறு பலர்"]])] },
  { id: "karak", topic: "rules", engine: "repair", title: "சிறிய உருபு, பெரிய வேலை", goal: "One word has the wrong ending (வேற்றுமை உருபு). Mend it.", how: "Tap the wrong word, then build the right one.", hint: "ஐ shows what, ஆல் with, இல் in, க்கு to.",
    rounds: [r("ராமன் மாம்பழத்துக்குச் சாப்பிட்டான்.", 1, "மாம்பழத்|தைச்", "துக்கு|தில்", "எதைச் சாப்பிட்டான்: மாம்பழத்தை"), r("நான் பேனாவுக்கு எழுதுவேன்.", 1, "பேனா|வால்", "வில்|வை", "எதனால்: பேனாவால்"), r("மீன் தண்ணீருக்கு வாழும்.", 1, "தண்ணீ|ரில்", "ருக்கு|ரை", "எங்கே: தண்ணீரில்"), r("இது சீதாவை வீடு.", 1, "சீதா|வின்", "வால்|வில்", "யாருடைய வீடு: சீதாவின்")] },
  { id: "upsarg", topic: "rules", engine: "transform", title: "சொல் கருவூலம்", goal: "Add a word behind another to make a new word.", how: "Build the new word from the tiles.", hint: "Say the two pieces quickly, one after the other.",
    rounds: [t("பாட + சாலை", "🏫", "பாடசாலை", "பாட|சாலை", "பட|சாளை", "சாலை: ஓர் இடம்"), t("வேலை + காரன்", "👷", "வேலைக்காரன்", "வேலைக்|காரன்", "வேலை|காரண்", "காரன் விகுதி"), t("பூ + தோட்டம்", "🌷", "பூந்தோட்டம்", "பூந்|தோட்டம்", "பூத்|தோடம்", "இடையில் ந் வரும்"), t("அறிவு + ஆளி", "🧠", "அறிவாளி", "அறி|வாளி", "வாலி|வுஆளி", "ஆளி விகுதி"), t("கடை + காரன்", "🏪", "கடைக்காரன்", "கடைக்|காரன்", "கடை|காறன்", "காரன் விகுதி")] },
  { id: "sandhi", topic: "rules", engine: "transform", title: "புணர்ச்சி மாயம்", goal: "Two words join into one. Make the new word.", how: "Build the joined word from the tiles.", hint: "Watch the sounds where the two words meet.",
    rounds: [t("வாழை + பழம்", "🍌", "வாழைப்பழம்", "வாழைப்|பழம்", "வாழை|பலம்", "இடையில் ப் வரும்"), t("மரம் + கிளை", "🌿", "மரக்கிளை", "மரக்|கிளை", "மரம்|கிலை", "ம் போய் க் வரும்"), t("பல் + பொடி", "🦷", "பற்பொடி", "பற்|பொடி", "பல்|போடி", "ல் → ற் ஆகும்"), t("மண் + குடம்", "🏺", "மட்குடம்", "மட்|குடம்", "மண்|கூடம்", "ண் → ட் ஆகும்"), t("திரு + அருள்", "🙏", "திருவருள்", "திரு|வருள்", "அருள்|யருள்", "இடையில் வ் வரும்")] },
  { id: "samas", topic: "rules", engine: "match", title: "நீளத்திலிருந்து சுருக்கம்", goal: "Match each long phrase to its short joined word.", how: "Drag the short word onto the long phrase.", hint: "The short word keeps the most important sounds.",
    rounds: [match("பல சொற்களிலிருந்து ஒரு சிறு சொல்", "அரசனின் மாளிகை=அரண்மனை;தலையில் வலி=தலைவலி;தாயும் தந்தையும்=தாய்தந்தையர்;கருமையான குவளை=கருங்குவளை;மூன்று கண்கள் உடையவன்=முக்கண்ணன்")] },
  { id: "viram", topic: "rules", engine: "punct", title: "குறிகளை இடு", goal: "The sentences have lost their punctuation marks. Put them back.", how: "Drag a mark into a box, or tap the mark and then the box. Then press Check.", hint: "A question ends with ?, a surprise with !, a plain sentence with a full stop.",
    rounds: [punct("என் பெயர் ரவி.", "வாக்கியம் முடிந்தது: முற்றுப்புள்ளி"), punct("நீ எங்கே செல்கிறாய்?", "கேள்வி: வினாக்குறி"), punct("ஆகா! எவ்வளவு அழகான பூ.", "வியப்பு: உணர்ச்சிக்குறி"), punct("எனக்கு மாம்பழம், வாழைப்பழம் மற்றும் ஆப்பிள் பிடிக்கும்.", "பட்டியலில் காற்புள்ளி")] },
  { id: "vakya", topic: "rules", engine: "order", title: "வாக்கிய இயந்திரம்", goal: "Make sentences that run properly.", how: "Tap the words in order.", hint: "In Tamil the action word usually comes last.",
    rounds: [words("🥭", "பாப்பா இனிப்பான மாம்பழம் சாப்பிடுகிறாள்", "எழுவாய், பிறகு செயப்படுபொருள், கடைசியில் வினை"), words("🏫", "நாங்கள் காலையில் பள்ளிக்குச் செல்கிறோம்", "வினை கடைசியில் வரும்"), words("📖", "பாட்டி இரவில் கதை சொல்கிறார்", "யார், எப்போது, என்ன, வினை")] },
  { id: "alankar", topic: "poetry", engine: "sort", title: "கவிதை அணிகலன்கள்", goal: "Sort the lines by their ornament (அணி).", how: "Drag each line into a box, or tap both.", hint: "போல or போன்ற compares. A repeated first sound is மோனை. A thing acting like a person is ஆளுமை.",
    rounds: [basket(["உவமை", "மோனை", "ஆளுமை"], [["நிலவு போன்ற முகம்", 0, "போன்ற என ஒப்பிடுகிறது: உவமை"], ["கண்ணே கனியே கரும்பே", 1, "க மீண்டும் மீண்டும்: மோனை"], ["காற்று பாட்டுப் பாடுகிறது", 2, "காற்று மனிதர் போல: ஆளுமை"], ["பூ போல மென்மை", 0, "போல என ஒப்பிடுகிறது: உவமை"], ["தங்கத் தாமரை தந்தான்", 1, "த மீண்டும் மீண்டும்: மோனை"], ["சூரியன் சிரித்தான்", 2, "சூரியன் மனிதர் போல: ஆளுமை"]])] },
];
