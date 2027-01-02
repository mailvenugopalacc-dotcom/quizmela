"use client";
import { useEffect, useRef, useState } from "react";
import { bump, finish, review, type Progress } from "../../lib/hindi/progress";
import { tr } from "../../lib/lang";
import { speak } from "../../lib/hindi/speech";
import { answer, goal, MISSIONS, PEOPLE, start, take, THINGS, visit, type Kind, type Mission, type Quest, type Who } from "../../lib/hindi/village";
import { play } from "../../lib/sound";
import Confetti from "../Confetti";
import type { Update } from "./HindiApp";
import { Icon } from "./Icon";
import { createVillage, DOORS, guessQuality, SPOTS, type Quality } from "./scene";
import Market from "./Market";
import { begin } from "../../lib/hindi/market";
import HowTo, { Name } from "./HowTo";
import { En, Meaning } from "./shared";

export default function Village({ p, update, onGame }: { p: Progress; update: Update; onGame: (id: string) => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const world = useRef<ReturnType<typeof createVillage> | null>(null);
  const [failed, setFailed] = useState(false);
  const [ready, setReady] = useState(false);
  const [quality, setQuality] = useState<Quality>(() => { try { const q = localStorage.getItem("quizmela-graphics"); if (q === "low" || q === "medium" || q === "high") return q; } catch {} return guessQuality(); });
  const [near, setNear] = useState("");
  const [mission, setMission] = useState<Mission | null>(null);
  const [q, setQ] = useState<Quest>(start);
  const [note, setNote] = useState("");
  const [places, setPlaces] = useState(false);
  const [won, setWon] = useState<{ stars: number; coins: number } | null>(null);
  // an errand left half done is picked up again
  const [shopping, setShopping] = useState(() => !!p.market && p.market.node !== "done");
  const done = (m: Mission) => !!p.nodes[`village:${m.id}`];
  const step = mission && !q.done ? mission.steps[q.step] : null;
  const [nearKey] = near.split("#");

  useEffect(() => {
    try { world.current = createVillage(canvas.current!, p.face, p.hat, setNear, quality); setReady(true); } catch { setFailed(true); }
    const since = Date.now();
    return () => {
      world.current?.dispose();
      world.current = null;
      setReady(false);
      const seconds = Math.min(1800, Math.round((Date.now() - since) / 1000));
      update((x) => bump(x, { seconds }));
    };
  }, []);
  // the arrow shows the way; for listening practice it only points at things after a mistake
  useEffect(() => {
    if (shopping) return;
    const g = mission ? goal(mission, q) : "dadi";
    const isThing = !!g && g in THINGS;
    world.current?.point(g && (!isThing || q.mistakes > 1) ? g : "");
    world.current?.carry(q.carrying ? THINGS[q.carrying].pic : "");
  }, [mission, q, ready]);

  function choose(m: Mission) {
    setShopping(false);
    SPOTS.filter((s) => s.type === "item").forEach((s) => world.current?.show(s.key, true));
    setMission(m); setQ(start()); setWon(null); setNote("");
    play("go");
    world.current?.go(m.steps[0].who);
  }
  function market() {
    setMission(null); setWon(null); setNote(""); setShopping(true);
    if (!p.market || p.market.node === "done") update((x) => ({ ...x, market: begin(x.market ? x.market.order + 1 : 0) }));
    play("go");
    world.current?.go("dadi");
  }
  function apply(next: Quest) {
    if (next === q || !mission) return;
    setQ(next);
    if (next.step === q.step) return;
    play("right");
    setNote(tr("शाबाश!", "ಭೇಷ್!", "శభాష్!", "சபாஷ்!", "കൊള്ളാം!"));
    if (next.heard && !next.done) setTimeout(() => speak(mission.steps[next.step].say), 1100);
    if (!next.done) return;
    update((x) => finish(x, `village:${mission.id}`, next.mistakes).progress);
    const { stars, coins } = finish(p, `village:${mission.id}`, next.mistakes);
    play("win");
    world.current?.cheer();
    setWon({ stars, coins });
    speak(tr("शाबाश!", "ಭೇಷ್!", "శభాష్!", "சபாஷ்!", "കൊള്ളാം!"));
  }
  // walking up to someone talks to them
  useEffect(() => {
    if (!mission || !near || !(near in PEOPLE)) return;
    const next = visit(mission, q, near as Who);
    const s = mission.steps[q.step];
    if (next.step > q.step && s?.type === "fetch") update((x) => review(x, THINGS[s.item].word, true, true));
    if (s && s.who === near && next.step === q.step) speak(s.say);
    else if (next === q) speak(PEOPLE[near as Who].hello);
    apply(next);
  }, [near, mission, q.step, q.carrying]);

  function pickUp() {
    if (!mission) return;
    const kind = nearKey as Kind;
    const { q: next, ok } = take(mission, q, kind);
    speak(THINGS[kind].hi);
    if (!ok) {
      if (next !== q) { play("wrong"); setNote(`${tr(`यह ${THINGS[kind].hi} है।`, `ಇದು ${THINGS[kind].hi}.`, `ఇది ${THINGS[kind].hi}.`, `இது ${THINGS[kind].hi}.`, `ഇത് ${THINGS[kind].hi}.`)} Listen again!`); update((x) => review(x, THINGS[kind].word, false)); setQ(next); }
      else setNote(q.carrying ? "Your hands are full!" : "Listen to the instruction first.");
      return;
    }
    world.current?.show(near, false);
    setNear(""); // gone: a second tap must not pick up the same thing again
    play("tick");
    const s = mission.steps[q.step];
    if (s.type === "collect") {
      update((x) => review(x, THINGS[kind].word, true, true));
      if (s.count > 1) speak(tr(["एक", "दो", "तीन"], ["ಒಂದು", "ಎರಡು", "ಮೂರು"], ["ఒకటి", "రెండు", "మూడు"], ["ஒன்று", "இரண்டு", "மூன்று"], ["ഒന്ന്", "രണ്ട്", "മൂന്ന്"])[q.got]);
    }
    setNote("");
    apply(next);
  }
  function reply(i: number) {
    const s = step!;
    if (s.type !== "reply") return;
    const option = s.options[i];
    speak(option.hi);
    update((x) => review(x, option.word, option.ok, true));
    if (!option.ok) { play("wrong"); setNote("Almost! Listen again."); }
    apply(answer(mission!, q, i));
  }

  if (failed) return <p className="card text-lg">This device cannot show the 3D village. Everything else still works: try the Journey or the Games tab.</p>;
  const door = DOORS.find((d) => d.id === near);
  return (
    <div className="grid gap-2">
      <div className="relative">
        <canvas ref={canvas} aria-label="Hindi Village. Tap the ground to walk." role="img" className={`block w-full touch-none rounded-3xl ${shopping ? "h-[34dvh] min-h-56" : "h-[52dvh] min-h-80"}`} />
        {mission && step && (
          <div className="absolute inset-x-2 top-2 grid gap-1">
            <button className="card p-2 text-left" onClick={() => speak(step.say)}>
            {q.heard ? <><span className="block text-2xl font-extrabold">{PEOPLE[step.who].pic} {step.say} 🔊</span>{step.type === "collect" && step.count > 1 && <b className="block">{q.got} / {step.count}</b>}</>
              : <span className="text-lg font-bold">Go to {PEOPLE[step.who].name} {PEOPLE[step.who].pic}</span>}
          </button>
            {q.heard && p.english && <Meaning en={step.en} />}
          </div>
        )}
        {note && <p role="status" className="absolute inset-x-6 bottom-2 rounded-2xl bg-card p-2 text-center font-bold shadow-lift">{note}<En of={note} /></p>}
      </div>
      {shopping && ready && p.market && <Market key={p.market.order} p={p} update={update} near={near} world={world} />}
      {shopping && p.market?.node === "done" && <div className="card grid gap-1 text-center"><Confetti /><p className="text-3xl font-extrabold">Mission complete! {"⭐".repeat(p.nodes["village:market"] ?? 1)}</p></div>}
      {step?.type === "reply" && q.heard && near === step.who && (
        <div className="grid grid-cols-2 gap-3"><p className="col-span-2 text-center text-5xl">{step.pic}</p>{step.options.map((o, i) => <button key={o.hi} data-ok={o.ok || undefined} className="btn btn-big flex-col text-3xl" onClick={() => reply(i)}>{o.hi}{p.english && <span className="text-sm">{o.en}</span>}</button>)}</div>
      )}
      {mission && near.includes("#") && step && step.type !== "reply" && <button className="btn btn-go btn-big" onClick={pickUp}>✋ {tr("उठाओ", "ಎತ್ತು", "ఎత్తు", "எடு", "എടുക്കൂ")} <span lang="en" data-en className="text-sm">· Pick up</span> {THINGS[nearKey as Kind].pic}</button>}
      {door && <button className="btn btn-main btn-big" onClick={() => onGame(door.id)}><Icon e="🚪" /> Open: {door.label}</button>}
      {won && <div className="card grid gap-1 text-center"><Confetti /><p className="text-3xl font-extrabold">Mission complete! {"⭐".repeat(won.stars)}</p><p>+{won.coins} 🪙</p></div>}
      {!mission && !shopping && <HowTo id="village" />}
      <div className="grid grid-cols-3 gap-2" aria-label="Missions">
        {MISSIONS.map((m, i) => {
          const locked = i > 0 && !done(MISSIONS[i - 1]) && !done(m);
          return <button key={m.id} data-mission={m.id} disabled={locked} aria-pressed={mission?.id === m.id} className={`btn flex-col gap-0 p-2 text-sm ${mission?.id === m.id ? "border-rani!" : ""}`} onClick={() => choose(m)}><span className="text-4xl"><Icon e={locked ? "🔒" : m.icon} /></span>{m.name}{done(m) ? " ✅" : ""}</button>;
        })}
      </div>
      <button data-mission="market" aria-pressed={shopping} className={`btn btn-big ${shopping ? "border-rani!" : ""}`} onClick={market}><Icon e="🛒" /> <Name en="Market errand" name={tr("बाज़ार", "ಮಾರುಕಟ್ಟೆ", "బజారు", "சந்தை", "ചന്ത")} />{p.nodes["village:market"] ? " ✅" : ""}</button>
      <div role="group" aria-label="Graphics" className="flex items-center gap-2 text-sm">
        <span><Icon e="✨" /> Graphics</span>
        {(["low", "medium", "high"] as const).map((level) => <button key={level} className={`btn flex-1 py-1 capitalize ${quality === level ? "border-rani!" : ""}`} aria-pressed={quality === level} onClick={() => { try { localStorage.setItem("quizmela-graphics", level); } catch {} setQuality(level); world.current?.setQuality(level); }}>{level}</button>)}
      </div>
      <nav aria-label="Village language" className="grid grid-cols-3 gap-2">
        {([["hindi", "हिन्दी"], ["kannada", "ಕನ್ನಡ"], ["telugu", "తెలుగు"], ["tamil", "தமிழ்"], ["malayalam", "മലയാളം"]] as const).map(([path, name]) => <a key={path} className={`btn text-lg ${path === tr("hindi", "kannada", "telugu", "tamil", "malayalam") ? "border-rani!" : ""}`} aria-current={path === tr("hindi", "kannada", "telugu", "tamil", "malayalam") ? "page" : undefined} href={`/${path}?tab=world`}>{name}</a>)}
      </nav>
      <button className="btn" aria-expanded={places} onClick={() => setPlaces(!places)}><Icon e="📍" /> Walk there for me</button>
      {places && (
        <div className="grid grid-cols-5 gap-2">
          {SPOTS.map((s) => {
            const kind = s.key.split("#")[0];
            const pic = s.type === "who" ? PEOPLE[kind as Who].pic : s.type === "item" ? THINGS[kind as Kind].pic : DOORS.find((d) => d.id === s.key)!.pic;
            const name = s.type === "who" ? PEOPLE[kind as Who].name : s.type === "item" ? THINGS[kind as Kind].en : DOORS.find((d) => d.id === s.key)!.label;
            return <button key={s.key} data-go={s.key} aria-label={`Walk to ${name}`} className="btn p-1 text-4xl" onClick={() => world.current?.go(s.key)}><Icon e={pic} /></button>;
          })}
        </div>
      )}
      <p className="text-center text-xs text-muted">3D characters made with <a className="underline" href="https://www.meshy.ai">Meshy</a> (CC BY 4.0), coloured from our own drawings.</p>
    </div>
  );
}
