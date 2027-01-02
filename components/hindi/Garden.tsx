"use client";
// अक्षर बाग: hear a letter, trace it, find it among look-alikes, then build a word with it.
import HowTo, { Name } from "./HowTo";
import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { shuffle } from "../../lib/hindi/lesson";
import { finish, type Progress } from "../../lib/hindi/progress";
import { LETTERS, letterOf, nextLetter, plant, stage, traceScore, type Letter } from "../../lib/hindi/road";
import { speak, speakAll } from "../../lib/hindi/speech";
import { TASKS } from "../../lib/hindi/tasks";
import { play } from "../../lib/sound";
import Buddy from "./Buddy";
import type { Update } from "./HindiApp";
import { Instruction, RIGHT, TILE, useTimers } from "./shared";
import { LANG, tr } from "../../lib/lang";

const BED = ["🌰", "🌱", "🌸"];
const SIZE = 300;

function Pick({ letter, count, english, onDone }: { letter: Letter; count: number; english: boolean; onDone: (firstTry: boolean) => void }) {
  const [choices] = useState(() => shuffle([letter.ch, ...letter.like.slice(0, count - 1)]));
  const [wrong, setWrong] = useState<string[]>([]);
  const [won, setWon] = useState(false);
  const later = useTimers();
  useEffect(() => { later(() => speakAll([TASKS.letter[0], letter.ch]), 350); }, []);
  const pick = (c: string) => {
    if (won) return;
    if (c !== letter.ch) { play("wrong"); setWrong([...wrong, c]); return speak(letter.ch, true); }
    play("right"); setWon(true);
    later(() => onDone(!wrong.length), 900);
  };
  return (
    <div className="grid gap-3 text-center">
      <Instruction task="letter" english={english} />
      <button type="button" className="btn btn-go btn-big justify-self-center" onClick={() => speak(letter.ch)}>🔊 Hear</button>
      <div className="grid grid-cols-2 gap-3">{choices.map((c) => (
        <motion.button type="button" key={c} lang={LANG} data-choice={c === letter.ch ? "right" : "wrong"} disabled={wrong.includes(c)} onClick={() => pick(c)} animate={wrong.includes(c) ? { x: [0, -8, 8, 0] } : {}} className={`${TILE} text-7xl font-extrabold disabled:opacity-30 ${won && c === letter.ch ? RIGHT : ""}`}>{c}</motion.button>
      ))}</div>
    </div>
  );
}

function glyph(ch: string, width: number) {
  const c = document.createElement("canvas");
  c.width = c.height = SIZE;
  const x = c.getContext("2d", { willReadFrequently: true })!;
  x.font = "bold 220px sans-serif"; x.textAlign = "center"; x.textBaseline = "middle";
  x.fillText(ch, SIZE / 2, SIZE / 2);
  if (width) { x.lineWidth = width; x.lineJoin = "round"; x.strokeText(ch, SIZE / 2, SIZE / 2); }
  return x;
}

