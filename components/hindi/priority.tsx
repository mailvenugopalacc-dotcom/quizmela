"use client";
// Jungle Explorer, Fruit Slice and Parrot Echo.
import { motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { shuffle } from "../../lib/hindi/lesson";
import { canListen, listenFor, speak, speakAll } from "../../lib/hindi/speech";
import { TASKS } from "../../lib/hindi/tasks";
import { play } from "../../lib/sound";
import Buddy from "./Buddy";
import { Ear, HINT, Task, useRounds, useTimers, type GameProps } from "./shared";
import { tr } from "../../lib/lang";

const HIDES = ["🌿", "🌳", "🌴", "🪨", "🍄", "🌾"];

/** A wide jungle to walk through: the animals are hiding in different places. */
export function Jungle(props: GameProps) {
  const r = useRounds(props, { listening: true, task: "jungle", say: (w) => tr(`${w.hi} कहाँ है?`, `${w.hi} ಎಲ್ಲಿದೆ?`, `${w.hi} ఎక్కడ ఉంది?`, `${w.hi} எங்கே?`, `${w.hi} എവിടെ?`) });
  const path = useRef<HTMLDivElement>(null);
  const animals = useMemo(() => shuffle(props.ex.pool).slice(0, 6), []);
  const hidden = useMemo(() => shuffle([...props.ex.words, ...animals.filter((a) => !props.ex.words.some((w) => w.id === a.id))].slice(0, 6)), []);
  const [peek, setPeek] = useState("");
  const later = useTimers();
  const walk = (by: number) => path.current?.scrollBy({ left: by * 240, behavior: "smooth" });
  function search(id: string) {
    setPeek(id);
    if (!r.pick(id)) later(() => setPeek(""), 1100);
    else later(() => setPeek(""), 1400);
  }
  return (
    <Task task="jungle" english={props.english} title="Jungle Explorer">
      <button className="card text-2xl font-bold" onClick={() => r.say()}>{tr(`${r.target.hi} कहाँ है?`, `${r.target.hi} ಎಲ್ಲಿದೆ?`, `${r.target.hi} ఎక్కడ ఉంది?`, `${r.target.hi} எங்கே?`, `${r.target.hi} എവിടെ?`)} 🔊</button>
      <Ear say={r.say} />
      <div ref={path} className="overflow-x-auto rounded-3xl bg-gradient-to-b from-sky-200/50 to-good/50">
        <div className="relative h-64 w-[880px]">
          {hidden.map((w, k) => (
            <button key={w.id} data-word={w.id} aria-label={peek === w.id ? w.en : `Look in hiding place ${k + 1}`} onClick={() => search(w.id)}
              className={`absolute grid size-28 cursor-pointer place-items-center rounded-full text-7xl ${r.hint && w.id === r.target.id ? HINT + " border-4" : ""}`} style={{ left: 30 + k * 140, top: k % 2 ? 24 : 120 }}>
              <motion.span animate={peek === w.id ? { scale: [0.4, 1.4, 1.1] } : { rotate: [0, -4, 4, 0] }} transition={peek === w.id ? { duration: 0.5 } : { repeat: Infinity, duration: 3 + k * 0.3 }}>{peek === w.id ? w.pic : HIDES[k]}</motion.span>
            </button>
          ))}
        </div>
      </div>
      <div className="flex justify-center gap-4"><button className="btn btn-big" aria-label="Walk left" onClick={() => walk(-1)}>⬅️ Walk</button><button className="btn btn-big" aria-label="Walk right" onClick={() => walk(1)}>Walk ➡️</button></div>
    </Task>
  );
}

/** Fruit fly up; swipe through the one you hear. A tap slices too. */
export function Slice(props: GameProps) {
  const r = useRounds(props, { task: "slice", listening: true });
  const [cut, setCut] = useState("");
  const [trail, setTrail] = useState<{ x: number; y: number }[]>([]);
  const later = useTimers();
  const down = useRef(false);
  const tried = useRef("");
  useEffect(() => { setCut(""); tried.current = ""; }, [r.i]);
  function slice(id: string) {
    if (tried.current === id || r.won) return;
    tried.current = id;
    if (r.pick(id)) setCut(id);
    else later(() => (tried.current = ""), 900);
  }
  function move(e: React.PointerEvent<HTMLDivElement>) {
    if (!down.current && e.buttons !== 1) return; // also a swipe that starts just outside
    const b = e.currentTarget.getBoundingClientRect();
    setTrail((t) => [...t.slice(-7), { x: e.clientX - b.left, y: e.clientY - b.top }]);
    const hit = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>("[data-word]");
    if (hit) slice(hit.dataset.word!);
  }
  const stop = () => { down.current = false; setTrail([]); };
  return (
    <Task task="slice" english={props.english} title="Fruit Slice: swipe the one you hear">
      <Ear say={r.say} />
      <div className="relative h-96 touch-none overflow-hidden rounded-3xl bg-gradient-to-b from-[#4c1d95] to-[#831843]" onPointerDown={(e) => { down.current = true; (e.target as Element).releasePointerCapture?.(e.pointerId); move(e); }} onPointerMove={move} onPointerUp={stop} onPointerLeave={stop}>
        {r.choices.map((w, k) => (
          <motion.button key={`${r.i}${w.id}`} data-word={w.id} aria-label={w.en} onClick={() => slice(w.id)} className={`absolute grid size-24 cursor-pointer place-items-center rounded-full bg-white/15 text-6xl ${r.hint && w.id === r.target.id ? HINT + " border-4" : ""}`}
            style={{ left: `${3 + (k * 74) / Math.max(1, r.choices.length - 1)}%`, bottom: 8 }} animate={cut === w.id ? {} : { y: [0, -230 - (k % 2) * 40, 0], rotate: [0, 180, 360] }} transition={{ duration: 3.6 + k * 0.5, repeat: Infinity, ease: "easeInOut" }}>
            {cut === w.id ? <span className="flex">{[-1, 1].map((side) => <motion.span key={side} className="inline-block w-[0.5em] overflow-hidden" animate={{ x: side * 34, rotate: side * 35, opacity: 0.6 }}><span className={`inline-block ${side > 0 ? "-ml-[0.5em]" : ""}`}>{w.pic}</span></motion.span>)}</span> : <span className="pointer-events-none">{w.pic}</span>}
          </motion.button>
        ))}
        <svg className="pointer-events-none absolute inset-0 size-full" aria-hidden><polyline points={trail.map((t) => `${t.x},${t.y}`).join(" ")} fill="none" stroke="#fff" strokeWidth="6" strokeLinecap="round" /></svg>
      </div>
      <p className="min-h-8 text-2xl font-bold">{r.won ? `✂️ ${r.target.hi}!` : ""}</p>
    </Task>
  );
}

/** The parrot says it, you say it, the parrot cheers. */
export function Echo({ ex, english, mic, onSpoken, onDone }: GameProps) {
  const [i, setI] = useState(0);
  const [turn, setTurn] = useState<"parrot" | "child" | "heard" | "again" | "done">("parrot");
  const w = ex.words[i];
  const later = useTimers();
  const useMic = mic && canListen();
  function call() {
    setTurn("parrot");
    if (i) speak(w.hi);
    else speakAll([TASKS.echo[0], w.hi]);
    later(() => setTurn("child"), i ? 1400 : 3000);
  }
  useEffect(() => { later(call, 300); }, [i]);
  async function record() {
    const ok = await listenFor(w.hi);
    setTurn(ok ? "heard" : "again");
  }
  function next() {
    onSpoken();
    play("win");
    setTurn("done");
    speak(`${tr("शाबाश!", "ಭೇಷ್!", "భేష్!", "சபாஷ்!", "കൊള്ളാം!")} ${w.hi}`);
    later(() => { if (i + 1 < ex.words.length) { setI(i + 1); setTurn("parrot"); } else onDone(); }, 1600);
  }
  return (
    <Task task="echo" english={english} title="Parrot Echo">
      <div className="flex justify-center"><Buddy key={turn} who="parrot" size={140} mood={turn === "done" || turn === "heard" ? "cheer" : "happy"} /></div>
      <p className="card text-5xl font-extrabold">{w.pic} {w.hi}<span className="block text-base font-normal text-muted">{w.rom}{english && ` · ${w.en}`}</span></p>
      <Ear say={(slow) => speak(w.hi, slow)} />
      <p className="min-h-8 text-2xl font-bold" aria-live="polite">{turn === "parrot" ? "👂 Listen to Mithu…" : turn === "done" ? <>{tr("🌟 शाबाश!", "🌟 ಭೇಷ್!", "🌟 భేష్!", "🌟 சபாஷ்!", "🌟 കൊള്ളാം!")} · Well done!</> : turn === "heard" ? "🌟 I heard you!" : turn === "again" ? "Good try! Again, or carry on." : "🗣️ Your turn! Say it!"}</p>
      {useMic && <button className="btn btn-main btn-big" disabled={turn === "done"} onClick={record}>🎤 Say it to Mithu</button>}
      <button className="btn btn-go btn-big" disabled={turn === "parrot" || turn === "done"} onClick={next}>I said it ➜</button>
    </Task>
  );
}
