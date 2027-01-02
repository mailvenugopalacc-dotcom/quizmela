"use client";
// The ways of playing used by the later quest games. Each game gives them its own story, sky and props.
import { motion, type TargetAndTransition } from "framer-motion";
import { useEffect, useState } from "react";
import { shuffle } from "../../lib/hindi/lesson";
import { PICS } from "../../lib/hindi/quests";
import { canListen, listenFor, speak } from "../../lib/hindi/speech";
import { words } from "../../lib/hindi/words";
import { ML, TA } from "../../lib/lang";
import { play } from "../../lib/sound";
import { CHOICE, help, ROW, TILE, useTimers, type Play, Meaning } from "./shared";

const pic = (w: string) => PICS[w] ?? "";
const mixed = (first: string[], rest: string[]) => () => shuffle([...first, ...rest]);
const big = (e: string, size = "text-7xl") => <span aria-hidden className={size}>{e}</span>;

/** Things scattered about: find the one asked for. */
function Spot({ item, won, hint, miss, win }: Play) {
  const [things] = useState(mixed(item.a, item.x));
  return (
    <div className="grid grid-cols-3 content-center gap-3 pb-6">
      {things.map((w, i) => (
        <motion.button key={w} type="button" data-choice={w} aria-label={`Thing ${i + 1}`} animate={won && w === item.a[0] ? { scale: [1, 1.5, 1.2] } : { y: [0, -6, 0] }} transition={won ? { duration: 0.6 } : { repeat: Infinity, duration: 2 + i * 0.3 }}
          onClick={() => !won && (w === item.a[0] ? win(item.why) : miss(words(w).itIs(w)))}
          className={`grid aspect-square cursor-pointer place-items-center rounded-full bg-card/80 text-5xl shadow-lift ${i % 2 ? "translate-y-5" : ""} ${help(hint, w === item.a[0])}`}>{pic(w)}</motion.button>
      ))}
    </div>
  );
}

/** Look, then the magician takes one away. */
function Missing({ item, won, hint, miss, win }: Play) {
  const [all] = useState(() => item.p.split(" / ")[0].split(" "));
  const [left] = useState(() => shuffle(all.filter((w) => w !== item.a[0])));
  const [choices] = useState(() => shuffle(all));
  const [gone, setGone] = useState(false);
  return (
    <>
      <ul className="flex flex-wrap justify-center gap-2" aria-label={gone ? "Things still here" : "Look well"}>
        {(won ? all : gone ? left : all).map((w) => <motion.li key={w} initial={{ scale: 0 }} animate={{ scale: 1 }} className="card grid justify-items-center p-2">{big(pic(w), "text-4xl")}<b lang={words(w).lang}>{w}</b></motion.li>)}
      </ul>
      {!gone ? <button type="button" data-hide className="btn btn-go btn-big justify-self-center" onClick={() => { play("go"); setGone(true); speak(item.clue); }}>{words(item.clue).hide} <span lang="en" data-en className="text-sm">· Hide</span></button>
        : <div className={ROW}>{choices.map((c) => <button key={c} type="button" data-choice={c} className={`${CHOICE} ${help(hint, c === item.a[0])}`} onClick={() => !won && (c === item.a[0] ? win(item.why, 2000) : miss(words(c).stillHere(c)))}>{c}</button>)}</div>}
    </>
  );
}

/** A question, a picture and a few answers. */
function Pick({ item, won, hint, miss, win }: Play) {
  const [choices] = useState(mixed(item.a, item.x));
  return (
    <>
      {item.show && item.show !== item.clue && <p lang={words(item.p + item.a[0]).lang} className="card p-3 text-center text-lg font-bold">{item.show}<Meaning of={item.show} /></p>}
      <motion.p key={String(won)} initial={won ? { rotate: -20, scale: 0.6 } : false} animate={{ rotate: 0, scale: 1 }} className="min-h-20 justify-self-center">{big(item.hide && !won ? "🎧" : item.pic || (won ? "✨" : "❓"))}</motion.p>
      <div className={item.emoji ? ROW : "grid gap-2"}>{choices.map((c) => (
        <button key={c} type="button" data-choice={c} onClick={() => !won && (c === item.a[0] ? win(item.why, 2200) : miss(item.why && !item.emoji ? item.why : words(c).itIs(c)))}
          className={`${CHOICE} ${item.emoji ? "flex-col gap-0" : "text-xl"} ${help(hint, c === item.a[0])} ${won && c === item.a[0] ? "border-good! bg-good/15!" : ""}`}>
          {item.emoji && big(pic(c), "text-4xl")}<span lang={words(c).lang}>{c}</span></button>
      ))}</div>
    </>
  );
}

