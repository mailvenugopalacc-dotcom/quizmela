"use client";
// One screen for the 19 brain games in brain-games.json: the same rounds, scoring and levels, with its own scene and move for each.
import { motion, MotionConfig } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { NEW_STAT, roundScore, settle } from "../../lib/hindi/brain";
import { accepts, choicesFor, deal, maze, parts, touching, type Game, type Item, type Skin } from "../../lib/hindi/brain-games";
import { finish, type Progress } from "../../lib/hindi/progress";
import { hush, speak } from "../../lib/hindi/speech";
import { play, useMusic } from "../../lib/sound";
import Confetti from "../Confetti";
import Buddy from "./Buddy";
import type { Update } from "./HindiApp";

/** How the choices look and move in each game. */
const LOOK: Record<Skin, { grid: string; choice: string }> = {
  cauldron: { grid: "grid grid-cols-3 gap-3", choice: "aspect-square rounded-full bg-emerald-100" },
  fall: { grid: "grid grid-cols-3 gap-3 pt-8 pb-8", choice: "min-h-20 rounded-full bg-amber-100" },
  bridge: { grid: "grid gap-2", choice: "min-h-16 rounded-xl border-x-8 border-amber-700 bg-amber-100" },
  train: { grid: "flex flex-wrap justify-center gap-3", choice: "min-h-16 min-w-24 rounded-t-2xl border-b-[10px] border-slate-800 bg-sky-100" },
  wheel: { grid: "grid justify-items-center gap-2", choice: "min-h-16 w-4/5 rounded-full border-4 border-yellow-500 bg-yellow-50" },
  stamp: { grid: "grid grid-cols-2 gap-3", choice: "min-h-20 -rotate-2 rounded-md border-4 border-dashed border-rose-500 bg-rose-50" },
  sign: { grid: "flex flex-wrap justify-center gap-2 rounded-2xl border-4 border-amber-800 bg-amber-200 p-4", choice: "min-h-14 rounded-lg bg-white px-4" },
  drum: { grid: "grid grid-cols-2 gap-4", choice: "aspect-square rounded-full border-[12px] border-rose-700 bg-orange-100" },
  bins: { grid: "grid grid-cols-2 gap-3", choice: "min-h-24 rounded-b-3xl border-x-4 border-b-8 border-teal-600 bg-teal-50" },
  lanes: { grid: "grid gap-3 rounded-2xl bg-slate-700 p-3", choice: "min-h-16 rounded-md border-y-4 border-dashed border-yellow-300 bg-slate-100" },
  film: { grid: "grid gap-2", choice: "min-h-16 rounded-md border-x-[14px] border-dotted border-slate-900 bg-slate-50 px-2" },
  plate: { grid: "grid grid-cols-3 gap-3", choice: "aspect-square rounded-full border-4 border-orange-300 bg-white" },
  tree: { grid: "grid grid-cols-2 gap-3", choice: "min-h-16 rounded-[50%] bg-lime-100" },
  room: { grid: "grid gap-2", choice: "min-h-16 rounded-lg border-4 border-slate-500 bg-slate-100" },
  birds: { grid: "grid gap-3", choice: "min-h-16 rounded-[2rem] bg-sky-100" },
  maze: { grid: "grid gap-2", choice: "aspect-square rounded-xl bg-emerald-50" },
  chain: { grid: "grid gap-2", choice: "min-h-16 rounded-full border-[6px] border-stone-400 bg-stone-50" },
  board: { grid: "grid gap-3", choice: "min-h-16 rounded-lg border-4 border-amber-700 bg-amber-100" },
  clues: { grid: "grid gap-2", choice: "min-h-14 rounded-xl border-l-8 border-rose-500 bg-white px-3 text-left" },
};
const PIC: Record<string, string> = { "रोटी": "🫓", "दूध": "🥛", "आम": "🥭", "सेब": "🍎", "पानी": "💧", "केला": "🍌" };
const HINDI = /[\u0900-\u097F]/;

