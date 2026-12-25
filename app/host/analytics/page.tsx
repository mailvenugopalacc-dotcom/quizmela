"use client";
import { useEffect, useState } from "react";
import Ask from "../../../components/analytics/Ask";
import Classes from "../../../components/analytics/Classes";
import Compare from "../../../components/analytics/Compare";
import Overview from "../../../components/analytics/Overview";
import People from "../../../components/analytics/People";
import Questions from "../../../components/analytics/Questions";
import Reports from "../../../components/analytics/Reports";
import { Loading, qs, Select, sessionLabel, useData, type Choices, type Query } from "../../../components/analytics/shared";
import Topics from "../../../components/analytics/Topics";
import HostShell from "../../../components/HostShell";

const TABS = ["Overview", "Questions", "Participants", "Classes", "Topics", "Compare", "Reports", "Ask"] as const;
type Tab = (typeof TABS)[number];

function Analytics() {
  const [tab, setTab] = useState<Tab>("Overview");
  const [filters, setFilters] = useState<Query>({});
  const choices = useData<Choices>("analytics/choices");
  useEffect(() => {
    const quiz = new URLSearchParams(location.search).get("quiz");
    if (quiz) setFilters({ quiz });
  }, []);
  if (!choices.data) return <Loading error={choices.error} />;
  const c = choices.data;
  const set = (key: string) => (value: string) => setFilters((f) => ({ ...f, [key]: value }));
  // the report page receives the current filters plus its own choices
  const report = (q: Query) => `/host/analytics/report?${qs({ ...filters, ...q })}`;
  const date = (key: "from" | "to", label: string) => <label className="grid gap-1 text-sm font-semibold">{label}<input className="input" type="date" value={filters[key] ?? ""} onChange={(e) => set(key)(e.target.value)} /></label>;
  return (
    <div className="grid gap-4">
      <h1 className="text-3xl font-black">Analytics</h1>
      <section aria-label="Filters" className="card grid grid-cols-2 items-end gap-3 p-3 md:grid-cols-4">
        {date("from", "From")}
        {date("to", "To")}
        <Select label="Quiz" value={filters.quiz ?? ""} onChange={set("quiz")} all="All quizzes" options={c.quizzes.map((z) => [z.id, z.title])} />
        <Select label="Game session" value={filters.session ?? ""} onChange={set("session")} all="All sessions" options={c.sessions.map((s) => [s.id, sessionLabel(s)])} />
        <Select label="Category" value={filters.category ?? ""} onChange={set("category")} all="All categories" options={c.categories.map((x) => [x, x])} />
        <Select label="Difficulty" value={filters.difficulty ?? ""} onChange={set("difficulty")} all="All levels" options={[["easy", "Beginner"], ["medium", "Intermediate"], ["hard", "Advanced"]]} />
        <Select label="Class or group" value={filters.group ?? ""} onChange={set("group")} all="Everyone" options={c.groups.map((g) => [g.id, g.name])} />
        <button className="btn" onClick={() => setFilters({})} disabled={!Object.values(filters).some(Boolean)}>Clear filters</button>
      </section>
      <div role="group" aria-label="Views" className="flex flex-wrap gap-2">{TABS.map((t) => <button key={t} className={`btn ${tab === t ? "btn-main" : ""}`} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)}</div>
      {tab === "Overview" && <Overview filters={filters} openQuiz={(id) => { set("quiz")(id); scrollTo({ top: 0 }); }} />}
      {tab === "Questions" && <Questions filters={filters} />}
      {tab === "Participants" && <People filters={filters} report={report} />}
      {tab === "Classes" && <Classes filters={filters} choices={c} changed={choices.reload} report={report} />}
      {tab === "Topics" && <Topics filters={filters} />}
      {tab === "Compare" && <Compare filters={filters} choices={c} />}
      {tab === "Reports" && <Reports filters={filters} choices={c} report={report} />}
      {tab === "Ask" && <Ask filters={filters} />}
    </div>
  );
}

export default function Page() {
  return <HostShell><Analytics /></HostShell>;
}
