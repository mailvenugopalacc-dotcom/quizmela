"use client";
// The arcade games. Each has its own way of playing.
import { motion } from "framer-motion";
import { useEffect, useMemo, useRef, useState } from "react";
import { shuffle } from "../../lib/hindi/lesson";
import { speak } from "../../lib/hindi/speech";
import { play } from "../../lib/sound";
import Buddy, { Monster } from "./Buddy";
import { Drag, Ear, HINT, RIGHT, Task, TILE, useRounds, useTimers, type GameProps } from "./shared";
import { tr } from "../../lib/lang";

export function Listen(props: GameProps) {
  const r = useRounds(props, { listening: true });
  const spots = useMemo(() => shuffle([[6, 6], [58, 12], [10, 56], [54, 60]]), [r.i]);
  return (
    <Task task="listen" english={props.english} title="Listen and find it in the garden">
      <Ear say={r.say} />
      <div className="relative h-80 overflow-hidden rounded-3xl bg-gradient-to-b from-sky-200/60 to-good/40">
        <span aria-hidden className="absolute top-1 right-2 text-4xl">⛅</span><span aria-hidden className="absolute bottom-1 left-2 text-3xl">🌼🌿🌼</span>
        {r.choices.map((w, k) => (
          <motion.button key={`${r.i}${w.id}`} initial={{ scale: 0 }} animate={{ scale: 1, y: [0, -8, 0] }} transition={{ y: { duration: 2.4 + k * 0.3, repeat: Infinity } }} data-word={w.id} aria-label={w.en} onClick={() => r.pick(w.id)}
            style={{ left: `${spots[k][0]}%`, top: `${spots[k][1]}%` }} className={`absolute grid size-28 cursor-pointer place-items-center rounded-full border-4 border-transparent text-7xl ${r.won && w.id === r.target.id ? RIGHT : r.hint && w.id === r.target.id ? HINT : ""}`}>
            {w.pic}{r.won && w.id === r.target.id && <span className="text-2xl font-bold">{w.hi}</span>}
          </motion.button>
        ))}
      </div>
    </Task>
  );
}

export function Read(props: GameProps) {
  const r = useRounds(props, { listening: true });
  return (
    <Task task="read" english={props.english} title="Which word did you hear?">
      <Ear say={r.say} />
      <div className="grid gap-3">
        {r.choices.map((w) => (
          <button key={w.id} data-word={w.id} onClick={() => r.pick(w.id)} className={`${TILE} min-h-20! text-4xl font-bold ${r.won && w.id === r.target.id ? RIGHT : r.hint && w.id === r.target.id ? HINT : ""}`}>
            <span>{w.hi} {r.won && w.id === r.target.id && w.pic}</span>
          </button>
        ))}
      </div>
    </Task>
  );
}

export function Count(props: GameProps) {
  const numbers = tr(["एक", "दो", "तीन", "चार", "पाँच"], ["ಒಂದು", "ಎರಡು", "ಮೂರು", "ನಾಲ್ಕು", "ಐದು"], ["ఒకటి", "రెండు", "మూడు", "నాలుగు", "ఐదు"], ["ஒன்று", "இரண்டு", "மூன்று", "நான்கு", "ஐந்து"], ["ഒന്ന്", "രണ്ട്", "മൂന്ന്", "നാല്", "അഞ്ച്"], ["এক", "দুই", "তিন", "চার", "পাঁচ"], ["एक", "दोन", "तीन", "चार", "पाच"]);
  const r = useRounds(props, { fits: (w) => numbers.includes(w.hi) });
  const n = Math.max(1, numbers.indexOf(r.target.hi) + 1);
  const fruit = ["🥭", "🍎", "🌸"][r.i % 3];
  const [tapped, setTapped] = useState<number[]>([]);
  useEffect(() => setTapped([]), [r.i]);
  return (
    <Task task="count" english={props.english} title="Tap each one to count, then choose">
      <div className="flex min-h-32 flex-wrap items-center justify-center gap-3">
        {Array.from({ length: n }, (_, k) => (
          <button key={`${r.i}${k}`} aria-label={`object ${k + 1}`} className={`cursor-pointer text-6xl transition ${tapped.includes(k) ? "scale-125" : "opacity-80"}`}
            onClick={() => { if (!tapped.includes(k)) { speak(numbers[tapped.length]); play("tick"); setTapped([...tapped, k]); } }}>{fruit}</button>
        ))}
      </div>
      <div className="grid grid-cols-2 gap-3">
        {r.choices.map((w) => <button key={w.id} data-word={w.id} onClick={() => r.pick(w.id)} className={`${TILE} text-4xl font-bold ${r.won && w.id === r.target.id ? RIGHT : r.hint && w.id === r.target.id ? HINT : ""}`}>{w.hi}</button>)}
      </div>
    </Task>
  );
}

