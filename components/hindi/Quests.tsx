"use client";
// The quest games: a list, one shared frame (levels, hints, stars) and a scene for each way of playing.
import { motion, MotionConfig, type TargetAndTransition } from "framer-motion";
import { useEffect, useState } from "react";
import { firstTry, hintFor, record, starsFor, type Result } from "../../lib/hindi/engine";
import { shuffle } from "../../lib/hindi/lesson";
import type { Progress } from "../../lib/hindi/progress";
import { bins, deal, GAMES, PICS, suggest, type Game, type Item, type Level } from "../../lib/hindi/quests";
import { english as inEnglish } from "../../lib/english";
import { speak, speakAll } from "../../lib/hindi/speech";
import { art } from "../../lib/hindi/stories";
import { words } from "../../lib/hindi/words";
import { play } from "../../lib/sound";
import Confetti from "../Confetti";
import type { Update } from "./HindiApp";
import { LATER } from "./QuestScenes";
import HowTo, { Help, Name } from "./HowTo";
import Seek from "./Seek";
import { CHOICE, Drag, En, help, HINT, TILE, useTimers, ROW, type Play, Meaning } from "./shared";
import { LANG, ML, tr, TA } from "../../lib/lang";

const BACK: Record<string, string> = {
  kingdom: "linear-gradient(#bfe3ff,#e9d8ff)", desk: "linear-gradient(#7a5236,#b98a5e)", arena: "linear-gradient(#bfeaf5 55%,#a8d98a 55%)",
  factory: "linear-gradient(#d8dee9,#aeb9cc)", mirror: "linear-gradient(90deg,#ffe3b0 50%,#c9d6ff 50%)", cauldron: "linear-gradient(#3b2a66,#6b4ca6)",
  bridge: "linear-gradient(#cdeeff 55%,#2f86c9 55%)", mansion: "linear-gradient(#2b2140,#5a3d5c)", theatre: "linear-gradient(#7d1330,#b3284a)",
};

export default function Quests({ p, update, onBack }: { p: Progress; update: Update; onBack: () => void }) {
  const [open, setOpen] = useState("");
  if (open === "treasure") return <Seek p={p} update={update} onBack={() => setOpen("")} />;
  const list = GAMES;
  const t = words(list[0].title);
  const game = list.find((g) => g.id === open);
  if (game) return <Quest key={game.id} game={game} p={p} update={update} onBack={() => setOpen("")} />;
  const next = suggest(p, list);
  const cards = [{ id: "treasure", title: tr("खज़ाना खोज", "ನಿಧಿ ಹುಡುಕಾಟ", "నిధి వేట", "புதையல் வேட்டை", "നിധിവേട്ട"), en: "Treasure Hunt", icon: "💎", group: "Words" }, ...GAMES];
  return (
    <div className="grid gap-3">
      <button type="button" className="btn justify-self-start" onClick={onBack}>⬅ Back</button>
      <h1 className="text-center text-3xl font-extrabold"><Name en="Adventure games" name={t.heading} /></h1>
      {SHELVES.filter(([group]) => cards.some((c) => c.group === group)).map(([group, hi]) => (
        <section key={group} className="grid gap-2" aria-label={group}>
          <h2 className="text-xl font-extrabold">{group} · <span lang={LANG}>{hi}</span></h2>
          <div className="grid grid-cols-2 gap-2">{cards.filter((c) => c.group === group).map((c) => (
            <button key={c.id} type="button" data-quest={c.id} className={`${TILE} content-start ${next?.id === c.id ? HINT.replace(" animate-pulse", "") : ""}`} onClick={() => { play("tick"); setOpen(c.id); }}>
              <span className="text-5xl" aria-hidden>{c.icon}</span><b className="text-xl"><Name en={c.en} name={c.title} /></b>
              <span className="text-sm">{"⭐".repeat(Math.max(0, ...(p.quests[c.id]?.stars ?? []).map((s) => s ?? 0)))}</span>
              {next?.id === c.id && <span data-next-up={next.why} className="rounded-full bg-marigold px-2 text-sm font-bold text-ink-night">{next.why === "practise" ? "Practise this" : "Try next"}</span>}
            </button>
          ))}</div>
        </section>
      ))}
    </div>
  );
}

