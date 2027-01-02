"use client";
import { Icon } from "./Icon";
import { motion } from "framer-motion";
import Link from "next/link";
import { useCallback, useEffect, useRef, useState } from "react";
import Confetti from "../Confetti";
import { STORY, WORLDS, type Guide, type World } from "../../lib/hindi/content";
import { NODES, nextNode, plan, unlocked, type Exercise, type NodeKey } from "../../lib/hindi/lesson";
import { award, BADGES, bump, DAILY_GOAL, dayKey, dueWords, EMPTY, finish, level, review, streak, timed, today, weak, type Progress } from "../../lib/hindi/progress";
import { speak } from "../../lib/hindi/speech";
import ReadAll from "./ReadAll";
import { play } from "../../lib/sound";
import { BRAIN_GAMES } from "../../lib/hindi/brain-games";
import Brain from "./Brain";
import BrainGame from "./BrainGame";
import Buddy, { NAMES } from "./Buddy";
import Garden from "./Garden";
import Gate from "./Gate";
import Kitchen from "./Kitchen";
import Road from "./Road";
import Quests from "./Quests";
import Grammar from "./Grammar";
import dynamic from "next/dynamic";
import { Name } from "./HowTo";
import * as arcade from "./games";
import Library from "./Library";
import Parent from "./Parent";
import Story from "./Story";
import * as puzzles from "./puzzles";
import * as quest from "./quest";
import type { GameProps } from "./shared";
import { BN, KN, LESSONS_ONLY, ML, MR, TA, TE, tr } from "../../lib/lang";
import { ASK_STOP, BADGE_NAMES, HELLO_LINES, KEEP, MISSIONS, REWARDS, START, STOP, STORY_LINES } from "../../lib/hindi/child-text";

const KEY = tr("quizmela-hindi", "quizmela-kannada", "quizmela-telugu", "quizmela-tamil", "quizmela-malayalam", "quizmela-bengali", "quizmela-marathi");
// the 3D library is large, so it only loads when the village is opened
const Village = dynamic(() => import("./Village"), { ssr: false, loading: () => <p className="card">🏘️ Building the village…</p> });
const AVATARS: Guide[] = ["mor", "elephant", "monkey", "parrot", "tiger", "robot"];
const GAMES: Record<Exercise["kind"], (p: GameProps) => React.ReactNode> = {
  intro: puzzles.Intro, listen: arcade.Listen, match: puzzles.Match, memory: puzzles.Memory, build: puzzles.Build, missing: puzzles.Missing, read: arcade.Read,
  sentence: puzzles.Sentence, speak: puzzles.Speak, chat: puzzles.Chat, speed: arcade.Speed, bubbles: arcade.Bubbles, catch: arcade.Catch, monster: arcade.Feed,
  race: arcade.Race, simon: arcade.Simon, treasure: arcade.Treasure, count: arcade.Count, adventure: quest.Adventure, puzzle: quest.Puzzle, detective: quest.Detective,
};
const FACES = ["🧒", "👧", "👦", "👧🏽", "👦🏽", "👶"];
// each friend has a way of talking
const SAYS: Record<Guide, [string, string]> = {
  mor: [tr("नमस्ते! चलो खेलें।", "ನಮಸ್ಕಾರ! ಬಾ ಆಡೋಣ.", "నమస్కారం! రా, ఆడుదాం.", "வணக்கம்! வா, விளையாடலாம்.", "നമസ്കാരം! വാ, കളിക്കാം.", "নমস্কার! চলো খেলি।", "नमस्कार! चला खेळूया."), "Shall we dance through it?"], robot: [tr("बीप बीप! नमस्ते!", "ಬೀಪ್ ಬೀಪ್! ನಮಸ್ಕಾರ!", "బీప్ బీప్! నమస్కారం!", "பீப் பீப்! வணக்கம்!", "ബീപ്പ് ബീപ്പ്! നമസ്കാരം!", "বিপ বিপ! নমস্কার!", "बीप बीप! नमस्कार!"), "Beep! I love counting."], elephant: [tr("आओ, मेरे दोस्त।", "ಬಾ, ನನ್ನ ಗೆಳೆಯ.", "రా, నా స్నేహితుడా.", "வா, என் நண்பா.", "വാ, എൻ്റെ കൂട്ടുകാരാ.", "এসো, আমার বন্ধু।", "ये, माझ्या मित्रा."), "Slowly and surely, friend."],
  parrot: [tr("मिट्ठू बोलो!", "ಗಿಳಿ ಹೇಳು!", "చిలకా, చెప్పు!", "கிளியே, சொல்!", "തത്തേ, പറയൂ!", "টিয়া, বলো!", "पोपटा, बोल!"), "Say it after me! After me!"], tiger: [tr("शाबाश, बहादुर!", "ಭೇಷ್, ಧೀರ!", "భేష్, ధీరుడా!", "சபாஷ், வீரனே!", "കൊള്ളാം, വീരാ!", "শাবাশ, বীর!", "शाब्बास, शूरा!"), "Be brave. Roar!"], monkey: [tr("चलो, मज़े करें!", "ಬಾ, ಮಜಾ ಮಾಡೋಣ!", "రా, సరదాగా ఆడుదాం!", "வா, ஜாலியாக விளையாடலாம்!", "വാ, രസിച്ചു കളിക്കാം!", "চলো, মজা করি!", "चला, मजा करूया!"), "Hee hee! Let's be silly."],
};
const SHOP = { hat: ["🎩", "👑", "🎀", "🧢", "🕶️"], scene: ["🌅", "🌌", "🏝️"] };
const SCENES: Record<string, string> = { "🌅": "linear-gradient(#ffd9a8,#fdf8f1 60%)", "🌌": "linear-gradient(#d9d2ff,#fdf8f1 60%)", "🏝️": "linear-gradient(#bfeaf5,#fdf8f1 60%)" };

