"use client";
import { Bars, DataTable, Empty } from "../charts";
import { Loading, percent, qs, secs, useData, type Query } from "./shared";

const LEVEL = { easy: "Easy", medium: "Medium", hard: "Hard" } as const;
const SET = { easy: "Beginner", medium: "Intermediate", hard: "Advanced" } as const;

export default function Questions({ filters }: { filters: Query }) {
  const { data: d, error } = useData(`analytics/questions?${qs(filters)}`);
  if (!d) return <Loading error={error} />;
  if (!d.all.length) return <Empty />;
  const find = (key: string | null) => d.all.find((x: any) => x.key === key);
  const rows = [...d.all].sort((a: any, b: any) => (a.accuracy ?? 101) - (b.accuracy ?? 101));
  const highlights: [string, any, string][] = [
    ["Hardest", find(d.hardest), `${find(d.hardest)?.accuracy}% right`],
    ["Easiest", find(d.easiest), `${find(d.easiest)?.accuracy}% right`],
    ["Most misunderstood", find(d.misunderstood), `many chose "${find(d.misunderstood)?.topWrong?.text}"`],
    ["Unusually slow", find(d.slow[0]), `${secs(find(d.slow[0])?.avgMs)} on average${d.slow.length > 1 ? `, and ${d.slow.length - 1} more` : ""}`],
    ["Possibly ambiguous", find(d.ambiguous[0]), `a wrong answer is as popular as the right one${d.ambiguous.length > 1 ? `, and ${d.ambiguous.length - 1} more` : ""}`],
  ];
  const flagged = rows.filter((x: any) => x.flags.length);
  return (
    <div className="grid gap-4">
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {highlights.map(([label, x, why]) => <li key={label} className="card grid content-start gap-1 p-3"><h2 className="text-sm font-bold text-muted">{label}</h2>{x ? <><p className="font-semibold break-words">{x.text}</p><p className="text-sm">{why}</p></> : <p className="text-sm text-muted">None found</p>}</li>)}
      </ul>
      {flagged.length > 0 && (
        <section className="card grid gap-2">
          <h2 className="text-lg font-bold">Worth a human look ({flagged.length})</h2>
          <p className="text-sm text-muted">These are hints from the numbers, not verdicts. A low score alone does not make a question bad.</p>
          <ul className="grid gap-2">{flagged.map((x: any) => <li key={x.key}><p className="font-semibold">{x.text}</p><ul className="list-disc pl-5 text-sm">{x.flags.map((f: string) => <li key={f}>{f}</li>)}</ul></li>)}</ul>
        </section>
      )}
      <DataTable caption="Every question, hardest first" columns={["Question", "You set", "Players found it", "Difficulty index", "Attempts", "Correct", "Incorrect", "Unanswered", "Accuracy", "Average time", "Median time"]}
        rows={rows.map((x: any) => [
          <details key="d" className="min-w-64"><summary className="cursor-pointer font-semibold">{x.text}</summary>
            {x.options.length ? <Bars title="Answers chosen (✓ right answer)" data={x.options.map((o: any) => ({ label: `${o.correct ? "✓ " : ""}${o.text}`, value: o.count }))} /> : <p className="text-muted">Ordering and matching answers have no single choice to count.</p>}
          </details>,
          SET[x.difficulty as keyof typeof SET], x.observed ? LEVEL[x.observed as keyof typeof LEVEL] : "Too few answers", x.observed ? x.index : "–",
          x.attempts, x.correct, x.incorrect, x.unanswered, percent(x.accuracy), secs(x.avgMs), secs(x.medianMs),
        ])} />
      <p className="text-sm text-muted">Difficulty index is the share of attempts that were not correct (0 easiest, 100 hardest). It needs at least 10 attempts.</p>
    </div>
  );
}