const SHELVES: [string, string][] = [["Words", tr("शब्द", "ಪದಗಳು", "పదాలు", "சொற்கள்", "വാക്കുകൾ")], ["Grammar", tr("व्याकरण", "ವ್ಯಾಕರಣ", "వ్యాకరణం", "இலக்கணம்", "വ്യാകരണം")], ["Verbs and describing words", tr("क्रिया और विशेषण", "ಕ್ರಿಯಾಪದ ಮತ್ತು ವಿಶೇಷಣ", "క్రియలు, విశేషణాలు", "வினைச்சொல், பண்புச்சொல்", "ക്രിയ, വിശേഷണം")], ["Sentences", tr("वाक्य", "ವಾಕ್ಯ", "వాక్యాలు", "வாக்கியங்கள்", "വാക്യങ്ങൾ")], ["Letters and matra", tr("अक्षर और मात्रा", "ಅಕ್ಷರ ಮತ್ತು ಕಾಗುಣಿತ", "అక్షరాలు, గుణింతాలు", "எழுத்துகளும் குறிகளும்", "അക്ഷരങ്ങളും ചിഹ്നങ്ങളും")], ["Reading and stories", tr("पढ़ो और कहानी", "ಓದು ಮತ್ತು ಕಥೆ", "చదువు, కథలు", "படிப்பும் கதைகளும்", "വായനയും കഥകളും")], ["Listening", tr("सुनो", "ಕೇಳು", "విను", "கேள்", "കേൾക്കൂ")], ["Speaking", tr("बोलो", "ಹೇಳು", "చెప్పు", "சொல்", "പറയൂ")], ["Creative", tr("खुद बनाओ", "ನೀನೇ ಮಾಡು", "నువ్వే చేయి", "நீயே செய்", "നീ തന്നെ ചെയ്യൂ")]];

function Quest({ game, p, update, onBack }: { game: Game; p: Progress; update: Update; onBack: () => void }) {
  const t = words(game.title);
  const quest = p.quests[game.id] ?? { open: 0, stars: [] };
  const [level, setLevel] = useState(quest.open);
  const [rounds, setRounds] = useState<Item[] | null>(null);
  const [results, setResults] = useState<Result[]>([]);
  // modules only: watch one, try one with help, and afterwards play the missed ones again. None of these are scored.
  const [intro, setIntro] = useState<("demo" | "try")[]>([]);
  const [again, setAgain] = useState<Item[]>([]);
  const start = (l: number) => {
    const dealt = deal(game, l);
    play("go"); setLevel(l); setResults([]); setRounds(dealt); setAgain([]);
    setIntro(game.module && !quest.stars[l] ? ["demo", "try"] : []);
  };

  if (!rounds)
    return (
      <div className="grid justify-items-center gap-4 text-center">
        <button type="button" className="btn justify-self-start" onClick={onBack}>⬅ Games</button>
        <p className="text-7xl" aria-hidden>{game.icon}</p>
        <h1 className="text-3xl font-extrabold"><Name en={game.en} name={game.title} /></h1>
        <p className="text-xl">{game.story}</p>
        <div className="grid w-full grid-cols-2 gap-2" role="group" aria-label="Level">
          {game.levels.map((l, i) => (
            <button key={l.label} type="button" className={`btn min-w-0 flex-col gap-0 whitespace-normal ${level === i ? "border-4 border-rani!" : ""}`} aria-pressed={level === i} disabled={i > quest.open} onClick={() => { play("tick"); setLevel(i); }}>
              <b className="text-lg">{i > quest.open && "🔒 "}{l.en}</b><span lang={t.lang} className="text-sm">{l.label}</span><span aria-label={`${quest.stars[i] ?? 0} stars`}>{"⭐".repeat(quest.stars[i] ?? 0) || "—"}</span>
            </button>
          ))}
        </div>
        <button type="button" data-start className="btn btn-go btn-big w-full text-3xl" onClick={() => start(level)}>{t.go} · Go</button>
        <HowTo id={`scene-${game.levels[level].scene ?? game.scene}`} />
      </div>
    );

  if (results.length === rounds.length && !again.length) {
    const misses = results.reduce((n, r) => n + r.misses, 0);
    return (
      <div className="grid justify-items-center gap-4 pt-6 text-center">
        <Confetti />
        <h1 lang={t.lang} className="text-4xl font-extrabold">{t.bravo}<span lang="en" className="block text-xl">Well done!</span></h1>
        <p className="text-5xl" role="img" aria-label={`${starsFor(misses)} stars`}>{"⭐".repeat(starsFor(misses))}</p>
        <p data-score className="text-xl">{game.free ? `${results.length} of ${results.length} done.` : `${firstTry(results)} of ${results.length} right first time.`}</p>
        {quest.open <= level && level < game.levels.length - 1 && <p>Play again with fewer misses to open the next level.</p>}
        {quest.open > level && <button type="button" data-next className="btn btn-go btn-big w-full" onClick={() => start(level + 1)}>Next level: {game.levels[level + 1].en} · <span lang={t.lang}>{game.levels[level + 1].label}</span></button>}
        <button type="button" data-again className="btn btn-big w-full" onClick={() => start(level)}>🔁 Play again</button>
        <button type="button" className="btn w-full" onClick={() => setRounds(null)}>Levels</button>
      </div>
    );
  }

  const at = results.length;
  const step = intro[0] ?? (at === rounds.length ? "again" : "play");
  const spare = game.levels[level].items.filter((i) => !rounds.includes(i));
  const item = step === "demo" || step === "try" ? (spare[step === "demo" ? 0 : 1] ?? rounds[0]) : step === "again" ? again[0] : rounds[at];
  const finished = (r: Result) => {
    if (step === "demo" || step === "try") return setIntro(intro.slice(1));
    if (step === "again") return setAgain(again.slice(1));
    const all = [...results, r];
    setResults(all);
    if (all.length === rounds.length) {
      play("win");
      if (game.module) setAgain(rounds.filter((_, i) => all[i].misses));
      update((x) => record(x, game.id, level, game.levels.length, game.free ? "" : game.levels[level].skill, all));
    }
  };
  return (
    <MotionConfig reducedMotion="user">
      <div className="grid gap-3">
        <div className="flex items-center gap-2">
          <button type="button" className="btn btn-icon" aria-label="Stop the game" onClick={() => setRounds(null)}>✕</button>
          <p data-step={step} className="flex-1 text-center font-extrabold">{step === "demo" ? "👀 Watch" : step === "try" ? "👉 Your turn" : step === "again" ? "🔁 Once more" : `${at + 1} / ${rounds.length}`}</p>
          <p className="card p-2 text-xl font-extrabold" aria-label={`${at} done`}>{game.icon} {at}</p>
        </div>
        <Round key={`${step}${at}-${intro.length}-${again.length}`} game={game} level={game.levels[level]} item={item} step={step} english={p.english} mic={p.mic} done={finished} />
      </div>
    </MotionConfig>
  );
}

