"use client";
// The आज button's road: up to four stops, one after another, with Mayura hopping along.
import { motion } from "framer-motion";
import { useState } from "react";
import Confetti from "../Confetti";
import { ALL_WORDS, WORLDS, wordById, type Word } from "../../lib/hindi/content";
import { shuffle, type Exercise, type Kind } from "../../lib/hindi/lesson";
import { LETTER_STORIES } from "../../lib/hindi/letter-stories";
import { finish, review, type Progress } from "../../lib/hindi/progress";
import { letterOf, roadToday, signOf, type Stop } from "../../lib/hindi/road";
import { speak } from "../../lib/hindi/speech";
import { play } from "../../lib/sound";
import Buddy from "./Buddy";
import Garden from "./Garden";
import * as arcade from "./games";
import type { Update } from "./HindiApp";
import Kitchen from "./Kitchen";
import Story from "./Story";
import { LANG, tr } from "../../lib/lang";
import HowTo, { Name } from "./HowTo";

const GAMES = { listen: arcade.Listen, bubbles: arcade.Bubbles, race: arcade.Race, monster: arcade.Feed };

const face = (s: Stop): [string, string] =>
  s.kind === "review" ? ["🔁", tr("दोहराओ", "ಮತ್ತೆ ನೋಡು", "మళ్ళీ చూడు", "மீண்டும் பார்", "വീണ്ടും കാണൂ")] : s.kind === "find" ? ["🔎", s.letter] : s.kind === "letter" ? ["🌰", letterOf(s.letter).ch]
  : s.kind === "sign" ? ["🍲", `◌${signOf(s.sign).sign}`] : s.kind === "game" ? ["🎮", tr("खेल", "ಆಟ", "ఆట", "விளையாட்டு", "കളി")] : ["📖", tr("कहानी", "ಕಥೆ", "కథ", "கதை", "കഥ")];

function Game({ kind, ids, p, update, onDone }: { kind: Kind & keyof typeof GAMES; ids?: string[]; p: Progress; update: Update; onDone: () => void }) {
  const [ex] = useState<Exercise>(() => {
    const due = (ids ?? []).map(wordById).filter(Boolean) as Word[];
    const known = Object.keys(p.words).map(wordById).filter(Boolean) as Word[];
    const words = due.length ? due : shuffle(known.length >= 4 ? known : WORLDS[0].words).slice(0, 4);
    return { kind, words, pool: known.length >= 4 ? ALL_WORDS : [...WORLDS[0].words, ...words] };
  });
  const Play = GAMES[kind];
  return <Play ex={ex} english={p.english} mic={p.mic} box={(id) => p.words[id]?.box ?? 0} onAnswer={(id, ok, listening) => update((x) => review(x, id, ok, listening))}
    onMiss={() => {}} onSpoken={() => {}} onSentence={() => {}} onDone={() => { update((x) => finish(x, "road:game", 0).progress); onDone(); }} />;
}

export default function Road({ p, update, onExit }: { p: Progress; update: Update; onExit: () => void }) {
  const road = roadToday(p, LETTER_STORIES);
  const [playing, setPlaying] = useState(false);
  const done = road.done, stop = road.stops[done];
  const finishStop = () => { setPlaying(false); play("win"); update((x) => { const r = roadToday(x, LETTER_STORIES); return { ...x, road: { ...r, done: Math.min(r.stops.length, done + 1) } }; }); };
  const go = () => { play("go"); update((x) => ({ ...x, road: roadToday(x, LETTER_STORIES) })); setPlaying(true); };
  if (playing && stop)
    return (
      <div className="grid gap-3">
        <div className="flex items-center gap-3"><button type="button" className="btn btn-icon" aria-label="Back to today's road" onClick={() => setPlaying(false)}>✕</button><b>{done + 1} / {road.stops.length}</b></div>
        {stop.kind === "letter" || stop.kind === "find" ? <Garden key={done} p={p} update={update} start={stop.letter} only={stop.kind === "find"} onDone={finishStop} />
          : stop.kind === "sign" ? <Kitchen key={done} p={p} update={update} start={stop.sign} onDone={finishStop} />
          : stop.kind === "story" ? <Story key={done} p={p} update={update} start={stop.id} onDone={finishStop} />
          : <Game key={done} kind={stop.kind === "game" ? stop.game : "listen"} ids={stop.kind === "review" ? stop.words : undefined} p={p} update={update} onDone={finishStop} />}
      </div>
    );
  return (
    <div className="grid justify-items-center gap-4 text-center">
      {!stop && <Confetti />}
      <h1 className="text-3xl font-extrabold"><Name en={stop ? "Today's games" : "Well done! See you tomorrow."} name={stop ? tr("आज का खेल", "ಇಂದಿನ ಆಟ", "నేటి ఆట", "இன்றைய விளையாட்டு", "ഇന്നത്തെ കളി") : tr("शाबाश! कल मिलेंगे।", "ಭೇಷ್! ನಾಳೆ ಸಿಗೋಣ.", "శభాష్! రేపు కలుద్దాం.", "சபாஷ்! நாளை சந்திப்போம்.", "കൊള്ളാം! നാളെ കാണാം.")} /></h1>
      <ol className="flex w-full justify-center gap-2" aria-label={`Today's road, ${done} of ${road.stops.length} done`}>{road.stops.map((s, i) => (
        <li key={i} className={`card grid min-w-0 flex-1 justify-items-center gap-0 p-2 ${i === done ? "border-4 border-rani!" : ""}`}>
          <span className="h-14">{i === Math.min(done, road.stops.length - 1) && <motion.span layoutId="mayura" className="block"><Buddy who="mor" size={52} mood="cheer" /></motion.span>}</span>
          <span className="text-3xl" aria-hidden>{i < done ? "✅" : face(s)[0]}</span><b lang={LANG}>{face(s)[1]}</b>
        </li>
      ))}</ol>
      {stop ? <button type="button" className="btn btn-go btn-big text-3xl" onClick={() => { speak(tr("चलो खेलें।", "ಬನ್ನಿ ಆಡೋಣ.", "రండి ఆడుదాం.", "வாருங்கள், விளையாடலாம்.", "വരൂ, കളിക്കാം.")); go(); }}>▶ {tr("चलो", "ಹೋಗೋಣ", "పదండి", "போகலாம்", "പോകാം")}</button>
        : <><p className="text-7xl" aria-hidden>🎁</p><button type="button" className="btn btn-big" onClick={onExit}>🎮 {tr("और खेलें", "ಇನ್ನೂ ಆಡೋಣ", "ఇంకా ఆడుదాం", "இன்னும் விளையாடலாம்", "ഇനിയും കളിക്കാം")} <span lang="en" data-en className="text-sm">· Play more</span></button></>}
      {stop && <HowTo id="road" />}
    </div>
  );
}
