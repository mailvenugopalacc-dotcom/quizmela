import knStory from "../kannada/story.json";
import mlStory from "../malayalam/story.json";
import teStory from "../telugu/story.json";
import taStory from "../tamil/story.json";
import { tr } from "../lang";
// Stories as data. The player in components/hindi/Story.tsx reads these; adding a story means adding data here.
export type Who = "कहानी" | "चिंटू" | "मीना" | "गोलू" | "मिट्ठू" | "नटखट" | "दादी";
export type Line = { who: Who; hi: string; en: string };
export type Move = "walk" | "sway" | "jump" | "fly" | "slip" | "still";
/** `art` picks a pose other than the usual picture for `pic`. */
export type Actor = { pic: string; name: string; x: number; y: number; size?: number; move?: Move; art?: string };
/** `word` marks an answer that counts towards what the child knows. */
export type Thing = { pic: string; hi: string; word?: string; wrong?: boolean };
export type Action = { prompt: string; en: string } & (
  | { kind: "tap"; things: Thing[]; moving?: boolean } // tap every one that is not `wrong`
  | { kind: "order"; things: Thing[] } // tap them in this order; shown shuffled
  | { kind: "choose"; show?: string; options: Thing[]; answer?: number } // no answer = any choice is right
  | { kind: "drag"; to: string; things: (Thing & { size: "big" | "small" })[]; want: "big" | "small" }
  | { kind: "say"; pic: string; text: string }
);
/** `video` plays instead of the drawn actors; its still picture is the same name ending .webp */
export type Scene = { video?: string; title: string; back: string; camera: "in" | "out" | "pan"; actors: Actor[]; lines: Line[]; actions: Action[] };
export type Story = { id: string; title: string; en: string; level: number; words: Record<string, string>; scenes: Scene[]; games: Scene[] };

const line = (who: Who, hi: string, en: string): Line => ({ who, hi, en });
const chintu = (x: number, y = 70, move: Move = "sway"): Actor => ({ pic: "👦", name: "चिंटू", x, y, move });
const meena = (x: number, y = 70, move: Move = "sway"): Actor => ({ pic: "👧", name: "मीना", x, y, move });
const golu = (x: number, y = 70, move: Move = "jump"): Actor => ({ pic: "🧒", name: "गोलू", x, y, move });
const mitthu = (x: number, y = 26): Actor => ({ pic: "🦜", name: "मिट्ठू", x, y, size: 3, move: "fly" });
const natkhat = (x: number, y: number, move: Move = "sway"): Actor => ({ pic: "🐒", name: "नटखट", x, y, move });
const thing = (pic: string, x: number, y: number, size = 3, move: Move = "still"): Actor => ({ pic, name: "", x, y, size, move });

/** Drawn pictures in public/hindi/story, by the emoji they stand in for. Anything not listed stays an emoji. */
export const ART: Record<string, string> = { "👦": "chintu", "👧": "meena", "🧒": "golu", "👵": "dadi", "🦜": "mitthu", "🐒": "natkhat", "🥭": "mango", "🧺": "basket", "🌳": "tree", "🍃": "leaf", "🗺️": "map" };
export const art = (name: string) => `/hindi/story/${name}.webp`;

const back = (name: string) => `url(${art(name)}) center bottom / cover`;
const SKY = back("bg-courtyard");
const ORCHARD = back("bg-orchard");
const SUNSET = back("bg-sunset");

const mango = (hi: string, extra: Partial<Thing> = {}): Thing => ({ pic: "🥭", hi, ...extra });
const NAMES = { aam: mango("आम", { word: "आम" }), ped: { pic: "🌳", hi: "पेड़", word: "पेड़" }, bandar: { pic: "🐒", hi: "बंदर", word: "बंदर" }, tokri: { pic: "🧺", hi: "टोकरी", word: "टोकरी" }, patta: { pic: "🍃", hi: "पत्ता" } };
/** "What is this?" with the right one and two others. */
const what = (t: Thing, others: Thing[], at: number): Action => {
  const options = others.map((o) => ({ pic: "", hi: o.hi }));
  options.splice(at, 0, { pic: "", hi: t.hi });
  return { kind: "choose", prompt: "यह क्या है?", en: "What is this?", show: t.pic, options: options.map((o, i) => (i === at ? { ...o, word: t.word } : o)), answer: at };
};
const sized = (size: "big" | "small") => [0, 1, 2, 3].map((i) => ({ pic: "🥭", hi: i % 2 ? "छोटा आम" : "बड़ा आम", size: (i % 2 ? "small" : "big") as "big" | "small", word: size === "big" ? "बड़ा" : "छोटा" }));
const feed = (size: "big" | "small"): Action => ({ kind: "drag", prompt: size === "big" ? "बड़े आम टोकरी में रखो।" : "अब छोटे आम टोकरी में रखो।", en: size === "big" ? "Put the big mangoes in the basket." : "Now put the small mangoes in the basket.", to: "🧺", things: sized(size), want: size });

