"use client";
// The newer engines: role-play, ordering, matching, punctuation, detective and picture maker.
import { useState } from "react";
import type { Clue, Match, Order, Punct, Scene, Talk } from "../../lib/hindi/adventure";
import { shuffle } from "../../lib/hindi/lesson";
import { tr } from "../../lib/lang";
import { speak } from "../../lib/hindi/speech";
import { play } from "../../lib/sound";
import { Builder, Drag, type Round } from "./parts";
import { Meaning } from "./shared";
import { english as inEnglish } from "../../lib/english";

export function OrderGame({ data, good, bad }: Round<Order>) {
  return (
    <div className="grid justify-items-center gap-3 text-center">
      {data.say ? <button type="button" className="btn text-5xl" aria-label="Hear the word" onClick={() => speak(data.say!, true)}>{data.pic} 🔊</button> : <p className="text-5xl">{data.pic}</p>}
      <p className="text-xl font-bold">{data.ask}<Meaning of={data.ask} /></p>
      <Builder answer={data.parts.join(data.gap)} parts={data.parts} extra={data.extra} gap={data.gap} good={() => good(data.why)} bad={bad} />
    </div>
  );
}

export function MatchGame({ data, good, bad }: Round<Match>) {
  const [planks] = useState(() => shuffle(data.pairs.map((x) => x[1])));
  const [done, setDone] = useState<string[]>([]);
  const [held, setHeld] = useState("");
  const put = (plank: string, word: string) => {
    if (!plank) return;
    setHeld("");
    if (data.pairs.find((x) => x[0] === word)?.[1] !== plank) return bad();
    play("tick");
    const next = [...done, word];
    setDone(next);
    if (next.length === data.pairs.length) good(data.why);
  };
  return (
    <div className="grid gap-3 text-center">
      <p className="text-3xl" aria-hidden>{data.pairs.map(([w]) => (done.includes(w) ? "🟫" : "🌊")).join("")} 🏝️</p>
      <div className="flex min-h-16 flex-wrap justify-center gap-2">{planks.filter((x) => !data.pairs.some((pr) => pr[1] === x && done.includes(pr[0]))).map((x) => <Drag key={x} on={held === x} pick={() => { speak(x); setHeld(x); }} drop={(to) => put(x, to)}>{x}</Drag>)}</div>
      <div className="grid gap-2">{data.pairs.map(([w, partner]) => <button type="button" key={w} data-drop={w} onClick={() => put(held, w)} className={`card flex min-h-14 cursor-pointer items-center justify-between gap-2 border-dashed p-2 text-xl ${done.includes(w) ? "border-go!" : ""}`}><b>{w}</b><span>{done.includes(w) ? partner : "❔"}</span></button>)}</div>
    </div>
  );
}

export function PunctGame({ data, good, bad }: Round<Punct>) {
  const [on, setOn] = useState(() => data.words.map(() => ""));
  const [held, setHeld] = useState("");
  const put = (mark: string, i: number) => { play("tick"); setOn(on.map((v, j) => (j === i ? mark : v))); setHeld(""); };
  return (
    <div className="grid justify-items-center gap-4 text-center">
      <div className="flex flex-wrap items-center justify-center gap-x-1 gap-y-2 text-2xl">{data.words.map((w, i) => (
        <span key={`${w}${i}`} className="flex items-center gap-1">{w}<button type="button" data-drop={i} aria-label={`Box after ${w}${on[i] ? `, has ${on[i]}` : ""}`} onClick={() => put(held, i)} className="min-h-11 min-w-8 cursor-pointer rounded-lg border-2 border-dashed border-line text-3xl">{on[i]}</button></span>
      ))}</div>
      <div className="flex gap-2">{[tr("।", ".", ".", ".", "."), "?", "!", ","].map((m) => <Drag key={m} label={`Mark ${m}`} on={held === m} pick={() => setHeld(m)} drop={(to) => put(m, Number(to))}>{m}</Drag>)}</div>
      <button type="button" className="btn btn-go" onClick={() => { if (on.every((v, i) => v === data.marks[i])) { speak(data.words.join(" ")); good(data.why); } else bad("A mark is missing or in the wrong box. Tap a box with nothing picked to empty it."); }}>✓ Check</button>
    </div>
  );
}