export type Update = (fn: (p: Progress) => Progress) => void;
type Lesson = { world: World; node: NodeKey; exercises: Exercise[] };
type Result = { stars: number; xp: number; coins: number; goalNow: boolean; node: NodeKey; world: World };

export default function HindiApp() {
  const [p, setP] = useState<Progress | null>(null);
  const [tab, setTab] = useState<"path" | "world" | "games" | "today" | "rewards" | "parent" | "grammar" | "story" | "brain" | "aaj" | "garden" | "kitchen" | "quests">("path");
  const [lesson, setLesson] = useState<Lesson | null>(null);
  const [result, setResult] = useState<Result | null>(null);
  const [game, setGame] = useState("");

  useEffect(() => {
    // the language is read once per page load: coming here from the other one needs a fresh load
    if (KN !== location.pathname.startsWith("/kannada") || TE !== location.pathname.startsWith("/telugu") || TA !== location.pathname.startsWith("/tamil") || ML !== location.pathname.startsWith("/malayalam") || BN !== location.pathname.startsWith("/bengali") || MR !== location.pathname.startsWith("/marathi")) return location.reload();
    let saved = {};
    try { saved = JSON.parse(localStorage.getItem(KEY) ?? "{}"); } catch {}
    setP({ ...EMPTY, ...saved });
    if (new URLSearchParams(location.search).get("tab") === "world" && !LESSONS_ONLY) setTab("world");
  }, []);
  const update: Update = useCallback((fn) => setP((old) => {
    const next = award(fn(old!));
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch {}
    return next;
  }), []);

  if (!p) return <div data-theme="light" className="screen grid place-items-center"><p className="text-2xl">🦚 Loading…</p></div>;
  const me = AVATARS[p.avatar] ?? "mor";
  // time to rest: a gentle stop, and only grown-ups can change it
  const resting = p.limit > 0 && today(p).seconds >= p.limit * 60 && !lesson && !result;
  const open = (world: World, node: NodeKey) => { setResult(null); setLesson({ world, node, exercises: plan(world, node, p) }); speak(world.hi); };

  return (
    <div data-theme="light" lang="en" data-noenglish={p.english ? undefined : ""} className="screen select-none" style={{ backgroundImage: SCENES[p.scene] }}>
      <div className="mx-auto grid max-w-xl gap-4 px-4 pt-3 pb-44">
        {KN && !lesson && <p className="card p-3 text-center text-sm">Kannada draft: not yet checked by a Kannada speaker. No recorded voice yet, so sound needs a Kannada voice on this device.</p>}
        {TE && !lesson && <p className="card p-3 text-center text-sm">Telugu draft: not yet checked by a Telugu speaker. No recorded voice, so sound needs a Telugu voice on this device.</p>}
        {TA && !lesson && <p className="card p-3 text-center text-sm">Tamil draft: not yet checked by a Tamil speaker. No recorded voice, so sound needs a Tamil voice on this device.</p>}
        {ML && !lesson && <p className="card p-3 text-center text-sm">Malayalam draft: not yet checked by a Malayalam speaker. No recorded voice, so sound needs a Malayalam voice on this device.</p>}
        {LESSONS_ONLY && !lesson && <p className="card p-3 text-center text-sm">{BN ? "Bengali" : "Marathi"} draft: lessons only so far, not yet checked by a {BN ? "Bengali" : "Marathi"} speaker. No recorded voice, so sound needs a {BN ? "Bengali" : "Marathi"} voice on this device.</p>}
        {!p.started ? <Welcome p={p} update={update} />
          : resting && tab !== "parent" ? <div className="grid justify-items-center gap-4 pt-10 text-center"><Buddy who="mor" size={150} /><h1 className="text-3xl font-extrabold">{tr("फिर मिलेंगे!", "ಮತ್ತೆ ಸಿಗೋಣ!", "మళ్ళీ కలుద్దాం!", "மீண்டும் சந்திப்போம்!", "വീണ്ടും കാണാം!", "আবার দেখা হবে!", "पुन्हा भेटू!")} See you tomorrow!</h1><p className="text-xl">You played a lot today. Time to rest your eyes.</p><button className="btn" onClick={() => setTab("parent")}>👪 Grown-ups</button></div>
          : result ? <Done result={result} p={p} onNext={() => { const [w, n] = nextNode(p).split(":"); open(WORLDS.find((x) => x.id === w)!, n as NodeKey); }} onMap={() => setResult(null)} />
          : lesson ? <Player key={`${lesson.world.id}${lesson.node}`} lesson={lesson} p={p} update={update} onQuit={() => setLesson(null)} onFinish={(r) => { setLesson(null); setResult(r); }} />
          : <>
              {!["story", "brain", "aaj", "garden", "kitchen", "quests"].includes(tab) && <Header p={p} me={me} />}
              {tab === "path" && <>
                {!Object.keys(p.nodes).length && <button data-start className="btn btn-go btn-big min-h-28 flex-col gap-1 border-4 border-rani! text-3xl" onClick={() => open(WORLDS[0], "learn")}><span aria-hidden>▶</span><span><Name en="Start here" name={START} /></span></button>}
                {!LESSONS_ONLY && <>
                <button data-aaj className="btn btn-go btn-big min-h-24 text-3xl" onClick={() => { speak(tr("चलो खेलें।", "ಬನ್ನಿ ಆಡೋಣ.", "రండి ఆడుదాం.", "வாருங்கள், விளையாடலாம்.", "വരൂ, കളിക്കാം.", "এসো খেলি।", "चला खेळूया.")); setTab("aaj"); }}><span className="text-3xl"><Icon e="☀️" /></span> <Name en="Today" name={tr("आज", "ಇಂದು", "నేడు", "இன்று", "ഇന്ന്")} /></button>
                  <div className="grid grid-cols-2 gap-2">
                    <button className="btn btn-big flex-col gap-1" onClick={() => setTab("garden")}><span className="text-3xl"><Icon e="🌷" /></span> <Name en="Letter Garden" name={tr("अक्षर बाग", "ಅಕ್ಷರ ತೋಟ", "అక్షరాల తోట", "எழுத்துத் தோட்டம்", "അക്ഷരത്തോട്ടം")} /></button>
                    <button className="btn btn-big flex-col gap-1" onClick={() => setTab("kitchen")}><span className="text-3xl"><Icon e="🍲" /></span> <Name en="Vowel Kitchen" name={tr("मात्रा रसोई", "ಕಾಗುಣಿತ ಅಡುಗೆಮನೆ", "గుణింతాల వంటగది", "உயிர்மெய் சமையலறை", "ചിഹ്നങ്ങളുടെ അടുക്കള")} /></button>
                  </div>
                  {<button data-quests className="btn btn-big" onClick={() => setTab("quests")}><span className="text-3xl"><Icon e="💎" /></span> <Name en="Adventure games" name={tr("साहसिक खेल", "ಸಾಹಸ ಆಟಗಳು", "సాహస ఆటలు", "சாகச விளையாட்டுகள்", "സാഹസ കളികൾ")} /></button>}
                  <button className="btn btn-big" onClick={() => setTab("story")}><span className="text-3xl"><Icon e="📖" /></span> <Name en="Story time" name={tr("कहानी", "ಕಥೆ", "కథ", "கதை", "കഥ")} /></button>
                  <button className="btn btn-big" onClick={() => setTab("grammar")}><span className="text-3xl"><Icon e="🗺️" /></span> <Name en="Adventure Map" name={tr("खेल की दुनिया", "ಆಟದ ಲೋಕ", "ఆటల లోకం", "விளையாட்டு உலகம்", "കളിലോകം")} /></button>
                </>}
                <Path p={p} onOpen={open} />
              </>}
              {tab === "story" && <Story p={p} update={update} />}
              {tab === "aaj" && <Road p={p} update={update} onExit={() => setTab("games")} />}
              {tab === "garden" && <Garden p={p} update={update} />}
              {tab === "kitchen" && <Kitchen p={p} update={update} />}
              {tab === "quests" && <Quests p={p} update={update} onBack={() => setTab("path")} />}
              {tab === "brain" && (game === "smriti"
                ? <><button className="btn justify-self-start" onClick={() => { setGame(""); setTab("games"); }}>⬅ All games</button><Brain p={p} update={update} /></>
                : <BrainGame key={game} game={BRAIN_GAMES.find((g) => g.id === game)!} p={p} update={update} onBack={() => { setGame(""); setTab("games"); }} />)}
              {tab === "grammar" && <Grammar p={p} update={update} />}
              {tab === "world" && <Village p={p} update={update} onGame={(id) => { setGame(id); setTab("games"); }} />}
              {tab === "games" && <Library p={p} update={update} first={game} onBrain={(id) => { setGame(id); setTab("brain"); }} />}
              {tab === "today" && <Today p={p} />}
              {tab === "rewards" && <Rewards p={p} me={me} update={update} />}
              {tab === "parent" && <Parent p={p} update={update} />}
              <nav aria-label="Sections" hidden={tab === "quests"} className="[&[hidden]]:hidden fixed inset-x-0 bottom-0 z-20 flex justify-center gap-1 border-t border-line bg-card p-2 pr-16">
                {([["path", "🗺️", "Journey"], ["world", "🏘️", "World"], ["games", "🎮", "Games"], ["today", "🔥", "Today"], ["rewards", "🏆", "Rewards"], ["parent", "👪", "Grown-ups"]] as const).filter(([id]) => !LESSONS_ONLY || (id !== "world" && id !== "games")).map(([id, icon, name]) => (
                  <button key={id} className={`btn min-w-0 flex-1 flex-col gap-0 px-0 text-xs ${tab === id || (tab === "brain" && id === "games") ? "border-rani!" : "border-transparent!"}`} aria-current={tab === id || (tab === "brain" && id === "games")} onClick={() => { setGame(""); setTab(id); }}><span className="text-3xl"><Icon e={icon} /></span>{name}</button>
                ))}
              </nav>
            </>}
        {!lesson && <ReadAll />}
      </div>
    </div>
  );
}