function Trace({ letter, english, onDone }: { letter: Letter; english: boolean; onDone: () => void }) {
  const board = useRef<HTMLCanvasElement>(null);
  const guide = useRef<HTMLCanvasElement>(null);
  const last = useRef<[number, number] | null>(null);
  const [tries, setTries] = useState(0);
  const [won, setWon] = useState(false);
  const later = useTimers();
  useEffect(() => {
    guide.current!.getContext("2d")!.drawImage(glyph(letter.ch, 0).canvas, 0, 0);
    later(() => speakAll([TASKS.trace[0], letter.ch]), 350);
  }, []);
  const at = (e: React.PointerEvent): [number, number] => {
    const r = board.current!.getBoundingClientRect();
    return [((e.clientX - r.left) / r.width) * SIZE, ((e.clientY - r.top) / r.height) * SIZE];
  };
  const draw = (to: [number, number]) => {
    const x = board.current!.getContext("2d")!;
    x.strokeStyle = "#15803d"; x.lineWidth = 26; x.lineCap = "round";
    x.beginPath(); x.moveTo(...(last.current ?? to)); x.lineTo(to[0] + 0.1, to[1]); x.stroke();
    last.current = to;
  };
  const lift = () => {
    if (!last.current || won) return;
    last.current = null;
    const ink = board.current!.getContext("2d")!.getImageData(0, 0, SIZE, SIZE).data;
    const score = traceScore(glyph(letter.ch, 0).getImageData(0, 0, SIZE, SIZE).data, glyph(letter.ch, 34).getImageData(0, 0, SIZE, SIZE).data, ink);
    if (!score.ok) return;
    setWon(true); play("right"); speak(letter.ch);
    later(onDone, 1100);
  };
  const clear = () => { board.current!.getContext("2d")!.clearRect(0, 0, SIZE, SIZE); setTries(tries + 1); speak(letter.ch); };
  return (
    <div className="grid justify-items-center gap-3 text-center">
      <Instruction task="trace" english={english} />
      <div className={`card relative aspect-square w-full max-w-72 p-0 ${won ? RIGHT : ""}`}>
        {/* the grey guide is painted exactly as the shape that gets scored */}
        <canvas ref={guide} data-guide width={SIZE} height={SIZE} aria-hidden className="pointer-events-none absolute inset-0 h-full w-full opacity-20" />
        <canvas ref={board} data-trace={letter.ch} width={SIZE} height={SIZE} role="img" aria-label={`Trace ${letter.ch}`} className="relative h-full w-full touch-none"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); last.current = null; draw(at(e)); }}
          onPointerMove={(e) => last.current && draw(at(e))} onPointerUp={lift} onPointerCancel={lift} />
      </div>
      <div className="flex gap-2">
        <button type="button" className="btn" onClick={clear}>🧽 {tr("फिर से", "ಮತ್ತೆ", "మళ్ళీ", "மீண்டும்", "വീണ്ടും")} <span lang="en" data-en className="text-sm">· Again</span></button>
        {/* a child is never stuck: after two fresh starts they may move on */}
        {tries >= 2 && !won && <button type="button" className="btn" onClick={onDone}>{tr("आगे", "ಮುಂದೆ", "ముందుకు", "அடுத்து", "അടുത്തത്")} <span lang="en" data-en className="text-sm">· Next</span> ▶</button>}
      </div>
    </div>
  );
}

function Blend({ letter, english, onDone }: { letter: Letter; english: boolean; onDone: () => void }) {
  const [tiles] = useState(() => shuffle(letter.parts.map((c, i) => ({ c, i }))));
  const [used, setUsed] = useState<number[]>([]);
  const later = useTimers();
  const done = used.length === letter.parts.length;
  useEffect(() => { later(() => speakAll([TASKS.build[0], letter.word]), 350); }, []);
  const tap = (c: string, i: number) => {
    if (c !== letter.parts[used.length]) { play("wrong"); return speak(letter.parts[used.length], true); }
    play("tick"); speak(c);
    const next = [...used, i];
    setUsed(next);
    if (next.length === letter.parts.length) { later(() => { play("right"); speak(letter.word); }, 600); later(onDone, 2200); }
  };
  return (
    <div className="grid gap-3 text-center">
      <Instruction task="build" english={english} />
      <button type="button" className="card cursor-pointer text-6xl" aria-label={`Hear ${letter.word}`} onClick={() => speak(letter.word)}>{letter.wordPic}</button>
      <output lang={LANG} className="block min-h-16 text-5xl font-extrabold" aria-label="Your word">{done ? letter.word : used.map((i) => letter.parts[i]).join(" + ")}</output>
      <div className="flex justify-center gap-3">{tiles.map(({ c, i }) => <motion.button type="button" key={i} lang={LANG} data-part={c} disabled={used.includes(i)} onClick={() => tap(c, i)} whileTap={{ scale: 0.9 }} className={`${TILE} w-24 text-5xl font-extrabold disabled:opacity-30`}>{c}</motion.button>)}</div>
    </div>
  );
}