/** Tap the naming words in a sentence: one of them, or all of them. */
function Find({ item, level, won, hint, demo, miss, step, win }: Play) {
  const [found, setFound] = useState<string[]>([]);
  const later = useTimers();
  const tap = (w: string) => {
    if (won || found.includes(w)) return;
    if (!item.a.includes(w)) return miss((level.wrong ?? "{w} किसी का नाम नहीं है।").replace("{w}", w));
    speak(w);
    const next = [...found, w];
    setFound(next);
    if (next.length === item.a.length) win(item.why, 2600);
    else step();
  };
  useEffect(() => { if (demo) item.a.forEach((_, i) => later(() => tapDemo(i), 2500 + i * 1200)); }, []);
  const tapDemo = (i: number) => {
    setFound(item.a.slice(0, i + 1));
    if (i + 1 === item.a.length) win(item.why, 2600);
  };
  const next = item.a.find((w) => !found.includes(w));
  return (
    <>
      <p aria-hidden className="justify-self-center text-5xl">{won ? "🎉" : item.pic}</p>
      <div className="card flex flex-wrap items-center justify-center gap-2 p-3" role="group" aria-label="Sentence">
        {item.p.replace(/[।?!,]/g, "").split(" ").map((w) => <button key={w} type="button" data-choice={w} aria-pressed={found.includes(w)} onClick={() => tap(w)} className={`${CHOICE} text-3xl ${found.includes(w) ? "border-4 border-good!" : ""} ${help(hint, !won && w === next)}`}><span lang={LANG}>{w}</span></button>)}
        <b aria-hidden className="text-3xl">{item.p.slice(-1)}</b>
      </div>
      <p className="justify-self-center rounded-full bg-card px-3 font-bold">{found.length} / {item.a.length}</p>
    </>
  );
}

