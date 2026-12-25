"use client";
import { motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Word } from "../../lib/hindi/content";
import { shuffle, type Exercise } from "../../lib/hindi/lesson";
import { speak } from "../../lib/hindi/speech";
import { play } from "../../lib/sound";

export type GameProps = {
  ex: Exercise; english: boolean; mic: boolean;
  /** how well a word is known (0 = new) */
  box: (id: string) => number;
  onAnswer: (id: string, ok: boolean, listening?: boolean) => void;
  onMiss: () => void; onSpoken: () => void; onSentence: () => void; onDone: () => void;
};

export function useTimers() {
  const ids = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => ids.current.forEach(clearTimeout), []);
  return useCallback((fn: () => void, ms: number) => void ids.current.push(setTimeout(fn, ms)), []);
}

/** One target after another, with gentle retries: the answer is shown after two misses. */
export function useRounds({ ex, box, onAnswer, onMiss, onDone }: GameProps, opts: { listening?: boolean; say?: (w: Word) => string; fits?: (w: Word, target: Word) => boolean } = {}) {
  const [i, setI] = useState(0);
  const [misses, setMisses] = useState(0);
  const [won, setWon] = useState(false);
  const lock = useRef(false);
  const later = useTimers();
  const target = ex.words[i] ?? ex.words[0];
  const say = useCallback((slow = false) => speak(opts.say ? opts.say(target) : target.hi, slow), [target]);
  useEffect(() => { later(() => say(), 350); }, [i]);
  // fewer choices for new words, more once they are known
  const choices = useMemo(() => {
    const n = Math.min(2 + box(target.id), 4);
    return shuffle([target, ...shuffle(ex.pool.filter((w) => w.id !== target.id && w.pic !== target.pic && (opts.fits?.(w, target) ?? true))).slice(0, n - 1)]);
  }, [i]);

  function pick(id: string): boolean {
    if (lock.current) return false;
    if (id !== target.id) {
      play("wrong");
      onMiss();
      if (!misses) onAnswer(target.id, false);
      setMisses(misses + 1);
      say(true);
      return false;
    }
    lock.current = true;
    play("right");
    setWon(true);
    if (!misses) onAnswer(target.id, true, opts.listening);
    later(() => speak(target.hi), 350);
    later(() => {
      lock.current = false;
      setWon(false);
      setMisses(0);
      if (i + 1 < ex.words.length) setI(i + 1);
      else onDone();
    }, 1500);
    return true;
  }
  return { i, target, choices, misses, won, hint: misses >= 2, pick, say };
}

export function Ear({ say }: { say: (slow?: boolean) => void }) {
  return (
    <div className="flex justify-center gap-3">
      <button className="btn btn-go btn-big" onClick={() => say(false)} aria-label="Hear it again">🔊 Hear</button>
      <button className="btn btn-big" onClick={() => say(true)} aria-label="Hear it slowly">🐢 Slow</button>
    </div>
  );
}

export function Task({ title, children }: { title: string; children?: ReactNode }) {
  return <div className="grid gap-3 text-center"><h2 className="text-2xl font-extrabold">{title}</h2>{children}</div>;
}

/** Drag it onto the element marked data-drop, or just tap it. */
export function Drag({ onUse, className, label, children }: { onUse: (on?: string) => void; className?: string; label: string; children: ReactNode }) {
  const dragged = useRef(false);
  return (
    <motion.button type="button" aria-label={label} className={`touch-none ${className}`} drag dragSnapToOrigin whileDrag={{ scale: 1.15, zIndex: 40 }} whileTap={{ scale: 0.95 }}
      onPointerDown={() => (dragged.current = false)}
      onDragStart={() => (dragged.current = true)}
      onDragEnd={(_, info) => {
        const under = document.elementsFromPoint(info.point.x - window.scrollX, info.point.y - window.scrollY);
        const on = under.find((e) => (e as HTMLElement).dataset.drop !== undefined) as HTMLElement | undefined;
        if (on) onUse(on.dataset.drop);
      }}
      onClick={() => !dragged.current && onUse()}>
      {children}
    </motion.button>
  );
}

export const TILE = "grid min-h-24 cursor-pointer place-items-center rounded-3xl border-4 border-line bg-card p-2 shadow-lift transition active:scale-95";
export const RIGHT = "border-good! bg-good/15!";
export const HINT = "border-marigold! animate-pulse";
