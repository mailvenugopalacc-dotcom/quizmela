"use client";
import { useEffect, type RefObject } from "react";
import { arrive, choices, choose, COINS, line, ORDERS, pay, WHO, type LineId, type Market as State } from "../../lib/hindi/market";
import { finish, review, type Progress } from "../../lib/hindi/progress";
import { speak, speakAll } from "../../lib/hindi/speech";
import { PEOPLE, THINGS } from "../../lib/hindi/village";
import { play } from "../../lib/sound";
import type { Update } from "./HindiApp";
import type { createVillage } from "./scene";

/** The talk with whoever the child is standing beside, during the market errand. */
export default function Market({ p, update, near, world }: { p: Progress; update: Update; near: string; world: RefObject<ReturnType<typeof createVillage> | null> }) {
  const m = p.market!;
  const who = WHO[m.node];
  const order = ORDERS[m.order];
  const here = near === who;
  const carrying = m.node === "thanks" || m.node === "home";
  const said = line(m.say);

  useEffect(() => {
    world.current?.point(m.node === "done" ? "" : who);
    world.current?.carry(carrying ? THINGS[order.item].pic.repeat(order.n) : "");
  }, [m.node]);
  useEffect(() => {
    if (!here) return;
    if (m.node === "home") return move(arrive(m));
    speak(said.text);
  }, [here]);

  function move(next: State, chose?: LineId) {
    if (next === m) return;
    const wrong = next.mistakes > m.mistakes;
    update((x) => {
      let y: Progress = { ...x, market: next };
      if (next.node === "pay" && m.node === "howmany") y = review(y, THINGS[order.item].word, true, true);
      if (next.node === "done") y = finish(y, "village:market", next.mistakes).progress;
      return y;
    });
    if (next.say !== m.say || next.node !== m.node) {
      world.current?.react(WHO[m.node], !wrong);
      if (next.node === "done") world.current?.cheer();
      // the child's own line first, then the answer to it
      speakAll([...(chose ? [line(chose).text] : []), ...(next.node === "home" ? [] : [line(next.say).text])]);
    } else if (chose) speak(line(chose).text);
    if (wrong) play("wrong");
    else if (next.node !== m.node) play(next.node === "done" ? "win" : "right");
  }

  if (!here && m.node !== "done") return <p className="card p-2 text-center text-lg font-bold" data-market={m.node}>Go to {PEOPLE[who].name} {PEOPLE[who].pic}</p>;
  const hint = p.english || m.mistakes > 0;
  return (
    <div className="grid gap-2" data-market={m.node}>
      <button className="card p-3 text-left" onClick={() => speak(said.text)}>
        <span className="block text-2xl font-extrabold">{PEOPLE[who].pic} {said.text} 🔊</span>
        {hint && <span className="block text-sm text-muted">{said.roman} · {said.en}</span>}
      </button>
      {m.node === "pay" && (
        <>
          <p className="text-center text-xl font-bold" data-paid={m.paid}>{THINGS[order.item].pic.repeat(order.n)} · 👛 ₹{m.paid} / ₹{order.price}</p>
          <div className="grid grid-cols-3 gap-2">{COINS.map((c) => <button key={c} data-coin={c} className="btn btn-big text-2xl" onClick={() => move(pay(m, c))}>🪙 ₹{c}</button>)}</div>
        </>
      )}
      {choices(m).map((id) => {
        const c = line(id);
        return <button key={id} data-say={id} className="btn flex-col gap-0 py-2 text-2xl" onClick={() => move(choose(m, id), id)}>{c.text}{p.english && <span className="text-sm">{c.roman} · {c.en}</span>}</button>;
      })}
    </div>
  );
}
