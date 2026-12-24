"use client";
import { motion } from "framer-motion";
import Link from "next/link";
import type { Words } from "../lib/i18n";
import type { Reward } from "../lib/types";
import { CountUp } from "./ui";

/** What a signed-in player took away from the game: XP, a new level, and each achievement as it unlocks. */
export default function RewardCard({ reward, t }: { reward: Reward; t: Words }) {
  return (
    <section aria-label={t.xp} className="grid gap-2 text-center">
      <motion.p initial={{ scale: 0.5, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={{ type: "spring" }} className="font-display text-4xl font-extrabold text-accent">+<CountUp value={reward.xp} /> {t.xp}</motion.p>
      <p className="font-bold">{t.level} {reward.level} · {reward.total} {t.xp}</p>
      {reward.levelUp && <motion.p initial={{ scale: 0 }} animate={{ scale: [0, 1.3, 1] }} transition={{ delay: 0.5 }} role="status" className="mx-auto rounded-full bg-rani px-5 py-1.5 font-display text-xl font-extrabold text-white">⬆ {t.levelUp}</motion.p>}
      <ul className="grid gap-2">
        {reward.unlocked.map((a, i) => (
          <motion.li key={a.code} initial={{ rotateX: 90, opacity: 0 }} animate={{ rotateX: 0, opacity: 1 }} transition={{ delay: 0.8 + i * 0.5, type: "spring" }} className="card flex items-center gap-3 border-4 border-marigold p-3 text-left">
            <motion.span className="text-4xl" aria-hidden initial={{ scale: 0 }} animate={{ scale: [0, 1.6, 1] }} transition={{ delay: 1 + i * 0.5 }}>{a.icon}</motion.span>
            <span><b className="block">{t.unlocked}: {a.name}</b><span className="text-sm text-muted">{a.description} · {a.rarity} · +{a.xp} {t.xp}</span></span>
          </motion.li>
        ))}
      </ul>
      <Link className="btn" href="/profile">{t.profile}</Link>
    </section>
  );
}