export function Feed(props: GameProps) {
  const r = useRounds(props, { listening: true, say: (w) => tr(`मुझे ${w.hi} चाहिए`, `ನನಗೆ ${w.hi} ಬೇಕು`, `నాకు ${w.hi} కావాలి`, `எனக்கு ${w.hi} வேண்டும்`, `എനിക്ക് ${w.hi} വേണം`, `আমি ${w.hi} চাই`, `मला ${w.hi} पाहिजे`) });
  const [no, setNo] = useState(false);
  const later = useTimers();
  const feed = (id: string) => { if (!r.pick(id)) { setNo(true); later(() => setNo(false), 900); } };
  return (
    <Task task="monster" english={props.english} title="Feed the hungry monster">
      <Ear say={r.say} />
      <div data-drop className="mx-auto"><Monster mouth={r.won ? "yum" : no ? "no" : "open"} /></div>
      <p className="min-h-8 text-2xl font-bold">{r.won ? tr("वाह! 😋", "ವಾಹ್! 😋", "వావ్! 😋", "ஆஹா! 😋", "ആഹാ! 😋", "বাহ! 😋", "वा! 😋") : no ? tr("ऊँहूँ…", "ಊಹೂಂ…", "ఊహూ…", "ஊஹும்…", "ഊഹും…", "উঁহু…", "उंहूं…") : "Drag or tap the food"}</p>
      <div className="flex flex-wrap justify-center gap-3">
        {r.choices.map((w) => !(r.won && w.id === r.target.id) && (
          <Drag key={`${r.i}${w.id}`} label={w.en} onUse={() => feed(w.id)} className={`${TILE} w-24 text-6xl ${r.hint && w.id === r.target.id ? HINT : ""}`}><span data-word={w.id}>{w.pic}</span></Drag>
        ))}
      </div>
    </Task>
  );
}

export function Bubbles(props: GameProps) {
  const r = useRounds(props, { listening: true });
  const [combo, setCombo] = useState(0);
  const [star, setStar] = useState(true);
  const spots = useMemo(() => shuffle([[4, 4], [56, 10], [8, 52], [54, 58]]), [r.i]);
  const colours = ["#0369a1", "#9d174d", "#15803d", "#6d28d9"];
  return (
    <Task task="bubbles" english={props.english} title="Pop the bubble you hear">
      <Ear say={r.say} />
      <p className="min-h-7 text-xl font-bold text-accent" aria-live="polite">{combo > 1 ? `🔥 ${combo} in a row!` : ""}</p>
      <div className="relative h-80 overflow-hidden rounded-3xl bg-gradient-to-b from-sky-200/20 to-sky-500/20">
        {r.choices.map((w, k) => !(r.won && w.id === r.target.id) && (
          <motion.button key={`${r.i}${w.id}`} data-word={w.id} aria-label={w.hi} onClick={() => setCombo(r.pick(w.id) ? combo + 1 : 0)}
            className={`absolute grid size-32 cursor-pointer place-items-center rounded-full border-4 border-white/60 text-2xl font-bold text-white ${r.hint && w.id === r.target.id ? HINT : ""}`}
            style={{ left: `${spots[k][0]}%`, top: `${spots[k][1]}%`, background: colours[k] }} initial={{ scale: 0 }} animate={{ scale: 1, y: [0, -14, 0], x: [0, k % 2 ? 9 : -9, 0] }} transition={{ y: { duration: 2.6 + k * 0.4, repeat: Infinity }, x: { duration: 3.4, repeat: Infinity } }}>
            <span>{w.pic && props.box(w.id) < 2 && <span className="block text-3xl">{w.pic}</span>}{w.hi}</span>
          </motion.button>
        ))}
        {star && combo >= 2 && <button aria-label="Bonus star" className="absolute right-2 bottom-2 animate-bounce cursor-pointer text-5xl" onClick={() => { play("win"); setStar(false); }}>⭐</button>}
      </div>
    </Task>
  );
}