function Welcome({ p, update }: { p: Progress; update: Update }) {
  const [leaving, setLeaving] = useState(false);
  return (
    <div className="grid gap-4 pt-6 text-center">
      <Buddy who="mor" size={150} mood="cheer" />
      <h1 className="text-4xl font-extrabold">{tr("नमस्ते!", "ನಮಸ್ಕಾರ!", "నమస్కారం!", "வணக்கம்!", "നമസ്കാരം!", "নমস্কার!", "नमस्कार!")} I am Mayura.</h1>
      <p className="text-xl">This is you. Pick your face!</p>
      <div className="flex flex-wrap justify-center gap-2">{FACES.map((f, i) => <button key={f} aria-label={`Face ${i + 1}`} aria-pressed={p.face === f} onClick={() => { play("tick"); update((x) => ({ ...x, face: f })); }} className={`card cursor-pointer p-2 text-4xl ${p.face === f ? "border-4 border-rani!" : ""}`}>{f}</button>)}</div>
      <p className="text-xl">Who will travel with you?</p>
      <div className="grid grid-cols-3 gap-3">
        {AVATARS.map((a, i) => (
          <button key={a} aria-pressed={p.avatar === i} aria-label={NAMES[a]} onClick={() => { play("join"); update((x) => ({ ...x, avatar: i })); }} className={`card grid cursor-pointer place-items-center p-2 ${p.avatar === i ? "border-4 border-rani!" : ""}`}><Buddy who={a} size={72} /><b>{NAMES[a]}</b></button>
        ))}
      </div>
      {/* the first tap also lets phones play sound */}
      <button className="btn btn-go btn-big" onClick={() => { speak(tr("नमस्ते! चलो खेलें।", "ನಮಸ್ಕಾರ! ಬಾ ಆಡೋಣ.", "నమస్కారం! రా, ఆడుదాం.", "வணக்கம்! வா, விளையாடலாம்.", "നമസ്കാരം! വാ, കളിക്കാം.", "নমস্কার! চলো খেলি।", "नमस्कार! चला खेळूया.")); play("go"); scrollTo(0, 0); update((x) => ({ ...x, started: true })); }}>▶ Play</button>
      {leaving ? <Gate><Link href="/" className="btn btn-big">Go to QuizMela</Link></Gate>
        : <button type="button" className="text-link underline" onClick={() => setLeaving(true)}>👪 Back to QuizMela</button>}
    </div>
  );
}

