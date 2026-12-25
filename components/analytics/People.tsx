"use client";
import { useState } from "react";
import { DataTable, Tiles, Trend } from "../charts";
import { day, Loading, percent, qs, secs, useData, type Query } from "./shared";

const signed = (v: number | null) => (v === null ? "–" : `${v > 0 ? "+" : ""}${v}`);

export default function People({ filters, report }: { filters: Query; report: (q: Query) => string }) {
  const [page, setPage] = useState(0);
  const [who, setWho] = useState("");
  const list = useData(`analytics/people?${qs(filters)}&page=${page}`);
  const one = useData(who ? `analytics/people/${encodeURIComponent(who)}?${qs(filters)}` : null);
  if (!list.data) return <Loading error={list.error} />;
  const p = one.data;
  return (
    <div className="grid gap-4">
      {who && (p ? (
        <section className="grid gap-4" aria-label={`Performance of ${p.name}`}>
          <div className="flex flex-wrap items-center gap-2">
            <h2 className="mr-auto text-2xl font-black">{p.name}</h2>
            <a className="btn" href={report({ type: "participant", person: who })}>Report</a>
            <button className="btn" onClick={() => setWho("")}>Close</button>
          </div>
          <p className="text-sm text-muted">{p.account ? "Matched by their player account." : "Matched by nickname, so anyone who used this nickname is included."} Only your own games are shown.</p>
          <Tiles items={[["Games played", p.games], ["Games completed", p.completed], ["Average score", p.avgScore], ["Best score", p.best], ["Accuracy", percent(p.accuracy)], ["Average answer time", secs(p.ms)], ["Correct", p.correct], ["Incorrect", p.incorrect], ["Unanswered", p.unanswered], ["Highest streak", p.streak], ["Improvement (points)", signed(p.improvement)]]} />
          <Trend title="Improvement over time (accuracy by game)" unit="%" max={100} data={p.timeline.filter((g: any) => g.accuracy !== null).map((g: any) => ({ label: `${day(g.at)} · ${g.title}`, value: g.accuracy }))} />
          {p.achievements.length > 0 && <p><b>Achievements in your games:</b> {p.achievements.map((a: any) => `${a.code.replace(/[_-]/g, " ")}${a.times > 1 ? ` ×${a.times}` : ""}`).join(", ")}</p>}
          <DataTable caption="Topics" columns={["Topic", "Accuracy", "Answers", "What to do"]} rows={p.topics.map((t: any) => [t.name, percent(t.accuracy), t.attempts, t.advice])} />
          <DataTable caption="Quiz history" columns={["Date", "Quiz", "Score", "Correct", "Incorrect", "Unanswered", "Accuracy"]} rows={[...p.timeline].reverse().map((g: any) => [day(g.at), g.title, g.score, g.correct, g.incorrect, g.unanswered, percent(g.accuracy)])} />
        </section>
      ) : <Loading error={one.error} />)}
      <DataTable caption={`Participants (${list.data.total})`} columns={["Name", "Games", "Average score", "Best", "Accuracy", "Average time", "Best streak", "Improvement", ""]}
        rows={list.data.rows.map((r: any) => [r.name, r.games, r.avgScore, r.best, percent(r.accuracy), secs(r.ms), r.streak, signed(r.improvement), <button key="b" className="btn" onClick={() => { setWho(r.person); scrollTo({ top: 0 }); }}>View<span className="sr-only"> {r.name}</span></button>])} />
      {list.data.total > 50 && (
        <div className="flex items-center gap-2">
          <button className="btn" disabled={!page} onClick={() => setPage(page - 1)}>Previous</button>
          <span>Page {page + 1} of {Math.ceil(list.data.total / 50)}</span>
          <button className="btn" disabled={(page + 1) * 50 >= list.data.total} onClick={() => setPage(page + 1)}>Next</button>
        </div>
      )}
    </div>
  );
}
