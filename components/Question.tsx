"use client";
import { Reorder } from "framer-motion";
import { ArrowDown, ArrowUp, Check, Circle, Diamond, GripVertical, Hexagon, Octagon, Pentagon, Square, Star, Triangle, X } from "lucide-react";
import { useState } from "react";
import type { Words } from "../lib/i18n";
import { point } from "../lib/scoring";
import type { Answer, PublicQuestion, Reveal, SnapOption } from "../lib/types";
import Rich, { plain } from "./Rich";

// every colour has its own shape, so colour is never the only cue
export const LOOKS = [
  // all pass 4.5:1 contrast with white text
  ["bg-[#c4165c]", Triangle], ["bg-[#1d5fd1]", Diamond], ["bg-[#a35200]", Circle], ["bg-[#08744c]", Square],
  ["bg-[#6d3fc0]", Star], ["bg-[#0e7490]", Hexagon], ["bg-[#b91c1c]", Pentagon], ["bg-[#475569]", Octagon],
] as const;

type VideoProps = { video: string; start?: number; end?: number; autoplay?: boolean; className?: string };
/** YouTube and Vimeo are embedded without tracking cookies; other links and uploads use the browser's player. */
export function Video({ video, start = 0, end = 0, autoplay = false, className = "max-h-64" }: VideoProps) {
  const yt = video.match(/(?:youtu\.be\/|youtube\.com\/(?:watch\?v=|embed\/|shorts\/))([\w-]{11})/)?.[1];
  const vimeo = video.match(/vimeo\.com\/(?:video\/)?(\d+)/)?.[1];
  const src = yt ? `https://www.youtube-nocookie.com/embed/${yt}?playsinline=1${start ? `&start=${start}` : ""}${end ? `&end=${end}` : ""}${autoplay ? "&autoplay=1" : ""}`
    : vimeo ? `https://player.vimeo.com/video/${vimeo}?dnt=1${autoplay ? "&autoplay=1" : ""}${start ? `#t=${start}s` : ""}` : "";
  if (src) return <iframe title="Question video" className={`aspect-video w-full rounded-2xl ${className}`} src={src} allow="autoplay; encrypted-media; picture-in-picture" allowFullScreen />;
  return <video key={video + start + end} className={`mx-auto rounded-2xl ${className}`} src={`${video}${start || end ? `#t=${start}${end ? `,${end}` : ""}` : ""}`} controls playsInline autoPlay={autoplay} />;
}

export function Media({ image, ...v }: VideoProps & { image: string }) {
  if (v.video) return <Video {...v} />;
  // eslint-disable-next-line @next/next/no-img-element
  return image ? <img className={`mx-auto rounded-2xl object-contain ${v.className ?? "max-h-64"}`} src={image} alt="" /> : null;
}
export const questionVideo = (q: PublicQuestion) => ({ video: q.videoUrl, start: q.videoStart, end: q.videoEnd });

export function OptionFace({ option, big }: { option: SnapOption; big?: boolean }) {
  return (
    <span className={`grid min-w-0 grow gap-1 break-words ${option.imageUrl ? "justify-items-center" : ""}`}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {option.imageUrl && <img src={option.imageUrl} alt={option.text ? "" : "Picture answer"} className={`w-full rounded-xl object-cover ${big ? "h-[7vh]" : "h-24"}`} />}
      {option.text && <span><Rich text={option.text} /></span>}
    </span>
  );
}

function Ordering({ options, prompts, t, disabled, onAnswer }: { options: SnapOption[]; prompts?: string[]; t: Words; disabled?: boolean; onAnswer: (a: Answer) => void }) {
  // hold ids only, so the text and pictures always come from the latest options
  const [order, setList] = useState(() => options.map((o) => o.id));
  const list = order.map((id) => options.find((o) => o.id === id)!);
  const move = (from: number, to: number) => {
    if (to < 0 || to >= list.length) return;
    const next = [...list];
    next.splice(to, 0, ...next.splice(from, 1));
    setList(next.map((o) => o.id));
  };
  return (
    <div className="grid gap-3">
      <p className="text-center text-muted">{prompts ? t.match : t.order}</p>
      <Reorder.Group axis="y" values={order} onReorder={setList} className="grid gap-2">
        {list.map((o, i) => {
          const [color, Shape] = LOOKS[options.indexOf(o) % LOOKS.length];
          return (
            <Reorder.Item key={o.id} value={o.id} dragListener={!disabled} className={`${color} flex min-h-16 cursor-grab touch-none items-center gap-2 rounded-2xl p-2 pl-3 text-lg font-bold text-white shadow-lift select-none active:cursor-grabbing`}>
              <GripVertical aria-hidden className="shrink-0" /><b className="w-6 text-center">{i + 1}</b><Shape aria-hidden size={18} className="shrink-0 fill-white" />
              {/* matching: the prompt belongs to the position, the answers move past it */}
              {prompts && <span className="min-w-0 basis-2/5 rounded-xl bg-white/90 px-2 py-1 text-base break-words text-slate-900"><Rich text={prompts[i] ?? ""} /></span>}
              <OptionFace option={o} />
              <button type="button" className="grid size-10 shrink-0 cursor-pointer place-content-center rounded-xl bg-black/25" aria-label={`Move ${plain(o.text)} up`} disabled={disabled || i === 0} onClick={() => move(i, i - 1)}><ArrowUp size={18} /></button>
              <button type="button" className="grid size-10 shrink-0 cursor-pointer place-content-center rounded-xl bg-black/25" aria-label={`Move ${plain(o.text)} down`} disabled={disabled || i === list.length - 1} onClick={() => move(i, i + 1)}><ArrowDown size={18} /></button>
            </Reorder.Item>
          );
        })}
      </Reorder.Group>
      <button type="button" className="btn btn-go py-4 text-xl" disabled={disabled} onClick={() => onAnswer({ optionIds: order })}>{t.submit}</button>
    </div>
  );
}

type PinProps = { src: string; aspect?: number; pin?: string; target?: string; onPick?: (value: string) => void; onSize?: (aspect: number) => void; className?: string };
const clamp = (v: number) => Math.round(Math.min(100, Math.max(0, v)) * 10) / 10;
/** A picture with a pin and/or a target circle, all in percent. With `onPick` it takes taps, and arrow keys. */
export function PinPicture({ src, aspect = 1, pin, target, onPick, onSize, className = "max-h-[45vh]" }: PinProps) {
  const [x, y] = pin ? point(pin) : [50, 50];
  const [cx, cy, r] = target ? point(target) : [];
  const step: Record<string, [number, number]> = { ArrowLeft: [-2, 0], ArrowRight: [2, 0], ArrowUp: [0, -2], ArrowDown: [0, 2] };
  return (
    <div className="relative mx-auto w-fit max-w-full">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={src} alt="Picture to pin on" draggable={false} onLoad={(e) => onSize?.(Math.round((1000 * e.currentTarget.naturalHeight) / e.currentTarget.naturalWidth) / 1000)}
        className={`block max-w-full rounded-2xl ${className}`} />
      {target && <span aria-hidden className="absolute -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-marigold bg-marigold/25" style={{ left: `${cx}%`, top: `${cy}%`, width: `${2 * r}%`, height: `${(2 * r) / aspect}%` }} />}
      {pin && <span aria-hidden className="absolute size-5 -translate-x-1/2 -translate-y-1/2 rounded-full border-4 border-white bg-rani shadow-lift" style={{ left: `${x}%`, top: `${y}%` }} />}
      {onPick && (
        <button type="button" aria-label="Place the pin: tap the picture, or use the arrow keys" className="absolute inset-0 cursor-crosshair rounded-2xl"
          onClick={(e) => {
            if (!e.detail) return; // Enter on the keyboard has no position
            const b = e.currentTarget.getBoundingClientRect();
            onPick(`${clamp((100 * (e.clientX - b.left)) / b.width)},${clamp((100 * (e.clientY - b.top)) / b.height)}`);
          }}
          onKeyDown={(e) => { const d = step[e.key]; if (d) { e.preventDefault(); onPick(`${clamp(x + d[0])},${clamp(y + d[1])}`); } }} />
      )}
    </div>
  );
}

/** The right answer to a slider or pin question. */
export function TargetAnswer({ question, reveal }: { question: PublicQuestion; reveal: Reveal }) {
  if (question.type === "pin") return <PinPicture src={question.imageUrl} aspect={question.aspect} target={reveal.correct[0]} />;
  return <span className="tabular-nums">{reveal.correct[0]}{question.margin ? ` (±${question.margin})` : ""}</span>;
}

/** Answer controls for players. */
export function AnswerPad({ question, t, onAnswer, disabled }: { question: PublicQuestion; t: Words; onAnswer: (a: Answer) => void; disabled?: boolean }) {
  const [picked, setPicked] = useState<string[]>([]);
  const [text, setText] = useState("");
  const { type, options } = question;
  const min = question.min ?? 0, max = question.max ?? 100;
  const [value, setValue] = useState(() => (type === "slider" ? String(Math.round((min + max) / 2)) : ""));

  if (type === "slider" || type === "pin")
    return (
      <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (value) onAnswer({ text: value }); }}>
        <p className="text-center text-muted">{type === "pin" ? t.tapPicture : t.slide}</p>
        {type === "pin" ? <PinPicture src={question.imageUrl} aspect={question.aspect} pin={value} onPick={disabled ? undefined : setValue} /> : (
          <>
            <output className="text-center font-display text-5xl font-extrabold tabular-nums">{value}</output>
            {/* whole numbers, unless the range is too small to need them */}
            <input type="range" className="h-10 w-full accent-rani" min={min} max={max} step={max - min > 10 ? 1 : (max - min) / 100} value={value} disabled={disabled} aria-label={t.slide} onChange={(e) => setValue(e.target.value)} />
            <p className="flex justify-between text-muted"><span>{min}</span><span>{max}</span></p>
          </>
        )}
        <button className="btn btn-go py-4 text-xl" disabled={disabled || !value}>{t.submit}</button>
      </form>
    );
  if (type === "type")
    return (
      <form className="grid gap-3" onSubmit={(e) => { e.preventDefault(); if (text.trim()) onAnswer({ text }); }}>
        <input className="input py-4 text-center text-2xl" value={text} maxLength={100} onChange={(e) => setText(e.target.value)} placeholder={t.typeHere} aria-label={t.typeHere} autoFocus />
        <button className="btn btn-go py-4 text-xl" disabled={disabled || !text.trim()}>{t.submit}</button>
      </form>
    );
  if (type === "order") return <Ordering key={options.map((o) => o.id).join()} options={options} prompts={question.prompts} t={t} disabled={disabled} onAnswer={onAnswer} />;

  const many = type === "multiselect";
  const tap = (id: string) => {
    if (!many) { setPicked([id]); return onAnswer({ optionIds: [id] }); }
    setPicked((p) => (p.includes(id) ? p.filter((x) => x !== id) : [...p, id]));
  };
  return (
    <div className="grid gap-3">
      {many && <p className="text-center text-muted">{t.pickMany}</p>}
      <div className="grid grid-cols-2 gap-3">
        {options.map((o, i) => {
          const [color, Shape] = LOOKS[i % LOOKS.length];
          const on = picked.includes(o.id);
          return (
            <button key={o.id} type="button" disabled={disabled} aria-pressed={many ? on : undefined} onClick={() => tap(o.id)}
              className={`${color} flex min-h-24 cursor-pointer items-center gap-3 rounded-3xl border-b-8 border-black/25 p-4 text-left text-xl font-bold text-white shadow-lift transition hover:brightness-110 active:translate-y-1 active:border-b-4 disabled:cursor-default ${on ? "ring-4 ring-marigold" : disabled ? "opacity-60" : ""}`}>
              <Shape aria-hidden className="shrink-0 fill-white" />
              <OptionFace option={o} />
              {many && on && <span className="grid size-8 shrink-0 place-content-center rounded-full bg-white text-slate-900"><Check /></span>}
            </button>
          );
        })}
      </div>
      {many && (
        <div className="flex gap-3">
          <button type="button" className="btn" onClick={() => setPicked([])}>{t.reset}</button>
          <button type="button" className="btn btn-go grow py-4 text-xl" disabled={disabled || !picked.length} onClick={() => onAnswer({ optionIds: picked })}>{t.submit}</button>
        </div>
      )}
    </div>
  );
}

