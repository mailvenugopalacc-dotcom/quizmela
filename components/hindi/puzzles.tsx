"use client";
// Learning, building and talking exercises.
import { motion } from "framer-motion";
import { useEffect, useMemo, useState } from "react";
import { isThing, type Word } from "../../lib/hindi/content";
import { shuffle } from "../../lib/hindi/lesson";
import { canListen, listenFor, speak, speakAll } from "../../lib/hindi/speech";
import { TASKS } from "../../lib/hindi/tasks";
import { play } from "../../lib/sound";
import Buddy from "./Buddy";
import { Drag, Ear, HINT, RIGHT, Task, TILE, useRounds, useTimers, type GameProps } from "./shared";
import { tr } from "../../lib/lang";
import { TOUCH } from "../../lib/hindi/child-text";

export function Intro({ ex, english, onDone }: GameProps) {
  const [i, setI] = useState(0);
  const [touched, setTouched] = useState(false);
  const w = ex.words[i];
  useEffect(() => { if (i) speak(w.hi); else speakAll([TASKS.intro[0], w.hi, TOUCH]); }, [i]);
  return (
    <Task task="intro" english={english} title={`New word ${i + 1} of ${ex.words.length}`}>
      <motion.button key={w.id} initial={{ scale: 0.6, rotate: -6 }} animate={{ scale: 1, rotate: 0 }} data-new className={`${TILE} py-8 ${touched ? "" : HINT}`} onClick={() => { setTouched(true); play("tick"); speak(w.hi); }}>
        <span className="text-8xl">{w.pic}</span><span className="text-6xl font-extrabold">{w.hi}</span>
        <span className="text-xl text-muted">{w.rom}{english && ` · ${w.en}`}</span>
      </motion.button>
      <Ear say={(slow) => speak(w.hi, slow)} />
      {!touched && <p className="text-center text-2xl font-bold"><span aria-hidden className="inline-block animate-bounce">👆</span> {TOUCH}</p>}
      <button className="btn btn-main btn-big" disabled={!touched} onClick={() => { if (i + 1 >= ex.words.length) return onDone(); setTouched(false); setI(i + 1); }}>Next ➜</button>
    </Task>
  );
}

export function Match({ ex, english, onAnswer, onMiss, onDone }: GameProps) {
  const [held, setHeld] = useState<Word | null>(null);
  const [done, setDone] = useState<string[]>([]);
  const words = useMemo(() => shuffle(ex.words), []);
  const later = useTimers();
  useEffect(() => { later(() => speak(TASKS.match[0]), 350); }, []);
  function join(w: Word) {
    if (!held) return;
    if (w.id !== held.id) { play("wrong"); onMiss(); speak(held.hi, true); return; }
    play("right");
    onAnswer(w.id, true);
    const next = [...done, w.id];
    setDone(next);
    setHeld(null);
    if (next.length === ex.words.length) later(onDone, 900);
  }
  return (
    <Task task="match" english={english} title="Tap a picture, then its word">
      <div className="grid grid-cols-2 gap-3">
        <div className="grid gap-3">{ex.words.map((w) => <button key={w.id} data-pic={w.id} aria-label={w.en} aria-pressed={held?.id === w.id} disabled={done.includes(w.id)} onClick={() => { setHeld(w); speak(w.hi); }} className={`${TILE} text-5xl disabled:opacity-40 ${held?.id === w.id ? "border-marigold!" : ""}`}>{w.pic}</button>)}</div>
        <div className="grid gap-3">{words.map((w) => <button key={w.id} data-word={w.id} disabled={done.includes(w.id)} onClick={() => join(w)} className={`${TILE} ${tr("text-3xl", "text-3xl", "text-3xl", "text-2xl", "text-2xl", "text-3xl", "text-3xl")} font-bold disabled:opacity-60 ${done.includes(w.id) ? RIGHT : ""}`}>{w.hi}</button>)}</div>
      </div>
    </Task>
  );
}

