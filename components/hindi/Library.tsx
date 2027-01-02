"use client";
import { Icon } from "./Icon";
import { motion } from "framer-motion";
import { useRef, useState } from "react";
import { BRAIN_GAMES } from "../../lib/hindi/brain-games";
import { FRUIT_EXTRA, WORLDS, wordById, type Word } from "../../lib/hindi/content";
import { shuffle, type Exercise, type Kind } from "../../lib/hindi/lesson";
import { bump, dueWords, finish, review, timed, type Progress } from "../../lib/hindi/progress";
import type { TaskId } from "../../lib/hindi/tasks";
import { play } from "../../lib/sound";
import Confetti from "../Confetti";
import Arena from "./Arena";
import * as arcade from "./games";
import type { Update } from "./HindiApp";
import HowTo, { Name } from "./HowTo";
import { Echo, Jungle, Slice } from "./priority";
import * as puzzles from "./puzzles";
import { Instruction, type GameProps } from "./shared";
import { LANG, tr } from "../../lib/lang";

const of = (...ids: string[]) => WORLDS.filter((w) => ids.includes(w.id)).flatMap((w) => w.words);
/** Words the child is due to see come first, then a fresh mix. */
const pick = (from: Word[], n: number, p: Progress) => {
  const due = dueWords(p).map(wordById).filter((w) => from.includes(w)).slice(0, 2);
  return [...due, ...shuffle(from.filter((w) => !due.includes(w)))].slice(0, n);
};

type Game = { id: string; name: string; icon: string; color: string; task: TaskId; Play: (p: GameProps) => React.ReactNode; rounds: (p: Progress) => Exercise[] };
const one = (kind: Kind, from: Word[], n: number, p: Progress): Exercise[] => [{ kind, words: pick(from, n, p), pool: from }];
const fruit = () => [...of("food").filter((w) => ["aam", "seb"].includes(w.id)), ...FRUIT_EXTRA];
const sentences = () => shuffle(WORLDS.flatMap((w) => w.sentences)).slice(0, 3);

export const GAMES: Game[] = [
  { id: "jungle", name: "Jungle Explorer", icon: "🌴", color: "#15803d", task: "jungle", Play: Jungle, rounds: (p) => one("treasure", of("animals"), 4, p) },
  { id: "build", name: "Word Builder", icon: "🧱", color: "#b45309", task: "build", Play: puzzles.Build, rounds: (p) => one("build", WORLDS.flatMap((w) => w.words).filter((w) => w.parts.length > 1), 4, p) },
  { id: "slice", name: "Fruit Slice", icon: "🍉", color: "#9d174d", task: "slice", Play: Slice, rounds: (p) => one("catch", fruit(), 4, p) },
  { id: "monster", name: "Feed the Monster", icon: "👾", color: "#6d28d9", task: "monster", Play: arcade.Feed, rounds: (p) => one("monster", of("food"), 4, p) },
  { id: "memory", name: "Memory Match", icon: "🃏", color: "#1d4ed8", task: "memory", Play: puzzles.Memory, rounds: (p) => one("memory", of("animals", "food", "family"), 4, p) },
  { id: "race", name: tr("Hindi Racing", "Kannada Racing", "Telugu Racing", "Tamil Racing", "Malayalam Racing"), icon: "🏁", color: "#c4165c", task: "race", Play: arcade.Race, rounds: (p) => one("race", of("animals", "food", "colours", "nature"), 6, p) },
  { id: "find", name: "Listen and Find", icon: "👂", color: "#0e7490", task: "listen", Play: arcade.Listen, rounds: (p) => one("listen", of("nature", "school", "body", "family"), 5, p) },
  { id: "sentence", name: "Sentence Builder", icon: "🌉", color: "#4338ca", task: "sentence", Play: puzzles.Sentence, rounds: () => sentences().map((sentence) => ({ kind: "sentence", words: [], pool: [], sentence })) },
  { id: "echo", name: "Parrot Echo", icon: "🦜", color: "#047857", task: "echo", Play: Echo, rounds: (p) => one("speak", of("greetings", "family", "actions"), 4, p) },
];
const SHOW = { id: "show", name: "Game Show", icon: "🎤", color: "#a16207" };

/** 100 for a right answer, less for one that needed more tries. Never below zero. */
export const gameScore = (right: number, misses: number) => Math.max(right * 50, right * 100 - misses * 25);

/** शब्द स्मृति has its own screen; the other brain games share one. */
const BRAIN = [{ id: "smriti", en: "Word Memory", name: tr("शब्द स्मृति", "ಪದ ನೆನಪು", "పదాల జ్ఞాపకం", "சொல் நினைவு", "വാക്കോർമ്മ"), icon: "🧠", color: "#1b1b4b" }, ...BRAIN_GAMES];