export function Catch(props: GameProps) {
  const r = useRounds(props, { listening: true });
  const [lane, setLane] = useState(1);
  const [y, setY] = useState(0);
  const lanes = useMemo(() => shuffle([r.target, ...[...r.choices, ...r.choices].filter((w) => w.id !== r.target.id), r.target].slice(0, 3)), [r.i, r.misses]);
  const basket = useRef(lane);
  basket.current = lane;
  useEffect(() => {
    if (r.won) return;
    let at = 0;
    setY(0);
    const id = setInterval(() => {
      // about six seconds to fall; a missed word simply falls again
      at += 100 / 60;
      if (at >= 100) { at = 0; r.pick(lanes[basket.current].id); }
      setY(at);
    }, 100);
    return () => clearInterval(id);
  }, [r.i, r.misses, r.won]);
  return (
    <Task task="catch" english={props.english} title="Catch the word you hear">
      <Ear say={r.say} />
      <p className="text-6xl" aria-label={props.english ? r.target.en : "picture"}>{r.target.pic}</p>
      <div className="grid grid-cols-3 gap-2" onKeyDown={(e) => e.key === "ArrowLeft" ? setLane(Math.max(0, lane - 1)) : e.key === "ArrowRight" && setLane(Math.min(2, lane + 1))}>
        {lanes.map((w, k) => (
          <button key={k} data-word={w.id} aria-label={`Catch ${w.hi}`} onClick={() => setLane(k)} className={`relative h-64 cursor-pointer overflow-hidden rounded-3xl border-2 ${lane === k ? "border-marigold bg-marigold/10" : "border-line"}`}>
            <span className={`absolute inset-x-1 rounded-2xl bg-rani py-2 ${tr("text-2xl", "text-2xl", "text-2xl", "text-lg", "text-lg", "text-2xl", "text-2xl")} font-bold text-white`} style={{ top: `${y * 0.62}%` }}>{w.hi}</span>
            <span className="absolute inset-x-0 bottom-1 text-5xl">{lane === k ? "🧺" : ""}</span>
          </button>
        ))}
      </div>
      <p className="text-muted">Tap a lane to move the basket</p>
    </Task>
  );
}

export function Race(props: GameProps) {
  const r = useRounds(props);
  const [at, setAt] = useState(0);
  const [streak, setStreak] = useState(0);
  const step = 80 / props.ex.words.length;
  const go = (id: string) => {
    if (!r.pick(id)) return setStreak(0);
    setAt(at + step * (streak ? 1.3 : 1));
    setStreak(streak + 1);
    if (streak) play("go");
  };
  // the others run steadily and a little slower, so a child who keeps going always wins
  const runners = [["🐢", r.i * step * 0.5 + 3], ["🐇", r.i * step * 0.75 + 5]] as const;
  return (
    <Task task="race" english={props.english} title="Race to the finish!">
      <div className="grid gap-2 rounded-3xl bg-good/25 p-3 text-left">
        {[["🦚", Math.min(at + 4, 86)] as const, ...runners].map(([who, x], k) => (
          <div key={who} className="relative h-12 border-b-2 border-dashed border-line">
            <motion.span className="absolute text-4xl" animate={{ left: `${x}%` }} transition={{ type: "spring", stiffness: 60 }}><span className="inline-block -scale-x-100">{who}</span></motion.span>
            <span className="absolute right-0 text-3xl">🏁</span>
            {k === 0 && streak > 1 && <span className="absolute left-1 text-sm font-bold text-accent">⚡ Boost!</span>}
          </div>
        ))}
      </div>
      <p className="text-7xl">{r.target.pic}</p>
      <div className="grid grid-cols-2 gap-3">
        {r.choices.map((w) => <button key={w.id} data-word={w.id} onClick={() => go(w.id)} className={`${TILE} min-h-20! text-3xl font-bold ${r.won && w.id === r.target.id ? RIGHT : r.hint && w.id === r.target.id ? HINT : ""}`}>{w.hi}</button>)}
      </div>
    </Task>
  );
}

