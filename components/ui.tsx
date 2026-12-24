"use client";
import { animate, useReducedMotion } from "framer-motion";
import { X } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { AVATARS } from "../lib/avatars";
import { FRAMES } from "../lib/cosmetics";

/** Original mark: a marigold pennant over a pink tent. */
export function Logo({ size = "text-2xl", href = "/" }: { size?: string; href?: string }) {
  return (
    <Link href={href} className={`inline-flex items-center gap-2 font-display font-extrabold ${size}`}>
      <svg viewBox="0 0 32 32" className="size-[1.25em]" aria-hidden>
        <rect width="32" height="32" rx="9" fill="#c4165c" /><path d="M5 25 16 10l11 15Z" fill="#fff" /><path d="M16 10v15l-4 0Z" fill="#ffd6e6" />
        <path d="M16 3v8" stroke="#fff" strokeWidth="1.8" /><path d="M16.8 3.4 24 5.6l-7.2 2.6Z" fill="#ffb000" />
      </svg>
      <span>Quiz<span className="text-accent">Mela</span></span>
    </Link>
  );
}

/** Twelve faces drawn in code: a colour, an ear shape and an expression each. */
export function Avatar({ id, size = 40, frame }: { id: number; size?: number; frame?: string }) {
  const ring = frame && frame !== "none" ? FRAMES.find((f) => f.id === frame)?.ring : undefined;
  const n = ((id % AVATARS.length) + AVATARS.length) % AVATARS.length;
  const { name, color } = AVATARS[n];
  return (
    <svg viewBox="0 0 40 40" width={size} height={size} role="img" aria-label={`${name} avatar`} className="shrink-0 rounded-full" style={ring ? { boxShadow: `0 0 0 ${Math.max(2, size / 14)}px ${ring}` } : undefined}>
      <circle cx="20" cy="20" r="20" fill={color} />
      {n % 3 === 0 && <><circle cx="9" cy="10" r="5" fill="#fff" opacity=".5" /><circle cx="31" cy="10" r="5" fill="#fff" opacity=".5" /></>}
      {n % 3 === 1 && <><path d="M7 16 9 5l9 6Z" fill="#fff" opacity=".5" /><path d="M33 16 31 5l-9 6Z" fill="#fff" opacity=".5" /></>}
      {n % 3 === 2 && <path d="M20 3l4 7h-8Z" fill="#ffd45e" />}
      <circle cx="14" cy="19" r="3.4" fill="#fff" /><circle cx="26" cy="19" r="3.4" fill="#fff" />
      <circle cx="14.5" cy="19.5" r="1.7" fill="#17102e" /><circle cx="25.5" cy="19.5" r="1.7" fill="#17102e" />
      {n % 4 < 2 ? <path d="M13 27q7 7 14 0" stroke="#fff" strokeWidth="2.6" fill="none" strokeLinecap="round" /> : <ellipse cx="20" cy="29" rx="4" ry={n % 4 === 2 ? 3.5 : 2} fill="#fff" />}
    </svg>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { if (!ref.current?.open) ref.current?.showModal(); }, []);
  return (
    <dialog ref={ref} aria-label={title} onClose={(e) => e.target === e.currentTarget && onClose()} className="card m-auto max-h-[85dvh] w-[min(36rem,92vw)] overflow-y-auto backdrop:bg-black/60">
      <div className="mb-3 flex items-center justify-between gap-4"><h2 className="text-xl font-extrabold">{title}</h2><button className="btn btn-icon" onClick={onClose} aria-label="Close"><X size={18} /></button></div>
      {children}
    </dialog>
  );
}

export function Confirm({ title, text, action, onYes, onClose }: { title: string; text: string; action: string; onYes: () => void; onClose: () => void }) {
  return (
    <Modal title={title} onClose={onClose}>
      <p className="mb-4 text-muted">{text}</p>
      <div className="flex justify-end gap-2"><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-main" onClick={() => { onYes(); onClose(); }}>{action}</button></div>
    </Modal>
  );
}

export function Skeletons({ count = 3, className = "h-40" }: { count?: number; className?: string }) {
  return (
    <div role="status" aria-label="Loading" className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }, (_, i) => <div key={i} className={`skeleton ${className}`} />)}
    </div>
  );
}

export function CountUp({ value, from = 0 }: { value: number; from?: number }) {
  const still = useReducedMotion();
  const [shown, setShown] = useState(from);
  useEffect(() => {
    if (still) return setShown(value);
    return animate(from, value, { duration: 1.1, onUpdate: (v) => setShown(Math.round(v)) }).stop;
  }, [value, from, still]);
  return <span className="tabular-nums">{shown}</span>;
}

/** Countdown ring. The number carries the meaning; colour only adds urgency. */
export function Timer({ left, limit, className = "size-20 text-3xl" }: { left: number; limit: number; className?: string }) {
  const urgent = left <= 5;
  return (
    <div role="timer" aria-label={`${left} seconds left`} className={`relative grid shrink-0 place-content-center ${className}`}>
      <svg viewBox="0 0 36 36" className="absolute inset-0 -rotate-90" aria-hidden>
        <circle cx="18" cy="18" r="16" fill="none" stroke="var(--line)" strokeWidth="3.5" />
        <circle cx="18" cy="18" r="16" fill="none" stroke={urgent ? "#ff5a5f" : "#ffb000"} strokeWidth="3.5" strokeLinecap="round" pathLength="100"
          strokeDasharray={`${(100 * left) / Math.max(1, limit)} 100`} style={{ transition: "stroke-dasharray .9s linear" }} />
      </svg>
      <span className="relative font-display font-extrabold tabular-nums">{left}</span>
    </div>
  );
}

/** Slow floating answer shapes behind the join screens. */
export function FloatingShapes() {
  const shapes = ["▲", "◆", "●", "■", "★", "⬢"];
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 overflow-hidden">
      {Array.from({ length: 12 }, (_, i) => (
        <span key={i} className="absolute top-[105%]" style={{ left: `${(i * 37) % 100}%`, fontSize: 24 + ((i * 13) % 40), opacity: 0.12, color: ["#ff8ab8", "#ffb000", "#38bdf8", "#4ade80"][i % 4], animation: `drift ${18 + (i % 5) * 4}s linear ${-i * 3}s infinite` }}>
          {shapes[i % shapes.length]}
        </span>
      ))}
    </div>
  );
}
