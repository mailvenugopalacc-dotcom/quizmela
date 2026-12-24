"use client";
import { Check, Circle, Diamond, Hexagon, Octagon, Pentagon, Square, Star, Triangle, X } from "lucide-react";
import { useState } from "react";
import type { Words } from "../lib/i18n";
import type { Answer, PublicQuestion, Reveal } from "../lib/types";

// every colour has its own shape, so colour is never the only cue
export const LOOKS = [
  ["bg-rose-600", Triangle], ["bg-blue-600", Diamond], ["bg-amber-600", Circle], ["bg-emerald-600", Square],
  ["bg-violet-600", Star], ["bg-cyan-700", Hexagon], ["bg-pink-600", Pentagon], ["bg-slate-600", Octagon],
] as const;

export function Media({ image, video, className = "max-h-64" }: { image: string; video: string; className?: string }) {
  if (video) {
    const yt = video.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/)?.[1];
    return yt
      ? <iframe title="Question video" className={`aspect-video w-full rounded-2xl ${className}`} src={`https://www.youtube-nocookie.com/embed/${yt}`} allow="autoplay; encrypted-media" allowFullScreen />
      : <video className={`mx-auto rounded-2xl ${className}`} src={video} controls playsInline />;
  }
  // eslint-disable-next-line @next/next/no-img-element
  return image ? <img className={`mx-auto rounded-2xl object-contain ${className}`} src={image} alt="" /> : null;
}

/** Answer controls for players (and the editor's preview). */
export function AnswerPad({ question, t, onAnswer, disabled }: { question: PublicQuestion; t: Words; onAnswer: (a: Answer) => void; disabled?: boolean }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [text, setText] = useState("");
  const { type, options } = question;

  if (type === "type")
    return (
      <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (text.trim()) onAnswer({ text }); }}>
        <input className="input py-4 text-center text-2xl" value={text} maxLength={100} onChange={(e) => setText(e.target.value)} placeholder={t.typeHere} autoFocus />
        <button className="btn btn-go py-4 text-xl" disabled={disabled || !text.trim()}>{t.submit}</button>
      </form>
    );

  const many = type === "multiselect" || type === "order";
  const tap = (id: string) => {
    if (!many) return onAnswer({ optionIds: [id] });
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };
  return (
    <div className="grid gap-3">
      {many && <p className="text-center text-muted">{type === "order" ? t.order : t.pickMany}</p>}
      <div className={`grid gap-3 ${type === "order" ? "" : "grid-cols-2"}`}>
        {options.map((o, i) => {
          const [color, Shape] = LOOKS[i % LOOKS.length];
          const at = picked.indexOf(o.id);
          return (
            <button key={o.id} type="button" disabled={disabled} aria-pressed={many ? at >= 0 : undefined} onClick={() => tap(o.id)}
              className={`${color} flex min-h-24 items-center gap-3 rounded-2xl p-4 text-left text-lg font-bold text-white transition active:scale-95 disabled:opacity-60 ${at >= 0 ? "ring-4 ring-white" : ""}`}>
              <Shape className="shrink-0 fill-white" />
              <span className="grow break-words">{o.text}</span>
              {at >= 0 && <span className="grid size-8 shrink-0 place-content-center rounded-full bg-white text-slate-900">{type === "order" ? at + 1 : <Check />}</span>}
            </button>
          );
        })}
      </div>
      {many && (
        <div className="flex gap-3">
          <button type="button" className="btn" onClick={() => setPicked([])}>{t.reset}</button>
          <button type="button" className="btn btn-go grow py-4 text-xl"
            disabled={disabled || !picked.length || (type === "order" && picked.length < options.length)}
            onClick={() => onAnswer({ optionIds: picked })}>{t.submit}</button>
        </div>
      )}
    </div>
  );
}

/** Big-screen answers, with distribution once revealed. */
export function AnswerBoard({ question, reveal, distribution }: { question: PublicQuestion; reveal: Reveal | null; distribution: Record<string, number> | null }) {
  const { type, options } = question;
  if (type === "type" || (type === "order" && reveal)) {
    if (!reveal) return null;
    const list = type === "type" ? reveal.correct : reveal.correct.map((id, i) => `${i + 1}. ${options.find((o) => o.id === id)?.text}`);
    return (
      <div className="card text-center">
        <p className="text-3xl font-black text-emerald-500">{list.join(type === "type" ? " / " : "  →  ")}</p>
        <p className="mt-2 text-xl text-muted">✓ {distribution?.right ?? 0} · ✗ {distribution?.wrong ?? 0}</p>
      </div>
    );
  }
  const most = Math.max(1, ...Object.values(distribution ?? {}));
  return (
    <div className="grid grid-cols-2 gap-4">
      {options.map((o, i) => {
        const [color, Shape] = LOOKS[i % LOOKS.length];
        const right = reveal?.correct.includes(o.id);
        const n = distribution?.[o.id] ?? 0;
        return (
          <div key={o.id} className={`${color} relative overflow-hidden rounded-2xl p-5 text-2xl font-bold text-white ${reveal && type !== "poll" && !right ? "opacity-40" : ""}`}>
            {reveal && <div className="absolute inset-y-0 left-0 bg-white/25 transition-all duration-700" style={{ width: `${(100 * n) / most}%` }} />}
            <div className="relative flex items-center gap-4">
              <Shape className="size-8 shrink-0 fill-white" />
              <span className="grow break-words">{o.text}</span>
              {reveal && <span className="tabular-nums">{n}</span>}
              {reveal && type !== "poll" && (right ? <Check className="size-8" /> : <X className="size-8" />)}
            </div>
          </div>
        );
      })}
    </div>
  );
}