/** Bells hide words; match each bell to its picture. */
function Pair({ item, won, hint, miss, step, win }: Play) {
  const [bells] = useState(() => shuffle(item.a));
  const [pictures] = useState(() => shuffle(item.a));
  const [picked, setPicked] = useState("");
  const [done, setDone] = useState<string[]>([]);
  const match = (w: string) => {
    if (won || done.includes(w)) return;
    if (!picked) return speak(words(item.clue).ringFirst);
    if (w !== picked) return miss(item.why);
    const next = [...done, w];
    setDone(next); setPicked("");
    if (next.length === item.a.length) win(w, 1800);
    else { speak(w); step(); }
  };
  return (
    <>
      <div className="grid grid-cols-3 gap-2">{bells.map((w, i) => <motion.button key={w} type="button" data-bell={w} aria-label={`Bell ${i + 1}`} disabled={done.includes(w)} animate={picked === w ? { rotate: [0, -15, 15, -10, 0] } : {}} onClick={() => { setPicked(w); speak(w); }} className={`${TILE} text-5xl disabled:opacity-30 ${picked === w ? "border-rani!" : ""}`}>🔔</motion.button>)}</div>
      <div className="grid grid-cols-3 gap-2">{pictures.map((w) => <button key={w} type="button" data-choice={w} aria-label={`Picture ${w}`} onClick={() => match(w)} className={`${TILE} ${done.includes(w) ? "border-good! bg-good/15!" : ""} ${help(hint, w === picked)}`}>{big(pic(w), "text-5xl")}<b lang={words(w).lang} className="min-h-7 text-lg">{done.includes(w) ? w : ""}</b></button>)}</div>
    </>
  );
}

/** Things float by: put only the right kind in the basket. */
function Catch({ item, won, hint, miss, step, win }: Play) {
  const [things] = useState(mixed(item.a, item.x));
  const [got, setGot] = useState<string[]>([]);
  const tap = (w: string) => {
    if (won || got.includes(w)) return;
    if (!item.a.includes(w)) return miss(`${words(w).notThis(w)} ${item.clue}`);
    const next = [...got, w];
    setGot(next); speak(w);
    if (next.length === item.a.length) win(undefined, 1800);
    else step();
  };
  return (
    <>
      <div className={ROW}>{things.map((w, i) => <motion.button key={w} type="button" data-choice={w} onClick={() => tap(w)} animate={{ x: [0, i % 2 ? 7 : -7, 0] }} transition={{ repeat: Infinity, duration: 2.4 + i * 0.2 }} className={`${CHOICE} flex-col gap-0 ${got.includes(w) ? "invisible" : ""} ${help(hint, item.a.includes(w))}`}>{big(pic(w), "text-4xl")}<span lang={words(w).lang}>{w}</span></motion.button>)}</div>
      <p className="card grid justify-items-center p-2" role="group" aria-label={`Basket: ${got.length} of ${item.a.length}`}><span aria-hidden className="min-h-10 text-3xl">🧺 {got.map(pic).join("")}</span></p>
    </>
  );
}

