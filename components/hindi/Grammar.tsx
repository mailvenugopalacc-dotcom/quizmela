"use client";
import HowTo, { Name } from "./HowTo";
import { Fragment, useEffect, useState } from "react";
import { ACTIVITIES, EXPLAIN, PLACES, THINGS_IN_ROOM, TOPICS, type Activity, type Command, type Matra, type Repair, type Sort, type Transform } from "../../lib/hindi/grammar";
import { shuffle } from "../../lib/hindi/lesson";
import { dayKey, finish, fixRound, type Progress } from "../../lib/hindi/progress";
import { ML, TA, tr } from "../../lib/lang";
import { speak, speakAll } from "../../lib/hindi/speech";
import { TASKS, type TaskId } from "../../lib/hindi/tasks";
import { play } from "../../lib/sound";
import Confetti from "../Confetti";
import type { Update } from "./HindiApp";
import { ClueGame, MatchGame, OrderGame, PunctGame, SceneGame, TalkGame } from "./Adventure";
import { ParrotGame, PetGame, SpellGame } from "./Friends";
import { Builder, Drag, type Round } from "./parts";
import { Instruction, En, Meaning } from "./shared";

function SortGame({ data, good, bad }: Round<Sort>) {
  const [items] = useState(() => shuffle(data.items));
  const [placed, setPlaced] = useState<Record<string, number>>({});
  const [held, setHeld] = useState("");
  const put = (text: string, to: number) => {
    const item = items.find((x) => x.text === text);
    if (!item) return;
    setHeld("");
    if (item.basket !== to) return bad();
    play("tick");
    const next = { ...placed, [text]: to };
    setPlaced(next);
    if (Object.keys(next).length === items.length) good(item.why);
  };
  return (
    <div className="grid gap-4">
      <div className="flex min-h-24 flex-wrap justify-center gap-2">{items.filter((x) => !(x.text in placed)).map((x) => <Drag key={x.text} on={held === x.text} pick={() => { speak(x.text); setHeld(x.text); }} drop={(to) => put(x.text, Number(to))}>{x.text}</Drag>)}</div>
      <div className="grid gap-2" style={{ gridTemplateColumns: `repeat(${data.baskets.length}, minmax(0, 1fr))` }}>
        {data.baskets.map((name, i) => (
          <button type="button" key={name} data-drop={i} onClick={() => put(held, i)} className="card grid min-h-44 cursor-pointer content-start gap-1 border-dashed p-2 text-center">
            <b className={TA || ML ? "text-sm" : "text-lg"}>{name}</b>
            {items.filter((x) => placed[x.text] === i).map((x) => <span key={x.text} className="rounded-xl bg-marigold/20 text-base">{x.text}</span>)}
          </button>
        ))}
      </div>
    </div>
  );
}

function TransformGame({ data, good, bad }: Round<Transform>) {
  return (
    <div className="grid gap-3 text-center">
      <p className="text-5xl">{data.pic}</p>
      <p className="text-4xl">{data.from} → ?</p>
      <Builder answer={data.to} parts={data.parts} extra={data.extra} good={() => good(data.why)} bad={bad} />
    </div>
  );
}