function Header({ p, me }: { p: Progress; me: Guide }) {
  const l = level(p.xp), goal = Math.min(today(p).xp, DAILY_GOAL);
  return (
    <header className="no-print card flex items-center gap-3 p-3">
      <span className="text-5xl" aria-label="You"><Icon e={p.face} /></span><Buddy who={me} size={54} hat={p.hat} />
      <div className="grid flex-1 gap-1">
        <div className="flex justify-between text-base font-bold"><span>Level {l.level}</span><span><Icon e="🔥" /> {streak(p)}</span><span><Icon e="🪙" /> {p.coins}</span><span><Icon e="⭐" /> {Object.values(p.nodes).reduce((a, b) => a + b, 0)}</span></div>
        <div className="h-3 overflow-hidden rounded-full bg-line" aria-label={`Today's goal: ${goal} of ${DAILY_GOAL} points`} role="img"><div className="h-full bg-marigold" style={{ width: `${(goal / DAILY_GOAL) * 100}%` }} /></div>
        <p className="text-sm text-muted">{goal >= DAILY_GOAL ? "Today's goal done! 🎉" : `Today's goal: ${goal}/${DAILY_GOAL} XP`}</p>
      </div>
    </header>
  );
}

function Path({ p, onOpen }: { p: Progress; onOpen: (w: World, n: NodeKey) => void }) {
  const next = nextNode(p);
  const here = useRef<HTMLButtonElement>(null);
  useEffect(() => { if (!next.startsWith(WORLDS[0].id)) here.current?.scrollIntoView({ block: "center" }); }, []);
  return (
    <div className="grid gap-6">
      <details className="card p-3"><summary className="cursor-pointer text-lg font-bold"><Icon e="🌍" /> All worlds</summary>
        <div className="mt-3 grid grid-cols-3 gap-2">{WORLDS.map((w, k) => {
          const done = NODES.filter((n) => p.nodes[`${w.id}:${n.key}`]).length;
          return <button key={w.id} className="btn flex-col gap-0 p-2 text-sm" onClick={(e) => { e.currentTarget.closest("details")!.open = false; document.getElementById(w.id)?.scrollIntoView({ behavior: "smooth" }); }}><b>{k + 1}. {w.name}</b><span>{unlocked(p, `${w.id}:learn`) ? `${done}/${NODES.length}` : "🔒"}</span></button>;
        })}</div>
      </details>
      {WORLDS.map((w, k) => (
        <section id={w.id} key={w.id} aria-label={w.name} className="grid justify-items-center gap-3">
          <div className="flex w-full items-center gap-3 rounded-3xl p-3 text-white" style={{ background: w.color }}>
            <Buddy who={w.guide} size={56} />
            <h2 className="text-xl font-extrabold">World {k + 1}: {w.name}<span className="block text-base font-semibold">{w.hi}</span></h2>
          </div>
          <p className="text-center text-muted">{STORY[w.id]}</p>
          {NODES.map((n, i) => {
            const id = `${w.id}:${n.key}`, stars = p.nodes[id] ?? 0, open = unlocked(p, id), current = id === next;
            const revise = n.key === "review" && open && weak(p).some((x) => w.words.some((y) => y.id === x));
            return (
              <div key={n.key} className="grid justify-items-center" style={{ transform: `translateX(${[0, 56, 72, 40, 0, -56, -72, -40][i]}px)` }}>
                {current && <span className="chip border-rani! bg-card">Start here!</span>}
                <motion.button ref={current ? here : undefined} data-node={id} disabled={!open} aria-label={`${w.name}: ${n.name}${!open ? " (locked)" : stars === 3 ? ", perfect" : stars ? `, ${stars} stars` : ""}${revise ? ", needs revision" : ""}`} onClick={() => onOpen(w, n.key)}
                  animate={current ? { scale: [1, 1.12, 1] } : {}} transition={{ repeat: Infinity, duration: 1.6 }}
                  className={`grid size-20 cursor-pointer place-items-center rounded-full border-b-8 border-black/25 text-4xl text-white disabled:cursor-default disabled:grayscale disabled:opacity-40 ${stars === 3 ? "ring-8 ring-marigold" : revise ? "ring-8 ring-rani" : ""}`} style={{ background: w.color }}>
                  {open ? n.icon : "🔒"}
                </motion.button>
                <span className="text-sm font-bold">{n.name} {"⭐".repeat(stars)}{stars === 3 && " Perfect!"}{revise && " · Revise"}</span>
              </div>
            );
          })}
        </section>
      ))}
    </div>
  );
}