const CHANGE: Record<string, TargetAndTransition> = {
  "बड़ा करो": { scale: 1.6 }, "छोटा करो": { scale: 0.5 }, "लाल करो": { backgroundColor: "#e5383b" }, "नीला करो": { backgroundColor: "#3a78e0" }, "हरा करो": { backgroundColor: "#3fae58" }, "पीला करो": { backgroundColor: "#ffd23f" },
  "लंबा करो": { height: 170, width: 80 }, "चौड़ा करो": { width: 220, height: 80 }, "गोल करो": { borderRadius: 100 }, "तिरछा करो": { rotate: 30 }, "गायब करो": { opacity: 0 }, "वापस लाओ": { opacity: 1 },
  "ದೊಡ್ಡದು ಮಾಡು": { scale: 1.6 }, "ಚಿಕ್ಕದು ಮಾಡು": { scale: 0.5 }, "ಕೆಂಪು ಮಾಡು": { backgroundColor: "#e5383b" }, "ನೀಲಿ ಮಾಡು": { backgroundColor: "#3a78e0" }, "ಹಸಿರು ಮಾಡು": { backgroundColor: "#3fae58" }, "ಹಳದಿ ಮಾಡು": { backgroundColor: "#ffd23f" },
  "ಉದ್ದ ಮಾಡು": { height: 170, width: 80 }, "ಅಗಲ ಮಾಡು": { width: 220, height: 80 }, "ದುಂಡಗೆ ಮಾಡು": { borderRadius: 100 }, "ಓರೆ ಮಾಡು": { rotate: 30 }, "ಮಾಯ ಮಾಡು": { opacity: 0 }, "ಮತ್ತೆ ತೋರಿಸು": { opacity: 1 },
  "పెద్దది చేయి": { scale: 1.6 }, "చిన్నది చేయి": { scale: 0.5 }, "ఎర్రగా చేయి": { backgroundColor: "#e5383b" }, "నీలంగా చేయి": { backgroundColor: "#3a78e0" }, "పచ్చగా చేయి": { backgroundColor: "#3fae58" }, "పసుపుగా చేయి": { backgroundColor: "#ffd23f" },
  "పొడవుగా చేయి": { height: 170, width: 80 }, "వెడల్పుగా చేయి": { width: 220, height: 80 }, "గుండ్రంగా చేయి": { borderRadius: 100 }, "వంకరగా చేయి": { rotate: 30 }, "మాయం చేయి": { opacity: 0 }, "మళ్ళీ చూపించు": { opacity: 1 },
  "பெரிதாக்கு": { scale: 1.6 }, "சிறிதாக்கு": { scale: 0.5 }, "சிவப்பாக்கு": { backgroundColor: "#e5383b" }, "நீலமாக்கு": { backgroundColor: "#3a78e0" }, "பச்சையாக்கு": { backgroundColor: "#3fae58" }, "மஞ்சளாக்கு": { backgroundColor: "#ffd23f" },
  "உயரமாக்கு": { height: 170, width: 80 }, "அகலமாக்கு": { width: 220, height: 80 }, "உருண்டையாக்கு": { borderRadius: 100 }, "சாய்வாக்கு": { rotate: 30 }, "மறையச் செய்": { opacity: 0 }, "மீண்டும் காட்டு": { opacity: 1 },
  "വലുതാക്കൂ": { scale: 1.6 }, "ചെറുതാക്കൂ": { scale: 0.5 }, "ചുവപ്പാക്കൂ": { backgroundColor: "#e5383b" }, "നീലയാക്കൂ": { backgroundColor: "#3a78e0" }, "പച്ചയാക്കൂ": { backgroundColor: "#3fae58" }, "മഞ്ഞയാക്കൂ": { backgroundColor: "#ffd23f" },
  "ഉയരം കൂട്ടൂ": { height: 170, width: 80 }, "വീതി കൂട്ടൂ": { width: 220, height: 80 }, "ഉരുണ്ടതാക്കൂ": { borderRadius: 100 }, "ചരിക്കൂ": { rotate: 30 }, "മറയ്ക്കൂ": { opacity: 0 }, "വീണ്ടും കാണിക്കൂ": { opacity: 1 },
};
/** The toy changes the way it is told to. */
function Workshop({ item, won, hint, miss, win }: Play) {
  const [cards] = useState(() => shuffle([...item.a, ...shuffle(item.pool!.filter((c) => !item.a.includes(c))).slice(0, item.n! - item.a.length)]));
  const back = item.a[0] === "वापस लाओ" || item.a[0] === "ಮತ್ತೆ ತೋರಿಸು" || item.a[0] === "మళ్ళీ చూపించు" || item.a[0] === "மீண்டும் காட்டு" || item.a[0] === "വീണ്ടും കാണിക്കൂ";
  return (
    <>
      <div className="grid h-52 place-items-center" role="img" aria-label={won ? `The toy: ${item.a[0]}` : "The toy waits"}>
        <motion.div className="grid place-items-center overflow-hidden text-5xl" style={{ width: 110, height: 110, borderRadius: 16, backgroundColor: "#a8845c" }} initial={back ? { opacity: 0 } : false} animate={won ? CHANGE[item.a[0]] : {}} transition={{ duration: 0.8 }}><span aria-hidden>🧸</span></motion.div>
      </div>
      <div className={TA || ML ? ROW : "grid grid-cols-2 gap-2"}>{cards.map((c) => <button key={c} type="button" data-choice={c} className={`${CHOICE} ${help(hint, c === item.a[0])}`} onClick={() => !won && (c === item.a[0] ? win(c, 2000) : miss(words(c).itIs(c)))}>{c}</button>)}</div>
    </>
  );
}

