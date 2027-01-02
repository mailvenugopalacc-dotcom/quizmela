"use client";
// Plays any story in lib/hindi/stories: a moving stage, narrated lines, then one thing to do at a time.
import HowTo, { Name } from "./HowTo";
import { motion, MotionConfig, useReducedMotion } from "framer-motion";
import { useEffect, useState } from "react";
import { shuffle } from "../../lib/hindi/lesson";
import { dayKey, finish, storyStep, type Progress } from "../../lib/hindi/progress";
import { hush, speak } from "../../lib/hindi/speech";
import { LETTER_STORIES } from "../../lib/hindi/letter-stories";
import { art, ART, translated, STORIES, type Action, type Line, type Scene, type Story as Data, type Thing, type Who } from "../../lib/hindi/stories";
import { play } from "../../lib/sound";
import Confetti from "../Confetti";
import { ParrotGame } from "./Friends";
import type { Update } from "./HindiApp";
import { Drag } from "./parts";
import { LANG, tr } from "../../lib/lang";
import { En, Meaning } from "./shared";

// one device voice, so each character gets its own pitch
const PITCH: Record<Who, number> = { कहानी: 1, चिंटू: 1.4, मीना: 1.25, गोलू: 1.1, मिट्ठू: 1.8, नटखट: 1.6, दादी: 0.8 };
const pitch = tr(PITCH, translated(PITCH), translated(PITCH), translated(PITCH), translated(PITCH));
const say = (l: Line, slow: boolean) => speak(l.hi, slow, "hi-IN", pitch[l.who]);
const ALL: (Data & { needs?: string[]; along?: boolean })[] = [...STORIES, ...LETTER_STORIES];

/** A line for reading: each word lights up as it is read, and a tap reads just that word. */
function ReadAlong({ text, slow }: { text: string; slow: boolean }) {
  const words = text.split(" ");
  const [at, setAt] = useState(-1);
  const from = (i: number) => {
    setAt(i);
    if (i < words.length) speak(words[i], slow, "hi-IN", 1, () => from(i + 1));
  };
  useEffect(() => { from(0); }, [text]);
  return (
    <>
      <p lang={LANG} className="flex flex-wrap justify-center gap-1 text-3xl font-bold">{words.map((w, i) => <button type="button" key={i} data-read={w} aria-current={at === i} onClick={() => { setAt(i); speak(w, slow); }} className={`cursor-pointer rounded-lg px-1 ${at === i ? "bg-marigold text-ink-night" : ""}`}>{w}</button>)}</p>
      <button type="button" className="btn justify-self-center" onClick={() => from(0)}>🔊 {tr("फिर सुनो", "ಮತ್ತೆ ಕೇಳು", "మళ్ళీ విను", "மீண்டும் கேள்", "വീണ്ടും കേൾക്കൂ")} <span lang="en" data-en className="text-sm">· Listen again</span></button>
    </>
  );
}

const MOVES = {
  walk: { x: [-90, 0], y: [0, -8, 0, -8, 0] }, sway: { rotate: [-3, 3, -3] }, jump: { y: [0, -18, 0] },
  fly: { x: [0, 30, -20, 0], y: [0, -16, 6, 0] }, slip: { rotate: [0, -15, 20, 0], y: [0, -16, 8, 0] }, still: {},
};
const CAMERA = { in: { scale: [1, 1.12] }, out: { scale: [1.15, 1] }, pan: { scale: 1.1, x: ["4%", "-4%"] } };

/** The drawn picture for an emoji, sized like the text around it. */
function Pic({ pic, name = ART[pic], scale = 1.3 }: { pic: string; name?: string; scale?: number }) {
  return name ? <img src={art(name)} alt="" draggable={false} className="pointer-events-none mx-auto inline-block w-auto max-w-none align-middle" style={{ height: `${scale}em` }} /> : <>{pic}</>;
}

