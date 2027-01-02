"use client";
import { motion } from "framer-motion";
import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from "react";
import type { Word } from "../../lib/hindi/content";
import type { Item, Level } from "../../lib/hindi/quests";
import { shuffle, type Exercise } from "../../lib/hindi/lesson";
import { speak, speakAll } from "../../lib/hindi/speech";
import { TASKS, type TaskId } from "../../lib/hindi/tasks";
import { play } from "../../lib/sound";
import { Help } from "./HowTo";
import { LANG, ML, TA } from "../../lib/lang";
import { english } from "../../lib/english";

export type GameProps = {
  ex: Exercise; english: boolean; mic: boolean;
  /** how well a word is known (0 = new) */
  box: (id: string) => number;
  onAnswer: (id: string, ok: boolean, listening?: boolean) => void;
  onMiss: () => void; onSpoken: () => void; onSentence: () => void; onDone: () => void;
  /** the task has just been said, so go straight to the word */
  quiet?: boolean;
};

export function useTimers() {
  const ids = useRef<ReturnType<typeof setTimeout>[]>([]);
  useEffect(() => () => ids.current.forEach(clearTimeout), []);
  return useCallback((fn: () => void, ms: number) => void ids.current.push(setTimeout(fn, ms)), []);
}

/** One target after another, with gentle retries: the answer is shown after two misses. */
export function useRounds({ ex, box, quiet, onAnswer, onMiss, onDone }: GameProps, opts: { task?: TaskId; listening?: boolean; say?: (w: Word) => string; fits?: (w: Word, target: Word) => boolean } = {}) {
  const [i, setI] = useState(0);
  const [misses, setMisses] = useState(0);
  const [won, setWon] = useState(false);
  const lock = useRef(false);
  const later = useTimers();
  const target = ex.words[i] ?? ex.words[0];
  const say = useCallback((slow = false) => speak(opts.say ? opts.say(target) : target.hi, slow), [target]);
  // the task is said once, before the first word
  useEffect(() => { later(() => (i || quiet ? say() : speakAll([TASKS[opts.task ?? ex.kind][0], opts.say ? opts.say(target) : target.hi])), 350); }, [i]);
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

/** The English under a line, when there is one. */
export function En({ of, en = of && english(of) }: { of?: string; en?: string }) {
  return en ? <span lang="en" data-en className="block text-base font-semibold">{en}</span> : null;
}

/** The English of a question, kept back until the child asks for it. */
export function Meaning({ of, en = of && english(of) }: { of?: string; en?: string }) {
  const [shown, setShown] = useState<string>();
  if (!en) return null;
  return shown === en
    ? <span lang="en" data-en className="block text-center text-base font-semibold">{en}</span>
    : <button type="button" data-en data-hint className="btn justify-self-center text-sm" onClick={() => setShown(en)}>💡 Hint</button>;
}

/** What to do, in Hindi, and a way to hear it again. */
export function Instruction({ task, english }: { task: TaskId; english?: boolean }) {
  const [hi, en] = TASKS[task];
  return (
    <button type="button" data-task={task} className="card grid cursor-pointer gap-0 p-3 text-center" onClick={() => speak(hi)}>
      <span className="text-2xl font-extrabold"><span aria-hidden>🔊 </span><span lang={LANG}>{hi}</span></span>
      {english && <span className="text-sm text-muted">{en}</span>}
    </button>
  );
}

/** `title` names the game for grown-ups and screen readers; the instruction is what the child follows. */
export function Task({ title, task, english, children }: { title: string; task: TaskId; english?: boolean; children?: ReactNode }) {
  return (
    <div className="grid gap-3 text-center">
      <Instruction task={task} english={english} />
      <Help id={task} />
      <h2 className={english ? "text-base font-bold text-muted" : "sr-only"}>{title}</h2>
      {children}
    </div>
  );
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

/** What a quest scene is given. */
export type Play = {
  item: Item; level: Level; won: boolean; hint: number; mic: boolean;
  /** the game plays this round itself while the child watches */ demo?: boolean; gates?: Record<string, string>;
  /** a wrong try: say what was done and what is wanted */ miss: (correction: string) => void;
  /** one step of a longer round went well */ step: () => void;
  win: (say?: string, wait?: number) => void;
};
/** ring from the second miss, bounce from the third */
export const help = (hint: number, right: boolean) => (right && hint >= 2 ? `ring-4 ring-marigold ${hint >= 3 ? "animate-bounce" : ""}` : "");
// Tamil words are long: each button keeps its word's width and the row wraps
export const CHOICE = TA || ML ? "btn min-h-16 min-w-fit flex-auto whitespace-normal text-xl" : "btn min-h-16 min-w-16 whitespace-normal text-2xl";
export const ROW = TA || ML ? "flex flex-wrap justify-center gap-2" : "grid grid-cols-3 gap-2";