const HELLO: Record<NodeKey, string> = { learn: "Let's meet some new words!", words: "Now find them!", build: "Let's build!", play: "Game time!", listen: "Open your ears.", speak: "Your turn to talk!", review: "Let's remember our old friends.", boss: "Beat the boss with all your words!" };

function Player({ lesson, p, update, onQuit, onFinish }: { lesson: Lesson; p: Progress; update: Update; onQuit: () => void; onFinish: (r: Result) => void }) {
  const { world, node, exercises } = lesson;
  const [step, setStep] = useState(-1);
  const [oops, setOops] = useState(false);
  const [leaving, setLeaving] = useState(false);
  const mistakes = useRef(0);
  const started = useRef(Date.now());
  const boss = node === "boss";
  const ex = exercises[step];
  const Game = ex && GAMES[ex.kind];
  // time counts even if the child leaves half way
  useEffect(() => () => { const seconds = Math.min(1800, Math.round((Date.now() - started.current) / 1000)); update((x) => bump(x, { seconds })); }, []);

  const finished = useRef(-1);
  const since = useRef(Date.now());
  function done() {
    if (finished.current === step) return;
    finished.current = step;
    const took = Math.round((Date.now() - since.current) / 1000);
    since.current = Date.now();
    update((x) => timed(x, ex.kind, took));
    if (step + 1 < exercises.length) return setStep(step + 1);
    const { progress, ...r } = finish(p, `${world.id}:${node}`, mistakes.current);
    // apply the reward on top of what the last answer just saved
    update((x) => finish(x, `${world.id}:${node}`, mistakes.current).progress);
    play("win");
    onFinish({ ...r, node, world });
  }
  return (
    <div className="grid gap-4">
      {leaving && <div role="dialog" aria-modal="true" aria-label="Stop this lesson?" className="fixed inset-0 z-40 grid place-content-center gap-4 bg-black/60 p-6 text-center">
        <div className="card grid gap-4">
          <Buddy who="mor" size={110} mood="oops" />
          <p className="text-2xl font-bold">{ASK_STOP}<span className="block text-base font-normal text-muted">Stop this lesson?</span></p>
          <button className="btn btn-go btn-big flex-col gap-0 text-2xl" onClick={() => setLeaving(false)}><span aria-hidden className="text-4xl">▶</span>{KEEP} · Keep playing</button>
          <button className="btn btn-big flex-col gap-0" onClick={onQuit}><span aria-hidden className="text-3xl">🚪</span>{STOP} · Stop</button>
        </div>
      </div>}
      <div className="flex items-center gap-3">
        <button className="btn btn-icon" aria-label="Leave lesson" onClick={() => { if (step < 0) return onQuit(); setLeaving(true); speak(ASK_STOP); }}>✕</button>
        <div className="h-4 flex-1 overflow-hidden rounded-full bg-line" role="progressbar" aria-label="Lesson progress" aria-valuenow={Math.max(0, step)} aria-valuemax={exercises.length}>
          <motion.div className={`h-full ${boss ? "bg-rani" : "bg-good"}`} animate={{ width: `${boss ? 100 - (Math.max(0, step) / exercises.length) * 100 : (Math.max(0, step) / exercises.length) * 100}%` }} />
        </div>
        <span className="font-bold">{boss ? "Boss 💪" : `${Math.max(0, step) + 1}/${exercises.length}`}</span>
        <ReadAll inline />
      </div>
      {boss && step >= 0 && <motion.div key={step} className="flex justify-center" animate={{ x: [0, -14, 14, -8, 0], rotate: [0, -8, 8, 0] }}><Buddy who={world.guide} hat="👹" size={84} mood="oops" /></motion.div>}
      {!ex ? (
        <div className="grid justify-items-center gap-4 pt-8 text-center">
          <Buddy who={boss ? world.guide : "mor"} hat={boss ? "👹" : ""} size={150} mood="cheer" />
          <button className="card grid gap-1 text-2xl font-bold" onClick={() => speak(node === "learn" ? STORY_LINES[world.id] : HELLO_LINES[node])}><span>{node === "learn" ? STORY_LINES[world.id] : HELLO_LINES[node]} 🔊</span><span className="text-base font-normal text-muted">{boss ? `The naughty ${NAMES[world.guide]} mask is here! ` : ""}{node === "learn" ? STORY[world.id] : HELLO[node]}</span></button>
          <button className="card text-xl font-bold" onClick={() => speak(SAYS[world.guide][0])}>{NAMES[world.guide]}: {SAYS[world.guide][0]} 🔊<span className="block text-base font-normal text-muted">{SAYS[world.guide][1]}</span></button>
          <button className="btn btn-go btn-big" onClick={() => { play("go"); since.current = Date.now(); setStep(0); }}>Let's go ▶</button>
        </div>
      ) : (
        <>
          <Game key={step} ex={ex} english={p.english} mic={p.mic} box={(id) => p.words[id]?.box ?? 0}
            onAnswer={(id, ok, listening) => update((x) => review(x, id, ok, listening))}
            onMiss={() => { mistakes.current++; setOops(true); setTimeout(() => setOops(false), 1600); }}
            onSpoken={() => update((x) => bump(x, { spoken: 1 }))}
            onSentence={() => update((x) => ({ ...x, sentences: x.sentences + 1 }))}
            onDone={done} />
          <div className="flex min-h-20 items-center justify-center gap-2" aria-live="polite">{oops && <><Buddy who="mor" size={64} mood="oops" /><p className="card p-3 text-lg font-bold">Almost! Listen again.</p></>}</div>
        </>
      )}
    </div>
  );
}

