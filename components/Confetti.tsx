"use client";
import { motion } from "framer-motion";
import { useMemo } from "react";

const COLORS = ["#ffb020", "#8b5cf6", "#22c55e", "#f43f5e", "#38bdf8"];
export default function Confetti() {
  const bits = useMemo(() => Array.from({ length: 90 }, (_, i) => ({
    x: Math.random() * 100, delay: Math.random() * 1.5, time: 2.5 + Math.random() * 2, spin: Math.random() * 720 - 360, color: COLORS[i % COLORS.length],
  })), []);
  return (
    <div aria-hidden className="pointer-events-none fixed inset-0 z-50 overflow-hidden">
      {bits.map((b, i) => (
        <motion.span key={i} className="absolute h-3 w-2 rounded-sm" style={{ left: `${b.x}%`, background: b.color }}
          initial={{ top: "-5%", rotate: 0 }} animate={{ top: "105%", rotate: b.spin }}
          transition={{ duration: b.time, delay: b.delay, repeat: Infinity, ease: "linear" }} />
      ))}
    </div>
  );
}
