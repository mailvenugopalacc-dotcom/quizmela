// Five short reading stories that use mostly the letters and vowel signs taught so far. Same shape as lib/hindi/stories.
// A Hindi teacher has not yet reviewed the sentences.
import { LETTERS } from "./road";
import { art, type Actor, type Story, type Thing } from "./stories";

/** `needs` are the letters that must be planted before the story opens. */
export type LetterStory = Story & { needs: string[]; along: true };
type Say = [string, string];
const actor = (pic: string, x: number, y = 70, size = 3.5): Actor => ({ pic, name: "", x, y, size, move: "sway" });
const t = (pic: string, hi: string, wrong = false): Thing => ({ pic, hi, wrong });

function story(id: string, title: string, en: string, back: string, pics: string[], lines: Say[], touch: Thing[], ask: [string, string], answers: Thing[]): LetterStory {
  return {
    id, title, en, level: 1, along: true, words: {},
    // opens once every taught letter it uses has been planted
    needs: LETTERS.map((x) => x.ch).filter((c) => lines.some(([hi]) => hi.includes(c))),
    scenes: [{
      title, back: `url(${art(back)}) center bottom / cover`, camera: "pan",
      actors: pics.map((p, i) => actor(p, 20 + (i * 60) / Math.max(1, pics.length - 1))),
      lines: lines.map(([hi, english]) => ({ who: "कहानी", hi, en: english })),
      actions: [
        { kind: "tap", prompt: touch[0].hi + " को छुओ।", en: "Touch it.", things: touch },
        { kind: "choose", prompt: ask[0], en: ask[1], options: answers, answer: 0 },
      ],
    }],
    games: [],
  };
}

export const LETTER_STORIES: LetterStory[] = [
  story("letters_1", "नल का पानी", "Water from the tap", "bg-courtyard", ["👧", "🚰"],
    [["नल पर मीना।", "Meena is at the tap."], ["नल पर पानी।", "Water at the tap."], ["पानी पी, मीना।", "Drink the water, Meena."]],
    [t("🚰", "नल"), t("🏠", "घर", true)], ["मीना ने क्या पिया?", "What did Meena drink?"], [t("💧", "पानी"), t("🥭", "आम"), t("🌸", "कमल")]),
  story("letters_2", "आम का रस", "Mango juice", "bg-orchard", ["👨", "🥭", "👧"],
    [["मामा आम लाना।", "Uncle, bring mangoes."], ["रानी, आम का रस ला।", "Rani, bring mango juice."], ["रस पी, मामा।", "Drink the juice, uncle."]],
    [t("🥭", "आम"), t("🚰", "नल", true)], ["मामा ने क्या पिया?", "What did uncle drink?"], [t("🧃", "रस"), t("💧", "पानी"), t("🍲", "सूप")]),
  story("letters_3", "नाना का घर", "Grandfather's house", "bg-courtyard", ["👴", "🏠", "👧"],
    [["नाना का घर।", "Grandfather's house."], ["घर पर माला।", "A garland on the house."], ["मीरा, माला ला।", "Meera, bring the garland."]],
    [t("📿", "माला"), t("💧", "पानी", true)], ["घर किसका है?", "Whose house is it?"], [t("👴", "नाना"), t("👨", "मामा"), t("👵", "नानी")]),
  story("letters_4", "पुल पर अमन", "Aman on the bridge", "bg-orchard", ["👦", "🌉"],
    [["पुल पर अमन।", "Aman is on the bridge."], ["पुल पर घूम, अमन।", "Walk on the bridge, Aman."], ["पुल पर नीला पानी।", "Blue water by the bridge."]],
    [t("🌉", "पुल"), t("🏠", "घर", true)], ["अमन कहाँ घूमा?", "Where did Aman walk?"], [t("🌉", "पुल पर"), t("🏠", "घर पर"), t("🚰", "नल पर")]),
  story("letters_5", "काका का सूप", "Uncle's soup", "bg-sunset", ["👨", "🍲", "👧"],
    [["काका, सूप ला।", "Uncle, bring the soup."], ["सीमा, सूप पी।", "Seema, drink the soup."], ["सूप पी कर आ।", "Come after your soup."]],
    [t("🍲", "सूप"), t("🥭", "आम", true)], ["सीमा ने क्या पिया?", "What did Seema drink?"], [t("🍲", "सूप"), t("🧃", "रस"), t("💧", "पानी")]),
];
