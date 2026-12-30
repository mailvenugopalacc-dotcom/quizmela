"use client";
import { motion } from "framer-motion";
import Link from "next/link";
import Gate from "./Gate";
import { useEffect, useRef, useState } from "react";
import { ALL_WORDS, WORLDS, wordById, type Word } from "../../lib/hindi/content";
import { shuffle, type Exercise } from "../../lib/hindi/lesson";
import { finish, learned, review, type Progress } from "../../lib/hindi/progress";
import { play } from "../../lib/sound";
import Confetti from "../Confetti";
import * as arcade from "./games";
import type { Update } from "./HindiApp";
import { tr } from "../../lib/lang";
import HowTo from "./HowTo";

const MODES = [arcade.Listen, arcade.Bubbles, arcade.Read, arcade.Treasure];
const LENGTH = 60;

/** 100 a right answer, doubled and tripled for combos, with a bonus for quick ones. */
export const points = (combo: number, ms: number) => 100 * (combo >= 6 ? 3 : combo >= 3 ? 2 : 1) + (ms < 4000 ? 50 : 0);

export default function Arena({ p, update }: { p: Progress; update: Update }) {
  const [state, setState] = useState<"ready" | "on" | "over">("ready");
  const [round, setRound] = useState(0);
  const [left, setLeft] = useState(LENGTH);
  const [score, setScore] = useState(0);
  const [combo, setCombo] = useState(0);
  const [rivals, setRivals] = useState([0, 0]);
  const last = useRef(Date.now());
  const known = useRef<Word[]>([]);
  const words = useRef<Word[]>([]);
  const deal = () => (words.current = shuffle(known.current).slice(0, 3));

  function start() {
    const mine = learned(p).map(wordById).filter(Boolean);
    known.current = mine.length >= 4 ? mine : WORLDS[0].words;
    deal();
    setRound(0); setLeft(LENGTH); setScore(0); setCombo(0); setRivals([0, 0]);
    last.current = Date.now();
    play("go");
    setState("on");
  }
  useEffect(() => {
    if (state !== "on") return;
    const id = setInterval(() => {
      setLeft((s) => s - 1);
      setRivals(([a, b]) => [a + (Math.random() < 0.25 ? 100 : 0), b + (Math.random() < 0.18 ? 150 : 0)]);
    }, 1000);
    return () => clearInterval(id);
  }, [state]);
  useEffect(() => {
    if (state !== "on" || left > 0) return;
    setState("over");
    play("win");
    update((x) => { const next = finish(x, "game:show", 0).progress; return { ...next, best: Math.max(next.best, score), scores: { ...next.scores, show: Math.max(score, next.scores.show ?? 0) } }; });
  }, [left, state]);

  const table = [{ name: "You", face: p.face, score }, { name: "Robo (computer)", face: "🤖", score: rivals[0] }, { name: "Chiku (computer)", face: "🐵", score: rivals[1] }].sort((a, b) => b.score - a.score);

  if (state === "on") {
    const Game = MODES[round % MODES.length];
    const ex: Exercise = { kind: "listen", words: words.current, pool: known.current.length >= 4 ? known.current : ALL_WORDS.slice(0, 5) };
    return (
      <div className="grid gap-3">
        <div className="card flex items-center justify-between p-3 text-xl font-extrabold"><span>⏱ {left}</span><motion.span key={score} animate={{ scale: [1.4, 1] }}>{score}</motion.span><span>{combo >= 3 ? `🔥 ×${combo >= 6 ? 3 : 2}` : `Combo ${combo}`}</span></div>
        <p className="flex justify-around text-sm font-bold">{table.map((r, i) => <span key={r.name}>{i + 1}. {r.face} {r.score}</span>)}</p>
        <Game key={round} quiet={round >= MODES.length} ex={ex} english={p.english} mic={p.mic} box={(id) => p.words[id]?.box ?? 0}
          onAnswer={(id, ok, listening) => {
            if (ok) { setScore((s) => s + points(combo, Date.now() - last.current)); setCombo(combo + 1); }
            last.current = Date.now();
            update((x) => review(x, id, ok, listening));
          }}
          onMiss={() => setCombo(0)} onSpoken={() => {}} onSentence={() => {}}
          onDone={() => { deal(); last.current = Date.now(); setRound(round + 1); }} />
      </div>
    );
  }
  return (
    <div className="grid gap-4 text-center">
      {state === "over" ? (
        <section className="card grid gap-3"><Confetti /><h2 className="text-3xl font-extrabold">Podium</h2>
          <div className="flex items-end justify-center gap-2">
            {[1, 0, 2].map((i) => <div key={i} className="grid w-24 gap-1"><span className="text-4xl">{table[i].face}</span><span className="text-sm font-bold">{table[i].name}</span><motion.div initial={{ height: 0 }} animate={{ height: [96, 68, 48][i] }} className="grid place-items-center rounded-t-xl bg-marigold text-2xl font-extrabold text-ink-night">{["🥇", "🥈", "🥉"][i]}</motion.div><span className="font-bold">{table[i].score}</span></div>)}
          </div>
        </section>
      ) : <h2 className="text-3xl font-extrabold">🎤 {tr("Hindi", "Kannada", "Telugu", "Tamil", "Malayalam")} Game Show</h2>}
      <section className="card grid gap-3"><p className="text-lg">One minute, four kinds of game. Answer in a row to double and triple your points!</p><p className="font-bold">Your best: {p.best}</p>
        <button className="btn btn-go btn-big" onClick={start}>{state === "over" ? "Play again" : "Start"} ▶</button>
      </section>
      {state !== "over" && <HowTo id="show" />}
      <section className="card grid gap-3"><h3 className="text-xl font-extrabold">👨‍👩‍👧 Play with real people</h3>
        <p className="text-muted">A grown-up can make a live quiz from any world in the Grown-ups tab and share its PIN.</p>
        <Gate><Link className="btn btn-main btn-big" href="/join">Join with a PIN</Link></Gate>
      </section>
    </div>
  );
}
