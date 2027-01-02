"use client";
// मात्रा रसोई: a customer asks for a sound, the child builds it from a letter and a vowel sign.
import HowTo, { Name } from "./HowTo";
import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { shuffle } from "../../lib/hindi/lesson";
import { finish, type Progress } from "../../lib/hindi/progress";
import { CONSONANTS, cooked, nextSign, PASS, signDone, signOf, signOpen, SIGNS, type Sign } from "../../lib/hindi/road";
import { speak, speakAll } from "../../lib/hindi/speech";
import { TASKS } from "../../lib/hindi/tasks";
import { play } from "../../lib/sound";
import Buddy from "./Buddy";
import type { Update } from "./HindiApp";
import { Instruction, RIGHT, TILE, useTimers } from "./shared";
import { LANG, tr } from "../../lib/lang";

const N = tr("न", "ನ", "న", "ந", "ന");
export const TIP = "छोटी इ की मात्रा अक्षर से पहले लिखते हैं।";
type Round = { kind: "order"; letter: string; letters: string[] } | { kind: "word"; word: string; other: string; pic: string; options: string[] };

/** Four syllables to cook, then two words to tell apart. */
const sitting = (s: Sign): Round[] => [
  ...shuffle(CONSONANTS).slice(0, 4).map((c): Round => ({ kind: "order", letter: c, letters: shuffle([c, ...shuffle(CONSONANTS.filter((x) => x !== c)).slice(0, 2)]) })),
  ...shuffle(s.words).slice(0, 2).map((w): Round => ({ kind: "word", ...w, options: shuffle([w.word, w.other]) })),
];

function Cook({ sign, round, shelf, english, onDone }: { sign: Sign; round: Round; shelf: string[]; english: boolean; onDone: (firstTry: boolean) => void }) {
  const [letter, setLetter] = useState("");
  const [won, setWon] = useState(false);
  const missed = useRef(false);
  const later = useTimers();
  const wanted = round.kind === "order" ? round.letter + sign.sign : round.word;
  const task = round.kind === "order" ? "map-matra" : "read";
  useEffect(() => { later(() => speakAll([TASKS[task][0], wanted]), 350); }, []);
  const no = () => { missed.current = true; play("wrong"); speak(wanted, true); };
  const yes = () => { play("right"); setWon(true); later(() => speak(wanted), 350); later(() => onDone(!missed.current), 1700); };
  const spice = (x: string) => {
    if (won || !letter) return speak(wanted);
    if (letter + x !== wanted) return no();
    yes();
  };
  return (
    <div className="grid gap-3 text-center">
      <Instruction task={task} english={english} />
      <div className="card flex items-center justify-center gap-3 p-3">
        <Buddy who="elephant" size={70} mood={won ? "cheer" : undefined} />
        <motion.button type="button" className="btn btn-go btn-big" onClick={() => speak(wanted)} aria-label="Hear the order">🔊 {round.kind === "word" && <span aria-hidden className="text-4xl">{round.pic}</span>}</motion.button>
        {won && <motion.span aria-hidden className="text-5xl" initial={{ scale: 0, y: -20 }} animate={{ scale: 1, y: 0 }}>{sign.dish}</motion.span>}
      </div>
      {round.kind === "word" ? (
        <div className="grid grid-cols-2 gap-3">{round.options.map((o) => <button type="button" key={o} lang={LANG} data-choice={o === wanted ? "right" : "wrong"} onClick={() => !won && (o === wanted ? yes() : no())} className={`${TILE} text-4xl font-extrabold ${won && o === wanted ? RIGHT : ""}`}>{o}</button>)}</div>
      ) : (
        <>
          <motion.output lang={LANG} aria-label="Your pot" className={`card block text-6xl font-extrabold ${won ? RIGHT : ""}`} animate={won ? { scale: [1, 1.1, 1] } : {}}>{won ? wanted : letter || "🍲"}</motion.output>
          <div className="grid grid-cols-3 gap-2">{round.letters.map((c) => <button type="button" key={c} lang={LANG} data-part={c} aria-pressed={letter === c} onClick={() => { setLetter(c); speak(c); }} className={`${TILE} text-4xl font-extrabold ${letter === c ? "border-rani!" : ""}`}>{c}</button>)}</div>
          <div className="flex flex-wrap justify-center gap-2">{shelf.map((x) => <button type="button" key={x} lang={LANG} data-slot={x} aria-label={tr(`${signOf(x).vowel} की मात्रा`, `${signOf(x).vowel} ಕಾಗುಣಿತ`, `${signOf(x).vowel} గుణింతం`, `${signOf(x).vowel} குறி`, `${signOf(x).vowel} ചിഹ്നം`)} onClick={() => spice(x)} className="btn btn-big min-w-16 text-3xl">◌{x}</button>)}</div>
        </>
      )}
    </div>
  );
}