/** Big-screen answers, with distribution once revealed. */
export function AnswerBoard({ question, reveal, distribution, voters }: { question: PublicQuestion; reveal: Reveal | null; distribution: Record<string, number> | null; voters?: Record<string, string[]> | null }) {
  const { type, options } = question;
  if (type === "slider" || type === "pin") {
    if (!reveal) return type === "slider" ? <p className="card text-center text-3xl font-bold">{question.min ?? 0} – {question.max ?? 100}</p> : null;
    return (
      <div className="card text-center">
        <div className="font-display text-[clamp(1.75rem,3vw,3.5rem)] font-extrabold">✓ <TargetAnswer question={question} reveal={reveal} /></div>
        <p className="mt-2 text-xl text-muted">✓ {distribution?.right ?? 0} · ✗ {distribution?.wrong ?? 0}</p>
      </div>
    );
  }
  if (type === "type" || (type === "order" && reveal)) {
    if (!reveal) return null;
    const list = type === "type" ? reveal.correct : reveal.correct.map((id, i) => `${question.prompts?.[i] ?? `${i + 1}.`}${question.prompts ? " =" : ""} ${options.find((o) => o.id === id)?.text}`);
    return (
      <div className="card text-center">
        <p className="font-display text-[clamp(1.75rem,3vw,3.5rem)] font-extrabold">✓ <Rich text={list.join(type === "type" ? " / " : question.prompts ? "  ·  " : "  →  ")} /></p>
        <p className="mt-2 text-xl text-muted">✓ {distribution?.right ?? 0} · ✗ {distribution?.wrong ?? 0}</p>
      </div>
    );
  }
  const most = Math.max(1, ...Object.values(distribution ?? {}));
  return (
    <div className="grid grid-cols-2 gap-4">
      {question.prompts && <ol className="col-span-2 flex flex-wrap justify-center gap-3 text-[clamp(1.2rem,2vw,2.4rem)] font-bold">{question.prompts.map((p, i) => <li key={i} className="card px-4 py-1">{i + 1}. <Rich text={p} /></li>)}</ol>}
      {options.map((o, i) => {
        const [color, Shape] = LOOKS[i % LOOKS.length];
        const right = reveal?.correct.includes(o.id);
        const n = distribution?.[o.id] ?? 0;
        return (
          <div key={o.id} className={`${color} relative overflow-hidden rounded-3xl border-b-8 border-black/25 px-6 py-[1.6vh] text-[clamp(1.4rem,2.4vw,3rem)] font-bold text-white ${reveal && type !== "poll" && !right ? "opacity-35" : ""} ${right ? "ring-4 ring-marigold" : ""}`}>
            {reveal && <div className="absolute inset-y-0 left-0 bg-white/25 transition-all duration-700" style={{ width: `${(100 * n) / most}%` }} />}
            <div className="relative flex items-center gap-4">
              <Shape className="size-8 shrink-0 fill-white" />
              <OptionFace option={o} big />
              {reveal && <span className="tabular-nums">{n}</span>}
              {reveal && type !== "poll" && (right ? <Check className="size-8" /> : <X className="size-8" />)}
            </div>
            {reveal && voters?.[o.id] && <p className="relative text-[0.5em] font-semibold">{voters[o.id].join(", ")}</p>}
          </div>
        );
      })}
    </div>
  );
}