export function ClueGame({ data, good, bad }: Round<Clue>) {
  const [who, setWho] = useState(-1);
  return (
    <div className="grid gap-3 text-center">
      <p className="text-4xl" aria-hidden>🕵️</p>
      <div className="card grid gap-2">{data.sentences.map((line, i) => <button type="button" key={line} data-line={i} onClick={() => { speak(line); if (who < 0) return; if (i === data.proof) good(data.why); else bad("That line does not prove it. Read again."); }} className="min-h-11 cursor-pointer rounded-xl px-2 text-left text-xl hover:bg-marigold/15">{line}</button>)}</div>
      <Meaning en={data.sentences.map((line) => inEnglish(line) ?? "").join(" ").trim()} />
      <p className="text-xl font-bold">{who < 0 ? <>{data.ask}<Meaning of={data.ask} /></> : `${tr("🔍 सबूत वाली पंक्ति छुओ।", "🔍 ಸಾಕ್ಷಿಯ ಸಾಲು ಮುಟ್ಟು.", "🔍 సాక్ష్యం ఉన్న వాక్యం తాకు.", "🔍 சான்று உள்ள வரியைத் தொடு.", "🔍 തെളിവുള്ള വരി തൊടൂ.")} (Tap the proof.)`}</p>
      <div className="flex flex-wrap justify-center gap-2">{data.options.map((o, i) => <button type="button" key={o.label} data-suspect={i} aria-pressed={who === i} className={`btn text-xl ${who === i ? "border-4 border-go!" : ""}`} onClick={() => { if (i === data.answer) { play("tick"); setWho(i); } else bad("Not them. Look for a clue."); }}><span className="block text-4xl">{o.pic}</span>{o.label}</button>)}</div>
    </div>
  );
}

const COINS = [10, 5, 2, 1];
export function TalkGame({ data, good, bad }: Round<Talk>) {
  const [bag, setBag] = useState<string[]>([]);
  const [paid, setPaid] = useState<number[]>([]);
  const total = paid.reduce((n, c) => n + c, 0);
  const picture = (name: string) => (data.kind === "give" ? data.shelf.find((x) => x[1] === name)?.[0] : "");
  const hand = () => {
    if (data.kind !== "give") return;
    const right = data.shelf.every(([, name]) => bag.filter((x) => x === name).length === (data.want[name] ?? 0));
    if (right) good(data.why);
    else bad("That is not quite what was asked. Listen and count again.");
  };
  return (
    <div className="grid gap-3 text-center">
      <p className="text-6xl" aria-hidden>{data.who}</p>
      <button type="button" className="btn whitespace-normal text-2xl" onClick={() => speak(data.say, true)}>{data.say} 🔊</button>
      <Meaning of={data.say} />
      {data.kind === "say" ? <Builder answer={data.parts.join(" ")} parts={data.parts} extra={data.extra} gap=" " good={() => good(data.why)} bad={bad} />
        : data.kind === "give" ? <>
          <div className="flex flex-wrap justify-center gap-2">{data.shelf.map(([pic, name]) => <Drag key={name} label={name} on={false} pick={() => { play("tick"); speak(name); setBag([...bag, name]); }} drop={() => setBag([...bag, name])}><span className="block text-4xl">{pic}</span><span className="text-base">{name}</span></Drag>)}</div>
          <div data-drop="bag" role="group" aria-label="Your basket" className="card flex min-h-24 flex-wrap items-center justify-center gap-1 border-dashed">
            <span className="text-3xl" aria-hidden>🧺</span>
            {bag.map((name, i) => <button type="button" key={`${name}${i}`} aria-label={`Put back ${name}`} className="min-h-11 min-w-11 cursor-pointer text-4xl" onClick={() => setBag(bag.filter((_, j) => j !== i))}>{picture(name)}</button>)}
          </div>
          <button type="button" className="btn btn-go" disabled={!bag.length} onClick={hand}>🤝 {tr("दे दो", "ಕೊಡು", "ఇవ్వు", "கொடு", "കൊടുക്കൂ")} (Give)</button>
        </> : <>
          <div className="flex justify-center gap-2">{COINS.map((c) => <button type="button" key={c} data-coin={c} className="btn min-w-16 text-2xl" onClick={() => { play("tick"); setPaid([...paid, c]); }}>₹{c}</button>)}</div>
          <p className="card text-3xl" aria-live="polite">🪙 ₹{total}</p>
          <div className="flex justify-center gap-2"><button type="button" className="btn" disabled={!paid.length} onClick={() => setPaid(paid.slice(0, -1))}>⌫ Undo</button><button type="button" className="btn btn-go" disabled={!paid.length} onClick={() => { if (total === data.amount) good(data.why); else bad(total > data.amount ? "That is too much money." : "That is not enough yet."); }}>🤝 {tr("दो", "ಕೊಡು", "ఇవ్వు", "கொடு", "കൊടുക്കൂ")} (Pay)</button></div>
        </>}
    </div>
  );
}

