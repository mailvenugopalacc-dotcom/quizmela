import knText from "../kannada/village.json";
import mlText from "../malayalam/village.json";
import teText from "../telugu/village.json";
import taText from "../tamil/village.json";
import { tr } from "../lang";
// The three village missions. Pure data and rules, so they can be tested without any graphics.
export type Kind = "paani" | "doodh" | "roti" | "aam" | "seb" | "lal" | "neela" | "peela";
const HINDI_THINGS: Record<Kind, { hi: string; en: string; pic: string; word: string }> = {
  paani: { hi: "पानी", en: "water", pic: "💧", word: "paani" }, doodh: { hi: "दूध", en: "milk", pic: "🥛", word: "doodh" },
  roti: { hi: "रोटी", en: "roti", pic: "🫓", word: "roti" }, aam: { hi: "आम", en: "mango", pic: "🥭", word: "aam" },
  seb: { hi: "सेब", en: "apple", pic: "🍎", word: "seb" }, lal: { hi: "लाल फूल", en: "red flower", pic: "🌺", word: "laal" },
  neela: { hi: "नीला फूल", en: "blue flower", pic: "🪻", word: "neela" }, peela: { hi: "पीला फूल", en: "yellow flower", pic: "🌼", word: "peela" },
};
export type Who = "dadi" | "ravi" | "chiku" | "billi";
const HINDI_PEOPLE: Record<Who, { name: string; pic: string; hello: string }> = {
  dadi: { name: "Dadi", pic: "👵", hello: "नमस्ते बेटा!" }, ravi: { name: "Ravi the shopkeeper", pic: "👨", hello: "नमस्ते!" },
  chiku: { name: "Chiku", pic: "🐵", hello: "नमस्ते दोस्त!" }, billi: { name: "the cat", pic: "🐱", hello: "म्याऊँ!" },
};
export type Reply = { hi: string; en: string; ok: boolean; word: string };
export type Step =
  | { type: "reply"; who: Who; say: string; en: string; pic: string; options: Reply[] }
  | { type: "fetch"; who: Who; to: Who; item: Kind; say: string; en: string }
  | { type: "collect"; who: Who; item: Kind; count: number; say: string; en: string };
export type Mission = { id: string; name: string; icon: string; steps: Step[] };

const r = (hi: string, en: string, word: string, ok = false): Reply => ({ hi, en, word, ok });
const HINDI_MISSIONS: Mission[] = [
  { id: "hello", name: "Say hello", icon: "🙏", steps: [
    { type: "reply", who: "dadi", say: "नमस्ते!", en: "Hello! Say hello back.", pic: "👵👋", options: [r("धन्यवाद", "thank you", "dhanyavaad"), r("नमस्ते", "hello", "namaste", true)] },
    { type: "reply", who: "ravi", say: "यह लो, आम!", en: "Here, a mango for you! What do you say?", pic: "🎁🥭", options: [r("धन्यवाद", "thank you", "dhanyavaad", true), r("नहीं", "no", "nahin")] },
    { type: "reply", who: "chiku", say: "क्या यह बिल्ली है?", en: "Is this a cat?", pic: "🐶", options: [r("हाँ", "yes", "haan"), r("नहीं", "no", "nahin", true)] },
  ] },
  { id: "kitchen", name: "Help Dadi", icon: "🍲", steps: [
    { type: "fetch", who: "dadi", to: "dadi", item: "paani", say: "मुझे पानी चाहिए।", en: "I want water." },
    { type: "fetch", who: "dadi", to: "dadi", item: "roti", say: "मुझे रोटी चाहिए।", en: "I want a roti." },
    { type: "fetch", who: "dadi", to: "billi", item: "doodh", say: "बिल्ली को दूध दो।", en: "Give the milk to the cat." },
  ] },
  { id: "garden", name: "Ravi's garden", icon: "🥭", steps: [
    { type: "collect", who: "ravi", item: "aam", count: 3, say: "तीन आम इकट्ठा करो।", en: "Collect three mangoes." },
    { type: "collect", who: "ravi", item: "lal", count: 1, say: "लाल फूल खोजो।", en: "Find the red flower." },
    { type: "fetch", who: "ravi", to: "chiku", item: "seb", say: "चिकू को सेब दो।", en: "Give Chiku an apple." },
  ] },
];

// the same village in Kannada, Telugu or Tamil: each Hindi string swapped for its line in that language's village.json
const DICT = tr({} as Record<string, string>, knText, teText, taText, mlText);
const translated = <T,>(v: T): T => (typeof v === "string" ? (DICT[v] ?? v)
  : Array.isArray(v) ? v.map(translated)
  : v && typeof v === "object" ? Object.fromEntries(Object.entries(v).map(([k, x]) => [k, translated(x)]))
  : v) as T;
export const THINGS = tr(HINDI_THINGS, translated(HINDI_THINGS), translated(HINDI_THINGS), translated(HINDI_THINGS), translated(HINDI_THINGS));
export const PEOPLE = tr(HINDI_PEOPLE, translated(HINDI_PEOPLE), translated(HINDI_PEOPLE), translated(HINDI_PEOPLE), translated(HINDI_PEOPLE));
export const MISSIONS = tr(HINDI_MISSIONS, translated(HINDI_MISSIONS), translated(HINDI_MISSIONS), translated(HINDI_MISSIONS), translated(HINDI_MISSIONS));

export type Quest = { step: number; heard: boolean; carrying: Kind | null; got: number; mistakes: number; done: boolean };
export const start = (): Quest => ({ step: 0, heard: false, carrying: null, got: 0, mistakes: 0, done: false });

function advance(m: Mission, q: Quest): Quest {
  const step = q.step + 1;
  // the same person carries straight on, so there is no walking back to ask
  return { ...q, step, heard: m.steps[step]?.who === m.steps[q.step].who, carrying: null, got: 0, done: step >= m.steps.length };
}
/** Visiting someone: hear the instruction, or hand over what you carry. */
export function visit(m: Mission, q: Quest, who: Who): Quest {
  const s = m.steps[q.step];
  if (!s || q.done) return q;
  if (s.type === "fetch" && q.carrying === s.item && who === s.to) return advance(m, q);
  return who === s.who ? { ...q, heard: true } : q;
}
export function answer(m: Mission, q: Quest, i: number): Quest {
  const s = m.steps[q.step];
  if (s?.type !== "reply" || !q.heard) return q;
  return s.options[i]?.ok ? advance(m, q) : { ...q, mistakes: q.mistakes + 1 };
}
/** Picking something up only works once the instruction has been heard, and only for the right thing. */
export function take(m: Mission, q: Quest, item: Kind): { q: Quest; ok: boolean } {
  const s = m.steps[q.step];
  if (!s || s.type === "reply" || !q.heard || q.carrying) return { q, ok: false };
  if (item !== s.item) return { q: { ...q, mistakes: q.mistakes + 1 }, ok: false };
  if (s.type === "fetch") return { q: { ...q, carrying: item }, ok: true };
  const got = q.got + 1;
  return { q: got >= s.count ? advance(m, q) : { ...q, got }, ok: true };
}
/** Where the child should head now. */
export function goal(m: Mission, q: Quest): Who | Kind | null {
  const s = m.steps[q.step];
  if (!s || q.done) return null;
  if (!q.heard) return s.who;
  if (s.type === "reply") return s.who;
  return s.type === "fetch" && q.carrying ? s.to : s.item;
}