const MATRAS = tr(["", "ा", "ि", "ी", "ु", "ू", "े", "ै", "ो", "ौ"], ["", "ಾ", "ಿ", "ೀ", "ು", "ೂ", "ೆ", "ೇ", "ೊ", "ೋ"], ["", "ా", "ి", "ీ", "ు", "ూ", "ె", "ే", "ొ", "ో"], ["", "ா", "ி", "ீ", "ு", "ூ", "ெ", "ே", "ை", "ொ", "ோ", "்"], ["", "ാ", "ി", "ീ", "ു", "ൂ", "െ", "േ", "ൈ", "ൊ", "ോ", "്"]);
function MatraGame({ data, good, bad }: Round<Matra>) {
  const [on, setOn] = useState(() => data.slots.map(() => ""));
  const [at, setAt] = useState(0);
  const word = data.slots.map(([c, mt]) => c + mt).join("");
  return (
    <div className="grid justify-items-center gap-4 text-center">
      <button type="button" className="btn text-6xl" aria-label={`Hear the word for ${data.en}`} onClick={() => speak(word, true)}>{data.pic} 🔊</button>
      <p className="text-muted">{data.en}</p>
      <div className="flex gap-2">{data.slots.map(([c], i) => <button type="button" key={i} data-slot={i} aria-pressed={at === i} className={`btn min-w-20 text-5xl ${at === i ? "border-4 border-rani!" : ""}`} onClick={() => setAt(i)}>{c + on[i]}</button>)}</div>
      <div className="grid grid-cols-5 gap-2">{MATRAS.map((mt) => <button type="button" key={mt || "none"} data-matra={mt} aria-label={mt ? `${tr("मात्रा", "ಕಾಗುಣಿತ", "గుణింతం", "குறி", "ചിഹ്നം")} ${mt}` : `No ${tr("मात्रा", "ಕಾಗುಣಿತ", "గుణింతం", "குறி", "ചിഹ്നം")}`} className="btn text-3xl" onClick={() => { play("tick"); setOn(on.map((v, i) => (i === at ? mt : v))); setAt(Math.min(at + 1, on.length - 1)); }}>{mt ? `◌${mt}` : "✕"}</button>)}</div>
      <button type="button" className="btn btn-go" onClick={() => { if (on.every((v, i) => v === data.slots[i][1])) { speak(word); good(word); } else { setAt(Math.max(0, on.findIndex((v, i) => v !== data.slots[i][1]))); bad(); } }}>✓ Check</button>
    </div>
  );
}

function RepairGame({ data, good, bad }: Round<Repair>) {
  const [found, setFound] = useState(false);
  // punctuation stays with the sentence, not with the word being rebuilt
  const answer = data.parts.join("");
  return (
    <div className="grid gap-4 text-center">
      <div className="flex flex-wrap justify-center gap-2">{data.words.map((word, i) => <button type="button" key={i} data-word={i} disabled={found} className={`btn text-2xl ${found && i === data.wrong ? "line-through border-rani!" : ""}`} onClick={() => { if (i === data.wrong) { play("tick"); setFound(true); } else bad("That word is fine. Look again."); }}>{word}</button>)}</div>
      {found ? <Builder answer={answer} parts={data.parts} extra={data.extra} good={() => good(data.why)} bad={bad} /> : <p className="text-muted">🔧 Which word is broken?</p>}
    </div>
  );
}

function RoomGame({ data, good, bad, at, setAt }: Round<Command> & { at: Record<string, string>; setAt: (v: Record<string, string>) => void }) {
  const [held, setHeld] = useState("");
  const put = (thing: string, place: string) => {
    if (!thing) return;
    setHeld("");
    if (thing !== data.thing || place !== data.place) return bad(thing !== data.thing ? `Find the ${data.thing}.` : undefined);
    setAt({ ...at, [thing]: place });
    good(data.why);
  };
  return (
    <div className="grid gap-3 text-center">
      <div className="flex flex-wrap items-center justify-center gap-2">
        <button type="button" className="btn whitespace-normal text-2xl" onClick={() => speak(data.say, true)}>👵 {data.say} 🔊</button>
        <Meaning of={data.say} />
      </div>
      <div className="grid grid-cols-3 gap-2 rounded-3xl bg-marigold/15 p-2">
        {["table", "chair", "bed"].map((f) => <p key={f} className="text-4xl" aria-hidden>{{ table: "🟫", chair: "🪑", bed: "🛏️" }[f]}<span className="block text-base font-bold">{tr({ table: "मेज़", chair: "कुर्सी", bed: "पलंग" }, { table: "ಮೇಜು", chair: "ಕುರ್ಚಿ", bed: "ಮಂಚ" }, { table: "బల్ల", chair: "కుర్చీ", bed: "మంచం" }, { table: "மேசை", chair: "நாற்காலி", bed: "கட்டில்" }, { table: "മേശ", chair: "കസേര", bed: "കട്ടിൽ" })[f as "table" | "chair" | "bed"]}</span></p>)}
        {PLACES.map((p) => (
          <button type="button" key={p.id} data-drop={p.id} onClick={() => put(held, p.id)} className={`card min-h-20 cursor-pointer border-dashed p-1 text-sm ${p.id.startsWith("box") ? "bg-marigold/30" : ""}`}>
            <span className="block text-3xl">{Object.keys(at).filter((k) => at[k] === p.id).map((k) => THINGS_IN_ROOM[k]).join("")}{p.id.startsWith("box") && "📦"}</span>{p.label}
          </button>
        ))}
      </div>
      <div className="flex flex-wrap justify-center gap-2">{Object.entries(THINGS_IN_ROOM).map(([name, pic]) => <Drag key={name} label={name} on={held === name} pick={() => { speak(name); setHeld(name); }} drop={(to) => put(name, to)}>{pic}<span className="block text-sm">{name}</span></Drag>)}</div>
    </div>
  );
}

