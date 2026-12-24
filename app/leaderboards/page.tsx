"use client";
import { useEffect, useState } from "react";
import { Table } from "../../components/Bracket";
import PlayerShell from "../../components/PlayerShell";
import { Avatar, Skeletons } from "../../components/ui";
import { api } from "../../lib/client";
import type { TournamentView } from "../../lib/tournaments";

type Row = { nickname: string; avatar: number; frame?: string; games: number; wins: number; points: number; rank: number; me: boolean };
type Board = { rows: Row[]; total: number; page: number; pageSize: number };
const SCOPES = { global: "Everyone", friends: "Friends", org: "My school", teams: "Teams", tournament: "Tournament" };
const PERIODS = { day: "Today", week: "This week", month: "This month", all: "All time" };
const NOTE: Record<string, string> = {
  global: "Only players who chose to be listed appear here. Switch that on in your profile.",
  friends: "You and the friends you added with a code.",
  org: "Everyone in your school or organisation. Join one from your profile.",
  teams: "Teams from games you hosted or played in.",
  tournament: "Standings of a tournament you organize or play in.",
};

function Boards() {
  const [scope, setScope] = useState<keyof typeof SCOPES>("global");
  const [period, setPeriod] = useState<keyof typeof PERIODS>("week");
  const [category, setCategory] = useState("");
  const [competition, setCompetition] = useState("");
  const [page, setPage] = useState(1);
  const [code, setCode] = useState("");
  const [options, setOptions] = useState<{ categories: string[]; tournaments: { name: string; code: string }[] }>({ categories: [], tournaments: [] });
  const [board, setBoard] = useState<Board | null>(null);
  const [cup, setCup] = useState<TournamentView | null>(null);
  const [error, setError] = useState("");

  useEffect(() => { api("leaderboard-filters").then((o) => { setOptions(o); setCode(o.tournaments[0]?.code ?? ""); }, (e) => setError(e.message)); }, []);
  useEffect(() => {
    let current = true; // a slower, older request must not overwrite a newer one
    setError(""); setBoard(null); setCup(null);
    if (scope === "tournament") {
      if (code) api<TournamentView>(`t/${code}`).then((v) => current && setCup(v), (e) => current && setError(e.message));
    } else {
      api<Board>(`leaderboard?${new URLSearchParams({ scope, period, category, competition: scope === "teams" && competition === "solo" ? "" : competition, page: String(page) })}`)
        .then((b) => current && setBoard(b), (e) => current && setError(e.message));
    }
    return () => { current = false; };
  }, [scope, period, category, competition, page, code]);
  const pick = <T,>(set: (v: T) => void) => (v: T) => { set(v); setPage(1); };

  return (
    <>
      <h1 className="text-3xl font-extrabold">Leaderboards</h1>
      <div role="group" aria-label="Whose ranking" className="flex flex-wrap gap-2">
        {Object.entries(SCOPES).map(([k, label]) => <button key={k} className={`btn ${scope === k ? "btn-main" : ""}`} aria-pressed={scope === k} onClick={() => pick(setScope)(k as keyof typeof SCOPES)}>{label}</button>)}
      </div>
      {scope === "tournament" ? (
        <select className="input max-w-sm" aria-label="Tournament" value={code} onChange={(e) => setCode(e.target.value)}>
          {!options.tournaments.length && <option value="">You are not in any tournament yet</option>}
          {options.tournaments.map((t) => <option key={t.code} value={t.code}>{t.name}</option>)}
        </select>
      ) : (
        <div className="flex flex-wrap gap-2">
          <select className="input w-40!" aria-label="Period" value={period} onChange={(e) => pick(setPeriod)(e.target.value as keyof typeof PERIODS)}>{Object.entries(PERIODS).map(([k, l]) => <option key={k} value={k}>{l}</option>)}</select>
          <select className="input w-44!" aria-label="Category" value={category} onChange={(e) => pick(setCategory)(e.target.value)}><option value="">All categories</option>{options.categories.map((c) => <option key={c}>{c}</option>)}</select>
          <select className="input w-44!" aria-label="Competition type" value={competition} onChange={(e) => pick(setCompetition)(e.target.value)}>
            <option value="">All competitions</option>{scope !== "teams" && <option value="solo">Solo games</option>}<option value="team">Team battles</option><option value="tournament">Tournaments</option>
          </select>
        </div>
      )}
      <p className="text-sm text-muted">{NOTE[scope]}</p>
      {error && <p role="alert" className="card text-bad">{error}</p>}
      {!error && !board && !cup && (scope !== "tournament" || code) && <Skeletons />}
      {cup && (cup.standings.length ? <Table view={cup} /> : <p className="card text-muted">No results yet.</p>)}
      {board && (board.rows.length ? (
        <>
          <ol className="grid gap-2">
            {board.rows.map((r, i) => (
              <li key={i} className={`card flex items-center gap-3 p-3 ${r.me ? "border-4 border-marigold" : ""}`}>
                <b className="w-10 font-display text-2xl">{r.rank}</b><Avatar id={r.avatar} size={36} frame={r.frame} />
                <span className="min-w-0 grow"><b className="block truncate">{r.nickname}{r.me && " (you)"}</b><span className="text-sm text-muted">{r.games} games · {r.wins} wins</span></span>
                <b className="font-display text-xl tabular-nums">{r.points}</b>
              </li>
            ))}
          </ol>
          {board.total > board.pageSize && (
            <div className="flex items-center justify-center gap-3">
              <button className="btn" disabled={board.page <= 1} onClick={() => setPage(board.page - 1)}>Previous</button>
              <span>Page {board.page} of {Math.ceil(board.total / board.pageSize)}</span>
              <button className="btn" disabled={board.page * board.pageSize >= board.total} onClick={() => setPage(board.page + 1)}>Next</button>
            </div>
          )}
        </>
      ) : <p className="card text-muted">Nothing to rank for these filters yet.</p>)}
    </>
  );
}

export default function Page() {
  return <PlayerShell><Boards /></PlayerShell>;
}