function Stage({ scene, talking }: { scene: Scene; talking?: Who }) {
  const still = useReducedMotion();
  if (scene.video) {
    const poster = scene.video.replace(/mp4$/, "webp");
    const label = `${scene.title}. ${scene.actors.map((a) => a.name || a.pic).join(" ")}`;
    return still
      ? <img src={poster} alt={label} className="aspect-video w-full rounded-3xl object-cover" />
      : <video src={scene.video} poster={poster} aria-label={label} autoPlay muted playsInline className="aspect-video w-full rounded-3xl object-cover" />;
  }
  return (
    <div className="relative h-52 overflow-hidden rounded-3xl" role="img" aria-label={`${scene.title}. ${scene.actors.map((a) => a.name || a.pic).join(" ")}`}>
      <motion.div className="absolute inset-0" style={{ background: scene.back }} animate={CAMERA[scene.camera]} transition={{ duration: 7, ease: "easeInOut" }}>
        {scene.actors.map((a, i) => (
          <div key={`${a.pic}${i}`} className="absolute -translate-x-1/2 -translate-y-1/2 text-center leading-none" style={{ left: `${a.x}%`, top: `${a.y}%` }}>
            <motion.span className="block" style={{ fontSize: `${a.size ?? 3.5}rem` }} animate={MOVES[a.move ?? "still"]} transition={a.move === "walk" ? { duration: 2 } : { duration: a.move === "fly" ? 4 : 1.6, repeat: Infinity, delay: i * 0.2 }}>
              <motion.span className="block" animate={a.name === talking ? { scale: [1, 1.25, 1] } : { scale: 1 }} transition={{ duration: 0.6, repeat: a.name === talking ? 3 : 0 }}><Pic pic={a.pic} name={a.art} scale={a.name ? 1.45 : 1.2} /></motion.span>
            </motion.span>
            {a.name && <span className={`rounded-full px-2 text-sm font-bold text-ink-night ${a.name === talking ? "bg-marigold" : "bg-white/70"}`}>{a.name}</span>}
          </div>
        ))}
      </motion.div>
    </div>
  );
}

type Do<K extends Action["kind"]> = { act: Extract<Action, { kind: K }>; good: () => void; bad: (word?: string) => void; answered: (word: string) => void };

// every picture here is labelled, so tapping one says nothing about what the child knows
function Tap({ act, good, bad }: Do<"tap">) {
  const [done, setDone] = useState<number[]>([]);
  const tap = (t: Thing, i: number) => {
    speak(t.hi);
    if (t.wrong) return bad();
    play("tick");
    const next = [...done, i];
    setDone(next);
    if (next.length === act.things.filter((x) => !x.wrong).length) good();
  };
  return (
    <div className="flex flex-wrap justify-center gap-2">{act.things.map((t, i) => (
      <motion.button type="button" key={i} disabled={done.includes(i)} onClick={() => tap(t, i)} className="btn grid justify-items-center gap-0 text-4xl" animate={act.moving && !done.includes(i) ? { y: [0, 40, 0] } : { y: 0 }} transition={{ duration: 2, repeat: act.moving ? Infinity : 0, delay: i * 0.5 }}>
        <span aria-hidden>{done.includes(i) ? "✅" : <Pic pic={t.pic} />}</span><span className="text-base">{t.hi}</span>
      </motion.button>
    ))}</div>
  );
}

function Order({ act, good, bad }: Do<"order">) {
  const [shown] = useState(() => shuffle(act.things.map((_, i) => i)));
  const [used, setUsed] = useState<number[]>([]);
  const tap = (i: number) => {
    speak(act.things[i].hi);
    // two things with one name (two leaves) are interchangeable
    if (act.things[i].hi !== act.things[used.length].hi) return bad();
    play("tick");
    setUsed([...used, i]);
    if (used.length + 1 === act.things.length) good();
  };
  return (
    <div className="grid gap-3">
      <output className="block min-h-10 text-center text-3xl" aria-label="Your order">{used.map((i, n) => <span key={i}>{n > 0 && " → "}<Pic pic={act.things[i].pic} /></span>)}</output>
      <div className="flex flex-wrap justify-center gap-2">{shown.map((i) => <button type="button" key={i} disabled={used.includes(i)} onClick={() => tap(i)} className="btn grid justify-items-center gap-0 text-4xl disabled:opacity-30"><span aria-hidden><Pic pic={act.things[i].pic} /></span><span className="text-base">{act.things[i].hi}</span></button>)}</div>
    </div>
  );
}

