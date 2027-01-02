"use client";
// One screen for the 19 brain games in brain-games.json: the same rounds, scoring and levels, with its own scene and move for each.
import { motion, MotionConfig } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { NEW_STAT, roundScore, settle } from "../../lib/hindi/brain";
import { accepts, choicesFor, deal, maze, parts, touching, type Game, type Item, type Skin } from "../../lib/hindi/brain-games";
import { finish, type Progress } from "../../lib/hindi/progress";
import { hush, speak, speakAll } from "../../lib/hindi/speech";
import { play, useMusic } from "../../lib/sound";
import Confetti from "../Confetti";
import HowTo, { Help, Name } from "./HowTo";
import Buddy from "./Buddy";
import type { Update } from "./HindiApp";
import { LANG, tr } from "../../lib/lang";
import { En, Meaning } from "./shared";

/** How the choices look and move in each game. `art` paints the whole choice as a thing, with the word at `at`; `icon` sits beside the word. */
type Look = { grid: string; choice: string; art?: string; at?: string; icon?: string };
const DIR = "/hindi/games";
const card = "min-h-16 rounded-2xl bg-white/95 shadow-md";
const LOOK: Record<Skin, Look> = {
  cauldron: { grid: "grid grid-cols-3 gap-3", choice: "aspect-square rounded-full border-4 border-emerald-400 bg-emerald-100 shadow-lg" },
  fall: { grid: "grid grid-cols-3 gap-3 pt-8 pb-8", choice: "aspect-[129/158]", art: `${DIR}/balloon.webp`, at: "inset-x-0 top-[10%] bottom-[24%]" },
  bridge: { grid: "grid gap-2", choice: "min-h-16 rounded-xl border-x-8 border-amber-700 bg-amber-100 shadow-md" },
  train: { grid: "grid grid-cols-3 gap-x-1 gap-y-3", choice: "aspect-[190/131]", art: `${DIR}/wagon.webp`, at: "inset-x-[6%] top-[18%] bottom-[30%]" },
  wheel: { grid: "grid gap-2", choice: `${card} border-4 border-yellow-500`, icon: "/hindi/story/chest.webp" },
  stamp: { grid: "grid grid-cols-2 gap-3", choice: "aspect-[166/161]", art: `${DIR}/envelope.webp`, at: "inset-x-0 top-[52%] bottom-[6%]" },
  sign: { grid: "grid grid-cols-2 gap-3", choice: "aspect-[231/159]", art: `${DIR}/signboard.webp`, at: "inset-x-0 top-[38%] bottom-[4%]" },
  drum: { grid: "grid grid-cols-2 gap-4 px-4", choice: "aspect-[169/161]", art: `${DIR}/dholak.webp`, at: "inset-0" },
  bins: { grid: "grid grid-cols-2 gap-3", choice: "aspect-[217/154]", art: `${DIR}/parcelbox.webp`, at: "inset-x-0 top-[44%] bottom-[4%]" },
  lanes: { grid: "grid gap-3", choice: `${card} border-b-8 border-slate-700`, icon: `${DIR}/autorickshaw.webp` },
  film: { grid: "grid gap-2", choice: "min-h-16 rounded-md border-x-[14px] border-dotted border-slate-900 bg-slate-50 px-2 shadow-md" },
  plate: { grid: "grid grid-cols-3 gap-2", choice: "aspect-[171/170]", art: `${DIR}/thali.webp`, at: "inset-0" },
  tree: { grid: "grid grid-cols-2 gap-3 px-4", choice: "aspect-[4/3]", art: "/hindi/story/mango.webp", at: "inset-x-0 top-[25%] bottom-[5%]" },
  room: { grid: "grid gap-2", choice: card, icon: `${DIR}/padlock.webp` },
  birds: { grid: "grid gap-3", choice: card, icon: `${DIR}/branchbird.webp` },
  maze: { grid: "grid gap-1", choice: "aspect-square", art: `${DIR}/stone.webp`, at: "inset-0" },
  chain: { grid: "grid grid-cols-2 gap-3", choice: "aspect-[202/103]", art: `${DIR}/stone.webp`, at: "inset-0" },
  board: { grid: "grid grid-cols-2 gap-3", choice: "aspect-[231/159]", art: `${DIR}/signboard.webp`, at: "inset-x-0 top-[38%] bottom-[4%]" },
  clues: { grid: "grid gap-2", choice: "min-h-14 rounded-xl border-l-8 border-rose-500 bg-white px-3 text-left shadow-md" },
};
const PIC: Record<string, string> = { "ரொட்டி": "🫓", "பால்": "🥛", "மாம்பழம்": "🥭", "ஆப்பிள்": "🍎", "தண்ணீர்": "💧", "வாழைப்பழம்": "🍌", "రొట్టె": "🫓", "పాలు": "🥛", "మామిడి": "🥭", "ఆపిల్": "🍎", "నీళ్ళు": "💧", "అరటిపండు": "🍌", "रोटी": "🫓", "दूध": "🥛", "आम": "🥭", "सेब": "🍎", "पानी": "💧", "केला": "🍌", "ರೊಟ್ಟಿ": "🫓", "ಹಾಲು": "🥛", "ಮಾವು": "🥭", "ಸೇಬು": "🍎", "ನೀರು": "💧", "ಬಾಳೆಹಣ್ಣು": "🍌", "ചപ്പാത്തി": "🫓", "പാൽ": "🥛", "മാമ്പഴം": "🥭", "ആപ്പിൾ": "🍎", "വെള്ളം": "💧", "പഴം": "🍌" };
const HINDI = /[\u0900-\u097F\u0B80-\u0BFF\u0C00-\u0D7F]/; // any of the five scripts