type Turn = { a: Activity; i: number };
const turnsOf = (a: Activity): Turn[] => a.rounds.map((_, i) => ({ a, i }));
const roundId = ({ a, i }: Turn) => `${a.id}:${i}`;

/** The same idea for a young child or an older one. */
function Explain({ topic }: { topic: string }) {
  const [level, setLevel] = useState(-1);
  return (
    <div className="grid gap-2">
      <div className="flex flex-wrap justify-center gap-2">{[tr("🐣 आसान (easy)", "🐣 ಸುಲಭ (easy)", "🐣 సులభం (easy)", "🐣 எளிது (easy)", "🐣 എളുപ്പം (easy)"), tr("🦉 और जानो (more)", "🦉 ಇನ್ನಷ್ಟು (more)", "🦉 ఇంకా (more)", "🦉 மேலும் (more)", "🦉 കൂടുതൽ (more)")].map((label, i) => <button type="button" key={label} aria-pressed={level === i} className="btn" onClick={() => setLevel(level === i ? -1 : i)}>{label}</button>)}</div>
      {level >= 0 && <p className="card">{EXPLAIN[topic][level]}</p>}
    </div>
  );
}

/** A short mixed lesson that changes with the date: a story, spelling, dictation and one more. */
function daily(key: string): Turn[] {
  const day = Math.round(Date.parse(key) / 864e5);
  return ["kahani", "spell", "shrutlekh", ["pet", "sabzi", "vilom"][day % 3]].map((id) => {
    const a = ACTIVITIES.find((x) => x.id === id)!;
    return { a, i: day % a.rounds.length };
  });
}