function Choose({ act, good, bad, answered }: Do<"choose">) {
  const word = act.answer === undefined ? undefined : act.options[act.answer].word;
  const pick = (t: Thing, i: number) => {
    speak(t.hi);
    if (act.answer !== undefined && i !== act.answer) return bad(word);
    if (word) answered(word);
    good();
  };
  return (
    <div className="grid justify-items-center gap-3">
      {act.show && <p className="text-7xl" aria-hidden><Pic pic={act.show} /></p>}
      <div className="flex flex-wrap justify-center gap-2">{act.options.map((t, i) => <button type="button" key={t.hi} onClick={() => pick(t, i)} className="btn whitespace-normal text-2xl">{t.pic && <span aria-hidden><Pic pic={t.pic} /></span>}{t.hi}</button>)}</div>
    </div>
  );
}

function Sizes({ act, good, bad, answered }: Do<"drag">) {
  const [inside, setInside] = useState<number[]>([]);
  const [held, setHeld] = useState(-1);
  const word = act.things.find((t) => t.size === act.want)!.word!;
  const put = (i: number) => {
    if (i < 0) return;
    setHeld(-1);
    if (act.things[i].size !== act.want) return bad(word);
    play("tick");
    speak(act.things[i].hi);
    const next = [...inside, i];
    setInside(next);
    if (next.length === act.things.filter((t) => t.size === act.want).length) { answered(word); good(); }
  };
  return (
    <div className="grid justify-items-center gap-3">
      <button type="button" data-drop="basket" aria-label="Put it here" onClick={() => put(held)} className="card min-h-20 w-full p-2 cursor-pointer border-dashed text-6xl"><Pic pic={act.to} scale={1.1} /><span className="block min-h-8 text-2xl">{inside.map((i) => <Pic key={i} pic="🥭" />)}</span></button>
      <div className="flex min-h-24 flex-wrap items-center justify-center gap-2">{act.things.map((t, i) => !inside.includes(i) && (
        <Drag key={i} label={t.hi} on={held === i} pick={() => { speak(t.hi); setHeld(i); }} drop={(to) => to === "basket" && put(i)}><span style={{ fontSize: t.size === "big" ? "3.5rem" : "1.5rem" }}><Pic pic={t.pic} scale={1} /></span></Drag>
      ))}</div>
    </div>
  );
}

