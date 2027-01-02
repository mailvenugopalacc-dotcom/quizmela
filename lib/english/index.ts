// The English for a line on screen, so a grown-up (or a child who reads only English) can follow it.
// Only questions and feedback are here: answer choices stay in the language being learnt.
import { words } from "../hindi/words";
import hi from "./hi.json";
import kn from "./kn.json";
import ml from "./ml.json";
import ta from "./ta.json";
import te from "./te.json";

const LINES: Record<string, string> = { ...hi, ...kn, ...te, ...ta, ...ml };
const PLACE: Record<string, string> = { "ऊपर": "on top of", "नीचे": "under", "अंदर": "inside", "पास": "near" };

// lines the games put together as they go
const PATTERNS: [RegExp, (...m: string[]) => string][] = [
  [/^‘(.+?)’ नहीं। (.+)$/, (w, rest) => `Not ‘${w}’. ${english(rest) ?? ""}`.trim()],
  [/^‘(.+?)’ नहीं।$/, (w) => `Not ‘${w}’.`],
  [/^यह ‘(.+?)’ बना। ‘(.+?)’ चाहिए।$/, (made, want) => `That made ‘${made}’. We need ‘${want}’.`],
  [/^यह ‘(.+?)’ है।$/, (w) => `This is ‘${w}’.`],
  [/^‘(.+?)’ अभी यहीं है।$/, (w) => `‘${w}’ is still here.`],
  [/^अभी (.+?) हैं। (.+?) चाहिए।$/, (have, need) => `There are ${have} now. We need ${need}.`],
  [/^‘(.+?)’ वाले खाने को दबाओ।$/, (w) => `Tap the square with ‘${w}’.`],
  [/^‘(.+?)’ सही है। गलत शब्द ढूँढो।$/, (w) => `‘${w}’ is right. Find the wrong word.`],
  [/^‘(.+?)’ यहाँ ठीक नहीं है।$/, (w) => `‘${w}’ does not fit here.`],
  [/^‘(.+?)’ वाक्य के अंत में आता है।$/, (w) => `‘${w}’ comes at the end of the sentence.`],
  [/^अभी ‘(.+?)’ की बारी नहीं है।$/, (w) => `It is not ‘${w}’ yet.`],
  [/^यह (मेज़|कुर्सी|पलंग|डिब्बे) के (ऊपर|नीचे|अंदर|पास) है।$/, (thing, side) => `This is ${PLACE[side]} the ${{ "मेज़": "table", "कुर्सी": "chair", "पलंग": "bed", "डिब्बे": "box" }[thing]}.`],
  [/^यह (.+?) है।$/, (w) => `This is ${english(w) ?? w}.`],
  [/^(.+?) ने लिया।$/, (who) => `${who} took it.`],
  [/^(.+?) किसी का नाम नहीं है।$/, (w) => `${w} is not a name.`],
];
const FIXED: Record<string, string> = {
  "शाबाश!": "Well done!", "सुनो! फिर सुनने के लिए दबाओ।": "Listen! Tap to hear it again.", "पहले घंटी बजाओ।": "Ring the bell first.",
  "पहले क्या हुआ होगा? सोचो।": "What happened first? Think.",
};
// the same lines in the other four languages, made from the sentences each one's games use
const blank = (line: string) => new RegExp(`^${line.split(/\u0001|\u0002/).map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("(.+?)")}$`);
for (const pack of ["ಕ", "క", "க", "ക"].map(words)) {
  const a = "\u0001", b = "\u0002";
  Object.assign(FIXED, { [pack.bravo]: "Well done!", [pack.listen]: "Listen! Tap to hear it again.", [pack.ringFirst]: "Ring the bell first.", [pack.before]: "What happened first? Think." });
  pack.room.forEach(([thing, , sides], i) => {
    sides.forEach((side, j) => { FIXED[pack.where(thing, side)] = `This is ${(i < 3 ? ["on top of", "under"] : ["inside", "near"])[j]} the ${["table", "chair", "bed", "box"][i]}.`; });
  });
  PATTERNS.push(
    [blank(pack.itIs(a)), (w) => `This is ‘${w}’.`],
    [blank(pack.stillHere(a)), (w) => `‘${w}’ is still here.`],
    [blank(pack.notThis(a)), (w) => `Not ‘${w}’.`],
    [blank(pack.haveNeed(a, b)), (have, need) => `There are ${have} now. We need ${need}.`],
    [blank(pack.tapSquare(a)), (w) => `Tap the square with ‘${w}’.`],
    [blank(pack.findWrong(a)), (w) => `‘${w}’ is right. Find the wrong word.`],
    [blank(pack.notHere(a)), (w) => `‘${w}’ does not fit here.`],
    [blank(pack.atEnd(a)), (w) => `‘${w}’ comes at the end of the sentence.`],
    [blank(pack.notYet(a)), (w) => `It is not ‘${w}’ yet.`],
    [blank(pack.became(a, b)), (made, want) => `That made ‘${made}’. We need ‘${want}’.`],
    [blank(pack.took(a)), (who) => `${who} took it.`],
  );
}
// a line with a word filled in, such as "{w} कोई काम नहीं है।"
const HOLES = Object.entries(LINES).filter(([k]) => k.includes("{w}")).map(([k, v]) => [new RegExp(`^${k.split("{w}").map((s) => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")).join("(.+?)")}$`), v] as const);

export function english(text: string): string | undefined {
  const known = LINES[text] ?? FIXED[text];
  if (known) return known;
  for (const [re, en] of HOLES) { const m = re.exec(text); if (m) return en.replace("{w}", `‘${m[1]}’`); }
  for (const [re, make] of PATTERNS) { const m = re.exec(text); if (m) return make(...m.slice(1)); }
}