function Sitting({ sign, p, update, onDone }: { sign: Sign; p: Progress; update: Update; onDone: () => void }) {
  const [rounds] = useState(() => sitting(sign));
  const [at, setAt] = useState(-1);
  const right = useRef(0);
  // the signs met so far, so the child has to choose
  const shelf = SIGNS.slice(0, Math.max(2, SIGNS.indexOf(sign) + 1)).map((x) => x.sign);
  const intro = () => speakAll(sign.sign === "ि" ? [sign.vowel, TIP] : [sign.vowel]);
  const later = useTimers();
  useEffect(() => { later(intro, 400); }, []);
  const next = (ok: boolean) => {
    if (ok) right.current++;
    if (at + 1 === rounds.length) {
      update((x) => finish(cooked(x, sign.sign, right.current, rounds.length), `sign:${sign.sign}`, rounds.length - right.current).progress);
      play("win");
    }
    setAt(at + 1);
  };
  if (at < 0)
    return (
      <div className="grid justify-items-center gap-3 text-center">
        <Buddy who="elephant" size={120} mood="cheer" />
        <button type="button" className="card w-full cursor-pointer" onClick={intro}>
          <span lang={LANG} className="block text-7xl font-extrabold">{sign.vowel} → ◌{sign.sign}</span>
          <span lang={LANG} className="block text-4xl font-bold">{N} + ◌{sign.sign} = {N}{sign.sign} 🔊</span>
          {sign.sign === "ि" && <span lang={LANG} className="mt-2 block text-lg font-bold">{TIP}</span>}
        </button>
        <button type="button" className="btn btn-go btn-big" onClick={() => setAt(0)}>{tr("आगे", "ಮುಂದೆ", "ముందుకు", "அடுத்து", "അടുത്തത്")} <span lang="en" data-en className="text-sm">· Next</span> ▶</button>
      </div>
    );
  if (at === rounds.length) {
    const passed = right.current / rounds.length >= PASS || signDone(p, sign.sign);
    return (
      <div className="grid justify-items-center gap-3 text-center">
        <p className="text-7xl" aria-hidden>{passed ? sign.dish : "🥄"}</p>
        <h2 lang={LANG} className="text-3xl font-extrabold">{passed ? tr("शाबाश!", "ಭೇಷ್!", "శభాష్!", "சபாஷ்!", "കൊള്ളാം!") : tr("फिर से पकाएँ?", "ಮತ್ತೆ ಅಡುಗೆ ಮಾಡೋಣವೇ?", "మళ్ళీ వండుదామా?", "மீண்டும் சமைக்கலாமா?", "വീണ്ടും പാചകം ചെയ്യാം?")}<span lang="en" data-en className="block text-base">{passed ? "Well done!" : "Cook it again"}</span></h2>
        <p role="status" className="text-xl">{right.current} / {rounds.length} ⭐</p>
        <button type="button" className="btn btn-go btn-big" onClick={onDone}>{tr("आगे", "ಮುಂದೆ", "ముందుకు", "அடுத்து", "അടുത്തത്")} <span lang="en" data-en className="text-sm">· Next</span> ▶</button>
      </div>
    );
  }
  return <Cook key={at} sign={sign} round={rounds[at]} shelf={shelf} english={p.english} onDone={next} />;
}

/** The kitchen. With `start` it cooks that one sign and reports back. */
export default function Kitchen({ p, update, start, onDone }: { p: Progress; update: Update; start?: string; onDone?: () => void }) {
  const [open, setOpen] = useState(start ?? "");
  if (open)
    return (
      <div className="grid gap-3">
        {!start && <button type="button" className="btn justify-self-start" onClick={() => setOpen("")}>⬅ {tr("रसोई", "ಅಡುಗೆಮನೆ", "వంటగది", "சமையலறை", "അടുക്കള")}</button>}
        <Sitting key={open} sign={signOf(open)} p={p} update={update} onDone={() => (onDone ? onDone() : setOpen(""))} />
      </div>
    );
  return (
    <div className="grid gap-3 text-center">
      <h1 className="text-3xl font-extrabold"><Name en="🍲 Vowel Kitchen" name={tr("मात्रा रसोई", "ಕಾಗುಣಿತ ಅಡುಗೆಮನೆ", "గుణింతాల వంటగది", "உயிர்மெய் சமையலறை", "ചിഹ്നങ്ങളുടെ അടുക്കള")} /></h1>
      {SIGNS.map((s, i) => (
        <button type="button" key={s.sign} data-sign={s.sign} disabled={!signOpen(p, i)} onClick={() => { play("go"); setOpen(s.sign); }} aria-label={`${s.vowel} ${tr("की मात्रा", "ಕಾಗುಣಿತ", "గుణింతం", "குறி", "ചിഹ്നം")}${!signOpen(p, i) ? ", locked" : signDone(p, s.sign) ? ", learned" : ""}`}
          className={`${TILE} min-h-20 grid-cols-3 disabled:opacity-40 ${s.sign === nextSign(p)?.sign ? "border-rani!" : ""}`}>
          <span lang={LANG} className="text-4xl font-extrabold">◌{s.sign}</span><span lang={LANG} className="text-2xl">{N}{s.sign}</span><span aria-hidden className="text-4xl">{!signOpen(p, i) ? "🔒" : signDone(p, s.sign) ? s.dish : "🥄"}</span>
        </button>
      ))}
      <HowTo id="kitchen" />
      {p.english && <p className="text-muted">The next sign opens after a sitting with at least 5 of 6 right first time.</p>}
    </div>
  );
}