// these scenes act out their own demonstration
const SHOWS_ITSELF = ["kingdom", "find"];
const SCENE: Record<string, (props: Play) => React.ReactNode> = { find: Find, kingdom: Gates, desk: Desk, arena: Arena, factory: Factory, mirror: Mirror, cauldron: Cauldron, bridge: Bridge, mansion: Mansion, theatre: Theatre, order: Order, ...LATER };
function Round({ game, level, item, step, english, mic, done }: { game: Game; level: Level; item: Item; step: string; english: boolean; mic: boolean; done: (r: Result) => void }) {
  const [misses, setMisses] = useState(0);
  const [won, setWon] = useState(false);
  const [note, setNote] = useState("");
  const [began] = useState(() => Date.now());
  const later = useTimers();
  const scene = level.scene ?? game.scene;
  // a sentence to search is read out after the question: most players cannot read it yet
  const heard = scene === "find" ? [item.clue, item.p] : [item.clue];
  useEffect(() => { later(() => speakAll(heard), 350); }, []);
  const Scene = SCENE[scene];
  const demo = step === "demo";
  const t = words(item.clue);
  useEffect(() => { if (demo && !SHOWS_ITSELF.includes(scene)) later(() => { setWon(true); if (item.why) speak(item.why); later(() => done({ misses: 0, seconds: 0 }), 2500); }, 3500); }, []);
  const props: Play = {
    item, level, won, mic, demo, gates: game.gates, hint: demo || step === "try" ? Math.max(2, hintFor(misses)) : hintFor(misses),
    miss: (correction) => { play("tick"); setMisses((n) => n + 1); setNote(correction); speakAll([correction, ...heard], true); },
    step: () => { play("tick"); setNote(""); },
    win: (say, wait = 1500) => {
      setWon(true); setNote(""); play("right");
      if (say) later(() => speak(say), 300);
      later(() => done({ misses, seconds: Math.round((Date.now() - began) / 1000) }), wait);
    },
  };
  return (
    <div className="grid gap-3">
      <button type="button" data-clue={item.clue} className="card grid cursor-pointer p-3 text-center" onClick={() => speakAll(heard, misses > 0)}>
        <span lang={t.lang} className="text-2xl font-extrabold"><span aria-hidden>🔊 </span>{item.hide ? t.listen : item.clue}</span>
        {english && <span className="text-sm text-muted">{level.en}</span>}
      </button>
      {english && <Meaning of={item.hide ? t.listen : item.clue} />}
      <Help id={`scene-${scene}`} />
      <p role="status" lang={t.lang} className="min-h-8 text-center text-lg font-bold text-rani">{note || (won ? t.bravo : "")}{english && <En of={note || (won ? t.bravo : "")} />}</p>
      <div data-scene={scene} data-item={item.p} inert={demo} className="relative grid min-h-[22rem] content-between gap-4 overflow-hidden rounded-3xl border-4 border-line p-3" style={{ background: game.back || BACK[game.scene] }}>
        {game.deco && <p aria-hidden className="pointer-events-none text-center text-2xl tracking-[0.5em]">{game.deco}</p>}
        <Scene {...props} />
      </div>
    </div>
  );
}

const Card = ({ children }: { children: React.ReactNode }) => <div className="card grid justify-items-center p-3 text-center">{children}</div>;

/** Send the thing to where it belongs: drag it there, or tap the place. */
function useSort({ item, won, miss, win, demo }: Play) {
  const [to, setTo] = useState("");
  const later = useTimers();
  useEffect(() => { if (demo) later(() => put(item.a[0]), 2500); }, []);
  const put = (where?: string) => {
    if (won || !where) return;
    if (where !== item.a[0]) return miss(item.why);
    setTo(where);
    win(item.why, 2200);
  };
  return { to, put };
}

function Gates(props: Play) {
  const { item, level, won, hint, gates } = props;
  const { to, put } = useSort(props);
  return (
    <>
      <div className="grid grid-cols-2 gap-2">{bins(level).map((b) => (
        <button key={b} type="button" data-drop={b} data-choice={b} onClick={() => put(b)} className={`cursor-pointer rounded-t-[3rem] border-4 border-line bg-[#8d7b6a] px-2 pt-4 pb-2 text-white ${help(hint, b === item.a[0])}`}>
          <motion.span aria-hidden className="block min-h-12 text-4xl" animate={to === b ? { rotateY: [90, 0] } : {}}>{to === b ? item.pic : (gates?.[b] ?? "🚪")}</motion.span>
          <b lang={words(b).lang} className="text-xl">{b}</b>
        </button>
      ))}</div>
      {!won && <motion.div initial={{ x: -120 }} animate={{ x: 0 }} className="justify-self-center"><Drag className="card grid cursor-grab justify-items-center p-3" label={item.p} onUse={put}><span aria-hidden className="text-5xl">{item.pic}</span><b lang={words(item.p).lang} className="text-2xl">{item.p}</b></Drag></motion.div>}
    </>
  );
}

