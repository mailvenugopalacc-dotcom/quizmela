"use client";
import { AnimatePresence, motion } from "framer-motion";
import { Trophy } from "lucide-react";
import { useRef, useState } from "react";
import type { TournamentView } from "../lib/tournaments";
import { Avatar } from "./ui";

// the public page gets `disputed`; the organizer gets the text and the game
type M = Omit<TournamentView["matches"][number], "dispute" | "sessionId"> & { dispute?: string; disputed?: boolean; sessionId?: string | null };
const STATUS: Record<string, string> = { pending: "Waiting", ready: "Ready", live: "Playing now", done: "Finished", bye: "Walkover", void: "Not needed" };

/** One column per round, winners' and losers' sides separately. `actions` adds the viewer's own controls under the chosen match. */
export default function Bracket({ view, actions, mine }: { view: Omit<TournamentView, "matches"> & { matches: M[] }; actions?: (m: M) => React.ReactNode; mine?: string | null }) {
  const [chosen, setChosen] = useState<string | null>(null);
  const columns = useRef(new Map<string, HTMLElement>());
  const entry = (id: string | null) => view.entries.find((e) => e.id === id);
  const sections = [["W", view.format === "double" ? "Winners' bracket" : ""], ["L", "Losers' bracket"], ["F", "Grand final"], ["RR", ""], ["R", ""]] as const;
  const rounds = sections.flatMap(([bracket]) => [...new Set(view.matches.filter((m) => m.bracket === bracket).map((m) => m.round))].map((round) => ({ bracket, round, key: `${bracket}${round}` })));
  const titleOf = (bracket: string, round: number) => view.matches.find((m) => m.bracket === bracket && m.round === round)!.label.split(",")[0];
  const champ = entry(view.championId);
  const jump = (key: string) => columns.current.get(key)?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", inline: "center", block: "nearest" });

  const side = (m: M, id: string | null, none: boolean, score: number | null) => {
    const e = entry(id);
    const won = !!id && m.winner === id && (m.status === "done" || m.status === "bye");
    return (
      <span className={`flex items-center gap-2 rounded-xl px-2 py-1 ${won ? "bg-marigold font-extrabold text-ink-night" : ""} ${id && id === mine ? "underline decoration-rani decoration-4" : ""}`}>
        {e ? <Avatar id={e.avatar} size={24} /> : <span className="size-6 rounded-full border border-dashed border-line" />}
        <span className="min-w-0 grow truncate">{e?.name ?? (none ? "Bye" : "To be decided")}</span>
        {won && <span className="sr-only">winner</span>}
        {score !== null && <b className="tabular-nums">{score}</b>}
      </span>
    );
  };

  return (
    <div className="grid gap-3">
      {rounds.length > 1 && (
        <div role="group" aria-label="Jump to round" className="flex flex-wrap gap-2">
          {rounds.map((r) => <button key={r.key} className="btn text-sm" onClick={() => jump(r.key)}>{titleOf(r.bracket, r.round)}</button>)}
          {champ && <button className="btn text-sm" onClick={() => jump("champion")}>Winner</button>}
        </div>
      )}
      {sections.map(([bracket, heading]) => {
        const here = rounds.filter((r) => r.bracket === bracket);
        if (!here.length) return null;
        return (
          <section key={bracket} className="grid gap-2">
            {heading && <h3 className="text-lg font-extrabold">{heading}</h3>}
            <div className="flex gap-4 overflow-x-auto p-1 pb-3">
              {here.map((r) => (
                <div key={r.key} ref={(el) => { if (el) columns.current.set(r.key, el); }} className="flex w-64 shrink-0 flex-col gap-3">
                  <h4 className="font-bold text-muted">{titleOf(bracket, r.round)}</h4>
                  <ul className="flex grow flex-col justify-around gap-3">
                    {view.matches.filter((m) => m.bracket === bracket && m.round === r.round && m.status !== "void").map((m) => (
                      <motion.li layout key={m.id} className={`card grid gap-1 p-2 ${m.status === "live" ? "border-4 border-rani" : ""}`}>
                        <button type="button" className="flex cursor-pointer items-center justify-between gap-2 px-1 text-left text-sm font-semibold text-muted" aria-expanded={chosen === m.id} onClick={() => setChosen(chosen === m.id ? null : m.id)}>
                          <span>{m.label}</span><span>{STATUS[m.status]}{m.disputed || m.dispute ? " · disputed" : ""}</span>
                        </button>
                        {m.bracket === "R"
                          ? (m.results ?? []).slice(0, chosen === m.id ? 100 : 3).map((x, i) => (
                              <span key={x.entry} className={`flex items-center gap-2 rounded-xl px-2 py-1 ${i === 0 ? "bg-marigold font-extrabold text-ink-night" : ""}`}><Avatar id={entry(x.entry)?.avatar ?? 0} size={24} /><span className="min-w-0 grow truncate">{entry(x.entry)?.name}</span><b className="tabular-nums">{x.score} · +{x.points}</b></span>
                            ))
                          : <>{side(m, m.a, m.aNone, m.aScore)}{side(m, m.b, m.bNone, m.bScore)}</>}
                        <AnimatePresence initial={false}>
                          {chosen === m.id && (
                            <motion.div initial={{ height: 0, opacity: 0 }} animate={{ height: "auto", opacity: 1 }} exit={{ height: 0, opacity: 0 }} className="grid gap-2 overflow-hidden px-1 text-sm">
                              {m.scheduledAt && <p>Scheduled: {new Date(m.scheduledAt).toLocaleString()}</p>}
                              {m.note && <p>{m.note}</p>}
                              {actions?.(m)}
                            </motion.div>
                          )}
                        </AnimatePresence>
                      </motion.li>
                    ))}
                  </ul>
                </div>
              ))}
              {champ && bracket === rounds.at(-1)!.bracket && (
                <div ref={(el) => { if (el) columns.current.set("champion", el); }} className="grid w-56 shrink-0 content-center justify-items-center gap-2 text-center">
                  <h4 className="font-bold text-muted">Winner</h4>
                  <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring" }} className="card grid justify-items-center gap-2 border-4 border-marigold">
                    <Trophy aria-hidden size={40} className="text-accent" /><Avatar id={champ.avatar} size={72} /><p className="text-xl font-extrabold break-words">{champ.name}</p>
                  </motion.div>
                </div>
              )}
            </div>
          </section>
        );
      })}
    </div>
  );
}

