"use client";
import { motion } from "framer-motion";
import type { Guide } from "../../lib/hindi/content";

export type Mood = "happy" | "cheer" | "oops";
export const NAMES: Record<Guide, string> = { mor: "Mayura", elephant: "Gaju", monkey: "Chiku", parrot: "Mithu", tiger: "Sheru", robot: "Robo" };

/** Six original characters drawn in code. */
export default function Buddy({ who, mood = "happy", hat = "", size = 96, act = "" }: { who: Guide; mood?: Mood; hat?: string; size?: number; act?: string }) {
  const skin = { mor: "#0e7490", elephant: "#8da0b8", monkey: "#a0663a", parrot: "#22a447", tiger: "#f59e0b", robot: "#a5b4fc" }[who];
  const moves: Record<string, any> = {
    aao: { scale: [1, 1.35, 1] }, jaao: { x: [0, 90, 0] }, baitho: { y: [0, 28, 28], scaleY: [1, 0.7, 0.7] }, utho: { y: [28, -12, 0], scaleY: [0.7, 1.08, 1] }, dekho: { rotate: [0, -18, 18, 0] },
  };
  return (
    <motion.div aria-hidden className="relative inline-block shrink-0" style={{ width: size, height: size }} key={act}
      animate={moves[act] ?? (mood === "cheer" ? { y: [0, -14, 0, -8, 0] } : { y: [0, -3, 0] })} transition={{ duration: act ? 1.4 : mood === "cheer" ? 0.8 : 3, repeat: act || mood === "cheer" ? 0 : Infinity }}>
      <svg viewBox="0 0 100 100" width={size} height={size}>
        {who === "mor" && [-60, -30, 0, 30, 60].map((a) => (
          <g key={a} transform={`rotate(${a} 50 62)`}><ellipse cx="50" cy="20" rx="9" ry="20" fill="#15803d" /><circle cx="50" cy="12" r="5" fill="#ffb000" /><circle cx="50" cy="12" r="2.4" fill="#1d4ed8" /></g>
        ))}
        {who === "elephant" && <><ellipse cx="17" cy="52" rx="17" ry="24" fill="#7689a3" /><ellipse cx="83" cy="52" rx="17" ry="24" fill="#7689a3" /></>}
        {who === "monkey" && <><circle cx="16" cy="54" r="13" fill="#a0663a" /><circle cx="84" cy="54" r="13" fill="#a0663a" /><circle cx="16" cy="54" r="7" fill="#f3c9a0" /><circle cx="84" cy="54" r="7" fill="#f3c9a0" /></>}
        {who === "tiger" && <><circle cx="24" cy="28" r="12" fill="#f59e0b" /><circle cx="76" cy="28" r="12" fill="#f59e0b" /></>}
        {who === "parrot" && <path d="M42 26 Q46 2 60 8 Q54 16 58 26Z" fill="#dc2626" />}
        {who === "robot" ? <><rect x="48" y="10" width="4" height="16" fill="#6366f1" /><circle cx="50" cy="10" r="5" fill="#ffb000" /><rect x="18" y="24" width="64" height="62" rx="14" fill={skin} /></> : <circle cx="50" cy="57" r="33" fill={skin} />}
        {who === "monkey" && <ellipse cx="50" cy="64" rx="25" ry="23" fill="#f3c9a0" />}
        {who === "tiger" && <path d="M50 25v12M36 28l4 10M64 28l-4 10M18 55h10M82 55h-10" stroke="#3b2106" strokeWidth="4" strokeLinecap="round" />}
        {[37, 63].map((x) => <g key={x}><circle cx={x} cy="50" r="8" fill="#fff" />{mood === "cheer" ? <path d={`M${x - 5} 52q5 -8 10 0`} stroke="#17102e" strokeWidth="3" fill="none" strokeLinecap="round" /> : <circle cx={x} cy="51" r="4" fill="#17102e" />}</g>)}
        {who === "elephant" ? <path d="M50 58 q2 22 -8 28 q-6 3 -8 -3" stroke="#7689a3" strokeWidth="10" fill="none" strokeLinecap="round" />
          : who === "parrot" || who === "mor" ? <path d="M42 62 Q50 56 58 62 L50 76Z" fill={who === "parrot" ? "#dc2626" : "#ffb000"} />
          : mood === "cheer" ? <path d="M38 66 q12 18 24 0Z" fill="#7f1d1d" /> : mood === "oops" ? <circle cx="50" cy="71" r="5" fill="#7f1d1d" />
          : <path d="M38 68 q12 11 24 0" stroke="#3b2106" strokeWidth="3.5" fill="none" strokeLinecap="round" />}
      </svg>
      {hat && <span className="absolute -top-2 left-1/2 -translate-x-1/2" style={{ fontSize: size * 0.34 }}>{hat}</span>}
    </motion.div>
  );
}

export function Monster({ mouth }: { mouth: "open" | "yum" | "no" }) {
  return (
    <svg viewBox="0 0 120 120" className="h-40 w-40" aria-hidden>
      <path d="M22 30 L12 6 L40 22Z M98 30 L108 6 L80 22Z" fill="#ffb000" />
      <ellipse cx="60" cy="68" rx="52" ry="48" fill="#8b5cf6" />
      {[38, 60, 82].map((x, i) => <g key={x}><circle cx={x} cy={i === 1 ? 36 : 44} r="9" fill="#fff" /><circle cx={x} cy={i === 1 ? 38 : 46} r="4" fill="#17102e" /></g>)}
      {mouth === "yum" ? <><path d="M30 76 q30 30 60 0" stroke="#3b0764" strokeWidth="6" fill="none" strokeLinecap="round" /><ellipse cx="72" cy="90" rx="9" ry="7" fill="#fb7185" /></>
        : mouth === "no" ? <path d="M32 90 q14 -12 28 0 t28 0" stroke="#3b0764" strokeWidth="6" fill="none" strokeLinecap="round" />
        : <><ellipse cx="60" cy="86" rx="32" ry="22" fill="#3b0764" /><path d="M36 72l7 10 7-11 8 10 8-10 7 11 7-10" fill="#fff" /></>}
    </svg>
  );
}