function Play({ id, title, goal, how, topic, turns, english, update, onBack }: { english: boolean; id: string; title: string; goal: string; how: string; topic?: string; turns: Turn[]; update: Update; onBack: () => void }) {
  const [step, setStep] = useState(-1);
  const [misses, setMisses] = useState(0);
  const [here, setHere] = useState(0); // misses in this round
  const [note, setNote] = useState("");
  const [why, setWhy] = useState("");
  const [room, setRoom] = useState<Record<string, string>>({});
  const [asked, setAsked] = useState(false); // asked for the hint
  const total = turns.length;
  const turn = turns[Math.min(Math.max(step, 0), total - 1)];
  const activity = turn.a;
  const stars = misses === 0 ? 3 : misses <= 3 ? 2 : 1;
  const good = (learnt: string) => { play("right"); setNote(""); setWhy(learnt); if (!here) update((x) => fixRound(x, roundId(turn), true)); };
  const bad = (text?: string) => { play("wrong"); update((x) => fixRound(x, roundId(turn), false)); setMisses((n) => n + 1); setHere((n) => n + 1); setNote(text ?? "Not yet. Try again."); };
  const next = () => {
    if (step === total - 1) update((x) => finish(x, `grammar:${id}`, misses).progress);
    setWhy(""); setNote(""); setAsked(false); setHere(0); setStep(step + 1);
  };
  const task = `map-${activity.engine}` as TaskId;
  // every round is said: the task when the kind of puzzle is new or the round has no words of its own, then the question
  useEffect(() => {
    if (step < 0 || step >= total) return;
    const q = activity.rounds[turn.i] as { say?: string; ask?: string; from?: string; sentences?: string[]; words?: string[]; letters?: string[] };
    const asked = [...(q.sentences ?? []), q.ask, q.say ?? q.from ?? q.words?.join(" ") ?? q.letters?.join("")].filter((x): x is string => !!x);
    const fresh = step === 0 || turns[step - 1].a !== activity;
    speakAll(fresh || !asked.length ? [TASKS[task][0], ...asked] : asked);
  }, [step]);
  const back = <button type="button" className="btn justify-self-start" onClick={onBack}>⬅ Map</button>;
  if (step < 0)
    return <div className="grid gap-4 text-center">{back}<h2 className="text-3xl font-extrabold">{title}<En of={title} /></h2><p className="text-xl">{goal}</p><p className="text-muted">{how}</p>{topic && <Explain topic={topic} />}<button type="button" className="btn btn-go btn-big" onClick={() => setStep(0)}>▶ Start</button></div>;
  if (step === total)
    return <div className="grid justify-items-center gap-4 text-center"><Confetti /><h2 className="text-3xl font-extrabold">{tr("शाबाश!", "ಭೇಷ್!", "శభాష్!", "சபாஷ்!", "കൊള്ളാം!")} <span lang="en" data-en className="text-sm">· Well done!</span> {title}</h2><p className="text-5xl" role="img" aria-label={`${stars} stars`}>{"⭐".repeat(stars)}</p><p>{misses === 0 ? "No mistakes at all!" : `${misses} ${misses === 1 ? "try" : "tries"} to fix. Play again for three stars.`}</p>{back}</div>;
  const props = { good, bad, key: step };
  // practice mixes games, so each one says again how it is played
  const newGame = step === 0 || turns[step - 1].a !== activity;
  return (
    <div className="grid gap-4">
      <div className="flex items-center justify-between">{back}<b>{step + 1} / {total}</b></div>
      <h2 className="text-center text-xl font-extrabold">{activity.title}<En of={activity.title} /></h2>
      <Instruction task={task} english={english} />
      {english && newGame && <p className="text-center text-muted">{activity.how}</p>}
      {activity.engine === "sort" ? <SortGame {...props} data={activity.rounds[turn.i]} />
        : activity.engine === "transform" ? <TransformGame {...props} data={activity.rounds[turn.i]} />
        : activity.engine === "matra" ? <MatraGame {...props} data={activity.rounds[turn.i]} />
        : activity.engine === "repair" ? <RepairGame {...props} data={activity.rounds[turn.i]} />
        : activity.engine === "room" ? <RoomGame {...props} data={activity.rounds[turn.i]} at={room} setAt={setRoom} />
        : activity.engine === "order" ? <OrderGame {...props} data={activity.rounds[turn.i]} />
        : activity.engine === "match" ? <MatchGame {...props} data={activity.rounds[turn.i]} />
        : activity.engine === "punct" ? <PunctGame {...props} data={activity.rounds[turn.i]} />
        : activity.engine === "clue" ? <ClueGame {...props} data={activity.rounds[turn.i]} />
        : activity.engine === "talk" ? <TalkGame {...props} data={activity.rounds[turn.i]} />
        : activity.engine === "scene" ? <SceneGame {...props} data={activity.rounds[turn.i]} />
        : activity.engine === "pet" ? <PetGame {...props} data={activity.rounds[turn.i]} />
        : activity.engine === "spell" ? <SpellGame {...props} data={activity.rounds[turn.i]} />
        : <ParrotGame {...props} data={activity.rounds[turn.i]} />}
      <div role="status" className="grid gap-2 text-center">
        {why ? <><p className="card border-go! text-xl">✅ {why}<En of={why} /></p><button type="button" className="btn btn-go btn-big" onClick={next}>{step === total - 1 ? "Finish" : "Next ▶"}</button></>
          : <>
            {note && <p className="font-bold">{note}</p>}
            {asked || here >= 2 ? <p className="card">💡 {activity.hint}</p> : <button type="button" className="btn justify-self-center" onClick={() => setAsked(true)}>💡 Hint</button>}
          </>}
      </div>
    </div>
  );
}