export function SceneGame({ data, good, bad }: Round<Scene>) {
  const [held, setHeld] = useState("");
  const [made, setMade] = useState<{ thing: string; spot: number }>();
  const put = (thing: string, spot: number) => { if (thing) { play("tick"); setHeld(""); setMade({ thing, spot }); } };
  const spot = made && data.spots[made.spot];
  const parts = made && spot ? [made.thing, spot[1], ...spot[2].split(" "), tr("है", "ಇದೆ", "ఉంది", "இருக்கிறது", "ഉണ്ട്")] : [];
  const otherThing = data.things.find((x) => x[1] !== made?.thing)![1];
  const otherPlace = data.spots.find((x) => x[2] !== spot?.[2])![2].split(" ").at(-1)!;
  return (
    <div className="grid gap-3 text-center">
      <div className="grid grid-cols-3 gap-2 rounded-3xl bg-marigold/15 p-2">
        <p className="col-span-3 text-4xl" aria-hidden>{data.back}</p>
        {data.spots.map(([pic, noun, rel], i) => <button type="button" key={noun} data-drop={i} onClick={() => put(held, i)} className="card min-h-28 cursor-pointer border-dashed p-1"><span className="block min-h-10 text-4xl">{made?.spot === i ? data.things.find((x) => x[1] === made.thing)![0] : ""}</span><span className="block text-3xl">{pic}</span><span className="text-sm">{noun} {rel}</span></button>)}
      </div>
      <div className="flex flex-wrap justify-center gap-2">{data.things.map(([pic, name]) => <Drag key={name} label={name} on={held === name} pick={() => { speak(name); setHeld(name); }} drop={(to) => put(name, Number(to))}>{pic}<span className="block text-sm">{name}</span></Drag>)}</div>
      {made && <><p className="font-bold">{tr("अब बताओ, क्या हो रहा है?", "ಈಗ ಹೇಳು, ಏನಾಗುತ್ತಿದೆ?", "ఇప్పుడు చెప్పు, ఏం జరుగుతోంది?", "இப்போது சொல், என்ன நடக்கிறது?", "ഇനി പറയൂ, എന്താണ് നടക്കുന്നത്?")} (Say what you made.)</p>
        <Builder key={`${made.thing}${made.spot}`} answer={parts.join(" ")} parts={parts} extra={[otherThing, otherPlace]} gap=" " good={() => good(`${parts.join(" ")}${tr("।", ".", ".", ".", ".")}`)} bad={bad} /></>}
    </div>
  );
}