/** One item: choose the right things until the answer is complete. */
function Turn({ skin, item, slow, onDone }: { skin: Skin; item: Item; slow: boolean; onDone: (misses: number, seconds: number) => void }) {
  const [ask, show, say, answerText, , why, story] = item;
  const answer = parts(answerText);
  const size = answer.length > 3 ? 5 : answer.join("").length > 4 ? 4 : 3;
  const [board] = useState(() => (skin === "maze" ? maze(item, size) : null));
  const [choices] = useState(() => board?.cells ?? choicesFor(skin, item));
  const [used, setUsed] = useState<number[]>([]);
  const [taken, setTaken] = useState<string[]>([]);
  const [misses, setMisses] = useState(0);
  const [shake, setShake] = useState(-1);
  const [peek, setPeek] = useState(false);
  const since = useRef(Date.now());
  const seconds = useRef(0);
  const over = taken.length === answer.length;
  // listening games never print the word before it is found
  const listening = skin === "drum" || skin === "birds";
  const aloud = say || (HINDI.test(ask) ? ask : "");
  useEffect(() => { since.current = Date.now(); speak(aloud, slow); }, []);

  const tap = (i: number) => {
    const word = choices[i];
    const near = !board || (used.length ? touching(used[used.length - 1], i, size) : i === board.start);
    if (near && accepts(skin, item, taken, word)) {
      play("right");
      if (HINDI.test(word)) speak(word, slow);
      const next = [...taken, word];
      setTaken(next);
      // a plate can hold the same dish twice, so its choices stay
      if (skin !== "plate") setUsed([...used, i]);
      setShake(-1);
      if (next.length === answer.length) seconds.current = (Date.now() - since.current) / 1000;
    } else {
      play("wrong");
      setMisses(misses + 1);
      setShake(i);
    }
  };
  /** After two misses, one right choice glows. */
  const hint = misses < 2 || over ? -1 : choices.findIndex((c, i) => !used.includes(i) && accepts(skin, item, taken, c) && (!board || (used.length ? touching(used[used.length - 1], i, size) : i === board.start)));
  const joined = skin === "cauldron" || skin === "maze" ? taken.join("") : "";

  return (
    <div className="grid gap-3">
      <div className="card grid justify-items-center gap-2 text-center">
        <p className="font-bold">{ask}</p>
        {skin === "clues" && <p className="text-xl" lang="hi">{story}</p>}
        {show && <p className={HINDI.test(show) ? "text-2xl font-extrabold" : "text-6xl"} aria-hidden={!HINDI.test(show)}>{show}</p>}
        {aloud && (
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" className="btn" onClick={() => speak(aloud, slow)}>🔊 फिर सुनो</button>
            {/* works with the sound off too */}
            {(listening || skin === "plate") && <button type="button" className="btn" onClick={() => setPeek(true)}>👁 पढ़ो</button>}
          </div>
        )}
        {peek && <p className="text-2xl font-bold" lang="hi">{say}</p>}
        {answer.length > 1 && (
          <output aria-label="Your answer" className="flex min-h-12 w-full flex-wrap items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-line px-2 text-2xl">
            {skin === "train" && <span aria-hidden>🚂</span>}
            {joined || taken.map((w, i) => <motion.span key={i} initial={{ scale: 0 }} animate={{ scale: 1 }} className="rounded-lg bg-marigold/30 px-2">{skin === "plate" ? PIC[w] : w}</motion.span>)}
            <span className="text-sm text-muted">{taken.length}/{answer.length}</span>
          </output>
        )}
      </div>

      <div className={LOOK[skin].grid} style={board ? { gridTemplateColumns: `repeat(${size}, 1fr)` } : undefined}>
        {choices.map((word, i) => {
          const done = used.includes(i), no = shake === i;
          return (
            <motion.button type="button" key={i} data-choice={word} disabled={over || done} onClick={() => tap(i)}
              animate={no ? { x: [0, -10, 10, -6, 0] } : skin === "fall" && !done ? { y: [-24, 24] } : skin === "birds" && !done ? { x: [-14, 14] } : { x: 0, y: 0 }}
              transition={!no && (skin === "fall" || skin === "birds") && !done ? { duration: 1.8 + (i % 3) * 0.4, repeat: Infinity, repeatType: "reverse" } : { duration: 0.4 }}
              className={`grid cursor-pointer place-items-center p-2 text-xl font-bold text-ink-night ${LOOK[skin].choice} ${done ? "border-go! bg-green-200!" : ""} ${no ? "bg-rose-200!" : ""} ${hint === i ? "ring-4 ring-marigold" : ""} ${board && !used.length && i === board.start ? "ring-4 ring-sky-400" : ""}`}>
              {skin === "birds" && <span aria-hidden>🕊️</span>}
              {skin === "plate" && <span className="text-3xl" aria-hidden>{PIC[word]}</span>}
              <span lang="hi">{(skin === "drum" && word.length === 1) ? `◌${word}` : word}</span>
            </motion.button>
          );
        })}
      </div>

      {misses > 0 && !over && <p role="status" className="card text-center">फिर कोशिश करो। {misses > 1 ? "चमकता हुआ चुनो।" : "Try again."}</p>}
      {over && (
        // brought into view, clear of the bottom bar, so the way forward is never off screen
        <div ref={(el) => el?.scrollIntoView({ block: "nearest" })} className="grid scroll-mb-28 gap-2 text-center">
          <p role="status" className="card border-go! text-xl font-bold">✅ {why}{skin === "film" && <span className="block text-4xl">🎬 🍿</span>}</p>
          <button type="button" className="btn btn-go btn-big" onClick={() => onDone(misses, seconds.current)}>आगे ▶</button>
        </div>
      )}
    </div>
  );
}

