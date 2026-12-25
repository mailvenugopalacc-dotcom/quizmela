"use client";
import { useState } from "react";
import { api } from "../../lib/client";
import { Bars, DataTable, Empty, Tiles } from "../charts";
import { useToast } from "../Providers";
import { Confirm } from "../ui";
import { Loading, percent, qs, Select, useData, type Choices, type Query } from "./shared";

export default function Classes({ filters, choices, changed, report }: { filters: Query; choices: Choices; changed: () => void; report: (q: Query) => string }) {
  const toast = useToast();
  const [id, setId] = useState("");
  const [removing, setRemoving] = useState(false);
  const [quiz, setQuiz] = useState("");
  const list = useData("analytics/classes");
  const { group: _ignored, ...rest } = filters;
  const d = useData(id ? `analytics/classes/${id}?${qs(rest)}` : null);
  const known = useData(id ? `analytics/people?${qs({})}` : null);
  const run = async (path: string, method: string, body?: object) => {
    try {
      const r = await api(path, method, body);
      list.reload(); d.reload(); changed();
      return r ?? true;
    } catch (e) { toast((e as Error).message, true); return null; }
  };
  const submit = (fn: (form: FormData) => Promise<unknown>) => async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (await fn(new FormData(form))) form.reset();
  };
  if (!list.data) return <Loading error={list.error} />;
  const g = d.data;
  return (
    <div className="grid gap-4">
      <section className="card grid gap-3">
        <h2 className="text-lg font-bold">Your classes and groups</h2>
        <div className="flex flex-wrap gap-2">{list.data.classes.map((c: any) => <button key={c.id} className={`btn ${id === c.id ? "btn-main" : ""}`} aria-pressed={id === c.id} onClick={() => setId(c.id)}>{c.name} <span className="text-sm">({c.members})</span></button>)}</div>
        <form className="flex flex-wrap gap-2" onSubmit={submit(async (f) => { const r: any = await run("analytics/classes", "POST", { name: f.get("name") }); if (r?.id) setId(r.id); return r; })}>
          <input className="input max-w-xs" name="name" aria-label="New class name" placeholder="New class name" required maxLength={60} />
          <button className="btn btn-main">Create class</button>
        </form>
      </section>
      {id && !g && <Loading error={d.error} />}
      {g && (
        <>
          <div className="flex flex-wrap items-center gap-2"><h2 className="mr-auto text-2xl font-black">{g.name}</h2><a className="btn" href={report({ type: "class", group: id })}>Class report</a><button className="btn" onClick={() => setRemoving(true)}>Delete class</button></div>
          <Tiles items={[["Students", g.members.length], ["Took part", percent(g.participation)], ["Class average accuracy", percent(g.overview.accuracy)], ["Average score", g.overview.avgScore], ["Assigned quizzes played", percent(g.assignmentParticipation)]]} />
          <section className="card grid gap-3">
            <h3 className="text-lg font-bold">Add students</h3>
            <form className="flex flex-wrap items-end gap-2" onSubmit={submit((f) => run(`analytics/classes/${id}/members`, "POST", { members: String(f.get("names")).split(/[\n,]+/).filter((n) => n.trim()).map((name) => ({ name })) }))}>
              <label className="grid grow gap-1 text-sm font-semibold">Nicknames they play with, separated by commas
                <input className="input" name="names" required /></label>
              <button className="btn btn-main">Add</button>
            </form>
            {known.data && known.data.rows.some((r: any) => !g.members.some((m: any) => m.person === r.person)) && (
              <Select label="Or pick someone who has played" value="" all="Choose a player…" onChange={(v) => { const r = known.data.rows.find((x: any) => x.person === v); if (r) void run(`analytics/classes/${id}/members`, "POST", { members: [{ person: r.person, name: r.name }] }); }}
                options={known.data.rows.filter((r: any) => !g.members.some((m: any) => m.person === r.person)).map((r: any) => [r.person, `${r.name}${r.account ? " (account)" : ""}`])} />
            )}
          </section>
          <DataTable caption="Students" columns={["Name", "Games", "Accuracy", "Average score", "Improvement (points)", ""]}
            rows={g.members.map((m: any) => [m.name, m.stats?.games ?? 0, percent(m.stats?.accuracy), m.stats?.avgScore, m.stats?.improvement, <button key="x" className="btn" onClick={() => run(`analytics/classes/${id}/members`, "DELETE", { person: m.person })}>Remove<span className="sr-only"> {m.name}</span></button>])} />
          <div className="grid gap-4 lg:grid-cols-2">
            <Bars title="Top students by accuracy" unit="%" max={100} data={g.members.filter((m: any) => m.stats?.accuracy !== null && m.stats).sort((a: any, b: any) => b.stats.accuracy - a.stats.accuracy).slice(0, 5).map((m: any) => ({ label: m.name, value: m.stats.accuracy }))} />
            <Bars title="Accuracy by topic" unit="%" max={100} data={g.topics.filter((t: any) => t.accuracy !== null).map((t: any) => ({ label: t.name, value: t.accuracy }))} />
          </div>
          <section className="card grid gap-2">
            <h3 className="text-lg font-bold">Knowledge gaps</h3>
            {g.topics.some((t: any) => t.level === "gap") ? <ul className="list-disc pl-5">{g.topics.filter((t: any) => t.level === "gap").map((t: any) => <li key={t.name}>{t.name}: {t.accuracy}% over {t.attempts} answers. {t.advice}</li>)}</ul> : <Empty text="No topic has enough answers below the gap threshold." />}
          </section>
          <section className="card grid gap-3">
            <h3 className="text-lg font-bold">Assigned quizzes</h3>
            <form className="flex flex-wrap items-end gap-2" onSubmit={submit(async (f) => quiz && (await run(`analytics/classes/${id}/quizzes`, "POST", { quizId: quiz, due: f.get("due") || null })))}>
              <Select label="Quiz" value={quiz} onChange={setQuiz} all="Choose a quiz you have hosted…" options={choices.quizzes.map((z) => [z.id, z.title])} />
              <label className="grid gap-1 text-sm font-semibold">Due date (optional)<input className="input" type="date" name="due" /></label>
              <button className="btn btn-main" disabled={!quiz}>Assign</button>
            </form>
            <DataTable caption="Participation" columns={["Quiz", "Due", "Played by", "Not yet played", ""]}
              rows={g.assignments.map((a: any) => [a.title, a.due, `${a.played} of ${g.members.length}`, a.missing.join(", ") || "Everyone has", <button key="x" className="btn" onClick={() => run(`analytics/classes/${id}/quizzes`, "DELETE", { quizId: a.id })}>Unassign</button>])} />
            <p className="text-sm text-muted">Assigning records what the class should play so you can track it. It does not send anything to students.</p>
          </section>
          {removing && <Confirm title="Delete this class?" text="The list of students and assignments is removed. Game results stay." action="Delete class" onYes={() => { void run(`analytics/classes/${id}`, "DELETE").then(() => setId("")); setRemoving(false); }} onClose={() => setRemoving(false)} />}
        </>
      )}
    </div>
  );
}