export function Memory({ ex, english, onAnswer, onDone }: GameProps) {
  const cards = useMemo(() => shuffle(ex.words.flatMap((w) => [{ key: `${w.id}-p`, w, face: w.pic }, { key: `${w.id}-t`, w, face: w.hi }])), []);
  const [up, setUp] = useState<string[]>([]);
  const [found, setFound] = useState<string[]>([]);
  const later = useTimers();
  useEffect(() => { later(() => speak(TASKS.memory[0]), 350); }, []);
  function flip(c: (typeof cards)[number]) {
    if (up.length === 2 || up.includes(c.key) || found.includes(c.w.id)) return;
    speak(c.w.hi);
    const now = [...up, c.key];
    setUp(now);
    if (now.length < 2) return;
    const other = cards.find((x) => x.key === now[0])!;
    if (other.w.id !== c.w.id) return later(() => setUp([]), 1300);
    // turning up a pair takes memory and luck, so a miss here never counts against a word
    later(() => {
      play("right");
      onAnswer(c.w.id, true);
      const next = [...found, c.w.id];
      setFound(next);
      setUp([]);
      if (next.length === ex.words.length) later(onDone, 800);
    }, 500);
  }
  return (
    <Task task="memory" english={english} title="Find the pairs">
      <div className="grid grid-cols-3 gap-3">
        {cards.map((c, k) => {
          const show = up.includes(c.key) || found.includes(c.w.id);
          return (
            <motion.button key={c.key} data-card={c.w.id} aria-label={show ? `${c.w.en} card` : `Card ${k + 1}`} onClick={() => flip(c)} animate={{ rotateY: show ? 0 : 180 }}
              className={`${TILE} h-28 ${found.includes(c.w.id) ? RIGHT : show ? "" : "bg-rani!"}`}>
              {show ? <span className={c.face === c.w.pic ? "text-5xl" : "text-3xl font-bold"}>{c.face}</span> : <span className="-scale-x-100 text-4xl">⭐</span>}
            </motion.button>
          );
        })}
      </div>
    </Task>
  );
}

export function Build({ ex, english, onAnswer, onMiss, onDone }: GameProps) {
  const [i, setI] = useState(0);
  const [n, setN] = useState(0);
  const [misses, setMisses] = useState(0);
  const w = ex.words[i];
  const tiles = useMemo(() => {
    let t = shuffle(w.parts.map((p, k) => ({ p, k })));
    if (t.every((x, k) => x.k === k)) t = [...t.slice(1), t[0]];
    return t;
  }, [i]);
  const [used, setUsed] = useState<number[]>([]);
  const later = useTimers();
  useEffect(() => { later(() => (i ? speak(w.hi) : speakAll([TASKS.build[0], w.hi])), 350); }, [i]);
  function place(t: { p: string; k: number }) {
    if (n >= w.parts.length) return;
    if (t.p !== w.parts[n]) { play("wrong"); onMiss(); if (!misses) onAnswer(w.id, false); setMisses(misses + 1); speak(w.hi, true); return; }
    play("tick");
    speak(t.p);
    setUsed([...used, t.k]);
    setN(n + 1);
    if (n + 1 < w.parts.length) return;
    if (!misses) onAnswer(w.id, true);
    later(() => { play("right"); speak(w.hi); }, 500);
    later(() => { setN(0); setUsed([]); setMisses(0); if (i + 1 < ex.words.length) setI(i + 1); else onDone(); }, 2000);
  }
  return (
    <Task task="build" english={english} title="Build the word">
      <p className="text-7xl">{w.pic}</p>
      {english && <p className="text-muted">{w.en}</p>}
      <Ear say={(slow) => speak(w.hi, slow)} />
      <div data-drop className="flex min-h-24 flex-wrap items-center justify-center gap-2 rounded-3xl border-4 border-dashed border-marigold p-2" aria-label={`${n} of ${w.parts.length} letters placed`}>
        {w.parts.map((p, k) => <span key={k} className="grid size-20 place-items-center rounded-2xl bg-line/50 text-4xl font-bold">{k < n ? p : ""}</span>)}
      </div>
      <div className="flex min-h-24 flex-wrap justify-center gap-3">
        {tiles.map((t) => !used.includes(t.k) && <Drag key={`${i}-${t.k}`} label={t.p} onUse={() => place(t)} className={`${TILE} min-h-20! min-w-20 text-4xl font-bold ${misses >= 2 && t.p === w.parts[n] ? HINT : ""}`}><span data-part={t.k}>{t.p}</span></Drag>)}
      </div>
      <p className="text-muted">Drag the letters up, or tap them in order</p>
    </Task>
  );
}

