"use client";
import { Download } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useState } from "react";
import HostShell from "../../../../components/HostShell";
import { api } from "../../../../lib/client";
import { Avatar, Skeletons } from "../../../../components/ui";
import type { buildReport } from "../../../../lib/reports";

type Data = NonNullable<Awaited<ReturnType<typeof buildReport>>>;
const secs = (ms: number) => `${(ms / 1000).toFixed(1)}s`;
/** Players per fifth of the top score. */
const spread = (scores: number[], top: number) => ["0–20%", "20–40%", "40–60%", "60–80%", "80–100%"].map((label, i) => ({ label, value: scores.filter((s) => Math.min(4, Math.floor((5 * s) / Math.max(1, top))) === i).length }));

function Table({ head, rows }: { head: string[]; rows: React.ReactNode[][] }) {
  return (
    <div className="card overflow-x-auto p-0" tabIndex={0}>
      <table className="w-full text-left text-sm">
        <thead><tr>{head.map((h) => <th key={h} className="border-b border-line p-3">{h}</th>)}</tr></thead>
        <tbody>{rows.map((r, i) => <tr key={i} className="border-b border-line last:border-0">{r.map((c, n) => <td key={n} className="p-3">{c}</td>)}</tr>)}</tbody>
      </table>
    </div>
  );
}

function Bars({ title, data, unit, color }: { title: string; data: { label: string; value: number }[]; unit: string; color: string }) {
  const max = unit === "%" ? 100 : Math.max(1, ...data.map((d) => d.value));
  return (
    <figure className="card">
      <figcaption className="mb-3 font-display text-lg font-bold">{title}</figcaption>
      {!data.length ? <p className="text-muted">No data yet.</p> : (
        <ul className="flex h-44 items-end gap-2">
          {data.map((d) => (
            <li key={d.label} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end gap-1" aria-label={`${d.label}: ${d.value}${unit}`}>
              <span className="text-xs font-bold">{d.value}{unit}</span>
              <span aria-hidden className="w-full max-w-12 rounded-t-lg" style={{ height: `${(75 * d.value) / max}%`, minHeight: 2, background: color }} />
              <span className="w-full truncate text-center text-xs text-muted">{d.label}</span>
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}

function Report() {
  const { id } = useParams<{ id: string }>();
  const [r, setR] = useState<Data | null>(null);
  const [error, setError] = useState("");
  useEffect(() => { api<Data>(`games/${id}/report`).then(setR, (e) => setError(e.message)); }, [id]);
  if (!r) return error ? <p role="alert" className="card text-bad">{error}</p> : <Skeletons count={6} />;
  const rounds = [...new Set(r.history.map((h) => h.q_index))];
  return (
    <div className="grid gap-6">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-3xl font-extrabold">{r.title} <span className="text-base font-normal text-muted">PIN {r.pin} · {new Date(r.date).toLocaleString()}{!r.finished && " · still running"}</span></h1>
        <a className="btn btn-main" href={`/api/games/${id}/csv`} download><Download size={18} /> Export CSV</a>
      </div>
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {[["Participants", r.totalParticipants], ["Average accuracy", r.averageAccuracy === null ? "–" : `${r.averageAccuracy}%`], ["Average score", r.averageScore], ["Highest score", r.highestScore], ["Average response", secs(r.avgResponseMs)], ["Correct / incorrect", `${r.correct} / ${r.incorrect}`]].map(([label, v]) => (
          <div key={label} className="card"><p className="text-2xl font-black">{v}</p><p className="text-sm text-muted">{label}</p></div>
        ))}
      </div>
      {r.hardest && <p className="card">Most difficult: <b>Q{r.hardest.number}. {r.hardest.text}</b> ({r.hardest.accuracy}% correct)</p>}
      <div className="grid gap-4 lg:grid-cols-3">
        <Bars title="Accuracy by question" unit="%" color="#08744c" data={r.questions.filter((x) => x.accuracy !== null).map((x) => ({ label: `Q${x.number}`, value: x.accuracy! }))} />
        <Bars title="Response time by question" unit="s" color="#1d5fd1" data={r.questions.map((x) => ({ label: `Q${x.number}`, value: Math.round(x.avgResponseMs / 100) / 10 }))} />
        <Bars title="Score spread (players)" unit="" color="#c4165c" data={spread(r.players.map((p) => p.score), r.highestScore)} />
      </div>
      <h2 className="text-2xl font-extrabold">Questions</h2>
      <Table head={["#", "Question", "Accuracy", "Correct", "Incorrect", "No answer", "Avg time"]}
        rows={r.questions.map((x) => [x.number, x.text,
          x.accuracy === null ? (x.skipped ? "Skipped" : "Poll") : <div className="flex items-center gap-2"><div className="h-2 w-24 rounded bg-line"><div className="h-2 rounded bg-good" style={{ width: `${x.accuracy}%` }} /></div>{x.accuracy}%</div>,
          x.correct ?? "–", x.incorrect ?? "–", x.noAnswer, secs(x.avgResponseMs)])} />
      {r.questions.filter((x) => x.votes).map((x) => (
        <section key={x.number} className="grid gap-2">
          <h2 className="text-2xl font-extrabold">Who voted what: Q{x.number}. {x.text}</h2>
          <Table head={["Option", "Voters"]} rows={x.votes!.map((v) => [v.option, v.names.join(", ") || "–"])} />
        </section>
      ))}
      <h2 className="text-2xl font-extrabold">Players</h2>
      <Table head={["Rank", "Nickname", "Score", "Correct", "Incorrect", "Answered", "Avg time", "Best streak"]}
        rows={r.players.map((p) => [p.rank, <span key="n" className="flex items-center gap-2"><Avatar id={p.avatar} size={28} />{p.nickname}</span>, p.score, p.correct, p.incorrect, p.answered, secs(p.avgResponseMs), p.best_streak])} />
      <h2 className="text-2xl font-extrabold">Leaderboard history (top 5)</h2>
      <Table head={["After question", "Standings"]} rows={rounds.map((i) => [i + 1, r.history.filter((h) => h.q_index === i).map((h) => `${h.rank}. ${h.nickname} (${h.score})`).join(" · ")])} />
    </div>
  );
}

export default function Page() {
  return <HostShell><Report /></HostShell>;
}