function Desk(props: Play) {
  const { item, level, won, hint } = props;
  const { to, put } = useSort(props);
  return (
    <>
      <div className="grid justify-items-center">
        <span aria-hidden className="text-4xl">🔍</span>
        <Drag className="card grid min-w-40 cursor-grab justify-items-center p-3" label={item.p} onUse={put}><span aria-hidden className="text-5xl">{item.pic}</span><b lang={words(item.p + item.a[0]).lang} className="text-2xl">{won ? item.why : item.p}</b></Drag>
      </div>
      <div className="grid grid-cols-2 gap-3">{bins(level).map((b) => (
        <button key={b} type="button" data-drop={b} data-choice={b} onClick={() => put(b)} className={`relative min-h-32 cursor-pointer rounded-xl border-4 border-[#8a5a1e] bg-[#f3d69a] p-2 text-[#3a2405] ${help(hint, b === item.a[0])}`}>
          <b lang={words(item.p + item.a[0]).lang} className={TA || ML ? "text-lg" : "text-2xl"}>{b}</b>
          {to === b && <motion.span aria-hidden initial={{ scale: 3, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="absolute inset-0 grid place-items-center text-5xl">✅</motion.span>}
        </button>
      ))}</div>
    </>
  );
}

const MOVE: Record<string, TargetAndTransition> = {
  "कूदो": { y: [0, -70, 0, -40, 0] }, "बैठो": { y: 30, scaleY: 0.7 }, "सोओ": { rotate: 90, y: 30 }, "नाचो": { rotate: [0, -20, 20, -20, 20, 0] }, "दौड़ो": { x: [0, 120, -120, 0] },
  "ಜಿಗಿ": { y: [0, -70, 0, -40, 0] }, "ಕೂರು": { y: 30, scaleY: 0.7 }, "ಮಲಗು": { rotate: 90, y: 30 }, "ಕುಣಿ": { rotate: [0, -20, 20, -20, 20, 0] }, "ಓಡು": { x: [0, 120, -120, 0] },
  "ನಗು": { scale: [1, 1.2, 1, 1.2, 1] }, "ಅಳು": { x: [0, -8, 8, -8, 8, 0] }, "ಹಾಡು": { rotate: [0, -8, 8, 0] }, "ಚಪ್ಪಾಳೆ ತಟ್ಟು": { scale: [1, 0.9, 1, 0.9, 1] },
  "దూకు": { y: [0, -70, 0, -40, 0] }, "కూర్చో": { y: 30, scaleY: 0.7 }, "పడుకో": { rotate: 90, y: 30 }, "ఆడు": { rotate: [0, -20, 20, -20, 20, 0] }, "పరుగెత్తు": { x: [0, 120, -120, 0] },
  "నవ్వు": { scale: [1, 1.2, 1, 1.2, 1] }, "ఏడువు": { x: [0, -8, 8, -8, 8, 0] }, "పాడు": { rotate: [0, -8, 8, 0] }, "చప్పట్లు కొట్టు": { scale: [1, 0.9, 1, 0.9, 1] },
  "குதி": { y: [0, -70, 0, -40, 0] }, "உட்கார்": { y: 30, scaleY: 0.7 }, "படு": { rotate: 90, y: 30 }, "நடனமாடு": { rotate: [0, -20, 20, -20, 20, 0] }, "ஓடு": { x: [0, 120, -120, 0] },
  "சிரி": { scale: [1, 1.2, 1, 1.2, 1] }, "அழு": { x: [0, -8, 8, -8, 8, 0] }, "பாடு": { rotate: [0, -8, 8, 0] }, "கைதட்டு": { scale: [1, 0.9, 1, 0.9, 1] },
  "ചാടൂ": { y: [0, -70, 0, -40, 0] }, "ഇരിക്കൂ": { y: 30, scaleY: 0.7 }, "കിടക്കൂ": { rotate: 90, y: 30 }, "നൃത്തംചെയ്യൂ": { rotate: [0, -20, 20, -20, 20, 0] }, "ഓടൂ": { x: [0, 120, -120, 0] },
  "ചിരിക്കൂ": { scale: [1, 1.2, 1, 1.2, 1] }, "കരയൂ": { x: [0, -8, 8, -8, 8, 0] }, "പാടൂ": { rotate: [0, -8, 8, 0] }, "കൈയടിക്കൂ": { scale: [1, 0.9, 1, 0.9, 1] },
  "हँसो": { scale: [1, 1.2, 1, 1.2, 1] }, "रोओ": { x: [0, -8, 8, -8, 8, 0] }, "गाओ": { rotate: [0, -8, 8, 0] }, "ताली बजाओ": { scale: [1, 0.9, 1, 0.9, 1] },
};
function Arena({ item, won, hint, miss, step, win }: Play) {
  const [cards] = useState(() => shuffle([...item.a, ...shuffle(item.pool!.filter((c) => !item.a.includes(c))).slice(0, item.n! - item.a.length)]));
  const [count, setCount] = useState(0);
  const doing = count ? item.a[count - 1] : "";
  const tap = (c: string) => {
    if (won) return;
    if (c !== item.a[count]) return miss(words(c).itIs(c));
    speak(c);
    setCount(count + 1);
    if (count + 1 === item.a.length) win(undefined, 2400);
    else step();
  };
  return (
    <>
      <div className="grid h-40 content-end justify-items-center" role="img" aria-label={doing ? `Chiku: ${doing}` : "Chiku is waiting"}>
        <span aria-hidden className="min-h-10 text-4xl">{doing ? PICS[doing] : ""}</span>
        <motion.img key={count} src={art("natkhat")} alt="" className="h-24" animate={MOVE[doing] ?? (doing ? { scale: [1, 1.15, 1] } : {})} transition={{ duration: 1.1 }} />
      </div>
      <div className={TA || ML ? ROW : "grid grid-cols-2 gap-2"}>{cards.map((c) => <button key={c} type="button" data-choice={c} onClick={() => tap(c)} className={`${CHOICE} ${help(hint, !won && c === item.a[count])}`}><span aria-hidden>{PICS[c]} </span>{c}</button>)}</div>
    </>
  );
}

function Factory({ item, won, hint, miss, win }: Play) {
  const [wheel] = useState(() => shuffle([item.a[0], ...item.x]));
  const [at, setAt] = useState(0);
  const pull = () => {
    if (won) return;
    if (wheel[at] !== item.a[0]) return miss(item.why);
    win(item.why, 2400);
  };
  return (
    <>
      <div className="grid justify-items-center gap-1 rounded-xl border-b-8 border-[#3b4252] pb-2">
        <div className="flex min-h-20 items-end gap-1 text-6xl" aria-hidden>{(won ? [0, 1, 2] : [0]).map((i) => <motion.span key={i} initial={won ? { x: -60, opacity: 0 } : false} animate={{ x: 0, opacity: 1 }} transition={{ delay: i * 0.2 }}>{item.pic}</motion.span>)}</div>
        <b lang={words(item.p + item.a[0]).lang} className="card p-2 text-2xl">{won ? item.a[0] : item.p}</b>
      </div>
      <div className="grid gap-2">
        <button type="button" data-wheel={wheel[at]} aria-label={`Wheel shows ${wheel[at]}. Turn it.`} onClick={() => { play("tick"); speak(wheel[at]); setAt((at + 1) % wheel.length); }} className={`${CHOICE} justify-self-center ${help(hint, wheel[at] === item.a[0])}`}>⚙️ <b lang={words(item.p + item.a[0]).lang}>{wheel[at]}</b></button>
        <button type="button" data-lever className="btn btn-go btn-big" onClick={pull}>{words(item.p).pull} <span lang="en" data-en className="text-sm">· Pull</span></button>
      </div>
    </>
  );
}

function Mirror({ item, level, won, hint, miss, win }: Play) {
  const [cards] = useState(() => shuffle([item.a[0], ...shuffle(item.x).slice(0, item.n! - 1)]));
  const tap = (c: string) => {
    if (won) return;
    if (c !== item.a[0]) return miss(item.why);
    win(item.why, 2400);
  };
  return (
    <>
      <div className="grid grid-cols-2 gap-3">
        <Card><span aria-hidden className="text-6xl">{item.pic}</span><b lang={words(item.p + item.a[0]).lang} className="text-2xl">{item.p}</b></Card>
        <motion.div key={String(won)} initial={won ? { rotateY: 90 } : false} animate={{ rotateY: 0 }}><Card><span aria-hidden className="text-6xl">{won ? item.after : "🪞"}</span><b lang={words(item.p + item.a[0]).lang} className="text-2xl">{won ? item.a[0] : "?"}</b></Card></motion.div>
      </div>
      <div className="flex flex-wrap justify-center gap-2" data-level={level.skill}>{cards.map((c) => <button key={c} type="button" data-choice={c} onClick={() => tap(c)} className={`${CHOICE} ${help(hint, c === item.a[0])}`}>{c}</button>)}</div>
    </>
  );
}

function Cauldron({ item, won, hint, miss, win }: Play) {
  const [sign, setSign] = useState("");
  const at = Number(item.a[0][0]), right = item.a[0].slice(1);
  const put = (s: string, i: number) => {
    if (won || !s) return;
    const made = (n: number, m: string) => item.letters!.map((l, k) => (k === n ? l + m : l)).join("");
    if (i !== at || s !== right) return miss(words(item.p).became(made(i, s), item.p));
    win(item.p, 2200);
  };
  return (
    <>
      <motion.div key={String(won)} initial={won ? { scale: 0.3 } : false} animate={{ scale: 1 }} className="grid justify-items-center gap-2">
        <span aria-hidden className="text-7xl">{won ? item.pic : "🫧"}</span>
        <div className="flex gap-2">{won ? <b lang={words(item.p + item.a[0]).lang} className="card px-6 py-2 text-5xl">{item.p}</b> : item.letters!.map((l, i) => (
          <button key={i} type="button" data-letter={i} data-drop={i} aria-label={`Letter ${l}`} onClick={() => sign ? put(sign, i) : speak(l)} className={`${TILE} min-w-20 text-5xl ${help(hint, i === at)}`}><span lang={words(item.p + item.a[0]).lang}>{l}</span></button>
        ))}</div>
      </motion.div>
      <div className="grid justify-items-center gap-2">
        <div className="flex gap-2">{item.signs!.map((s) => <Drag key={s} label={`Sign ${s}`} className={`${CHOICE} min-w-20 text-4xl ${sign === s ? "border-4 border-rani!" : ""} ${help(hint, s === right)}`} onUse={(on) => { if (on === undefined) { play("tick"); setSign(s); } else put(s, Number(on)); }}><span data-sign={s} lang={words(item.p + item.a[0]).lang}>◌{s}</span></Drag>)}</div>
        <p className="rounded-full bg-card px-3 text-sm">Drag a sign to a letter, or tap the sign then the letter.</p>
      </div>
    </>
  );
}

/** Word planks or scene cards, laid in order. */
function useOrder({ item, won, miss, step, win }: Play, correction: (tapped: string) => string, wait: number) {
  const [cards] = useState(() => { let c = shuffle(item.a.map((_, i) => i)); while (c.length > 1 && c.every((v, i) => v === i)) c = shuffle(c); return c; });
  const [used, setUsed] = useState<number[]>([]);
  const orders = [item.a, ...(item.alt ?? [])];
  const laid = used.map((i) => item.a[i]);
  const fits = orders.filter((o) => laid.every((w, k) => o[k] === w));
  const wanted = (fits[0] ?? item.a)[laid.length];
  const tap = (i: number) => {
    if (won || used.includes(i)) return;
    if (!fits.some((o) => o[laid.length] === item.a[i])) return miss(correction(item.a[i]));
    speak(item.a[i]);
    const next = [...used, i];
    setUsed(next);
    if (next.length === item.a.length) win(next.map((k) => item.a[k]).join(item.p.includes(" ") ? " " : ""), wait);
    else step();
  };
  return { cards, used, wanted, tap };
}

function Bridge(props: Play) {
  const { item, won, hint } = props;
  const { cards, used, wanted, tap } = useOrder(props, (w) => (w === item.a[item.a.length - 1] ? words(w).atEnd(w) : words(w).notYet(w)), 2800);
  return (
    <>
      <div className="grid gap-2">
        <div className="flex justify-between text-4xl" aria-hidden><span>{item.pic}</span><span>🌳🏡</span></div>
        <motion.span aria-hidden className="block w-fit text-5xl" animate={won ? { x: 260 } : { x: 0 }} transition={{ duration: 1.8 }}>🦁</motion.span>
        <p lang={words(item.p + item.a[0]).lang} className="flex min-h-12 flex-wrap items-center gap-1 border-b-4 border-[#5b3a1a]" role="group" aria-label="Your sentence">{used.map((i) => <motion.b key={i} initial={{ y: -20 }} animate={{ y: 0 }} className="rounded-md border-2 border-[#4a2a10] bg-[#c48a4f] px-2 py-1 text-xl text-[#241303]">{item.a[i]}</motion.b>)}</p>
      </div>
      <div className="flex flex-wrap justify-center gap-2">{cards.map((i) => <Drag key={i} label={item.a[i]} className={`${CHOICE} ${used.includes(i) ? "invisible" : ""} ${help(hint, item.a[i] === wanted)}`} onUse={() => tap(i)}><span data-choice={item.a[i]} lang={words(item.p + item.a[0]).lang}>{item.a[i]}</span></Drag>)}</div>
    </>
  );
}

function Theatre(props: Play) {
  const { item, won, hint } = props;
  const { cards, used, wanted, tap } = useOrder(props, () => words(props.item.a[0]).before, item.a.length * 1300 + 1200);
  const [show, setShow] = useState(-1);
  const later = useTimers();
  useEffect(() => { if (won) item.a.forEach((_, i) => later(() => setShow(i), i * 1300)); }, [won]);
  return (
    <>
      <div className="grid min-h-28 content-center justify-items-center rounded-2xl border-4 border-marigold bg-[#1d0d14] p-2 text-center text-white" role="group" aria-label="Stage">
        {show >= 0 ? <motion.div key={show} initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }}><span aria-hidden className="text-5xl">{item.pics![show]}</span><p lang={words(item.p + item.a[0]).lang} className="text-xl font-bold">{item.a[show]}</p></motion.div>
          : <ol lang={words(item.p + item.a[0]).lang} className="grid gap-1">{used.length ? used.map((i, n) => <li key={i}>{n + 1}. {item.a[i]}</li>) : <li aria-hidden className="text-5xl">🎭</li>}</ol>}
      </div>
      <div className="grid gap-2">{cards.map((i) => !used.includes(i) && <button key={i} type="button" data-choice={item.a[i]} onClick={() => tap(i)} className={`card flex min-h-14 cursor-pointer items-center gap-2 p-2 text-left ${help(hint, item.a[i] === wanted)}`}>{item.pics![i] && <span aria-hidden className="text-3xl">{item.pics![i]}</span>}<span lang={words(item.p + item.a[0]).lang} className="text-xl font-bold">{item.a[i]}</span></button>)}</div>
    </>
  );
}