function Lesson({ ch, english, update, onDone, only }: { ch: string; english: boolean; update: Update; onDone: () => void; only?: boolean }) {
  const letter = letterOf(ch);
  // `only` is the look-back: just find it again
  const [step, setStep] = useState(only ? 2 : -1);
  const clean = useRef(true);
  const later = useTimers();
  useEffect(() => { if (step === -1) later(() => speakAll([letter.ch, letter.example]), 400); }, []);
  const found = (ok: boolean) => {
    clean.current &&= ok;
    if (!only) return setStep(step + 1);
    update((x) => finish(plant(x, ch, clean.current), `letter:${ch}`, clean.current ? 0 : 1).progress);
    onDone();
  };
  const built = () => {
    update((x) => finish(plant(x, ch, clean.current), `letter:${ch}`, clean.current ? 0 : 1).progress);
    play("win"); setStep(4);
  };
  if (step === -1)
    return (
      <div className="grid justify-items-center gap-3 text-center">
        <motion.p initial={{ y: -90, opacity: 0 }} animate={{ y: 0, opacity: 1 }} className="text-6xl" aria-hidden>🌰</motion.p>
        <button type="button" className="card w-full cursor-pointer" onClick={() => speakAll([letter.ch, letter.example])}>
          <span lang={LANG} className="block text-8xl font-extrabold">{letter.ch}</span>
          <span lang={LANG} className="block text-3xl font-bold">{letter.pic} {letter.ch} {tr("से", "—", "—", "—", "—")} {letter.example} 🔊</span>
        </button>
        <button type="button" className="btn btn-go btn-big" onClick={() => setStep(0)}>{tr("आगे", "ಮುಂದೆ", "ముందుకు", "அடுத்து", "അടുത്തത്")} <span lang="en" data-en className="text-sm">· Next</span> ▶</button>
      </div>
    );
  if (step === 0) return <Pick key="two" letter={letter} count={2} english={english} onDone={() => setStep(1)} />;
  if (step === 1) return <Trace letter={letter} english={english} onDone={() => setStep(2)} />;
  if (step === 2) return <Pick key="four" letter={letter} count={4} english={english} onDone={found} />;
  if (step === 3) return <Blend letter={letter} english={english} onDone={built} />;
  return (
    <div className="grid justify-items-center gap-3 text-center">
      <Buddy who="mor" size={130} mood="cheer" />
      <p className="text-7xl" aria-hidden><motion.span className="inline-block" initial={{ scale: 0 }} animate={{ scale: 1 }}>🌱</motion.span></p>
      <h2 lang={LANG} className="text-4xl font-extrabold">{tr("शाबाश!", "ಭೇಷ್!", "శభాష్!", "சபாஷ்!", "കൊള്ളാം!")} <span lang="en" data-en className="text-sm">· Well done!</span> {letter.ch}</h2>
      <button type="button" className="btn btn-go btn-big" onClick={onDone}>{tr("आगे", "ಮುಂದೆ", "ముందుకు", "அடுத்து", "അടുത്തത്")} <span lang="en" data-en className="text-sm">· Next</span> ▶</button>
    </div>
  );
}

/** The garden. With `start` it runs that one letter and reports back. */
export default function Garden({ p, update, start, only, onDone }: { p: Progress; update: Update; start?: string; only?: boolean; onDone?: () => void }) {
  const [open, setOpen] = useState(start ?? "");
  const next = nextLetter(p)?.ch;
  if (open)
    return (
      <div className="grid gap-3">
        {!start && <button type="button" className="btn justify-self-start" onClick={() => setOpen("")}>⬅ {tr("बाग", "ತೋಟ", "తోట", "தோட்டம்", "തോട്ടം")}</button>}
        <Lesson key={open} ch={open} only={only} english={p.english} update={update} onDone={() => (onDone ? onDone() : setOpen(""))} />
      </div>
    );
  return (
    <div className="grid gap-3 text-center">
      <h1 className="text-3xl font-extrabold"><Name en="🌷 Letter Garden" name={tr("अक्षर बाग", "ಅಕ್ಷರ ತೋಟ", "అక్షరాల తోట", "எழுத்துத் தோட்டம்", "അക്ഷരത്തോട്ടം")} /></h1>
      <div className="grid grid-cols-3 gap-3">{LETTERS.map((x) => {
        const s = stage(p, x.ch), shut = !p.letters[x.ch] && x.ch !== next;
        return (
          <button type="button" key={x.ch} data-letter={x.ch} disabled={shut} onClick={() => { play("go"); setOpen(x.ch); }} aria-label={`${x.ch}, ${shut ? "locked" : ["new", "sprouted", "flowering"][s]}`}
            className={`${TILE} disabled:opacity-40 ${x.ch === next ? "border-rani!" : ""}`}>
            <span lang={LANG} className="text-4xl font-extrabold">{x.ch}</span><span aria-hidden className="text-3xl">{shut ? "🔒" : BED[s]}</span>
          </button>
        );
      })}</div>
      <HowTo id="garden" />
      {p.english && <p className="text-muted">A sprout becomes a flower when the letter is found first time on three different days.</p>}
    </div>
  );
}