export default function Grammar({ p, update }: { p: Progress; update: Update }) {
  const [open, setOpen] = useState("");
  const [practice, setPractice] = useState<Turn[]>([]); // fixed when practice starts, though the due list shrinks
  const due = ACTIVITIES.flatMap(turnsOf).filter((x) => (p.fix[roundId(x)]?.due ?? "9") <= dayKey()).slice(0, 6);
  const leave = () => { setOpen(""); setPractice([]); };
  if (practice.length) return <Play english={p.english} id="practice" title={tr("🔁 फिर से कोशिश", "🔁 ಮತ್ತೆ ಪ್ರಯತ್ನ", "🔁 మళ్ళీ ప్రయత్నం", "🔁 மீண்டும் முயற்சி", "🔁 വീണ്ടും ശ്രമം")} goal="Try again the ones that were tricky." how="Get one right without a mistake and it comes back later, to see if you still remember." turns={practice} update={update} onBack={leave} />;
  if (open === "daily") return <Play english={p.english} id="daily" title={tr("☀️ आज का पाठ", "☀️ ಇಂದಿನ ಪಾಠ", "☀️ నేటి పాఠం", "☀️ இன்றைய பாடம்", "☀️ ഇന്നത്തെ പാഠം")} goal="Four quick games. A new mix every day." how="A story, spelling, dictation and a surprise." turns={daily(dayKey())} update={update} onBack={leave} />;
  const activity = ACTIVITIES.find((a) => a.id === open);
  if (activity) return <Play key={activity.id} {...activity} english={p.english} turns={turnsOf(activity)} update={update} onBack={leave} />;
  const stars = (id: string) => p.nodes[`grammar:${id}`] ?? 0;
  // suggest what has not been played, then what went worst
  const next = [...ACTIVITIES].sort((a, b) => stars(a.id) - stars(b.id))[0];
  return (
    <div className="grid gap-4">
      <div className="text-center"><h1 className="text-3xl font-extrabold"><Name en="🗺️ Adventure Map" name={tr("खेल की दुनिया", "ಆಟದ ಲೋಕ", "ఆటల లోకం", "விளையாட்டு உலகம்", "കളിലോകം")} /></h1><p className="text-muted">Adventure map, for readers aged about 7 and up</p></div>
      <HowTo id="map" />
      <button type="button" className="btn btn-go" onClick={() => setOpen("daily")}>☀️ {tr("आज का पाठ", "ಇಂದಿನ ಪಾಠ", "నేటి పాఠం", "இன்றைய பாடம்", "ഇന്നത്തെ പാഠം")} · Today&apos;s lesson{(p.days[dayKey()]?.lessons ?? 0) > 0 ? " 🔥" : ""}</button>
      {due.length > 0 && <button type="button" className="btn btn-go" onClick={() => setPractice(due)}>🔁 Practise your mistakes ({due.length})</button>}
      {stars(next.id) < 3 && <button type="button" className="btn btn-main" onClick={() => setOpen(next.id)}>Try next: {next.title}<En of={next.title} /></button>}
      {TOPICS.map((topic, n) => {
        const mine = ACTIVITIES.filter((a) => a.topic === topic.id);
        const got = mine.reduce((n, a) => n + stars(a.id), 0);
        return (
          <Fragment key={topic.id}>
          {topic.world !== TOPICS[n - 1]?.world && <h2 className="pt-2 text-center text-2xl font-extrabold">{topic.world}<En of={topic.world} /></h2>}
          <section aria-label={topic.en} className="card grid gap-2">
            <h3 className="flex justify-between text-xl font-extrabold"><span>{topic.hi}</span><span className="text-base">⭐ {got}/{mine.length * 3}</span></h3>
            <p className="text-sm text-muted">{topic.en}</p>
            {mine.map((a) => <button type="button" key={a.id} data-activity={a.id} className="btn justify-between" onClick={() => setOpen(a.id)}><span className="text-left">{a.title}<En of={a.title} /></span><span>{"⭐".repeat(stars(a.id)) || "▶"}</span></button>)}
          </section>
          </Fragment>
        );
      })}
    </div>
  );
}
