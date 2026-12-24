"use client";
import { useEffect, useState } from "react";

const en = {
  pin: "Game PIN", enter: "Join", nickname: "Nickname", ready: "You're in!", wait: "Waiting for the host to start",
  getReady: "Get ready!", question: "Question", of: "of", submit: "Submit answer", typeHere: "Type your answer",
  sent: "Answer sent", waitOthers: "Waiting for the others…", correct: "Correct!", wrong: "Not this time",
  noAnswer: "No answer", thanks: "Thanks for voting", points: "points", rank: "Rank", score: "Score", streak: "Streak",
  leaderboard: "Leaderboard", finished: "Game over!", paused: "Paused", order: "Drag into the right order", reset: "Start again",
  pickMany: "Choose all that apply", answerWas: "Correct answer", players: "players", answers: "answers", joinAt: "Join at",
  removed: "The host removed you from the game", again: "Play another game", reconnecting: "Reconnecting…",
  badge_first_correct: "First right answer", badge_streak_3: "3 in a row", badge_streak_5: "5 in a row",
  badge_fastest_finger: "Fastest finger", badge_podium: "On the podium", badge_perfect: "Perfect game",
  suggest: "Suggest one", pickAvatar: "Pick your avatar", back: "Back", joined: "players have joined", warmup1: "Warm up your thumbs…",
  warmup2: "Look at the big screen!", warmup3: "Faster correct answers score more", badPin: "Enter the 6 digits on the host's screen",
  tagline: "Type the PIN on the big screen", playAgain: "Play again",
  watch: "Watch the video", answerAfter: "Answering opens in",
  rejoin: "Rejoin as", hostAway: "The host lost connection. Hang on…", replaced: "You opened this game somewhere else.", useHere: "Play here instead", cancelled: "This game was cancelled.",
};
const hi: typeof en = {
  pin: "गेम पिन", enter: "शामिल हों", nickname: "उपनाम", ready: "आप शामिल हो गए!", wait: "होस्ट के शुरू करने का इंतज़ार है",
  getReady: "तैयार हो जाइए!", question: "प्रश्न", of: "/", submit: "उत्तर भेजें", typeHere: "अपना उत्तर लिखें",
  sent: "उत्तर भेज दिया", waitOthers: "बाकी खिलाड़ियों का इंतज़ार…", correct: "सही जवाब!", wrong: "इस बार नहीं",
  noAnswer: "उत्तर नहीं दिया", thanks: "आपकी राय के लिए धन्यवाद", points: "अंक", rank: "स्थान", score: "स्कोर", streak: "लगातार सही",
  leaderboard: "अंक तालिका", finished: "खेल खत्म!", paused: "रुका हुआ", order: "सही क्रम में लगाएँ", reset: "फिर से",
  pickMany: "सभी सही विकल्प चुनें", answerWas: "सही उत्तर", players: "खिलाड़ी", answers: "उत्तर", joinAt: "यहाँ जुड़ें",
  removed: "होस्ट ने आपको खेल से हटा दिया", again: "नया खेल खेलें", reconnecting: "दोबारा जुड़ रहे हैं…",
  badge_first_correct: "पहला सही जवाब", badge_streak_3: "लगातार 3", badge_streak_5: "लगातार 5",
  badge_fastest_finger: "सबसे तेज़", badge_podium: "विजेता मंच", badge_perfect: "पूरे सही",
  suggest: "नाम सुझाएँ", pickAvatar: "अपना अवतार चुनें", back: "वापस", joined: "खिलाड़ी जुड़ चुके हैं", warmup1: "उँगलियाँ तैयार रखें…",
  warmup2: "बड़ी स्क्रीन देखें!", warmup3: "जल्दी सही जवाब, ज़्यादा अंक", badPin: "होस्ट की स्क्रीन के 6 अंक लिखें",
  tagline: "बड़ी स्क्रीन वाला पिन लिखें", playAgain: "फिर खेलें",
  watch: "वीडियो देखें", answerAfter: "उत्तर देना शुरू होगा",
  rejoin: "वापस जुड़ें:", hostAway: "होस्ट का कनेक्शन टूट गया है। ज़रा रुकिए…", replaced: "आपने यह खेल कहीं और खोल लिया है।", useHere: "यहीं खेलें", cancelled: "यह खेल रद्द कर दिया गया।",
};
export type Words = typeof en;

export function useWords() {
  const [lang, setLang] = useState<"en" | "hi">("en");
  useEffect(() => { try { if (localStorage.getItem("lang") === "hi") setLang("hi"); } catch {} }, []);
  const toggle = () => setLang((l) => {
    const next = l === "en" ? "hi" : "en";
    try { localStorage.setItem("lang", next); } catch {}
    return next;
  });
  return { t: lang === "hi" ? hi : en, lang, toggle };
}