function Order(props: Play) {
  const { item, won, hint } = props;
  const sentence = item.p.includes(" ");
  const { cards, used, wanted, tap } = useOrder(props, (w) => words(w).notYet(w), 2400);
  return (
    <>
      <motion.p aria-hidden className="justify-self-center text-6xl" animate={won ? { x: [0, 0, 400] } : { x: 0 }} transition={{ duration: 2.2 }}>{item.hide && !won ? "🎧" : item.pic}</motion.p>
      <p lang={words(item.p + item.a[0]).lang} role="group" aria-label={sentence ? "Your sentence" : "Your word"} className={`card flex min-h-16 flex-wrap items-center justify-center p-2 text-3xl font-extrabold ${sentence ? "gap-2" : ""}`}>{won ? item.p : used.map((i) => <motion.span key={i} initial={{ y: -24 }} animate={{ y: 0 }}>{item.a[i]}</motion.span>)}</p>
      <div className="flex flex-wrap justify-center gap-2">{cards.map((i) => <Drag key={i} label={item.a[i]} className={`${CHOICE} ${used.includes(i) ? "invisible" : ""} ${help(hint, item.a[i] === wanted)}`} onUse={() => tap(i)}><span data-choice={item.a[i]} lang={words(item.p + item.a[0]).lang}>{item.a[i]}</span></Drag>)}</div>
    </>
  );
}

