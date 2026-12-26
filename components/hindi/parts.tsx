"use client";
// Pieces every Hindi adventure game is made from.
import { motion } from "framer-motion";
import { useRef, useState } from "react";
import { shuffle } from "../../lib/hindi/lesson";
import { speak } from "../../lib/hindi/speech";
import { play } from "../../lib/sound";

/** `good` moves on (with what was learnt); `bad` counts a miss. */
export type Round<T> = { data: T; good: (why: string) => void; bad: (why?: string) => void };

/** Drag onto anything marked data-drop, or tap (which picks it up). */
export function Drag({ children, on, pick, drop, label }: { children: React.ReactNode; on: boolean; pick: () => void; drop: (to: string) => void; label?: string }) {
  const dragged = useRef(false);
  return (
    <motion.button type="button" drag dragSnapToOrigin whileDrag={{ scale: 1.1, zIndex: 20 }} aria-pressed={on} aria-label={label}
      className={`btn relative touch-none whitespace-normal text-2xl ${on ? "border-4 border-rani!" : ""}`}
      onPointerDown={() => (dragged.current = false)}
      onDragStart={() => (dragged.current = true)}
      onDragEnd={(e) => {
        const { clientX, clientY } = e as PointerEvent;
        // the button being dragged is on top, so look through it
        const to = document.elementsFromPoint(clientX, clientY).find((x) => x.hasAttribute("data-drop"));
        if (to) drop(to.getAttribute("data-drop")!);
      }}
      onClick={() => { if (!dragged.current) pick(); }}>
      {children}
    </motion.button>
  );
}

/** Make a word (or, with a space as `gap`, a sentence) from tiles. */
export function Builder({ answer, parts, extra, gap = "", good, bad }: { answer: string; parts: string[]; extra: string[]; gap?: string; good: () => void; bad: () => void }) {
  const [tiles] = useState(() => shuffle([...parts, ...extra]));
  const [used, setUsed] = useState<number[]>([]);
  const made = used.map((i) => tiles[i]).join(gap);
  return (
    <div className="grid justify-items-center gap-3">
      <output aria-label="Your word" className={`min-h-14 min-w-40 rounded-2xl border-2 border-dashed border-line px-4 text-center ${gap ? "text-2xl" : "text-4xl"}`}>{made}</output>
      <div className="flex flex-wrap justify-center gap-2">{tiles.map((tile, i) => <button type="button" key={`${tile}${i}`} data-tile={tile} disabled={used.includes(i)} className="btn whitespace-normal text-2xl disabled:opacity-30" onClick={() => { play("tick"); setUsed([...used, i]); }}>{tile}</button>)}</div>
      <div className="flex gap-2">
        <button type="button" className="btn" disabled={!used.length} onClick={() => setUsed(used.slice(0, -1))}>⌫ Undo</button>
        <button type="button" className="btn btn-go" disabled={!used.length} onClick={() => { if (made === answer) { speak(answer); good(); } else { setUsed([]); bad(); } }}>✓ Check</button>
      </div>
    </div>
  );
}
