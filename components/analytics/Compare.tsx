"use client";
import { useState } from "react";
import { Bars } from "../charts";
import { Loading, percent, qs, secs, Select, sessionLabel, useData, type Choices, type Query } from "./shared";

const KINDS = { session: "Game sessions", quiz: "Quizzes", group: "Classes and groups", difficulty: "Difficulty levels", person: "Participants", period: "Periods (before and after)" } as const;
type Kind = keyof typeof KINDS;
type Side = Record<string, string>;

export default function Compare({ filters, choices }: { filters: Query; choices: Choices }) {
  const [kind, setKind] = useState<Kind>("session");
  const [sides, setSides] = useState<Side[]>([{}, {}]);
  const people = useData(kind === "person" ? `analytics/people?${qs({})}` : null);
  const options: [string, string][] = kind === "session" ? choices.sessions.map((s) => [s.id, sessionLabel(s)])
    : kind === "quiz" ? choices.quizzes.map((z) => [z.id, z.title])
    : kind === "group" ? choices.groups.map((g) => [g.id, g.name])
    : kind === "difficulty" ? [["easy", "Beginner"], ["medium", "Intermediate"], ["hard", "Advanced"]]
    : (people.data?.rows ?? []).map((r: any) => [r.person, r.name]);
  const set = (i: number, patch: Side) => setSides(sides.map((s, n) => (n === i ? { ...s, ...patch } : s)));
  const label = (s: Side, i: number) => (kind === "period" ? `${s.from || "start"} to ${s.to || "today"}` : options.find(([v]) => v === s.value)?.[1] ?? `Choice ${i + 1}`);
  return (
    <div className="grid gap-4">
      <div className="card grid gap-3">
        <Select label="Compare" value={kind} onChange={(v) => { setKind(v as Kind); setSides([{}, {}]); }} options={Object.entries(KINDS)} />
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          {sides.map((s, i) => kind === "period" ? (
            <fieldset key={i} className="grid gap-2"><legend className="text-sm font-bold">Period {i + 1}</legend>
              <input className="input" type="date" aria-label={`Period ${i + 1} from`} value={s.from ?? ""} onChange={(e) => set(i, { from: e.target.value })} />
              <input className="input" type="date" aria-label={`Period ${i + 1} to`} value={s.to ?? ""} onChange={(e) => set(i, { to: e.target.value })} />
            </fieldset>
          ) : <Select key={i} label={`Choice ${i + 1}`} value={s.value ?? ""} onChange={(v) => set(i, { value: v })} all="Choose…" options={options} />)}
        </div>
        {sides.length < 4 && <button className="btn justify-self-start" onClick={() => setSides([...sides, {}])}>Add another</button>}
      </div>
      <Table filters={filters} sides={sides.map((s, i) => ({ name: label(s, i), query: kind === "period" ? (s.from || s.to ? s : null) : s.value ? { [kind]: s.value } : null }))} />
    </div>
  );
}

function Table({ filters, sides }: { filters: Query; sides: { name: string; query: Query | null }[] }) {
  // hooks can't be in a loop of changing length, so there are always four
  const url = (i: number) => (sides[i]?.query ? `analytics/overview?${qs({ ...filters, ...sides[i].query })}` : null);
  const results = [useData(url(0)), useData(url(1)), useData(url(2)), useData(url(3))];
  const ready = sides.map((s, i) => ({ ...s, ...results[i] })).filter((s) => s.query);
  if (ready.length < 2) return <p className="text-muted">Choose at least two to compare.</p>;
  if (ready.some((s) => !s.data)) return <Loading error={ready.find((s) => s.error)?.error ?? ""} />;
  const rows: [string, (o: any) => React.ReactNode][] = [
    ["Games", (o) => o.games], ["Participants", (o) => o.participants], ["Graded answers", (o) => o.attempts], ["Accuracy", (o) => percent(o.accuracy)],
    ["Average score", (o) => o.avgScore ?? "–"], ["Average answer time", (o) => secs(o.ms)], ["Completion rate", (o) => percent(o.completionRate)],
  ];
  const chart = (title: string, value: (o: any) => number | null, unit: string, max?: number) =>
    <Bars title={title} unit={unit} max={max} data={ready.filter((s) => value(s.data.overview) !== null).map((s) => ({ label: s.name, value: value(s.data.overview)! }))} />;
  return (
    <>
      <div className="card overflow-x-auto" tabIndex={0} role="region" aria-label="Comparison">
        <table className="w-full text-left">
          <thead><tr><th className="p-2"><span className="sr-only">Measure</span></th>{ready.map((s, i) => <th key={i} scope="col" className="p-2">{s.name}</th>)}</tr></thead>
          <tbody>{rows.map(([name, get]) => <tr key={name} className="border-t border-line"><th scope="row" className="p-2 text-sm">{name}</th>{ready.map((s, i) => <td key={i} className="p-2 tabular-nums">{s.data.overview.games ? get(s.data.overview) : "no data"}</td>)}</tr>)}</tbody>
        </table>
      </div>
      <div className="grid gap-4 lg:grid-cols-3">
        {chart("Accuracy", (o) => o.accuracy, "%", 100)}
        {chart("Average answer time (seconds)", (o) => (o.ms === null ? null : Math.round(o.ms / 100) / 10), " s")}
        {chart("Completion rate", (o) => o.completionRate, "%", 100)}
      </div>
      <p className="text-sm text-muted">Differences between different quizzes or small groups can come from the questions or from chance.</p>
    </>
  );
}
