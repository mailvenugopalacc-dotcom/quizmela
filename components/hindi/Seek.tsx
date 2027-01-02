"use client";
// The "seek" template: hear a clue, find the thing in the scene, tap it. Its first game is Hindi Treasure Hunt.
import { motion, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import Confetti from "../Confetti";
import { firstTry, hintFor, record, starsFor, type Result } from "../../lib/hindi/engine";
import type { Progress } from "../../lib/hindi/progress";
import { speak, speakAll } from "../../lib/hindi/speech";
import { COLOURS, deal, describe, LEVELS, ROUNDS, thisIs, thisIsInEnglish, W, type Anchor, type Round, type Thing } from "../../lib/hindi/treasure";
import { play } from "../../lib/sound";
import HowTo, { Help, Name } from "./HowTo";
import Buddy from "./Buddy";
import type { Update } from "./HindiApp";
import { useTimers, Meaning } from "./shared";
import { En } from "./shared";
import { LANG, tr } from "../../lib/lang";

const ID = "treasure";
// where things hide, as percentages of the scene
const HIDING: [number, number][] = [[18, 30], [50, 24], [82, 31], [22, 52], [56, 48], [83, 57], [30, 77], [70, 79]];
// each anchor's middle across the scene, and the spot on top of it and under it inside its 100x180 drawing
const ANCHORS: Record<Anchor, { x: number; on: [number, number]; under: [number, number] }> = {
  [W.tree]: { x: 20, on: [50, 6], under: [22, 146] },
  [W.table]: { x: 51, on: [50, 44], under: [50, 146] },
  [W.chair]: { x: 83, on: [56, 54], under: [50, 146] },
};
const BOX = { width: 108, height: 194 };

function place(t: Thing, i: number): { left: string; top: string } {
  if (!t.at) return { left: `${HIDING[i][0]}%`, top: `${HIDING[i][1]}%` };
  const a = ANCHORS[t.at[0]], [x, y] = t.at[1] === W.on ? a.on : a.under;
  return { left: `calc(${a.x}% + ${((x - 50) / 100) * BOX.width}px)`, top: `calc(50% + ${((y - 90) / 180) * BOX.height}px)` };
}

function Drawing({ name, fill }: { name: string; fill: string }) {
  const line = { stroke: "#17102e", strokeWidth: 3, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 64 64" width="56" height="56" aria-hidden>
      {name === W.ball && <><circle cx="32" cy="34" r="24" fill={fill} {...line} /><path d="M12 24Q32 36 52 24" fill="none" stroke="#fff" strokeWidth="4" /></>}
      {name === W.flower && <><path d="M32 40V62" stroke="#0b5d38" strokeWidth="5" />{[0, 72, 144, 216, 288].map((r) => <ellipse key={r} cx="32" cy="14" rx="10" ry="13" fill={fill} {...line} transform={`rotate(${r} 32 28)`} />)}<circle cx="32" cy="28" r="8" fill="#fff" {...line} /></>}
      {name === W.umbrella && <><path d="M32 30V54q0 8 -9 5" fill="none" {...line} strokeWidth={4} /><path d="M4 32Q32 -8 60 32Q50 25 41 32Q32 25 23 32Q14 25 4 32Z" fill={fill} {...line} /></>}
      {name === W.lock && <><path d="M19 30V20a13 13 0 0 1 26 0v10" fill="none" {...line} strokeWidth={6} /><rect x="10" y="28" width="44" height="32" rx="7" fill={fill} {...line} /><circle cx="32" cy="42" r="5" fill="#fff" /></>}
      {name === W.stone && <path d="M8 52Q4 34 18 24Q30 10 46 20Q62 30 56 52Q34 60 8 52Z" fill={fill} {...line} />}
    </svg>
  );
}

function Furniture({ what }: { what: Anchor }) {
  const wood = { fill: "#b7793f", stroke: "#4a2a10", strokeWidth: 3, strokeLinejoin: "round" as const };
  return (
    <svg viewBox="0 0 100 180" {...BOX} overflow="visible" aria-hidden>
      {what === W.tree && <><path d="M42 178L45 92h11l3 86Z" {...wood} /><path d="M24 104a22 22 0 0 1-8-40 26 26 0 0 1 24-36 24 24 0 0 1 36 8 26 26 0 0 1 10 46 22 22 0 0 1-26 24 22 22 0 0 1-36-2Z" fill="#3f9b4f" stroke="#14532d" strokeWidth="3" strokeLinejoin="round" /></>}
      {what === W.table && <><rect x="10" y="80" width="9" height="96" {...wood} /><rect x="81" y="80" width="9" height="96" {...wood} /><rect x="2" y="70" width="96" height="13" rx="3" {...wood} /></>}
      {what === W.chair && <><rect x="12" y="88" width="9" height="88" {...wood} /><rect x="80" y="88" width="9" height="88" {...wood} /><rect x="10" y="16" width="20" height="68" rx="10" {...wood} /><rect x="8" y="80" width="86" height="14" rx="5" {...wood} /></>}
    </svg>
  );
}

export default function Seek({ p, update, onBack }: { p: Progress; update: Update; onBack: () => void }) {
  const quest = p.quests[ID] ?? { open: 0, stars: [] };
  const [level, setLevel] = useState(quest.open);
  const [rounds, setRounds] = useState<Round[] | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  const start = (l: number) => { play("go"); setLevel(l); setResults([]); setRounds(deal(l)); };

  if (!rounds)
    return (
      <div className="grid justify-items-center gap-4 text-center">
        <button type="button" className="btn justify-self-start" onClick={onBack}>⬅ Back</button>
        <Buddy who="mor" size={120} mood="cheer" />
        <h1 className="text-3xl font-extrabold"><Name en="Treasure Hunt" name={tr("खज़ाना खोज", "ನಿಧಿ ಹುಡುಕಾಟ", "నిధి వేట", "புதையல் வேட்டை", "നിധിവേട്ട")} /></h1>
        <p className="text-xl">Mayura&apos;s treasure is scattered. Listen to the clue and find it!</p>
        <div className="grid w-full grid-cols-3 gap-2" role="group" aria-label="Level">
          {LEVELS.map((l, i) => (
            <button key={l.skill} type="button" className={`btn min-w-0 flex-col gap-0 ${level === i ? "border-4 border-rani!" : ""}`} aria-pressed={level === i} disabled={i > quest.open} onClick={() => { play("tick"); setLevel(i); }}>
              <b className="text-lg">{i > quest.open ? "🔒" : l.en}</b><span lang={LANG} className="text-sm">{l.label}</span><span aria-label={`${quest.stars[i] ?? 0} stars`}>{"⭐".repeat(quest.stars[i] ?? 0) || "—"}</span>
            </button>
          ))}
        </div>
        <button type="button" data-start className="btn btn-go btn-big w-full text-3xl" onClick={() => start(level)}>{tr("▶ चलो", "▶ ಹೋಗೋಣ", "▶ పద", "▶ வா", "▶ വാ")}<span lang="en" data-en> · Go</span></button>
        <HowTo id="hunt" />
      </div>
    );

  if (results.length === rounds.length) {
    const misses = results.reduce((n, r) => n + r.misses, 0);
    return (
      <div className="grid justify-items-center gap-4 pt-6 text-center">
        <Confetti />
        <h1 lang={LANG} className="text-4xl font-extrabold">{tr("शाबाश!", "ಭೇಷ್!", "శభాష్!", "சபாஷ்!", "കൊള്ളാം!")} <span lang="en" data-en className="text-sm">· Well done!</span></h1>
        <p className="text-5xl" aria-label={`${starsFor(misses)} stars`}>{"⭐".repeat(starsFor(misses))}</p>
        <p className="text-xl">{firstTry(results)} of {results.length} found first time.</p>
        <ul className="flex flex-wrap justify-center gap-2" aria-label="Treasure found">{rounds.map((r) => { const t = r.things[r.answer]; return <li key={r.clue} lang={LANG} className="card grid justify-items-center p-2">{t.colour ? <Drawing name={t.name} fill={COLOURS[t.colour]} /> : <span aria-hidden className="text-4xl">{t.pic}</span>}<b className="text-sm">{describe(t)}</b></li>; })}</ul>
        {quest.open > level && <button type="button" data-next className="btn btn-go btn-big w-full" onClick={() => start(level + 1)}>Next level: <span lang={LANG}>{LEVELS[level + 1].label}</span></button>}
        <button type="button" data-again className="btn btn-big w-full" onClick={() => start(level)}>🔁 Play again</button>
        <button type="button" className="btn w-full" onClick={() => setRounds(null)}>Levels</button>
      </div>
    );
  }

  return <Hunt key={results.length} round={rounds[results.length]} found={results.length} english={p.english} onQuit={() => setRounds(null)}
    onFound={(r) => {
      const all = [...results, r];
      setResults(all);
      if (all.length === rounds.length) { play("win"); update((x) => record(x, ID, level, LEVELS.length, LEVELS[level].skill, all)); }
    }} />;
}

function Hunt({ round, found, english, onFound, onQuit }: { round: Round; found: number; english: boolean; onFound: (r: Result) => void; onQuit: () => void }) {
  const [misses, setMisses] = useState(0);
  const [wrong, setWrong] = useState(-1);
  const [won, setWon] = useState(false);
  const [began] = useState(() => Date.now());
  const later = useTimers();
  const still = useReducedMotion();
  const hint = hintFor(misses);
  const target = round.things[round.answer];
  useEffect(() => { later(() => speak(round.clue), 350); }, []);

  function tap(i: number) {
    if (won) return;
    if (i !== round.answer) {
      play("tick");
      setWrong(i);
      setMisses(misses + 1);
      speakAll([thisIs(round.things[i]), round.clue], true);
      return;
    }
    setWon(true);
    setWrong(-1);
    play("right");
    later(() => speak(describe(target)), 300);
    later(() => onFound({ misses, seconds: Math.round((Date.now() - began) / 1000) }), 1500);
  }

  const places = Boolean(target.at);
  const lit = place(target, round.answer);
  return (
    <div className="grid gap-3">
      <div className="flex items-center gap-2">
        <button type="button" className="btn btn-icon" aria-label="Stop the game" onClick={onQuit}>✕</button>
        <p className="flex-1 text-center font-extrabold">{found + 1} / {ROUNDS}</p>
        <p className="card p-2 text-2xl font-extrabold" aria-label={`${found + Number(won)} things in the chest`}>🧰 {found + Number(won)}</p>
      </div>
      <button type="button" data-clue={round.clue} className="card grid cursor-pointer p-3 text-center" onClick={() => speak(round.clue, misses > 0)}>
        <span lang={LANG} className="text-2xl font-extrabold"><span aria-hidden>🔊 </span>{round.clue}</span>
      </button>
      {english && <Meaning en={round.en} />}
      <Help id="hunt" />
      <p role="status" lang={LANG} className="min-h-8 text-center text-lg font-bold text-rani">{wrong >= 0 ? thisIs(round.things[wrong]) : won ? tr("शाबाश!", "ಭೇಷ್!", "శభాష్!", "சபாஷ்!", "കൊള്ളാം!") : ""}<En en={wrong >= 0 ? thisIsInEnglish(round.things[wrong]) : won ? "Well done!" : ""} /></p>
      <div className="relative h-[27rem] overflow-hidden rounded-3xl border-4 border-line bg-cover bg-center" style={{ backgroundImage: "url(/hindi/story/bg-orchard.webp)" }}>
        {places && (Object.keys(ANCHORS) as Anchor[]).map((a) => (
          <div key={a} className={`absolute top-1/2 -translate-x-1/2 -translate-y-1/2 rounded-3xl ${hint >= 2 && target.at![0] === a ? "bg-marigold/50 ring-4 ring-marigold" : ""}`} style={{ left: `${ANCHORS[a].x}%` }}><Furniture what={a} /></div>
        ))}
        {!places && hint >= 2 && !won && <span data-lit aria-hidden className="absolute size-40 -translate-x-1/2 -translate-y-1/2 rounded-full bg-marigold/60 blur-md" style={lit} />}
        {round.things.map((t, i) => {
          const prize = won && i === round.answer;
          return (
            <motion.button key={i} type="button" data-thing aria-label={describe(t)} onClick={() => tap(i)}
              className="absolute z-10 grid size-16 -translate-x-1/2 -translate-y-1/2 cursor-pointer place-items-center text-5xl drop-shadow-lg"
              style={place(t, i)}
              animate={still ? { opacity: won && !prize ? 0.5 : 1 }
                : prize ? { left: "92%", top: "4%", scale: [1, 1.5, 0.4] }
                : wrong === i ? { x: [0, -8, 8, -6, 6, 0] }
                : hint === 3 && i === round.answer ? { y: [0, -14, 0] } : { x: 0, y: 0 }}
              transition={hint === 3 && i === round.answer && !won ? { repeat: Infinity, duration: 0.8 } : { duration: prize ? 0.9 : 0.4 }}>
              {t.colour ? <Drawing name={t.name} fill={COLOURS[t.colour]} /> : <span aria-hidden>{t.pic}</span>}
              {!places && <span aria-hidden className="pointer-events-none absolute -bottom-3 text-3xl opacity-90">🌿</span>}
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