function Done({ result: r, p, onNext, onMap }: { result: Result; p: Progress; onNext: () => void; onMap: () => void }) {
  return (
    <div className="grid justify-items-center gap-4 pt-8 text-center">
      <Confetti />
      <Buddy who={r.node === "boss" ? r.world.guide : "mor"} size={150} mood="cheer" hat={p.hat} />
      <h1 className="text-4xl font-extrabold">{r.node === "boss" ? "Boss beaten! " : ""}{tr("शाबाश!", "ಭೇಷ್!", "భేష్!", "சபாஷ்!", "കൊള്ളാം!", "শাবাশ!", "शाब्बास!")} <span lang="en" data-en className="text-sm">· Well done!</span></h1>
      <p className="text-5xl" aria-label={`${r.stars} stars`}>{"⭐".repeat(r.stars)}</p>
      <p className="card text-2xl font-bold">+{r.xp} XP · +{r.coins} 🪙{r.goalNow && <span className="block text-good">Daily goal reached! 🎉</span>}</p>
      <button className="btn btn-go btn-big z-10" onClick={onNext}>Next lesson ➜</button>
      <button className="btn btn-big z-10" onClick={onMap}>🗺️ My journey</button>
    </div>
  );
}

function Today({ p }: { p: Progress }) {
  const d = today(p), due = dueWords(p).length;
  const missions: [string, string, number, number][] = [[MISSIONS.lessons, "Finish 2 lessons", d.lessons, 2], [MISSIONS.right, "Get 10 answers right", d.right, 10], [MISSIONS.spoken, "Say 3 words out loud", d.spoken, 3]];
  const now = new Date();
  const first = new Date(now.getFullYear(), now.getMonth(), 1).getDay();
  const length = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();
  return (
    <div className="grid gap-4">
      <section className="card grid gap-3"><h2 className="text-2xl font-extrabold">{MISSIONS.title}<span className="block text-base font-semibold text-muted">Today's missions</span></h2>
        {missions.map(([hi, name, n, of]) => <p key={name} className="flex items-center justify-between gap-2 text-lg font-bold"><span>{n >= of ? "✅" : "⬜"} {hi}<span className="block text-sm font-normal text-muted">{name}</span></span><span>{Math.min(n, of)}/{of}</span></p>)}
        {due > 0 && <p className="text-muted">🔁 {due} word{due > 1 ? "s are" : " is"} waiting to be remembered. A Review lesson brings them back.</p>}
      </section>
      <section className="card grid gap-2"><h2 className="text-2xl font-extrabold">🔥 {streak(p)} day{streak(p) === 1 ? "" : "s"} in a row</h2>
        <div className="grid grid-cols-7 gap-1 text-center text-sm">
          {["S", "M", "T", "W", "T", "F", "S"].map((x, i) => <b key={i}>{x}</b>)}
          {Array.from({ length: first }, (_, i) => <span key={`x${i}`} />)}
          {Array.from({ length }, (_, i) => {
            const played = (p.days[dayKey(new Date(now.getFullYear(), now.getMonth(), i + 1))]?.lessons ?? 0) > 0;
            return <span key={i} aria-label={`${i + 1}${played ? ", played" : ""}`} className={`rounded-full py-1 ${played ? "bg-marigold font-bold text-ink-night" : i + 1 === now.getDate() ? "border-2 border-rani" : ""}`}>{i + 1}</span>;
          })}
        </div>
        <p className="text-lg font-bold">{MISSIONS.days}</p>
        <p className="text-muted">Every day you play lights up. Missed one? Just play today!</p>
      </section>
    </div>
  );
}