const bare = (w: string) => w.replace(/[।?!,]+$/, "");
/** Find the broken word, then fit the right one. */
function Repair({ item, won, hint, miss, step, win }: Play) {
  const parts = item.p.split(" ");
  const bad = item.bad!;
  const [fixes] = useState(mixed(item.a, item.x));
  const [found, setFound] = useState(false);
  const fixed = parts.map((w, i) => (i === bad ? item.a[0] + w.slice(bare(w).length) : w));
  return (
    <>
      <p className="justify-self-center">{big(won ? "✅" : item.pic, "text-6xl")}</p>
      <div className="card flex flex-wrap justify-center gap-2 p-3" role="group" aria-label="The sentence">{(won ? fixed : parts).map((w, i) => (
        <motion.button key={`${i}${w}`} type="button" data-word={i} initial={{ rotate: won && i === bad ? 180 : 0 }} animate={{ rotate: 0 }} className={`${CHOICE} ${found && !won && i === bad ? "border-rani! line-through" : ""} ${help(found ? 0 : hint, i === bad)}`}
          onClick={() => { if (won || found) return speak(bare(w)); if (i !== bad) return miss(words(w).findWrong(bare(w))); setFound(true); step(); }}>{w}</motion.button>
      ))}</div>
      <div className={`min-h-16 ${ROW}`}>{found && fixes.map((c) => <button key={c} type="button" data-choice={c} className={`${CHOICE} ${help(hint, c === item.a[0])}`} onClick={() => !won && (c === item.a[0] ? win(fixed.join(" "), 2600) : miss(words(c).notHere(c)))}>{c}</button>)}</div>
    </>
  );
}

/** One turning after another: only the right word opens the path. */
function Maze({ item, won, hint, miss, step, win }: Play) {
  const [turns] = useState(() => item.steps!.map((t) => shuffle([t.a, ...t.x])));
  const [at, setAt] = useState(0);
  const turn = item.steps![at];
  const later = useTimers();
  useEffect(() => { later(() => speak(turn.clue), at ? 600 : 1800); }, [at]);
  const tap = (c: string) => {
    if (won) return;
    if (c !== turn.a) return miss(item.why);
    if (at + 1 === item.steps!.length) return win(undefined, 1800);
    step(); setAt(at + 1);
  };
  return (
    <>
      <button type="button" lang={words(item.p + item.a[0]).lang} data-turn={at} className="card cursor-pointer p-3 text-center text-xl font-extrabold" onClick={() => speak(turn.clue)}>🔊 {turn.clue}</button>
      <Meaning of={turn.clue} />
      <div className="flex justify-center gap-2 text-3xl" role="img" aria-label={`Turning ${at + 1} of ${item.steps!.length}`}>{item.steps!.map((_, i) => <span key={i} aria-hidden>{won || i < at ? "🟩" : i === at ? "🚶" : "⬜"}</span>)}<span aria-hidden>🏡</span></div>
      <div className={ROW}>{turns[at].map((c) => <motion.button key={`${at}${c}`} type="button" data-choice={c} initial={{ y: 30, opacity: 0 }} animate={{ y: 0, opacity: 1 }} onClick={() => tap(c)} className={`${TILE} min-h-32 rounded-t-full text-3xl ${help(hint, c === turn.a)}`}><span lang={words(item.p + item.a[0]).lang}>{c}</span></motion.button>)}</div>
    </>
  );
}