export function Speed(props: GameProps) {
  const r = useRounds(props, { listening: true });
  const [left, setLeft] = useState(45);
  const [stars, setStars] = useState(0);
  useEffect(() => { const id = setInterval(() => setLeft((s) => s - 1), 1000); return () => clearInterval(id); }, []);
  // running out of time just ends the round; nothing is lost
  useEffect(() => { if (left === 0) props.onDone(); }, [left]);
  return (
    <Task task="speed" english={props.english} title="Quick! Catch the stars">
      <div className="h-4 overflow-hidden rounded-full bg-line"><div className="h-full bg-marigold transition-all duration-1000" style={{ width: `${(left / 45) * 100}%` }} /></div>
      <p className="text-2xl">{"⭐".repeat(stars) || " "}</p>
      <Ear say={r.say} />
      <div className="grid grid-cols-2 gap-3">
        {r.choices.map((w) => <button key={`${r.i}${w.id}`} data-word={w.id} aria-label={w.en} onClick={() => r.pick(w.id) && setStars(stars + 1)} className={`${TILE} text-6xl ${r.won && w.id === r.target.id ? RIGHT : r.hint && w.id === r.target.id ? HINT : ""}`}>{w.pic}</button>)}
      </div>
    </Task>
  );
}

export function Treasure(props: GameProps) {
  const r = useRounds(props, { listening: true });
  const [open, setOpen] = useState<string[]>([]);
  const hidden = useMemo(() => {
    const rest = shuffle(props.ex.pool.filter((w) => w.id !== r.target.id && w.pic !== r.target.pic)).slice(0, 5);
    return shuffle([r.target, ...rest]);
  }, [r.i]);
  useEffect(() => setOpen([]), [r.i]);
  const spots = ["🌳", "🪨", "🛖", "🌿", "🪵", "⛺"];
  return (
    <Task task="treasure" english={props.english} title="Treasure hunt: find what you hear">
      <Ear say={r.say} />
      <div className="grid grid-cols-3 gap-3 rounded-3xl bg-good/20 p-3">
        {hidden.map((w, k) => {
          const shown = open.includes(w.id);
          return (
            <motion.button key={`${r.i}${w.id}`} data-word={w.id} aria-label={shown ? w.en : `Hiding place ${k + 1}`} whileTap={{ rotate: 8 }}
              className={`${TILE} h-28 text-6xl ${r.won && w.id === r.target.id ? RIGHT : r.hint && w.id === r.target.id ? HINT : ""}`}
              onClick={() => { if (!shown) { play("tick"); setOpen([...open, w.id]); if (w.id === r.target.id) r.pick(w.id); } else if (w.id !== r.target.id) r.pick(w.id); }}>
              {shown ? w.pic : spots[k]}
            </motion.button>
          );
        })}
      </div>
      <p className="text-4xl">{r.won ? "💰 Treasure found!" : "🗝️"}</p>
    </Task>
  );
}

export function Simon(props: GameProps) {
  // only action words make sense as commands
  const actions = props.ex.pool.filter((w) => ["aao", "jaao", "baitho", "utho", "dekho"].includes(w.id));
  const r = useRounds({ ...props, ex: { ...props.ex, pool: actions } }, { listening: true });
  return (
    <Task task="simon" english={props.english} title="Chiku says… do it!">
      <div className="grid h-44 place-items-center"><Buddy who="monkey" size={120} act={r.won ? r.target.id : ""} mood={r.won ? "cheer" : "happy"} /></div>
      <Ear say={r.say} />
      <div className="grid grid-cols-2 gap-3">
        {r.choices.map((w) => <button key={w.id} data-word={w.id} aria-label={w.en} onClick={() => r.pick(w.id)} className={`${TILE} text-5xl ${r.won && w.id === r.target.id ? RIGHT : r.hint && w.id === r.target.id ? HINT : ""}`}>{w.pic}<span className="text-base font-bold">{props.english ? w.en : ""}</span></button>)}
      </div>
    </Task>
  );
}
