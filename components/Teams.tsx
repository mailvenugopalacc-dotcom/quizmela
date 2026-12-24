"use client";
import { motion } from "framer-motion";
import { Crown, UserX } from "lucide-react";
import type { Words } from "../lib/i18n";
import type { TeamRow } from "../lib/rules";
import type { HostState } from "../lib/types";
import { Avatar, CountUp } from "./ui";

/** Team standings as bars that grow and swap places. The number carries the meaning, not the colour. */
export function TeamScores({ teams, t, mine, big }: { teams: TeamRow[]; t: Words; mine?: string | null; big?: boolean }) {
  const best = Math.max(1, ...teams.map((x) => x.score));
  return (
    <ol className="grid w-full gap-2" aria-label={t.teamScore}>
      {teams.map((x) => (
        <motion.li layout key={x.id} transition={{ type: "spring", stiffness: 260, damping: 26 }} className={`card px-3 py-2 ${mine === x.id ? "border-4 border-marigold" : ""} ${big ? "text-[clamp(1.25rem,2.2vw,2.5rem)]" : ""}`}>
          <p className="flex items-center gap-2 font-bold"><b className="font-display">{x.rank}</b><Avatar id={x.avatar} size={big ? 44 : 28} /><span className="min-w-0 grow truncate">{x.name}</span><span className="text-[0.7em] text-muted">{x.size} {t.players}</span><b className="font-display"><CountUp value={x.score} /></b></p>
          <div className="mt-1 h-3 overflow-hidden rounded-full bg-line" aria-hidden>
            <motion.div className="h-full rounded-full" style={{ background: x.color }} initial={{ width: 0 }} animate={{ width: `${(100 * x.score) / best}%` }} transition={{ duration: 0.9, ease: "easeOut" }} />
          </div>
        </motion.li>
      ))}
    </ol>
  );
}

/** Lobby for a team game: who is where, with the host's controls. */
export function TeamLobby({ s, t, onCommand }: { s: HostState; t: Words; onCommand?: (command: string, arg: string) => void }) {
  const groups = [{ id: null as string | null, name: t.noTeam, color: "transparent", avatar: 0, captain: null as string | null }, ...s.teams];
  return (
    <div className="grid max-h-[40vh] gap-3 overflow-y-auto p-1 sm:grid-cols-2 lg:grid-cols-4">
      {groups.map((g) => {
        const members = s.players.filter((p) => p.team === g.id);
        if (g.id === null && !members.length) return null;
        return (
          <section key={g.id ?? "none"} aria-label={g.name} className="card content-start border-t-8 p-3" style={{ borderTopColor: g.color }}>
            <h3 className="flex items-center gap-2 text-xl font-extrabold">{g.id && <Avatar id={g.avatar} size={28} />}{g.name} <span className="text-muted">{members.length}</span></h3>
            <ul className="mt-2 grid gap-1">
              {members.map((p) => (
                <motion.li layout key={p.id} initial={{ scale: 0 }} animate={{ scale: 1 }} className={`flex items-center gap-1 font-bold ${p.connected ? "" : "opacity-50"}`}>
                  <Avatar id={p.avatar} size={28} /><span className="min-w-0 grow truncate">{p.nickname}</span>
                  {g.id && !s.match && <button type="button" className={`cursor-pointer p-1 ${g.captain === p.id ? "text-accent" : "text-muted"}`} aria-pressed={g.captain === p.id} aria-label={`Make ${p.nickname} captain`} onClick={() => onCommand?.("captain", p.id)}><Crown size={18} /></button>}
                  {!s.match && <select className="input w-24! text-sm" aria-label={`Team for ${p.nickname}`} value={p.team ?? ""} onChange={(e) => e.target.value && onCommand?.("team", `${p.id}:${e.target.value}`)}>
                    <option value="" disabled>{t.team}…</option>{s.teams.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}
                  </select>}
                  <button type="button" className="cursor-pointer p-1 text-muted hover:text-link" onClick={() => onCommand?.("kick", p.id)} aria-label={`Remove ${p.nickname}`}><UserX size={18} /></button>
                </motion.li>
              ))}
            </ul>
          </section>
        );
      })}
    </div>
  );
}