export default function BrainGame({ game, p, update, onBack }: { game: Game; p: Progress; update: Update; onBack: () => void }) {
  const stat = p.brain[game.id] ?? NEW_STAT;
  const [turn, setTurn] = useState<{ items: Item[]; n: number; level: number } | null>(null);
  const [end, setEnd] = useState<{ score: number; stars: number; from: number } | null>(null);
  const [slow, setSlow] = useState(false);
  const [music, setMusic] = useState(false);
  const tally = useRef({ score: 0, misses: 0, stat: NEW_STAT });
  useMusic(music);
  useEffect(() => hush, []);
  const level = Math.min(stat.level, game.levels.length - 1);

  const start = () => {
    tally.current = { score: 0, misses: 0, stat };
    setEnd(null); play("go");
    setTurn({ items: deal(game, level), n: 0, level });
  };
  const done = (misses: number, seconds: number) => {
    const t = tally.current, size = parts(turn!.items[turn!.n][3]).length;
    t.stat = settle(t.stat, { misses, seconds, shown: [], missed: [] }, undefined, game.levels.length);
    t.score += roundScore(size, misses, seconds);
    t.misses += misses;
    const next = t.stat;
    if (turn!.n + 1 < turn!.items.length) {
      update((x) => ({ ...x, brain: { ...x.brain, [game.id]: next } }));
      return setTurn({ ...turn!, n: turn!.n + 1 });
    }
    const { stars } = finish(p, `brain:${game.id}`, t.misses);
    update((x) => ({ ...finish(x, `brain:${game.id}`, t.misses).progress, brain: { ...x.brain, [game.id]: { ...next, best: Math.max(next.best, t.score), plays: next.plays + 1 } } }));
    play("win"); setTurn(null);
    setEnd({ score: t.score, stars, from: turn!.level });
  };

  return (
    <MotionConfig reducedMotion="user">
      <div className="grid gap-3">
        <div className="flex items-center justify-between gap-2">
          {turn
            ? <><button type="button" className="btn btn-icon" aria-label="Leave game" onClick={() => setTurn(null)}>✕</button><b>Level {turn.level + 1} · {turn.n + 1}/{turn.items.length}</b></>
            : <button type="button" className="btn" onClick={onBack}>⬅ All games</button>}
          <span className="flex gap-1">
            <button type="button" className={`btn btn-icon ${slow ? "border-rani!" : ""}`} aria-pressed={slow} aria-label="Slow voice" onClick={() => setSlow(!slow)}>🐢</button>
            <button type="button" className={`btn btn-icon ${music ? "border-rani!" : ""}`} aria-pressed={music} aria-label="Music" onClick={() => setMusic(!music)}>🎵</button>
          </span>
        </div>
        {turn ? <Turn key={turn.n} skin={game.skin} item={turn.items[turn.n]} slow={slow} onDone={done} />
          : end ? (
            <div className="grid justify-items-center gap-3 text-center">
              <Confetti />
              <p className="text-5xl" role="img" aria-label={`${end.stars} stars`}>{"⭐".repeat(end.stars)}</p>
              <p className="text-3xl font-extrabold">Score {end.score}<span className="block text-lg text-muted">Best {stat.best}</span></p>
              {level !== end.from && <p role="status" className="card border-go! text-xl font-bold">{level > end.from ? "🎉 नया स्तर! " : "आसान स्तर पर अभ्यास · "}Level {level + 1}: {game.levels[level].name}</p>}
              <button type="button" className="btn btn-go btn-big z-10" onClick={start}>▶ फिर खेलो (Play again)</button>
              <button type="button" className="btn btn-big z-10" onClick={onBack}>All games</button>
            </div>
          ) : (
            <div className="grid justify-items-center gap-3 rounded-3xl p-5 text-center text-white" style={{ background: game.color }}>
              <Buddy who="mor" size={100} mood="cheer" />
              <h1 className="text-3xl font-extrabold"><span aria-hidden>{game.icon}</span> {game.name}</h1>
              <button type="button" className="text-xl font-bold" onClick={() => speak(game.how)}>{game.how} 🔊</button>
              <p>{game.en} · Level {level + 1}: {game.levels[level].name}</p>
              <div className="flex gap-1" role="img" aria-label={`Level ${level + 1} of ${game.levels.length}`}>{game.levels.map((l, i) => <span key={l.name} className={`h-3 w-8 rounded-full ${i <= level ? "bg-marigold" : "bg-white/30"}`} />)}</div>
              {stat.best > 0 && <p>Best {stat.best}</p>}
              <button type="button" className="btn btn-go btn-big" onClick={start}>▶ खेलो (Play)</button>
            </div>
          )}
      </div>
    </MotionConfig>
  );
}