export const BANDAR_AAM: Story = {
  id: "hindi_001", title: "बंदर और मीठे आम", en: "The monkey and the sweet mangoes", level: 1,
  words: { आम: "mango", पेड़: "tree", बंदर: "monkey", टोकरी: "basket", बड़ा: "big", छोटा: "small" },
  scenes: [
    {
      title: "खाली टोकरी", back: SKY, camera: "out", video: "/hindi/story/empty-basket.mp4",
      actors: [{ ...chintu(20), art: "chintu-surprised" }, meena(80), thing("🧺", 50, 74, 4), mitthu(68)],
      lines: [line("कहानी", "सुबह हुई। दादी की टोकरी खाली थी!", "Morning came. Grandma's basket was empty!"), line("चिंटू", "अरे! आम कहाँ गए?", "Oh! Where did the mangoes go?"), line("मिट्ठू", "कहाँ गए? कहाँ गए?", "Where did they go?")],
      actions: [{ kind: "tap", prompt: "टोकरी को छुओ।", en: "Touch the basket.", things: [NAMES.tokri] }],
    },
    {
      title: "पत्तों का रास्ता", back: ORCHARD, camera: "pan", video: "/hindi/story/leaf-path.mp4",
      actors: [chintu(14, 70, "walk"), meena(30, 70, "walk"), thing("🍃", 55, 84, 2, "sway"), thing("🌳", 82, 55, 7, "sway"), mitthu(60)],
      lines: [line("मीना", "देखो, यह पत्ता है।", "Look, this is a leaf."), line("मीना", "और वह बड़ा पेड़ है।", "And that is a big tree.")],
      actions: [{ kind: "order", prompt: "रास्ता बनाओ: पत्ता, पत्ता, पेड़।", en: "Make the path: leaf, leaf, tree.", things: [NAMES.patta, NAMES.patta, NAMES.ped] }],
    },
    {
      title: "ऊपर कौन है?", back: ORCHARD, camera: "in", video: "/hindi/story/monkey-tree.mp4",
      actors: [thing("🌳", 50, 50, 10, "sway"), natkhat(52, 28), golu(16), chintu(82)],
      lines: [line("कहानी", "पेड़ पर एक बंदर बैठा था।", "A monkey was sitting on the tree."), line("गोलू", "यह बंदर है! और वह हमारे आम हैं!", "This is a monkey! And those are our mangoes!")],
      actions: [{ kind: "choose", prompt: "अब बंदर क्या करेगा?", en: "What will the monkey do now?", options: [{ pic: "🥭", hi: "आम देगा" }, { pic: "💨", hi: "भाग जाएगा" }] }],
    },
    {
      title: "मीठी बात", back: ORCHARD, camera: "in",
      actors: [{ ...natkhat(68, 35), art: "natkhat-turned" }, chintu(32), meena(12)],
      lines: [line("चिंटू", "आम दो!", "Give the mangoes!"), line("कहानी", "नटखट ने मुँह फेर लिया।", "Natkhat turned away."), line("मीना", "प्यार से बोलो।", "Say it kindly.")],
      actions: [{ kind: "say", prompt: "चिंटू के साथ बोलो।", en: "Say it with Chintu.", pic: "🙏", text: "बंदर भैया, मुझे एक आम दो।" }],
    },
    {
      title: "छोटा या बड़ा?", back: ORCHARD, camera: "out",
      actors: [natkhat(80, 36, "jump"), chintu(20), thing("🧺", 50, 74, 4)],
      lines: [line("नटखट", "लो! पहले बड़े आम!", "Here! Big mangoes first!")],
      actions: [feed("big"), feed("small")],
    },
    {
      title: "धड़ाम!", back: ORCHARD, camera: "pan", video: "/hindi/story/golu-slip-tree.mp4",
      actors: [{ ...golu(45, 70, "slip"), art: "golu-slip" }, natkhat(70, 45, "jump"), thing("🥭", 30, 35, 3, "jump"), thing("🥭", 58, 22, 3, "jump")],
      lines: [line("गोलू", "धड़ाम!", "Thud!"), line("नटखट", "पकड़ लिए!", "Caught them!")],
      actions: [{ kind: "tap", moving: true, prompt: "गिरते आम पकड़ो!", en: "Catch the falling mangoes!", things: [mango("एक"), mango("दो"), mango("तीन")] }],
    },
    {
      title: "मिलकर खाएँ", back: SUNSET, camera: "out", video: "/hindi/story/friends-village.mp4",
      actors: [{ pic: "👵", name: "दादी", x: 50, y: 68, move: "sway" }, chintu(16), meena(32), golu(68, 70, "sway"), natkhat(86, 70)],
      lines: [line("दादी", "मिल-बाँटकर खाओ, तो आम और भी मीठा लगता है।", "Shared, a mango tastes even sweeter."), line("नटखट", "मुझे भी?", "Me too?"), line("चिंटू", "हाँ, तुम्हें भी!", "Yes, you too!")],
      actions: [{ kind: "tap", prompt: "हर दोस्त को एक आम दो।", en: "Give every friend a mango.", things: [{ pic: "👦", hi: "चिंटू" }, { pic: "👧", hi: "मीना" }, { pic: "🧒", hi: "गोलू" }, { pic: "🐒", hi: "नटखट" }] }],
    },
    {
      title: "फिर से कहो", back: SKY, camera: "in", video: "/hindi/story/map-plate.mp4",
      actors: [mitthu(50, 40), thing("🗺️", 80, 80, 3, "sway")],
      lines: [line("कहानी", "नटखट की थाली के नीचे नक्शे का एक टुकड़ा मिला!", "Under Natkhat's plate was a piece of a map!"), line("मिट्ठू", "चलो, नाम बताओ!", "Come, say the names!")],
      actions: [what(NAMES.aam, [NAMES.ped, NAMES.bandar], 1), what(NAMES.ped, [NAMES.tokri, NAMES.aam], 2), what(NAMES.bandar, [NAMES.aam, NAMES.tokri], 0), what(NAMES.tokri, [NAMES.bandar, NAMES.ped], 1)],
    },
  ],
  games: [
    { title: "ढूँढो", back: ORCHARD, camera: "pan", actors: [thing("🌳", 80, 55, 7, "sway")], lines: [line("मीना", "आम, पत्ता और टोकरी ढूँढो।", "Find the mango, the leaf and the basket.")],
      actions: [{ kind: "tap", prompt: "आम, पत्ता और टोकरी ढूँढो।", en: "Find the mango, leaf and basket.", things: [{ pic: "🪨", hi: "पत्थर", wrong: true }, NAMES.aam, { pic: "🌸", hi: "फूल", wrong: true }, NAMES.patta, { pic: "🐌", hi: "घोंघा", wrong: true }, NAMES.tokri] }] },
    { title: "कहानी का क्रम", back: SKY, camera: "out", actors: [chintu(30), meena(70)], lines: [line("दादी", "पहले क्या हुआ? फिर क्या हुआ?", "What happened first, and then?")],
      actions: [{ kind: "order", prompt: "कहानी को क्रम में लगाओ।", en: "Put the story in order.", things: [{ pic: "🧺", hi: "खाली टोकरी" }, { pic: "🌳", hi: "पेड़ पर बंदर" }, { pic: "🙏", hi: "आम दो" }, { pic: "🤝", hi: "मिलकर खाना" }] }] },
    { title: "तोते को सुधारो", back: SKY, camera: "in", actors: [mitthu(50, 45), thing("🧺", 50, 74, 4)], lines: [line("मिट्ठू", "यह पेड़ है! यह पेड़ है!", "This is a tree!")],
      actions: [{ kind: "choose", prompt: "मिट्ठू गलत है। सही क्या है?", en: "Mitthu is wrong. What is right?", show: "🧺", options: [{ pic: "", hi: "यह टोकरी है।", word: "टोकरी" }, { pic: "", hi: "यह बंदर है।" }], answer: 0 }] },
    { title: "तुम नटखट से माँगो", back: ORCHARD, camera: "in", actors: [natkhat(65, 40)], lines: [line("नटखट", "तुम्हें क्या चाहिए?", "What would you like?")],
      actions: [{ kind: "say", prompt: "नटखट से फल माँगो।", en: "Ask Natkhat for fruit.", pic: "🍌", text: "मुझे एक केला दो।" }] },
    { title: "आखिरी आम", back: SUNSET, camera: "out", actors: [chintu(20), meena(40), golu(62, 70, "sway"), natkhat(82, 70)], lines: [line("कहानी", "एक आम बचा है। किसे मिलेगा?", "One mango is left. Who gets it?")],
      actions: [{ kind: "choose", prompt: "तुम किसे दोगे?", en: "Who will you give it to?", show: "🥭", options: [{ pic: "👦", hi: "चिंटू को" }, { pic: "👧", hi: "मीना को" }, { pic: "🐒", hi: "नटखट को" }, { pic: "👵", hi: "दादी को" }] }] },
    { title: "बंदर को खिलाओ", back: ORCHARD, camera: "in", actors: [natkhat(50, 40, "jump")], lines: [line("नटखट", "मुझे भूख लगी है!", "I am hungry!")],
      actions: [{ ...feed("small"), prompt: "नटखट को छोटे आम दो।", en: "Give Natkhat the small mangoes.", to: "🐒" } as Action] },
  ],
};

/** The same story in Kannada or Telugu: every Hindi string, keys included, swapped for its line in that language's story.json. */
const DICT = tr({} as Record<string, string>, knStory, teStory, taStory, mlStory);
export const translated = <T,>(v: T): T => (typeof v === "string" ? (DICT[v] ?? v)
  : Array.isArray(v) ? v.map(translated)
  : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [translated(k), translated(x)]))
  : v) as T;

export const STORIES = [tr(BANDAR_AAM, translated(BANDAR_AAM), translated(BANDAR_AAM), translated(BANDAR_AAM), translated(BANDAR_AAM))];
