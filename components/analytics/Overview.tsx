"use client";
import { Bars, Columns, DataTable, Empty, Outcomes, Tiles, Trend } from "../charts";
import { day, Loading, percent, qs, secs, useData, type Query } from "./shared";

/** Totals for whatever is selected. With one quiz chosen it becomes that quiz's page. */
export default function Overview({ filters, openQuiz }: { filters: Query; openQuiz: (id: string) => void }) {
  const one = !!filters.quiz;
  const { data: d, error } = useData(`analytics/overview?${qs(filters)}`);
  const q = useData(one ? `analytics/questions?${qs(filters)}` : null);
  const p = useData(one ? `analytics/people?${qs(filters)}` : null);
  if (!d) return <Loading error={error} />;
  const o = d.overview;
  if (!o.games) return <Empty text="No finished games match these filters. Host a game, or widen the filters." />;
  const trend = d.sessions.filter((s: any) => s.accuracy !== null).map((s: any, i: number) => ({ label: `${i + 1}. ${day(s.at)} · ${s.title}`, value: s.accuracy }));
  const sets = ["easy", "medium", "hard"].map((level) => {
    const mine = (q.data?.all ?? []).filter((x: any) => x.difficulty === level);
    const attempts = mine.reduce((n: number, x: any) => n + x.attempts, 0);
    return { label: { easy: "Set as beginner", medium: "Set as intermediate", hard: "Set as advanced" }[level]!, attempts, value: attempts ? Math.round((1000 * mine.reduce((n: number, x: any) => n + x.correct, 0)) / attempts) / 10 : 0 };
  }).filter((x) => x.attempts);
  return (
    <div className="grid gap-4">
      <Tiles items={[
        ...(one ? [["Times played", o.games], ["Participants", o.participants], ["Average score", o.avgScore], ["Highest score", o.highScore], ["Lowest score", o.lowScore]]
          : [["Quizzes created", o.quizzes], ["Games hosted", o.games], ["Participants", o.participants], ["Active players", o.active], ["Questions answered", o.answered]]) as [string, number][],
        ["Average accuracy", percent(o.accuracy)], ["Average answer time", secs(o.ms)], ["Completion rate", percent(o.completionRate)],
      ]} />
      <p className="text-sm text-muted">Accuracy counts an unanswered question as wrong. Participants are places taken in games; active players are different people who answered. Completion means a player answered everything they were asked.</p>
      <div className="grid gap-4 lg:grid-cols-2">
        <Trend title="Accuracy by game" unit="%" max={100} data={trend} />
        <Trend title="Players per game" data={d.sessions.map((s: any, i: number) => ({ label: `${i + 1}. ${day(s.at)} · ${s.title}`, value: s.players }))} />
        <Outcomes title="What happened to questions" correct={o.correct} incorrect={o.incorrect} unanswered={o.unanswered} />
        <Columns title="Score distribution (players per score band)" data={d.bands.map((b: any) => ({ label: `${b.from}–${b.to}`, value: b.players }))} />
        {one && q.data && <Bars title="Accuracy by question" unit="%" max={100} data={q.data.all.filter((x: any) => x.accuracy !== null).map((x: any) => ({ label: x.text, value: x.accuracy }))} />}
        {one && q.data && <Bars title="Accuracy by the difficulty you set" unit="%" max={100} data={sets} />}
        {one && p.data && <Bars title="Participant ranking by accuracy (top 15)" unit="%" max={100} data={p.data.rows.filter((r: any) => r.accuracy !== null).slice(0, 15).map((r: any) => ({ label: r.name, value: r.accuracy }))} />}
      </div>
      <DataTable caption={one ? "Sessions of this quiz" : "Games"} columns={["Date", "Quiz", "PIN", "Players", "Average score", "Accuracy", "Unanswered", "Average time", "Completed"]}
        rows={[...d.sessions].reverse().map((s: any) => [day(s.at), s.title, <a key="r" className="underline" href={`/host/report/${s.id}`}>{s.pin}</a>, s.players, s.avgScore, percent(s.accuracy), s.unanswered, secs(s.ms), percent(s.completionRate)])} />
      {!one && <DataTable caption="Quizzes" columns={["Quiz", "Times played", "Participants", "Accuracy", "Average time", ""]}
        rows={d.quizzes.map((z: any) => [z.title, z.games, z.participants, percent(z.accuracy), secs(z.ms), z.id && <button key="o" className="btn" onClick={() => openQuiz(z.id)}>Open</button>])} />}
    </div>
  );
}
