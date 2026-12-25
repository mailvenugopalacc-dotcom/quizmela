"use client";
import { useState } from "react";
import { qs, Select, useData, type Choices, type Query } from "./shared";

const TYPES = { quiz: "Quiz summary", participant: "Participant", class: "Class performance", questions: "Question analysis", tournament: "Tournament", monthly: "Monthly performance" };

export default function Reports({ filters, choices, report }: { filters: Query; choices: Choices; report: (q: Query) => string }) {
  const [type, setType] = useState("quiz");
  const [pick, setPick] = useState("");
  const [month, setMonth] = useState(() => new Date().toISOString().slice(0, 7));
  const people = useData(type === "participant" ? `analytics/people?${qs(filters)}` : null);
  const need: { key: string; label: string; options: [string, string][] } | null =
    type === "quiz" ? { key: "quiz", label: "Quiz", options: choices.quizzes.map((z) => [z.id, z.title]) }
    : type === "participant" ? { key: "person", label: "Participant", options: (people.data?.rows ?? []).map((r: any) => [r.person, r.name]) }
    : type === "class" ? { key: "group", label: "Class", options: choices.groups.map((g) => [g.id, g.name]) }
    : type === "tournament" ? { key: "tournament", label: "Tournament", options: choices.tournaments.map((t) => [t.id, t.name]) }
    : null;
  const [y, m] = month.split("-").map(Number);
  const range: Query = type === "monthly" && month ? { from: `${month}-01`, to: `${month}-${new Date(y, m, 0).getDate()}` } : {};
  const ready = !need || !!pick;
  const q: Query = { type, ...(need && pick ? { [need.key]: pick } : {}), ...range };
  const file = (ext: string) => {
    const { type: _t, ...rest } = q;
    return `/api/analytics/report/${type}/${ext}?${qs({ ...filters, ...rest })}`;
  };
  return (
    <div className="card grid max-w-xl gap-3">
      <Select label="Report type" value={type} onChange={(v) => { setType(v); setPick(""); }} options={Object.entries(TYPES)} />
      {need && <Select label={need.label} value={pick} onChange={setPick} all="Choose…" options={need.options} />}
      {type === "monthly" && <label className="grid gap-1 text-sm font-semibold">Month<input className="input" type="month" value={month} onChange={(e) => setMonth(e.target.value)} /></label>}
      <p className="text-sm text-muted">The filters above also apply to the report.</p>
      {ready ? (
        <div className="flex flex-wrap gap-2">
          <a className="btn btn-main" href={report(q)}>View and save as PDF</a>
          <a className="btn" href={file("xlsx")} download>Excel</a>
          <a className="btn" href={file("csv")} download>CSV</a>
        </div>
      ) : <p className="font-semibold">Choose a {need!.label.toLowerCase()} to continue.</p>}
    </div>
  );
}
