// The few lines the games themselves say, in each language. The script of the content picks the set.
const HI = {
  lang: "hi", heading: "साहसिक खेल", go: "▶ चलो", bravo: "शाबाश!", listen: "सुनो! फिर सुनने के लिए दबाओ।", hide: "🪄 छिपाओ", ringFirst: "पहले घंटी बजाओ।",
  itIs: (w: string) => `यह ‘${w}’ है।`, stillHere: (w: string) => `‘${w}’ अभी यहीं है।`, notThis: (w: string) => `‘${w}’ नहीं।`,
  listenBtn: "🔊 सुनो", listening: "सुन रहा हूँ…", say: "बोलो", saidIt: "✔ मैंने बोल दिया", great: "बहुत बढ़िया!", made: "✔ बन गया", change: "🔁 बदलो", undo: "↩ हटाओ", pull: "🕹️ खींचो",
  digits: ["0", "एक", "दो", "तीन", "चार", "पाँच", "छह"],
  haveNeed: (have: string, need: string) => `अभी ${have} हैं। ${need} चाहिए।`,
  tapSquare: (w: string) => `‘${w}’ वाले खाने को दबाओ।`,
  findWrong: (w: string) => `‘${w}’ सही है। गलत शब्द ढूँढो।`, notHere: (w: string) => `‘${w}’ यहाँ ठीक नहीं है।`,
  atEnd: (w: string) => `‘${w}’ वाक्य के अंत में आता है।`, notYet: (w: string) => `अभी ‘${w}’ की बारी नहीं है।`, before: "पहले क्या हुआ होगा? सोचो।",
  became: (made: string, want: string) => `यह ‘${made}’ बना। ‘${want}’ चाहिए।`,
  where: (thing: string, side: string) => `यह ${({ "मेज़": "मेज़ के", "कुर्सी": "कुर्सी के", "पलंग": "पलंग के", "डिब्बा": "डिब्बे के" } as Record<string, string>)[thing]} ${side} है।`,
  took: (who: string) => `${who} ने लिया।`,
  room: [["मेज़", "", ["ऊपर", "नीचे"]], ["कुर्सी", "🪑", ["ऊपर", "नीचे"]], ["पलंग", "🛏️", ["ऊपर", "नीचे"]], ["डिब्बा", "📦", ["अंदर", "पास"]]] as [string, string, string[]][],
};
const KN: typeof HI = {
  lang: "kn", heading: "ಸಾಹಸ ಆಟಗಳು", go: "▶ ಪ್ರಾರಂಭಿಸಿ", bravo: "ಶಭಾಷ್!", listen: "ಕೇಳಿ! ಮತ್ತೆ ಕೇಳಲು ಒತ್ತಿ.", hide: "🪄 ಮರೆಮಾಡಿ", ringFirst: "ಮೊದಲು ಗಂಟೆ ಬಾರಿಸಿ.",
  itIs: (w) => `ಇದು ‘${w}’.`, stillHere: (w) => `‘${w}’ ಇನ್ನೂ ಇಲ್ಲೇ ಇದೆ.`, notThis: (w) => `‘${w}’ ಅಲ್ಲ.`,
  listenBtn: "🔊 ಕೇಳು", listening: "ಕೇಳುತ್ತಿದ್ದೇನೆ…", say: "ಹೇಳು", saidIt: "✔ ನಾನು ಹೇಳಿದೆ", great: "ತುಂಬಾ ಚೆನ್ನಾಗಿದೆ!", made: "✔ ಆಯಿತು", change: "🔁 ಬದಲಿಸು", undo: "↩ ತೆಗೆ", pull: "🕹️ ಎಳೆ",
  digits: ["0", "ಒಂದು", "ಎರಡು", "ಮೂರು", "ನಾಲ್ಕು", "ಐದು", "ಆರು"],
  haveNeed: (have, need) => `ಈಗ ${have} ಇದೆ. ${need} ಬೇಕು.`,
  tapSquare: (w) => `‘${w}’ ಕಡೆಯ ಚೌಕವನ್ನು ಒತ್ತಿ.`,
  findWrong: (w) => `‘${w}’ ಸರಿಯಾಗಿದೆ. ತಪ್ಪು ಪದವನ್ನು ಹುಡುಕಿ.`, notHere: (w) => `‘${w}’ ಇಲ್ಲಿ ಸರಿಯಲ್ಲ.`,
  atEnd: (w) => `‘${w}’ ವಾಕ್ಯದ ಕೊನೆಯಲ್ಲಿ ಬರುತ್ತದೆ.`, notYet: (w) => `ಈಗಲೇ ‘${w}’ ಬರುವುದಿಲ್ಲ.`, before: "ಮೊದಲು ಏನಾಯಿತು? ಯೋಚಿಸಿ.",
  became: (made, want) => `ಇದು ‘${made}’ ಆಯಿತು. ‘${want}’ ಬೇಕು.`,
  where: (thing, side) => `ಇದು ${({ "ಮೇಜು": "ಮೇಜಿನ", "ಕುರ್ಚಿ": "ಕುರ್ಚಿಯ", "ಮಂಚ": "ಮಂಚದ", "ಡಬ್ಬಿ": "ಡಬ್ಬಿಯ" } as Record<string, string>)[thing]} ${side}.`,
  took: (who) => `ತೆಗೆದುಕೊಂಡದ್ದು ${who}.`,
  room: [["ಮೇಜು", "", ["ಮೇಲೆ", "ಕೆಳಗೆ"]], ["ಕುರ್ಚಿ", "🪑", ["ಮೇಲೆ", "ಕೆಳಗೆ"]], ["ಮಂಚ", "🛏️", ["ಮೇಲೆ", "ಕೆಳಗೆ"]], ["ಡಬ್ಬಿ", "📦", ["ಒಳಗೆ", "ಪಕ್ಕ"]]],
};
export const isKannada = (text: string) => /[\u0c80-\u0cff]/.test(text);
export const words = (text: string) => (isKannada(text) ? KN : HI);