function Rewards({ p, me, update }: { p: Progress; me: Guide; update: Update }) {
  const buy = (kind: "hat" | "scene", item: string) => update((x) => {
    const have = x.owned.includes(item);
    const cost = kind === "hat" ? 30 : 50;
    if (!have && x.coins < cost) return x;
    play("win");
    return { ...x, coins: have ? x.coins : x.coins - cost, owned: have ? x.owned : [...x.owned, item], [kind]: x[kind] === item ? "" : item };
  });
  return (
    <div className="grid gap-4">
      <section className="card grid gap-2"><h2 className="text-2xl font-extrabold">{REWARDS.badges} · Badges</h2>
        <div className="grid grid-cols-3 gap-2 text-center">{BADGES.map(([icon, name, got]) => <div key={name} className={`rounded-2xl border-2 border-line p-2 ${got(p) ? "border-marigold! bg-marigold/15" : "text-muted"}`}><p className={`text-4xl ${got(p) ? "" : "opacity-45 grayscale"}`}>{icon}</p><p className="text-sm font-bold">{BADGE_NAMES[name]}</p><p className="text-xs">{LESSONS_ONLY ? name.replace("Hindi", BN ? "Bengali" : "Marathi") : name}</p></div>)}</div>
      </section>
      <section className="card grid gap-2"><h2 className="text-2xl font-extrabold">{REWARDS.friends}<span className="block text-base font-semibold text-muted">Friends you have won</span></h2><p className="text-muted">Beat a world's boss to collect its friend.</p>
        <div className="flex flex-wrap gap-2">{WORLDS.map((w) => <div key={w.id} className="grid justify-items-center text-center"><div className={p.nodes[`${w.id}:boss`] ? "" : "opacity-30 grayscale"}><Buddy who={w.guide} size={52} /></div><p className="max-w-16 text-xs">{w.name}</p></div>)}</div>
      </section>
      <section className="card grid justify-items-center gap-2"><h2 className="text-2xl font-extrabold">{REWARDS.shop} · Shop · 🪙 {p.coins}</h2><Buddy who={me} hat={p.hat} size={110} mood="cheer" />
        {(["hat", "scene"] as const).map((kind) => (
          <div key={kind} className="flex flex-wrap justify-center gap-2">{SHOP[kind].map((item) => (
            <button key={item} className={`btn flex-col gap-0 text-3xl ${p[kind] === item ? "border-rani!" : ""}`} aria-pressed={p[kind] === item} disabled={!p.owned.includes(item) && p.coins < (kind === "hat" ? 30 : 50)} onClick={() => buy(kind, item)}>
              {item}<span className="text-xs">{p.owned.includes(item) ? (p[kind] === item ? "On" : "Wear") : `${kind === "hat" ? 30 : 50} 🪙`}</span>
            </button>
          ))}</div>
        ))}
      </section>
    </div>
  );
}