export default function Library({ p, update, first = "", onBrain }: { p: Progress; update: Update; first?: string; onBrain: (id: string) => void }) {
  const [open, setOpen] = useState(first);
  const game = GAMES.find((g) => g.id === open);
  if (open === SHOW.id) return <div className="grid gap-3"><button className="btn justify-self-start" onClick={() => setOpen("")}>⬅ All games</button><Arena p={p} update={update} /></div>;
  if (game) return <Play key={game.id} game={game} p={p} update={update} onBack={() => setOpen("")} />;
  return (
    <div className="grid gap-3">
      <h2 className="text-2xl font-extrabold"><Icon e="🎮" /> Games</h2>
      <div className="grid grid-cols-2 gap-3">
        {[...GAMES, SHOW].map((g) => (
          <button key={g.id} data-game={g.id} onClick={() => { play("join"); setOpen(g.id); }} className="grid min-h-32 cursor-pointer place-items-center rounded-3xl border-b-8 border-black/25 p-3 text-center text-white" style={{ background: g.color }}>
            <span className="text-5xl"><Icon e={g.icon} /></span><b className="text-lg">{g.name}</b>{(p.scores[g.id] ?? 0) > 0 && <span className="text-sm">Best {p.scores[g.id]}</span>}
          </button>
        ))}
      </div>
      <h2 className="text-2xl font-extrabold"><Icon e="🧠" /> Brain training · <span lang={LANG}>{tr("दिमागी खेल", "ಮೆದುಳಿನ ಆಟ", "మెదడు ఆటలు", "மூளை விளையாட்டுகள்", "ബുദ്ധിക്കളികൾ")}</span></h2>
      <div className="grid grid-cols-2 gap-3">
        {BRAIN.map((g) => (
          <button key={g.id} data-brain={g.id} onClick={() => { play("join"); onBrain(g.id); }} className="grid min-h-40 cursor-pointer content-end justify-items-center gap-1 rounded-3xl border-b-8 bg-cover bg-center p-2 text-center text-ink-night shadow-md" style={{ borderColor: g.color, backgroundColor: g.color, backgroundImage: g.id === "smriti" ? undefined : `url(/hindi/games/thumb-${g.id}.webp)` }}>
            <span className="grid h-16 w-16 place-items-center rounded-full bg-white/95 text-4xl shadow-md" aria-hidden><Icon e={g.icon} /></span>
            <span className="w-full rounded-2xl bg-white/95 px-1 py-1">
              <b className="block text-lg leading-snug"><Name en={g.en} name={g.name} /></b>
              {p.brain[g.id] && <span className="block text-sm">Level {p.brain[g.id].level + 1}{p.brain[g.id].best > 0 && ` · Best ${p.brain[g.id].best}`}</span>}
            </span>
          </button>
        ))}
      </div>    </div>
  );
}

function Play({ game, p, update, onBack }: { game: Game; p: Progress; update: Update; onBack: () => void }) {
  const [rounds, setRounds] = useState<Exercise[] | null>(null);
  const [step, setStep] = useState(0);
  const [end, setEnd] = useState<{ score: number; stars: number; xp: number; coins: number } | null>(null);
  const tally = useRef({ right: 0, misses: 0, since: 0 });
  const finished = useRef(-1);
  function start() {
    tally.current = { right: 0, misses: 0, since: Date.now() };
    finished.current = -1;
    setStep(0); setEnd(null); setRounds(game.rounds(p)); play("go");
  }
  function done() {
    if (finished.current === step) return;
    finished.current = step;
    if (step + 1 < rounds!.length) return setStep(step + 1);
    const t = tally.current;
    // speaking and sentences have no right/wrong answers to count: finishing is the success
    const score = gameScore(t.right || rounds!.reduce((n, r) => n + Math.max(1, r.words.length), 0), t.misses);
    const { stars, xp, coins } = finish(p, `game:${game.id}`, t.misses);
    const seconds = Math.round((Date.now() - t.since) / 1000);
    update((x) => {
      const next = bump(timed(finish(x, `game:${game.id}`, t.misses).progress, game.id, seconds), { seconds: Math.min(1800, seconds) });
      return { ...next, scores: { ...next.scores, [game.id]: Math.max(score, next.scores[game.id] ?? 0) } };
    });
    play("win");
    setEnd({ score, stars, xp, coins });
  }
  if (!rounds)
    return (
      <div className="grid justify-items-center gap-4 text-center">
        <button className="btn justify-self-start" onClick={onBack}>⬅ All games</button>
        <motion.span className="text-8xl" animate={{ rotate: [0, -10, 10, 0], scale: [1, 1.15, 1] }} transition={{ repeat: Infinity, duration: 2.4 }}>{game.icon}</motion.span>
        <h2 className="text-3xl font-extrabold">{game.name}</h2>
        <Instruction task={game.task} english={p.english} />
        <button className="btn btn-go btn-big" onClick={start}>Start ▶</button>
        <HowTo id={game.task} />
      </div>
    );
  if (end)
    return (
      <div className="grid justify-items-center gap-4 text-center">
        <Confetti />
        <h2 className="text-4xl font-extrabold">{tr("शाबाश!", "ಭೇಷ್!", "భేష్!", "சபாஷ்!", "കൊള്ളാം!")} <span lang="en" data-en className="text-sm">· Well done!</span></h2>
        <p className="text-5xl" aria-label={`${end.stars} stars`}>{"⭐".repeat(end.stars)}</p>
        <p className="card text-2xl font-bold">Score {end.score}<span className="block text-lg">+{end.xp} XP · +{end.coins} 🪙 · Best {p.scores[game.id]}</span></p>
        <button className="btn btn-go btn-big z-10" onClick={start}>Play again</button>
        <button className="btn btn-big z-10" onClick={onBack}>All games</button>
      </div>
    );
  const Screen = game.Play;
  return (
    <div className="grid gap-3">
      <div className="flex items-center justify-between"><button className="btn btn-icon" aria-label="Leave game" onClick={onBack}>✕</button><b>{rounds.length > 1 ? `${step + 1}/${rounds.length}` : game.name}</b></div>
      <Screen key={step} quiet={step > 0} ex={rounds[step]} english={p.english} mic={p.mic} box={(id) => p.words[id]?.box ?? 0}
        onAnswer={(id, ok, listening) => { if (ok) tally.current.right++; update((x) => review(x, id, ok, listening)); }}
        onMiss={() => tally.current.misses++} onSpoken={() => update((x) => bump(x, { spoken: 1 }))}
        onSentence={() => update((x) => ({ ...x, sentences: x.sentences + 1 }))} onDone={done} />
    </div>
  );
}
