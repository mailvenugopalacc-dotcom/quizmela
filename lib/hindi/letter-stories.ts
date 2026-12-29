// Five short reading stories that use mostly the letters and vowel signs taught so far. Same shape as lib/hindi/stories.
// A Hindi teacher has not yet reviewed the sentences.
import { tr } from "../lang";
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
      lines: lines.map(([hi, english]) => ({ who: tr("कहानी", "ಕಥೆ", "కథ", "கதை", "കഥ") as "कहानी", hi, en: english })),
      actions: [
        { kind: "tap", prompt: tr(touch[0].hi + " को छुओ।", "ಇದನ್ನು ಮುಟ್ಟು: " + touch[0].hi, "దీన్ని తాకు: " + touch[0].hi, "இதைத் தொடு: " + touch[0].hi, "ഇത് തൊടൂ: " + touch[0].hi), en: "Touch it.", things: touch },
        { kind: "choose", prompt: ask[0], en: ask[1], options: answers, answer: 0 },
      ],
    }],
    games: [],
  };
}

const HINDI = (): LetterStory[] => [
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

const KANNADA = (): LetterStory[] => [
  story("letters_1", "ನಲ್ಲಿಯ ನೀರು", "Water from the tap", "bg-courtyard", ["👧", "🚰"],
    [["ನಲ್ಲಿ ಬಳಿ ಮೀನಾ.", "Meena is at the tap."], ["ನಲ್ಲಿಯಲ್ಲಿ ನೀರು.", "Water at the tap."], ["ನೀರು ಕುಡಿ, ಮೀನಾ.", "Drink the water, Meena."]],
    [t("🚰", "ನಲ್ಲಿ"), t("🏠", "ಮನೆ", true)], ["ಮೀನಾ ಏನು ಕುಡಿದಳು?", "What did Meena drink?"], [t("💧", "ನೀರು"), t("🥭", "ಮಾವು"), t("🌸", "ಕಮಲ")]),
  story("letters_2", "ಮಾವಿನ ರಸ", "Mango juice", "bg-orchard", ["👨", "🥭", "👧"],
    [["ಮಾಮ ಮಾವು ತಾ.", "Uncle, bring mangoes."], ["ರಾಣಿ, ಮಾವಿನ ರಸ ತಾ.", "Rani, bring mango juice."], ["ರಸ ಕುಡಿ, ಮಾಮ.", "Drink the juice, uncle."]],
    [t("🥭", "ಮಾವು"), t("🚰", "ನಲ್ಲಿ", true)], ["ಮಾಮ ಏನು ಕುಡಿದರು?", "What did uncle drink?"], [t("🧃", "ರಸ"), t("💧", "ನೀರು"), t("🍲", "ಸಾರು")]),
  story("letters_3", "ಅಜ್ಜನ ಮನೆ", "Grandfather's house", "bg-courtyard", ["👴", "🏠", "👧"],
    [["ಅಜ್ಜನ ಮನೆ.", "Grandfather's house."], ["ಮನೆಯ ಮೇಲೆ ಮಾಲೆ.", "A garland on the house."], ["ಮೀರಾ, ಮಾಲೆ ತಾ.", "Meera, bring the garland."]],
    [t("📿", "ಮಾಲೆ"), t("💧", "ನೀರು", true)], ["ಮನೆ ಯಾರದು?", "Whose house is it?"], [t("👴", "ಅಜ್ಜ"), t("👨", "ಮಾಮ"), t("👵", "ಅಜ್ಜಿ")]),
  story("letters_4", "ಸೇತುವೆಯ ಮೇಲೆ ಅಮರ", "Amar on the bridge", "bg-orchard", ["👦", "🌉"],
    [["ಸೇತುವೆಯ ಮೇಲೆ ಅಮರ.", "Amar is on the bridge."], ["ಅಮರ, ಮೆಲ್ಲನೆ ನಡೆ.", "Walk slowly, Amar."], ["ಸೇತುವೆಯ ಕೆಳಗೆ ನೀರು.", "Water under the bridge."]],
    [t("🌉", "ಸೇತುವೆ"), t("🏠", "ಮನೆ", true)], ["ಅಮರ ಎಲ್ಲಿ ನಡೆದ?", "Where did Amar walk?"], [t("🌉", "ಸೇತುವೆ ಮೇಲೆ"), t("🏠", "ಮನೆಯಲ್ಲಿ"), t("🚰", "ನಲ್ಲಿ ಬಳಿ")]),
  story("letters_5", "ಮಾಮನ ಸಾರು", "Uncle's soup", "bg-sunset", ["👨", "🍲", "👧"],
    [["ಮಾಮ, ಸಾರು ತಾ.", "Uncle, bring the soup."], ["ಸೀಮಾ, ಸಾರು ಕುಡಿ.", "Seema, drink the soup."], ["ಸಾರು ಕುಡಿದು ಬಾ.", "Come after your soup."]],
    [t("🍲", "ಸಾರು"), t("🥭", "ಮಾವು", true)], ["ಸೀಮಾ ಏನು ಕುಡಿದಳು?", "What did Seema drink?"], [t("🍲", "ಸಾರು"), t("🧃", "ರಸ"), t("💧", "ನೀರು")]),
];

const TELUGU = (): LetterStory[] => [
  story("letters_1", "కుళాయి నీళ్ళు", "Water from the tap", "bg-courtyard", ["👧", "🚰"],
    [["కుళాయి దగ్గర మీనా.", "Meena is at the tap."], ["కుళాయిలో నీళ్ళు.", "Water at the tap."], ["నీళ్ళు తాగు, మీనా.", "Drink the water, Meena."]],
    [t("🚰", "కుళాయి"), t("🏠", "ఇల్లు", true)], ["మీనా ఏమి తాగింది?", "What did Meena drink?"], [t("💧", "నీళ్ళు"), t("🥭", "మామిడి"), t("🌸", "తామర")]),
  story("letters_2", "మామిడి రసం", "Mango juice", "bg-orchard", ["👨", "🥭", "👧"],
    [["మామా, మామిడి తే.", "Uncle, bring mangoes."], ["రాణీ, మామిడి రసం తే.", "Rani, bring mango juice."], ["రసం తాగు, మామా.", "Drink the juice, uncle."]],
    [t("🥭", "మామిడి"), t("🚰", "కుళాయి", true)], ["మామ ఏమి తాగాడు?", "What did uncle drink?"], [t("🧃", "రసం"), t("💧", "నీళ్ళు"), t("🍲", "చారు")]),
  story("letters_3", "తాత ఇల్లు", "Grandfather's house", "bg-courtyard", ["👴", "🏠", "👧"],
    [["తాత ఇల్లు.", "Grandfather's house."], ["ఇంటి మీద దండ.", "A garland on the house."], ["మీరా, దండ తే.", "Meera, bring the garland."]],
    [t("📿", "దండ"), t("💧", "నీళ్ళు", true)], ["ఇల్లు ఎవరిది?", "Whose house is it?"], [t("👴", "తాత"), t("👨", "మామ"), t("👵", "అవ్వ")]),
  story("letters_4", "వంతెన మీద అమర్", "Amar on the bridge", "bg-orchard", ["👦", "🌉"],
    [["వంతెన మీద అమర్.", "Amar is on the bridge."], ["అమర్, మెల్లగా నడువు.", "Walk slowly, Amar."], ["వంతెన కింద నీళ్ళు.", "Water under the bridge."]],
    [t("🌉", "వంతెన"), t("🏠", "ఇల్లు", true)], ["అమర్ ఎక్కడ నడిచాడు?", "Where did Amar walk?"], [t("🌉", "వంతెన మీద"), t("🏠", "ఇంట్లో"), t("🚰", "కుళాయి దగ్గర")]),
  story("letters_5", "మామ చారు", "Uncle's soup", "bg-sunset", ["👨", "🍲", "👧"],
    [["మామా, చారు తే.", "Uncle, bring the soup."], ["సీమా, చారు తాగు.", "Seema, drink the soup."], ["చారు తాగి రా.", "Come after your soup."]],
    [t("🍲", "చారు"), t("🥭", "మామిడి", true)], ["సీమ ఏమి తాగింది?", "What did Seema drink?"], [t("🍲", "చారు"), t("🧃", "రసం"), t("💧", "నీళ్ళు")]),
];

const TAMIL = (): LetterStory[] => [
  story("letters_1", "குழாய்த் தண்ணீர்", "Water from the tap", "bg-courtyard", ["👧", "🚰"],
    [["குழாய் அருகே மீனா.", "Meena is at the tap."], ["குழாயில் தண்ணீர்.", "Water at the tap."], ["தண்ணீர் குடி, மீனா.", "Drink the water, Meena."]],
    [t("🚰", "குழாய்"), t("🏠", "வீடு", true)], ["மீனா என்ன குடித்தாள்?", "What did Meena drink?"], [t("💧", "தண்ணீர்"), t("🥭", "மாம்பழம்"), t("🌸", "தாமரை")]),
  story("letters_2", "மாம்பழச் சாறு", "Mango juice", "bg-orchard", ["👨", "🥭", "👧"],
    [["மாமா, பழம் தா.", "Uncle, give a mango."], ["ராணி, பழரசம் தா.", "Rani, give fruit juice."], ["ரசம் பருகு, மாமா.", "Drink the juice, uncle."]],
    [t("🥭", "பழம்"), t("🚰", "குழாய்", true)], ["மாமா என்ன பருகினார்?", "What did uncle drink?"], [t("🧃", "பழரசம்"), t("💧", "தண்ணீர்"), t("🥛", "பால்")]),
  story("letters_3", "தாத்தா வீடு", "Grandfather's house", "bg-courtyard", ["👴", "🏠", "👧"],
    [["தாத்தா வீடு.", "Grandfather's house."], ["கதவில் ஆரம்.", "A garland on the door."], ["மீரா, ஆரம் தா.", "Meera, give the garland."]],
    [t("📿", "ஆரம்"), t("💧", "தண்ணீர்", true)], ["வீடு யாருடையது?", "Whose house is it?"], [t("👴", "தாத்தா"), t("👨", "மாமா"), t("👵", "பாட்டி")]),
  story("letters_4", "பாலத்தில் அமர்", "Amar on the bridge", "bg-orchard", ["👦", "🌉"],
    [["பாலத்தில் அமர்.", "Amar is on the bridge."], ["அமர், மெல்ல நட.", "Walk slowly, Amar."], ["பாலத்தின் கீழே தண்ணீர்.", "Water under the bridge."]],
    [t("🌉", "பாலம்"), t("🏠", "வீடு", true)], ["அமர் எங்கே நடந்தான்?", "Where did Amar walk?"], [t("🌉", "பாலத்தில்"), t("🏠", "வீட்டில்"), t("🚰", "குழாய் அருகே")]),
  story("letters_5", "மாமாவின் ரசம்", "Uncle's soup", "bg-sunset", ["👨", "🍲", "👧"],
    [["மாமா, ரசம் தா.", "Uncle, give the soup."], ["சீமா, ரசம் பருகு.", "Seema, drink the soup."], ["ரசம் பருகி வா.", "Come after your soup."]],
    [t("🍲", "ரசம்"), t("🥭", "பழம்", true)], ["சீமா என்ன பருகினாள்?", "What did Seema drink?"], [t("🍲", "ரசம்"), t("🧃", "பழச்சாறு"), t("💧", "தண்ணீர்")]),
];

const MALAYALAM = (): LetterStory[] => [
  story("letters_1", "ടാപ്പിലെ വെള്ളം", "Water from the tap", "bg-courtyard", ["👧", "🚰"],
    [["ടാപ്പിനടുത്ത് മീന.", "Meena is at the tap."], ["ടാപ്പിൽ വെള്ളം.", "Water at the tap."], ["വെള്ളം കുടിക്കൂ, മീനേ.", "Drink the water, Meena."]],
    [t("🚰", "ടാപ്പ്"), t("🏠", "വീട്", true)], ["മീന എന്താണ് കുടിച്ചത്?", "What did Meena drink?"], [t("💧", "വെള്ളം"), t("🥭", "മാമ്പഴം"), t("🌸", "താമര")]),
  story("letters_2", "മാമ്പഴച്ചാറ്", "Mango juice", "bg-orchard", ["👨", "🥭", "👧"],
    [["മാമാ, പഴം തരൂ.", "Uncle, give a mango."], ["റാണീ, ചാറ് തരൂ.", "Rani, give juice."], ["ചാറ് കുടിക്കൂ, മാമാ.", "Drink the juice, uncle."]],
    [t("🥭", "പഴം"), t("🚰", "ടാപ്പ്", true)], ["മാമൻ എന്താണ് കുടിച്ചത്?", "What did uncle drink?"], [t("🧃", "ചാറ്"), t("💧", "വെള്ളം"), t("🥛", "പാൽ")]),
  story("letters_3", "മുത്തച്ഛൻ്റെ വീട്", "Grandfather's house", "bg-courtyard", ["👴", "🏠", "👧"],
    [["മുത്തച്ഛൻ്റെ വീട്.", "Grandfather's house."], ["വാതിലിൽ മാല.", "A garland on the door."], ["മീരേ, മാല തരൂ.", "Meera, give the garland."]],
    [t("📿", "മാല"), t("💧", "വെള്ളം", true)], ["ആരുടെ വീടാണ്?", "Whose house is it?"], [t("👴", "മുത്തച്ഛൻ"), t("👨", "മാമൻ"), t("👵", "മുത്തശ്ശി")]),
  story("letters_4", "പാലത്തിൽ അമർ", "Amar on the bridge", "bg-orchard", ["👦", "🌉"],
    [["പാലത്തിൽ അമർ.", "Amar is on the bridge."], ["അമർ, പതുക്കെ നടക്കൂ.", "Walk slowly, Amar."], ["പാലത്തിനടിയിൽ വെള്ളം.", "Water under the bridge."]],
    [t("🌉", "പാലം"), t("🏠", "വീട്", true)], ["അമർ എവിടെയാണ് നടന്നത്?", "Where did Amar walk?"], [t("🌉", "പാലത്തിൽ"), t("🏠", "വീട്ടിൽ"), t("🚰", "ടാപ്പിനടുത്ത്")]),
  story("letters_5", "മാമൻ്റെ രസം", "Uncle's soup", "bg-sunset", ["👨", "🍲", "👧"],
    [["മാമാ, രസം തരൂ.", "Uncle, give the soup."], ["സീമാ, രസം കുടിക്കൂ.", "Seema, drink the soup."], ["രസം കുടിച്ചിട്ട് വാ.", "Come after your soup."]],
    [t("🍲", "രസം"), t("🥭", "പഴം", true)], ["സീമ എന്താണ് കുടിച്ചത്?", "What did Seema drink?"], [t("🍲", "രസം"), t("🧃", "പഴച്ചാറ്"), t("💧", "വെള്ളം")]),
];

export const LETTER_STORIES: LetterStory[] = tr(HINDI, KANNADA, TELUGU, TAMIL, MALAYALAM)();