/** One scene or one game: its lines first, then its actions one after another. */
function Part({ scene, english, slow, along, onAnswer, onDone }: { scene: Scene; english: boolean; slow: boolean; along?: boolean; onAnswer: (word: string, ok: boolean) => void; onDone: () => void }) {
  const [line, setLine] = useState(0);
  const [at, setAt] = useState(-1); // which action; -1 while the lines are being told
  const [solved, setSolved] = useState(false);
  const [note, setNote] = useState("");
  const [missed, setMissed] = useState<string[]>([]);
  const act = at >= 0 ? scene.actions[at] : undefined;
  useEffect(() => { if (!act && !along) say(scene.lines[line], slow); }, [line]);
  useEffect(() => { if (act) speak(act.prompt, slow); }, [at]);
  const forward = () => {
    if (at < 0 && line < scene.lines.length - 1) return setLine(line + 1);
    if (at < scene.actions.length - 1) { setAt(at + 1); setSolved(false); setNote(""); setMissed([]); return; }
    onDone();
  };
  const props = {
    good: () => { play("right"); setSolved(true); setNote(""); },
    bad: (word?: string) => { play("wrong"); setNote(`${tr("फिर से सोचो।", "ಮತ್ತೆ ಯೋಚಿಸು.", "మళ్ళీ ఆలోచించు.", "மீண்டும் யோசி.", "വീണ്ടും ആലോചിക്കൂ.")} Try again.`); if (word && !missed.includes(word)) { setMissed([...missed, word]); onAnswer(word, false); } },
    answered: (word: string) => { if (!missed.includes(word)) onAnswer(word, true); },
  };
  const said = scene.lines[line];
  return (
    <div className="grid gap-3">
      <Stage scene={scene} talking={act ? undefined : said.who} />
      {!act ? (
        <div className="card grid gap-2 text-center">
          <p className="text-sm font-bold text-muted">{said.who}</p>
          {along ? <ReadAlong key={line} text={said.hi} slow={slow} /> : <p lang={LANG} className="text-2xl font-bold">{said.hi}</p>}
          {english && <p className="text-muted">{said.en}</p>}
          {!along && <button type="button" className="btn justify-self-center" onClick={() => say(said, slow)}>🔊 {tr("फिर सुनो", "ಮತ್ತೆ ಕೇಳು", "మళ్ళీ విను", "மீண்டும் கேள்", "വീണ്ടും കേൾക്കൂ")} <span lang="en" data-en className="text-sm">· Listen again</span></button>}
          <button type="button" className="btn btn-go btn-big" onClick={forward}>{tr("आगे", "ಮುಂದೆ", "ముందుకు", "அடுத்து", "അടുത്തത്")} <span lang="en" data-en className="text-sm">· Next</span> ▶</button>
        </div>
      ) : (
        <div className="grid gap-3">
          <button type="button" className="card cursor-pointer text-center" onClick={() => speak(act.prompt, slow)}><span lang={LANG} className="block text-xl font-bold">{act.prompt} 🔊</span></button>
          {english && <Meaning en={act.en} />}
          {solved ? <p role="status" className="card border-go! text-center text-2xl">✅ {tr("शाबाश!", "ಭೇಷ್!", "శభాష్!", "சபாஷ்!", "കൊള്ളാം!")} <span lang="en" data-en className="text-sm">· Well done!</span></p>
            : act.kind === "tap" ? <Tap key={at} {...props} act={act} />
            : act.kind === "order" ? <Order key={at} {...props} act={act} />
            : act.kind === "choose" ? <Choose key={at} {...props} act={act} />
            : act.kind === "drag" ? <Sizes key={at} {...props} act={act} />
            : <ParrotGame key={at} data={{ pic: act.pic, say: act.text, en: english ? act.en : "" }} good={props.good} bad={() => {}} />}
          {note && !solved && <p role="status" className="text-center font-bold">{note}<En of={note} /></p>}
          {solved && <button type="button" className="btn btn-go btn-big" onClick={forward}>{tr("आगे", "ಮುಂದೆ", "ముందుకు", "அடுத்து", "അടുത്തത്")} <span lang="en" data-en className="text-sm">· Next</span> ▶</button>}
        </div>
      )}
    </div>
  );
}