export function Table({ view, mine }: { view: Omit<TournamentView, "matches">; mine?: string | null }) {
  if (!view.standings.length) return null;
  const points = view.format !== "single" && view.format !== "double";
  return (
    <div className="card overflow-x-auto p-3">
      <table className="w-full text-left">
        <caption className="sr-only">Standings</caption>
        <thead><tr className="text-muted"><th className="p-1">#</th><th>Name</th><th>Played</th><th>Won</th>{view.format === "round_robin" && <><th>Drawn</th><th>Lost</th></>}{points && <th>Points</th>}<th>Score</th></tr></thead>
        <tbody>
          {view.standings.map((r) => {
            const e = view.entries.find((x) => x.id === r.entry)!;
            return (
              <tr key={r.entry} className={`border-t border-line ${mine === r.entry ? "font-extrabold" : ""}`}>
                <td className="p-1 font-display font-extrabold">{r.rank}</td>
                <td><span className="flex items-center gap-2"><Avatar id={e.avatar} size={24} />{e.name}{e.status === "withdrawn" && <span className="chip">withdrawn</span>}</span></td>
                <td>{r.played}</td><td>{r.wins}</td>{view.format === "round_robin" && <><td>{r.draws}</td><td>{r.losses}</td></>}{points && <td><b>{r.points}</b></td>}<td>{r.scored}</td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
