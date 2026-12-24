"use client";
import { motion } from "framer-motion";
import { ArrowDown, ArrowUp, Minus } from "lucide-react";
import { useEffect, useState } from "react";
import type { Rank } from "../lib/types";
import { Avatar, CountUp } from "./ui";

/** Rows start in last round's order, then slide to the new one while scores count up. */
export default function Leaderboard({ rows, me, big }: { rows: Rank[]; me?: string; big?: boolean }) {
  const [settled, setSettled] = useState(false);
  useEffect(() => { const id = setTimeout(() => setSettled(true), 700); return () => clearTimeout(id); }, []);
  const ordered = settled ? rows : [...rows].sort((a, b) => b.score - b.delta - (a.score - a.delta));
  return (
    <ol className="grid w-full gap-2">
      {ordered.map((p) => {
        const mine = p.id === me;
        return (
          <motion.li layout key={p.id} transition={{ type: "spring", stiffness: 260, damping: 26 }}
            className={`flex items-center gap-3 rounded-2xl border-2 px-3 ${big ? "py-[1.1vh] text-[clamp(1.25rem,2.2vw,2.5rem)]" : "py-2"} ${mine ? "border-rani bg-rani text-white" : p.rank === 1 ? "border-marigold bg-card" : "border-line bg-card"}`}>
            <span className={`grid size-[1.7em] shrink-0 place-content-center rounded-full font-display font-extrabold ${p.rank <= 3 ? ["bg-marigold text-ink-night", "bg-slate-300 text-ink-night", "bg-orange-300 text-ink-night"][p.rank - 1] : "bg-line"}`}>{p.rank}</span>
            <Avatar id={p.avatar} size={big ? 48 : 32} frame={p.frame} />
            <span className="min-w-0 grow truncate font-bold">{p.nickname}</span>
            <span className="flex items-center text-[0.7em] font-bold"><span className="sr-only">{p.move > 0 ? "up" : p.move < 0 ? "down" : "same place"}</span>
              {p.move > 0 ? <><ArrowUp size="1.1em" />{p.move}</> : p.move < 0 ? <><ArrowDown size="1.1em" />{-p.move}</> : <Minus size="1.1em" />}
            </span>
            {p.delta > 0 && <span className={`chip text-[0.65em] ${mine ? "border-white" : "text-accent"}`}>+{p.delta}</span>}
            <b className="font-display"><CountUp value={p.score} from={p.score - p.delta} /></b>
          </motion.li>
        );
      })}
    </ol>
  );
}
