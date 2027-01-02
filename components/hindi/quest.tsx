"use client";
// Story, picture puzzle and torch-light detective.
import { motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { isThing, WORLDS, type Word } from "../../lib/hindi/content";
import { shuffle } from "../../lib/hindi/lesson";
import { speak } from "../../lib/hindi/speech";
import { TASKS } from "../../lib/hindi/tasks";
import { play } from "../../lib/sound";
import Buddy from "./Buddy";
import { Drag, Ear, HINT, RIGHT, Task, TILE, useRounds, useTimers, type GameProps } from "./shared";
import { tr } from "../../lib/lang";

/** Walk the guide along the road by going where the question points. */
const ask = (w: Word) => (isThing(w) ? tr(`${w.hi} कहाँ है?`, `${w.hi} ಎಲ್ಲಿದೆ?`, `${w.hi} ఎక్కడ ఉంది?`, `${w.hi} எங்கே?`, `${w.hi} എവിടെ?`, `${w.hi} কোথায়?`, `${w.hi} कुठे आहे?`) : tr(`सुनो: ${w.hi}`, `ಕೇಳು: ${w.hi}`, `విను: ${w.hi}`, `கேள்: ${w.hi}`, `കേൾക്കൂ: ${w.hi}`, `শোনো: ${w.hi}`, `ऐक: ${w.hi}`));

export function Adventure(props: GameProps) {
  const guide = (WORLDS.find((w) => w.words.some((x) => x.id === props.ex.words[0].id)) ?? WORLDS[0]).guide;
  const r = useRounds(props, { listening: true, say: ask });
  const stops = props.ex.words.length;
  return (
    <Task task="adventure" english={props.english} title="Story walk: show me the way">
      <div className="relative h-32 rounded-3xl bg-gradient-to-b from-sky-200/40 to-good/30">
        <div className="absolute inset-x-4 bottom-3 border-b-8 border-dashed border-marigold" />
        <motion.div className="absolute bottom-3" animate={{ left: `${3 + ((r.i + (r.won ? 1 : 0)) / stops) * 72}%`, y: r.won ? [0, -16, 0] : 0 }} transition={{ duration: 0.9 }}><Buddy who={guide} size={76} mood={r.won ? "cheer" : "happy"} /></motion.div>
        <span className="absolute right-2 bottom-4 text-4xl">🏰</span>
      </div>
      <button className="card text-2xl font-bold" onClick={() => r.say()}>{ask(r.target)} 🔊</button>
      <Ear say={r.say} />
      <div className="grid grid-cols-2 gap-3">
        {r.choices.map((w) => <button key={`${r.i}${w.id}`} data-word={w.id} aria-label={w.en} onClick={() => r.pick(w.id)} className={`${TILE} rounded-t-[50%]! pt-6 text-6xl ${r.won && w.id === r.target.id ? RIGHT : r.hint && w.id === r.target.id ? HINT : ""}`}>{w.pic}</button>)}
      </div>
    </Task>
  );
}

/** Put each word on its piece of the picture. */
export function Puzzle({ ex, english, onAnswer, onMiss, onDone }: GameProps) {
  const slots = useMemo(() => shuffle(ex.words), []);
  const tray = useMemo(() => shuffle(ex.words), []);
  const [held, setHeld] = useState<Word | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const later = useTimers();
  const full = done.length === ex.words.length;
  useEffect(() => { later(() => speak(TASKS.puzzle[0]), 350); }, []);
  function place(w: Word, on: string) {
    if (done.includes(w.id)) return;
    if (w.id !== on) { play("wrong"); onMiss(); speak(w.hi, true); return; }
    play("right");
    speak(w.hi);
    onAnswer(w.id, true);
    const next = [...done, w.id];
    setDone(next);
    setHeld(null);
    if (next.length === ex.words.length) { later(() => play("win"), 500); later(onDone, 2200); }
  }
  return (
    <Task task="puzzle" english={english} title="Picture puzzle">
      <p className="text-muted">Drag each word onto its picture, or tap the word and then the picture</p>
      <motion.div className={`grid grid-cols-2 overflow-hidden rounded-3xl border-8 border-marigold ${full ? "" : "gap-1 bg-line"}`} animate={full ? { rotate: [0, -3, 3, 0], scale: [1, 1.05, 1] } : {}}>
        {slots.map((w) => (
          <button key={w.id} data-drop={w.id} data-slot={w.id} aria-label={`Picture of ${w.en}`} onClick={() => held && place(held, w.id)} className={`grid h-24 cursor-pointer place-items-center text-5xl ${done.includes(w.id) ? "bg-gradient-to-br from-sky-200 to-good/40" : "bg-card"}`}>
            <span className={done.includes(w.id) ? "" : "opacity-30 grayscale"}>{w.pic}</span>{done.includes(w.id) && <span className="text-2xl font-bold">{w.hi}</span>}
          </button>
        ))}
      </motion.div>
      <div className="grid min-h-20 grid-cols-2 content-start gap-3">
        {tray.map((w) => !done.includes(w.id) && <Drag key={w.id} label={w.hi} onUse={(on) => { if (on) place(w, on); else { setHeld(w); speak(w.hi); } }} className={`${TILE} min-h-16! px-2 text-2xl font-bold ${held?.id === w.id ? "border-marigold!" : ""}`}><span data-word={w.id}>{w.hi}</span></Drag>)}
      </div>
      {full && <p className="text-3xl">🧩 Picture complete!</p>}
    </Task>
  );
}

const sound = (p: string): Word => ({ id: `p-${p}`, hi: p, rom: "", en: p, pic: p, parts: [p] });

/** Shine the torch around and find the sound: first a single letter, then whole words. */
export function Detective(props: GameProps) {
  const ex = useMemo(() => {
    const first = props.ex.words[0];
    const letter = sound(first.parts[0]);
    const others = [...new Set(props.ex.pool.flatMap((w) => w.parts))].filter((p) => p !== letter.hi);
    return { ...props.ex, words: [letter, ...props.ex.words], pool: [...props.ex.pool, ...shuffle(others).slice(0, 8).map(sound)] };
  }, []);
  const isSound = (id: string) => id.startsWith("p-");
  const [at, setAt] = useState({ x: 50, y: 50 });
  // letter rounds only offer letters, word rounds only words
  const r = useRounds({ ...props, ex, onAnswer: (id, ok, l) => !isSound(id) && props.onAnswer(id, ok, l) }, { listening: true, fits: (w, t) => isSound(w.id) === isSound(t.id) });
  const move = (e: React.PointerEvent<HTMLDivElement>) => {
    const b = e.currentTarget.getBoundingClientRect();
    setAt({ x: ((e.clientX - b.left) / b.width) * 100, y: ((e.clientY - b.top) / b.height) * 100 });
  };
  return (
    <Task task="detective" english={props.english} title="Sound detective">
      <p className="text-muted">{r.i === 0 ? "Find the letter you hear" : "Find the word you hear"}. Move your torch 🔦</p>
      <Ear say={r.say} />
      <div className="relative grid touch-none grid-cols-2 gap-6 overflow-hidden rounded-3xl bg-card p-5" onPointerMove={move} onPointerDown={move}>
        {r.choices.map((w) => (
          <button key={`${r.i}${w.id}`} data-word={w.id} aria-label={isSound(w.id) ? w.hi : w.en} onClick={() => r.pick(w.id)}
            className={`${TILE} h-28 text-5xl ${r.won && w.id === r.target.id ? RIGHT : r.hint && w.id === r.target.id ? HINT : ""}`}>{w.pic}</button>
        ))}
        {!r.won && !r.hint && <div aria-hidden className="pointer-events-none absolute inset-0" style={{ background: `radial-gradient(circle 100px at ${at.x}% ${at.y}%, transparent 60%, rgba(23,16,46,0.93) 100%)` }} />}
      </div>
    </Task>
  );
}