/** One item: choose the right things until the answer is complete. */
function Turn({ skin, item, slow, intro, how, onDone }: { intro?: string; how: string; skin: Skin; item: Item; slow: boolean; onDone: (misses: number, seconds: number) => void }) {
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
  useEffect(() => { since.current = Date.now(); const said = [intro, aloud].filter((x): x is string => !!x); speakAll(said.length ? said : [how], slow); }, []);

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
        <p className="font-bold">{ask}<Meaning of={ask} /></p>
        {skin === "clues" && <p className="text-xl" lang={LANG}>{story}<Meaning of={story} /></p>}
        {show && <p className={HINDI.test(show) ? "text-2xl font-extrabold" : "text-6xl"} aria-hidden={!HINDI.test(show)}>{show}</p>}
        {aloud && (
          <div className="flex flex-wrap justify-center gap-2">
            <button type="button" className="btn" onClick={() => speak(aloud, slow)}>🔊 {tr("फिर सुनो", "ಮತ್ತೆ ಕೇಳು", "మళ్ళీ విను", "மீண்டும் கேள்", "വീണ്ടും കേൾക്കൂ")} <span lang="en" data-en className="text-sm">· Listen again</span></button>
            {/* works with the sound off too */}
            {(listening || skin === "plate") && <button type="button" className="btn" onClick={() => setPeek(true)}>👁 {tr("पढ़ो", "ಓದು", "చదువు", "படி", "വായിക്കൂ")} <span lang="en" data-en className="text-sm">· Read</span></button>}
          </div>
        )}
        {peek && <p className="text-2xl font-bold" lang={LANG}>{say}<Meaning of={say} /></p>}
        {answer.length > 1 && (
          <output aria-label="Your answer" className="flex min-h-12 w-full flex-wrap items-center justify-center gap-1 rounded-2xl border-2 border-dashed border-line px-2 text-2xl">
            {skin === "train" && <img src={`${DIR}/engine.webp`} alt="" className="h-9" />}
            {joined || taken.map((w, i) => <motion.span key={i} initial={{ scale: 0 }} animate={{ scale: 1 }} className="rounded-lg bg-marigold/30 px-2">{skin === "plate" ? PIC[w] : w}</motion.span>)}
            <span className="text-sm text-muted">{taken.length}/{answer.length}</span>
          </output>
        )}
      </div>

      <div className={LOOK[skin].grid} style={board ? { gridTemplateColumns: `repeat(${size}, 1fr)` } : undefined}>
        {choices.map((word, i) => {
          const done = used.includes(i), no = shake === i;
          const look = LOOK[skin], { art, at, icon } = look;
          const state = done ? "bg-green-200!" : no ? "bg-rose-200!" : "";
          const ring = hint === i ? "ring-4 ring-marigold" : board && !used.length && i === board.start ? "ring-4 ring-sky-400" : "";
          return (
            <motion.button type="button" key={i} data-choice={word} disabled={over || done} onClick={() => tap(i)}
              animate={no ? { x: [0, -10, 10, -6, 0] } : skin === "fall" && !done ? { y: [-24, 24] } : skin === "birds" && !done ? { x: [-6, 6] } : { x: 0, y: 0 }}
              transition={!no && (skin === "fall" || skin === "birds") && !done ? { duration: 1.8 + (i % 3) * 0.4, repeat: Infinity, repeatType: "reverse" } : { duration: 0.4 }}
              className={`cursor-pointer text-xl font-bold text-ink-night ${look.choice} ${ring} ${art ? "relative w-full rounded-3xl bg-[length:100%_100%] bg-no-repeat drop-shadow-lg" : `flex items-center justify-center gap-2 p-2 ${done ? "border-go!" : ""} ${state}`}`}
              style={art ? { backgroundImage: `url(${art})` } : undefined}>
              {icon && <img src={icon} alt="" className="h-12 w-14 shrink-0 object-contain" />}
              <span className={art ? `absolute grid place-content-center justify-items-center ${at}` : "contents"}>
                {skin === "plate" && <span className="text-3xl" aria-hidden>{PIC[word]}</span>}
                <span lang={LANG} className={art ? `rounded-xl px-2 leading-snug ${skin === "drum" ? "text-4xl" : ""} ${state || "bg-white/90"}` : "flex-1"}>{(skin === "drum" && word.length === 1) ? `◌${word}` : word}</span>
              </span>
            </motion.button>
          );
        })}
      </div>

      {skin === "cauldron" && <img src={`${DIR}/cauldron.webp`} alt="" className="mx-auto h-36" />}

      {misses > 0 && !over && <p role="status" className="card text-center">{tr("फिर कोशिश करो।", "ಮತ್ತೆ ಪ್ರಯತ್ನಿಸು.", "మళ్ళీ ప్రయత్నించు.", "மீண்டும் முயற்சி செய்.", "വീണ്ടും ശ്രമിക്കൂ.")} <span lang="en" data-en className="text-sm">· Try again.</span> {misses > 1 ? tr("चमकता हुआ चुनो।", "ಹೊಳೆಯುತ್ತಿರುವುದನ್ನು ಆರಿಸು.", "మెరుస్తున్నది ఎంచుకో.", "ஒளிர்வதைத் தேர்ந்தெடு.", "തിളങ്ങുന്നത് തിരഞ്ഞെടുക്കൂ.") : "Try again."}</p>}
      {over && (
        // brought into view, clear of the bottom bar, so the way forward is never off screen
        <div ref={(el) => el?.scrollIntoView({ block: "nearest" })} className="grid scroll-mb-28 gap-2 text-center">
          <p role="status" className="card border-go! text-xl font-bold">✅ {why}<En of={why} />{skin === "film" && <span className="block text-4xl">🎬 🍿</span>}</p>
          <button type="button" className="btn btn-go btn-big" onClick={() => onDone(misses, seconds.current)}>{tr("आगे", "ಮುಂದೆ", "ముందుకు", "அடுத்து", "അടുത്തത്")} <span lang="en" data-en className="text-sm">· Next</span> ▶</button>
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
      {/* the game's own scene, behind everything on this screen and under the bottom bar */}
      <div aria-hidden data-scene className="fixed inset-y-0 left-1/2 w-full max-w-xl -translate-x-1/2 bg-cover bg-center" style={{ backgroundImage: `url(${DIR}/bg-${game.id}.webp)` }} />
      <div className="relative grid gap-3">
        <div className="flex items-center justify-between gap-2">
          {turn
            ? <><button type="button" className="btn btn-icon" aria-label="Leave game" onClick={() => setTurn(null)}>✕</button><b className="rounded-full bg-white/90 px-3 py-1 text-ink-night">Level {turn.level + 1} · {turn.n + 1}/{turn.items.length}</b></>
            : <button type="button" className="btn" onClick={onBack}>⬅ All games</button>}
          <span className="flex gap-1">
            <button type="button" className={`btn btn-icon ${slow ? "border-rani!" : ""}`} aria-pressed={slow} aria-label="Slow voice" onClick={() => setSlow(!slow)}>🐢</button>
            <button type="button" className={`btn btn-icon ${music ? "border-rani!" : ""}`} aria-pressed={music} aria-label="Music" onClick={() => setMusic(!music)}>🎵</button>
          </span>
        </div>
        {turn ? <><Help id={`brain-${game.id}`} /><button type="button" data-task={game.id} className="cursor-pointer rounded-xl bg-white/90 px-2 py-1 text-center text-sm font-bold text-ink-night" onClick={() => speak(game.how, slow)}><span aria-hidden>🔊 </span><span lang={LANG}>{game.how}</span><En of={game.how} /></button><Turn key={turn.n} how={game.how} intro={turn.n ? undefined : game.how} skin={game.skin} item={turn.items[turn.n]} slow={slow} onDone={done} /></>
          : end ? (
            <div className="card grid justify-items-center gap-3 text-center">
              <Confetti />
              <p className="text-5xl" role="img" aria-label={`${end.stars} stars`}>{"⭐".repeat(end.stars)}</p>
              <p className="text-3xl font-extrabold">Score {end.score}<span className="block text-lg text-muted">Best {stat.best}</span></p>
              {level !== end.from && <p role="status" className="card border-go! text-xl font-bold"><span lang="en" data-en className="block text-base">{level > end.from ? "New level!" : "Practise the easier level"}</span>{level > end.from ? tr("🎉 नया स्तर! ", "🎉 ಹೊಸ ಹಂತ! ", "🎉 కొత్త స్థాయి! ", "🎉 புதிய நிலை! ", "🎉 പുതിയ നില! ") : tr("आसान स्तर पर अभ्यास · ", "ಸುಲಭ ಹಂತದಲ್ಲಿ ಅಭ್ಯಾಸ · ", "సులభ స్థాయిలో సాధన · ", "எளிய நிலையில் பயிற்சி · ", "എളുപ്പമുള്ള നിലയിൽ പരിശീലനം · ")}Level {level + 1}: {game.levels[level].name}</p>}
              <button type="button" className="btn btn-go btn-big z-10" onClick={start}>▶ {tr("फिर खेलो", "ಮತ್ತೆ ಆಡು", "మళ్ళీ ఆడు", "மீண்டும் விளையாடு", "വീണ്ടും കളിക്കൂ")} (Play again)</button>
              <button type="button" className="btn btn-big z-10" onClick={onBack}>All games</button>
            </div>
          ) : (
            <div className="grid justify-items-center gap-3 rounded-3xl p-5 text-center text-white" style={{ background: game.color }}>
              <Buddy who="mor" size={100} mood="cheer" />
              <h1 className="text-3xl font-extrabold"><span aria-hidden>{game.icon}</span><Name en={game.en} name={game.name} /></h1>
              <button type="button" className="text-xl font-bold" onClick={() => speak(game.how)}>{game.how} 🔊<En of={game.how} /></button>
              <p>Level {level + 1}</p>
              <div className="flex gap-1" role="img" aria-label={`Level ${level + 1} of ${game.levels.length}`}>{game.levels.map((l, i) => <span key={l.name} className={`h-3 w-8 rounded-full ${i <= level ? "bg-marigold" : "bg-white/30"}`} />)}</div>
              {stat.best > 0 && <p>Best {stat.best}</p>}
              <button type="button" className="btn btn-go btn-big" onClick={start}>▶ {tr("खेलो", "ಆಡು", "ఆడు", "விளையாடு", "കളിക്കൂ")} (Play)</button>
              <div className="w-full text-ink-night"><HowTo id={`brain-${game.id}`} /></div>
            </div>
          )}
      </div>
    </MotionConfig>
  );
}