export default function Story({ p, update, start, onDone }: { p: Progress; update: Update; start?: string; onDone?: () => void }) {
  const first = ALL.find((s) => s.id === start);
  const [story, setStory] = useState<(typeof ALL)[number] | undefined>(first);
  const [parts, setParts] = useState<Scene[]>(first ? [...first.scenes, ...first.games] : []);
  const [at, setAt] = useState(0);
  const [slow, setSlow] = useState(false);
  const [misses, setMisses] = useState(0);
  const [revising, setRevising] = useState(false);
  // stop talking when the child walks away
  useEffect(() => hush, []);
  const open = (s: (typeof ALL)[number], list: Scene[], from: number, revise = false) => { play("go"); setStory(s); setParts(list); setAt(from); setRevising(revise); setMisses(0); };
  if (!story)
    return (
      <div className="grid gap-4 text-center">
        <h1 className="text-3xl font-extrabold"><Name en="📖 Story time" name={tr("कहानी", "ಕಥೆ", "కథ", "கதை", "കഥ")} /></h1>
        <HowTo id="story" />
        {ALL.map((s) => {
          const shut = s.needs?.filter((c) => !p.letters[c]);
          const mine = p.stories[s.id], all = [...s.scenes, ...s.games];
          return (
            <section key={s.id} className="card grid gap-3">
              {!s.needs && <img src={art("cover")} alt="" className="w-full rounded-2xl" />}
              <h2 className="text-2xl font-extrabold"><Name en={s.en} name={s.title} /></h2>
              <p className="text-muted">Level {s.level}{mine?.done && ` · ${"⭐".repeat(p.nodes[`story:${s.id}`] ?? 0)}`}</p>
              {shut?.length ? <p className="text-lg font-bold">🔒 <span lang={LANG}>{shut.join(" ")}</span> 🌷</p> : <>
              {mine?.at > 0 && <button type="button" className="btn btn-go btn-big" onClick={() => open(s, all, mine.at)}>▶ {tr("आगे बढ़ो", "ಮುಂದುವರಿಸು", "కొనసాగించు", "தொடர்", "തുടരൂ")} (Continue)</button>}
              <button type="button" className="btn btn-main btn-big" onClick={() => open(s, all, 0)}>▶ {tr("शुरू करो", "ಶುರು ಮಾಡು", "మొదలుపెట్టు", "தொடங்கு", "തുടങ്ങൂ")} (Start)</button>
              {mine?.done && mine.done < dayKey() && <button type="button" className="btn btn-big" onClick={() => open(s, [s.scenes[s.scenes.length - 1]], 0, true)}>🔁 {tr("नाम याद करो", "ಹೆಸರು ನೆನಪಿಸಿಕೊ", "పేర్లు గుర్తుచేసుకో", "பெயர்களை நினைவுகூர்", "പേരുകൾ ഓർക്കൂ")} (Revise)</button>}
              </>}
            </section>
          );
        })}
      </div>
    );
  const back = start ? <span /> : <button type="button" className="btn justify-self-start" onClick={() => setStory(undefined)}>⬅ Stories</button>;
  const scene = parts[at];
  if (!scene)
    return (
      <div className="grid justify-items-center gap-4 text-center">
        <Confetti />
        <span className="text-7xl" aria-hidden><Pic pic="🎁" name="chest" /></span>
        <h2 className="text-3xl font-extrabold">{tr("शाबाश!", "ಭೇಷ್!", "శభాష్!", "சபாஷ்!", "കൊള്ളാം!")} <span lang="en" data-en className="text-sm">· Well done!</span> {story.title}<En of={story.title} /></h2>
        {!revising && <p className="text-5xl" role="img" aria-label={`${p.nodes[`story:${story.id}`] ?? 0} stars`}>{"⭐".repeat(p.nodes[`story:${story.id}`] ?? 0)}</p>}
        {!story.along && <p className="card text-xl">{Object.keys(story.words).join(" · ")}</p>}
        {onDone && <button type="button" className="btn btn-go btn-big z-10" onClick={onDone}>{tr("आगे", "ಮುಂದೆ", "ముందుకు", "அடுத்து", "അടുത്തത്")} <span lang="en" data-en className="text-sm">· Next</span> ▶</button>}
        {back}
      </div>
    );
  const done = () => {
    const next = at + 1;
    update((x) => {
      if (revising) return x;
      if (next < parts.length) return storyStep(x, story.id, { at: next });
      return storyStep(finish(x, `story:${story.id}`, misses).progress, story.id, { at: 0, done: dayKey() });
    });
    setAt(next);
  };
  return (
    <MotionConfig reducedMotion="user">
      <div className="grid gap-3">
        <div className="flex items-center justify-between gap-2">{back}<b>{at + 1} / {parts.length}</b><button type="button" className={`btn ${slow ? "border-rani!" : ""}`} aria-pressed={slow} onClick={() => setSlow(!slow)}>🐢 {tr("धीरे", "ನಿಧಾನ", "నెమ్మదిగా", "மெதுவாக", "പതുക്കെ")} <span lang="en" data-en className="text-sm">· Slowly</span></button></div>
        <h2 className="text-center text-xl font-extrabold">{at >= story.scenes.length && !revising ? "🎮 " : ""}{scene.title}<En of={scene.title} /></h2>
        <Part key={`${at}${scene.title}`} scene={scene} english={p.english} slow={slow} along={story.along} onDone={done}
          onAnswer={(word, ok) => { if (!ok) setMisses((n) => n + 1); update((x) => storyStep(x, story.id, { words: { [word]: ok } })); }} />
      </div>
    </MotionConfig>
  );
}
