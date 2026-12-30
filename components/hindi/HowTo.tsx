"use client";
// How to play, in simple English for a child who is only starting Hindi: read aloud, one numbered step per sentence.
import { useEffect } from "react";
import { speak } from "../../lib/hindi/speech";
import lines from "../../lib/hindi/howto.json";
import { LANG } from "../../lib/lang";

export const howTo = (id: string): string | undefined => (lines as Record<string, string>)[id];
const say = (id: string) => speak(howTo(id)!, false, "en-IN");

/** The card on a game's start screen. It reads itself once. */
export default function HowTo({ id }: { id: string }) {
  const text = howTo(id);
  useEffect(() => { if (!text) return; const t = setTimeout(() => say(id), 400); return () => clearTimeout(t); }, [id]);
  if (!text) return null;
  return (
    <button type="button" data-howto={id} className="card grid w-full cursor-pointer gap-1 p-3 text-left text-base" onClick={() => say(id)}>
      <b className="text-center text-xl">🔊 How to play</b>
      {text.split(/(?<=[.?!]) /).map((step, i) => <span key={step} className="flex gap-2"><b aria-hidden>{i + 1}.</b>{step}</span>)}
    </button>
  );
}

/** The same help inside a game, as one small button. */
export function Help({ id }: { id: string }) {
  if (!howTo(id)) return null;
  return <button type="button" className="btn justify-self-center text-base" onClick={() => say(id)}>❓ How to play</button>;
}

/** A title the child's grown-up can read, with the name in the language being learnt under it. */
export function Name({ en, name }: { en: string; name: string }) {
  return <span className="grid leading-tight">{en}<span lang={LANG} className="text-[0.65em] font-semibold opacity-80">{name}</span></span>;
}