const STEP: Record<string, number> = { "दाएँ": 1, "बाएँ": -1, "ऊपर": -4, "नीचे": 4, "ಬಲ": 1, "ಎಡ": -1, "ಮೇಲೆ": -4, "ಕೆಳಗೆ": 4, "కుడి": 1, "ఎడమ": -1, "పైకి": -4, "కిందికి": 4, "வலது": 1, "இடது": -1, "மேலே": -4, "கீழே": 4, "വലത്": 1, "ഇടത്": -1, "മുകളിൽ": -4, "താഴെ": 4 };
/** Follow the map's words, square by square. */
function Grid({ item, won, hint, miss, step, win }: Play) {
  const [at, setAt] = useState(item.start!);
  const [done, setDone] = useState(0);
  const goal = item.a.reduce((s, m) => s + STEP[m], item.start!);
  const next = at + (STEP[item.a[done]] ?? 0);
  const tap = (cell: number) => {
    if (won || cell === at) return;
    if (cell !== next) return miss(words(item.a[done]).tapSquare(item.a[done]));
    speak(item.a[done]); setAt(cell); setDone(done + 1);
    if (done + 1 === item.a.length) win(undefined, 2000);
    else step();
  };
  return (
    <>
      <ol lang={words(item.p + item.a[0]).lang} className="card flex flex-wrap justify-center gap-2 p-2" aria-label="The map says">{item.a.map((m, i) => <li key={i} className={`rounded-full px-3 text-xl font-bold ${i === done ? "bg-marigold text-ink-night" : i < done ? "line-through opacity-60" : ""}`}>{m}</li>)}</ol>
      <div className="grid grid-cols-4 gap-1">{Array.from({ length: 16 }, (_, cell) => (
        <button key={cell} type="button" data-choice={cell} aria-label={`Square row ${Math.floor(cell / 4) + 1}, column ${(cell % 4) + 1}${cell === at ? ", you are here" : ""}`} onClick={() => tap(cell)} className={`aspect-square cursor-pointer rounded-lg border-2 border-[#7a5236] bg-[#f5e3b5] text-3xl ${help(hint, !won && cell === next)}`}>{cell === at ? (won ? "💰" : "🧒") : cell === goal && won ? "💰" : ""}</button>
      ))}</div>
    </>
  );
}

/** Build as many as the sign says. */
function Count({ item, won, hint, miss, step, win }: Play) {
  const want = item.a[0], n = item.count!;
  const t = words(want), DIGIT = t.digits;
  const [things] = useState(mixed(item.a, item.x));
  const [built, setBuilt] = useState(0);
  return (
    <>
      <div className="flex min-h-32 flex-wrap content-center justify-center gap-2 rounded-2xl bg-card/70 p-2" role="group" aria-label={`Built ${built}`}>{Array.from({ length: built }, (_, i) => <motion.span key={i} aria-hidden initial={{ y: -60, scale: 0 }} animate={{ y: 0, scale: 1 }} className="text-5xl">{pic(want)}</motion.span>)}</div>
      <div className={ROW}>{things.map((w) => <button key={w} type="button" data-choice={w} className={`${CHOICE} flex-col gap-0 ${help(hint, w === want && built < n)}`} onClick={() => { if (won) return; if (w !== want) return miss(t.itIs(w)); if (built === 8) return; speak(DIGIT[built + 1] ?? w); setBuilt(built + 1); step(); }}>{big(pic(w), "text-4xl")}<span lang={words(item.p + item.a[0]).lang}>{w}</span></button>)}</div>
      <div className="grid grid-cols-[auto_1fr] gap-2">
        <button type="button" data-undo className="btn" disabled={!built || won} onClick={() => setBuilt(built - 1)}>{t.undo} <span lang="en" data-en className="text-sm">· Undo</span></button>
        <button type="button" data-done className={`btn btn-go btn-big ${help(hint, built === n)}`} onClick={() => { if (won) return; if (built !== n) { return miss(t.haveNeed(DIGIT[built] ?? String(built), DIGIT[n])); } win(item.p, 2000); }}>{t.made} <span lang="en" data-en className="text-sm">· Done</span></button>
      </div>
    </>
  );
}