const SUSPECT: Record<string, string> = { "बिल्ली": "🐱", "बंदर": "🐒", "तोता": "🦜", "ಬೆಕ್ಕು": "🐱", "ಕೋತಿ": "🐒", "ಗಿಳಿ": "🦜", "పిల్లి": "🐱", "కోతి": "🐒", "చిలుక": "🦜", "பூனை": "🐱", "குரங்கு": "🐒", "கிளி": "🦜", "പൂച്ച": "🐱", "കുരങ്ങൻ": "🐒", "തത്ത": "🦜" };
function Mansion({ item, won, hint, miss, win }: Play) {
  const t = words(item.a[0]);
  const tap = (where: string) => {
    if (won) return;
    if (where !== item.a[0]) {
      if (item.clues) return miss(item.why);
      const [thing, side] = where.split(":");
      return miss(t.where(thing, side));
    }
    win(item.clues ? t.took(where) : undefined, 2000);
  };
  if (item.clues)
    return (
      <>
        <ul lang={words(item.p + item.a[0]).lang} className="card grid gap-1 p-3 text-lg font-bold" aria-label="Clues">{item.clues.map((c) => <li key={c}><button type="button" className="min-h-11 w-full cursor-pointer text-left" onClick={() => speak(c)}>🔎 {c}</button></li>)}</ul>
        <Meaning en={item.clues.map((c) => inEnglish(c) ?? "").join(" ").trim()} />
        <div className="grid grid-cols-3 gap-2">{[item.a[0], ...item.x].filter((v, i, all) => all.indexOf(v) === i).sort().map((s) => <button key={s} type="button" data-choice={s} onClick={() => tap(s)} className={`${TILE} ${help(hint, s === item.a[0])}`}><span aria-hidden className="text-5xl">{won && s === item.a[0] ? "🕶️" : SUSPECT[s]}</span><b lang={words(item.p + item.a[0]).lang} className="text-xl">{s}</b></button>)}</div>
      </>
    );
  return (
    <>
      <p className="justify-self-center text-4xl" aria-hidden>{won ? "🔑✨" : "🕯️"}</p>
      <div className="grid grid-cols-2 gap-2">{t.room.map(([thing, pic, sides]) => (
        <div key={thing} className="grid justify-items-center gap-1 rounded-2xl bg-[#efe0c4] p-2 text-[#2b1a05]">
          {sides.map((side, n) => {
            const key = `${thing}:${side}`, found = won && key === item.a[0];
            return (
              <div key={side} className={`grid w-full justify-items-center ${n === 0 ? "order-1" : "order-3"}`}>
                <button type="button" data-choice={key} aria-label={`${thing} ${side}`} onClick={() => tap(key)} className={`min-h-14 w-full cursor-pointer rounded-xl border-4 border-dashed border-[#7a5236] text-2xl ${help(hint, key === item.a[0])}`}>{found ? "🔑" : "❔"}<span lang={words(item.p + item.a[0]).lang} className="text-sm"> {side}</span></button>
              </div>
            );
          })}
          <div className="order-2 text-center leading-none">{pic ? <span aria-hidden className="text-4xl">{pic}</span> : <svg viewBox="0 0 64 40" width="56" height="36" aria-hidden><path d="M4 8h56v7H4zM9 15h6v23H9zm40 0h6v23h-6z" fill="#8a5a2b" /></svg>}<b lang={words(item.p + item.a[0]).lang} className="block">{thing}</b></div>
        </div>
      ))}</div>
    </>
  );
}