export function Missing(props: GameProps) {
  const r = useRounds(props);
  const gap = r.i % r.target.parts.length;
  const options = useMemo(() => {
    const right = r.target.parts[gap];
    const others = shuffle([...new Set(props.ex.pool.flatMap((w) => w.parts))].filter((p) => p !== right)).slice(0, 2);
    return shuffle([right, ...others]);
  }, [r.i]);
  return (
    <Task task="missing" english={props.english} title="Which letter is missing?">
      <p className="text-7xl">{r.target.pic}</p>
      <Ear say={r.say} />
      <p className="text-6xl font-extrabold">{r.target.parts.map((p, k) => <span key={k} className={k === gap && !r.won ? "mx-1 inline-block min-w-16 border-b-8 border-marigold" : ""}>{k === gap && !r.won ? " " : p}</span>)}</p>
      <div className="grid grid-cols-3 gap-3">
        {options.map((p) => <button key={p} data-right={p === r.target.parts[gap] || undefined} onClick={() => r.pick(p === r.target.parts[gap] ? r.target.id : p)} className={`${TILE} text-4xl font-bold ${r.hint && p === r.target.parts[gap] ? HINT : ""}`}>{p}</button>)}
      </div>
    </Task>
  );
}

export function Sentence({ ex, english, quiet, onMiss, onSentence, onDone }: GameProps) {
  const s = ex.sentence!;
  const full = `${s.tiles.join(" ")}${tr("।", ".", ".", ".", ".", "।", ".")}`;
  const tiles = useMemo(() => {
    let t = shuffle(s.tiles.map((p, k) => ({ p, k })));
    if (t.every((x, k) => x.k === k)) t = [...t.slice(1), t[0]];
    return t;
  }, []);
  const [placed, setPlaced] = useState<number[]>([]);
  const [misses, setMisses] = useState(0);
  const later = useTimers();
  const done = placed.length === s.tiles.length;
  useEffect(() => { later(() => speakAll(quiet ? [full] : [TASKS.sentence[0], full]), 350); }, []);
  function place(t: { p: string; k: number }) {
    if (done) return;
    if (t.p !== s.tiles[placed.length]) { play("wrong"); onMiss(); setMisses(misses + 1); speak(full, true); return; }
    speak(t.p);
    const next = [...placed, t.k];
    setPlaced(next);
    setMisses(0);
    if (next.length < s.tiles.length) return;
    onSentence();
    later(() => { play("right"); speak(full); }, 500);
    later(onDone, 3000);
  }
  return (
    <Task task="sentence" english={english} title="Make the sentence">
      <motion.p className="text-7xl" animate={done ? { rotate: [0, -12, 12, 0], scale: [1, 1.4, 1] } : {}}>{s.pic}</motion.p>
      {english && <p className="text-muted">{s.en}</p>}
      <Ear say={(slow) => speak(full, slow)} />
      <div data-drop className="flex min-h-24 flex-wrap items-center justify-center gap-2 rounded-3xl border-4 border-dashed border-marigold p-2 text-3xl font-bold">
        {placed.map((k) => <span key={k} className="rounded-2xl bg-good/20 px-3 py-2">{s.tiles[k]}</span>)}{done && tr("।", ".", ".", ".", ".", "।", ".")}
      </div>
      <div className="flex min-h-20 flex-wrap justify-center gap-3">
        {tiles.map((t) => !placed.includes(t.k) && <Drag key={t.k} label={t.p} onUse={() => place(t)} className={`${TILE} min-h-16! px-5 text-3xl font-bold ${misses >= 2 && t.p === s.tiles[placed.length] ? HINT : ""}`}><span data-part={t.k}>{t.p}</span></Drag>)}
      </div>
    </Task>
  );
}