/** Hear the line, say it. Nothing here can be marked wrong: a phone that did not hear is not a child who did not speak. */
function Speak({ item, won, mic, win }: Play) {
  const t = words(item.p);
  const [seen, setSeen] = useState(false);
  const [state, setState] = useState<"" | "listening" | "again">("");
  const listen = async () => {
    setState("listening");
    const heard = await listenFor(item.p.split(" ")[0]);
    if (heard) win(t.great, 1800);
    else setState("again");
  };
  return (
    <>
      <motion.p animate={won ? { rotate: [0, -12, 12, 0], scale: [1, 1.3, 1] } : state === "listening" ? { scale: [1, 1.1, 1] } : {}} transition={{ repeat: state === "listening" ? Infinity : 0, duration: 1 }} className="justify-self-center">{big(item.pic)}</motion.p>
      <button type="button" data-hear className="card min-h-20 cursor-pointer p-3 text-center text-2xl font-extrabold" onClick={() => { setSeen(true); speak(item.p, true); }}>{seen ? <span lang={t.lang}>🔊 {item.p}</span> : <>{t.listenBtn} <span lang="en" data-en className="text-sm">· Listen</span></>}</button>
      <div className="grid gap-2">
        {mic && canListen() && <button type="button" className="btn btn-big" disabled={state === "listening" || won} onClick={listen}>🎤 {state === "listening" ? t.listening : t.say}<span lang="en" data-en className="text-sm">· {state === "listening" ? "Listening" : "Say it"}</span></button>}
        {state === "again" && <p className="card p-2 text-center">The phone could not hear. Try again, or press the button below.</p>}
        <button type="button" data-said className="btn btn-go btn-big" onClick={() => !won && win(t.great, 1800)}>{t.saidIt} <span lang="en" data-en className="text-sm">· I said it</span></button>
      </div>
    </>
  );
}

/** Fill the gaps; every choice makes a good sentence. */
function Create({ item, won, step, win }: Play) {
  const [chosen, setChosen] = useState<string[]>([]);
  const made = item.tmpl!.replace(/\{(\d)\}/g, (_, i) => chosen[Number(i)] ?? "____");
  const at = chosen.length;
  return (
    <>
      <p className="justify-self-center">{big(item.pic)}</p>
      <p lang={words(item.p + item.a[0]).lang} role="group" aria-label="Your sentence" className="card p-4 text-center text-2xl font-extrabold">{made}</p>
      {at < item.slots!.length ? <div className="grid gap-2">{item.slots![at].map((c) => <button key={c} type="button" data-option={c} className={CHOICE} onClick={() => { speak(c); setChosen([...chosen, c]); step(); }}>{c}</button>)}</div>
        : <div className="grid gap-2">
          <button type="button" className="btn btn-big" onClick={() => speak(made, true)}>{words(made).listenBtn} <span lang="en" data-en className="text-sm">· Listen</span></button>
          <button type="button" data-done className="btn btn-go btn-big" onClick={() => !won && win(undefined, 900)}>{words(made).made} <span lang="en" data-en className="text-sm">· Done</span></button>
          <button type="button" className="btn" onClick={() => setChosen([])}>{words(made).change} <span lang="en" data-en className="text-sm">· Change</span></button>
        </div>}
    </>
  );
}

export const LATER: Record<string, (props: Play) => React.ReactNode> = { spot: Spot, missing: Missing, pick: Pick, pair: Pair, catch: Catch, workshop: Workshop, repair: Repair, maze: Maze, grid: Grid, count: Count, speak: Speak, create: Create };
