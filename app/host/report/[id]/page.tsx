"use client";
import { Download } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import HostShell from "../../../../components/HostShell";
import { api } from "../../../../lib/client";
import type { buildReport } from "../../../../lib/reports";

type Data = NonNullable<Awaited<ReturnType<typeof buildReport>>>;
const secs = (ms: number) => `${(ms / 1000).toFixed(1)}s`;

function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="card overflow-x-auto p-0">
      <table className="w-full text-left text-sm">
        <thead><tr>{head.map((h) => <th key={h} className="border-b border-line p-3">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-b border-line last:border-0">{r.map((c, n) => <td key={n} className="p-3">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function Report() {
  const { id } = useParams<{ id: string }>();
  const [r, setR] = useState<Data | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { api<Data>(`games/${id}/report`).then(setR, (e) => setError(e.message)); }, [id]);
  if (!r) return <p className={error ? "text-rose-600" : "text-muted"}>{error || "Loading…"}</p>;
  const rounds = [...new Set(r.history.map((h) => h.q_index))];
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-2xl font-black">{r.title} <span className="text-base font-normal text-muted">PIN {r.pin} · {new Date(r.date).toLocaleString()}{!r.finished && " · still running"}</span></h1>
        <a className="btn btn-main" href={`/api/games/${id}/csv`} download><Download size={18} /> Export CSV</a>
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-5">
        {[["Participants", r.totalParticipants], ["Average score", r.averageScore], ["Highest score", r.highestScore], ["Average response", secs(r.avgResponseMs)], ["Correct / incorrect", `${r.correct} / ${r.incorrect}`]].map(([label, v]) => (
          <div key={label} className="card"><p className="text-2xl font-black">{v}</p><p className="text-sm text-muted">{label}</p></div>
        ))}
      </div>
      {r.hardest && <p className="card">Most difficult: <b>Q{r.hardest.number}. {r.hardest.text}</b> ({r.hardest.accuracy}% correct)</p>}
      <h2 className="text-xl font-black">Questions</h2>
      <Table head={["#", "Question", "Accuracy", "Correct", "Incorrect", "No answer", "Avg time"]}
        rows={r.questions.map((x) => [x.number, x.text,
          x.accuracy === null ? "Poll" : <div className="flex items-center gap-2"><div className="h-2 w-24 rounded bg-line"><div className="h-2 rounded bg-emerald-500" style={{ width: `${x.accuracy}%` }} /></div>{x.accuracy}%</div>,
          x.correct ?? "–", x.incorrect ?? "–", x.noAnswer, secs(x.avgResponseMs)])} />
      <h2 className="text-xl font-black">Players</h2>
      <Table head={["Rank", "Nickname", "Score", "Correct", "Incorrect", "Answered", "Avg time", "Best streak"]}
        rows={r.players.map((p) => [p.rank, p.nickname, p.score, p.correct, p.incorrect, p.answered, secs(p.avgResponseMs), p.best_streak])} />
      <h2 className="text-xl font-black">Leaderboard history (top 5)</h2>
      <Table head={["After question", "Standings"]} rows={rounds.map((i) => [i + 1, r.history.filter((h) => h.q_index === i).map((h) => `${h.rank}. ${h.nickname} (${h.score})`).join(" · ")])} />
    </div>
  );
}

export default function Page() {
  return <HostShell><Report /></HostShell>;
}