export function Speak({ ex, english, mic, onSpoken, onDone }: GameProps) {
  const s = ex.sentence;
  const list: Word[] = s ? [{ id: "", hi: s.tiles.join(" "), rom: "", en: s.en, pic: s.pic, parts: s.tiles }] : ex.words;
  const [i, setI] = useState(0);
  const [state, setState] = useState<"" | "listening" | "heard" | "again">("");
  const w = list[i];
  useEffect(() => { if (i) speak(w.hi); else speakAll([TASKS.speak[0], w.hi]); }, [i]);
  const useMic = mic && canListen();
  async function record() {
    setState("listening");
    const ok = await listenFor(w.hi);
    setState(ok ? "heard" : "again");
    if (ok) play("win");
  }
  const next = () => { onSpoken(); play("right"); setState(""); if (i + 1 < list.length) setI(i + 1); else onDone(); };
  return (
    <Task task="speak" english={english} title="Listen, then say it out loud">
      {w.parts.length > 1 && <div className="flex flex-wrap justify-center gap-2"><span className="w-full text-muted">{s ? "First one word at a time" : "First the sounds"}</span>{w.parts.map((p, k) => <button key={k} className="btn btn-big" onClick={() => speak(p, true)}>{p}</button>)}</div>}
      <div className={`${TILE} py-6`}><span className="text-7xl">{w.pic}</span><span className={`font-extrabold ${s ? "text-3xl" : "text-5xl"}`}>{w.hi}</span><span className="text-muted">{w.rom}{english && `${w.rom ? " · " : ""}${w.en}`}</span></div>
      <Ear say={(slow) => speak(w.hi, slow)} />
      {useMic && <button className="btn btn-main btn-big" disabled={state === "listening"} onClick={record}>{state === "listening" ? "Listening…" : "🎤 Say it to me"}</button>}
      <p className="min-h-8 text-xl font-bold" aria-live="polite">{state === "heard" ? `🌟 I heard you! ${tr("शाबाश!", "ಭೇಷ್!", "భేష్!", "சபாஷ்!", "കൊള്ളാം!", "শাবাশ!", "शाब्बास!")}` : state === "again" ? "Good try! Say it once more, or carry on." : ""}</p>
      <button className="btn btn-go btn-big" onClick={next}>I said it ➜</button>
    </Task>
  );
}

export function Chat(props: GameProps) {
  const r = useRounds(props, { say: () => tr("यह क्या है?", "ಇದು ಏನು?", "ఇది ఏమిటి?", "இது என்ன?", "ഇത് എന്താണ്?", "এটা কী?", "हे काय आहे?"), fits: isThing });
  return (
    <Task task="chat" english={props.english} title="Talk with Mithu">
      <div className="flex items-end gap-2 text-left"><Buddy who="parrot" size={90} mood={r.won ? "cheer" : "happy"} /><button className="card text-2xl font-bold" onClick={() => r.say()}>{tr("यह क्या है?", "ಇದು ಏನು?", "ఇది ఏమిటి?", "இது என்ன?", "ഇത് എന്താണ്?", "এটা কী?", "हे काय आहे?")} 🔊</button></div>
      <p className="text-8xl">{r.target.pic}</p>
      {r.won && <div className="flex justify-end"><p className="card border-good! text-2xl font-bold">{tr(`यह ${r.target.hi} है।`, `ಇದು ${r.target.hi}.`, `ఇది ${r.target.hi}.`, `இது ${r.target.hi}.`, `ഇത് ${r.target.hi}.`, `এটা ${r.target.hi}।`, `हे आहे: ${r.target.hi}.`)}</p></div>}
      <div className="grid gap-3">
        {r.choices.map((w) => <button key={w.id} data-word={w.id} onClick={() => { speak(tr(`यह ${w.hi} है`, `ಇದು ${w.hi}`, `ఇది ${w.hi}`, `இது ${w.hi}`, `ഇത് ${w.hi}`, `এটা ${w.hi}`, `हे आहे: ${w.hi}`)); r.pick(w.id); }} className={`${TILE} min-h-16! text-2xl font-bold ${r.won && w.id === r.target.id ? RIGHT : r.hint && w.id === r.target.id ? HINT : ""}`}>{tr(`यह ${w.hi} है।`, `ಇದು ${w.hi}.`, `ఇది ${w.hi}.`, `இது ${w.hi}.`, `ഇത് ${w.hi}.`, `এটা ${w.hi}।`, `हे आहे: ${w.hi}.`)}</button>)}
      </div>
    </Task>
  );
}
