"use client";
import { useState } from "react";
import { api } from "../../lib/client";
import { Loading, qs, useData, type Query } from "./shared";

export default function Ask({ filters }: { filters: Query }) {
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [answers, setAnswers] = useState<any[]>([]);
  const info = useData(`analytics/ask?${qs(filters)}`);
  const cost = useData(text.trim().length >= 3 ? `analytics/ask?${qs({ ...filters, question: text.trim() })}` : null);
  if (!info.data) return <Loading error={info.error} />;
  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      const r = await api(`analytics/ask?${qs(filters)}`, "POST", { question: text });
      setAnswers((a) => [{ ...r, question: text }, ...a]);
      setText("");
    } catch (x) { setError((x as Error).message); }
    setBusy(false);
  };
  return (
    <div className="grid gap-4">
      {!info.data.ready && <p role="status" className="card font-semibold">{info.data.problem} The recommendations on the Topics tab and in reports work without it.</p>}
      <form className="card grid gap-3" onSubmit={send}>
        <p className="text-sm text-muted">Answers use the recorded results for the filters above. Player names are replaced before anything is sent to the AI service; question wording and quiz titles are sent.</p>
        <div className="flex flex-wrap gap-2">{info.data.suggestions.map((s: string) => <button key={s} type="button" className="btn" onClick={() => setText(s)}>{s}</button>)}</div>
        <label className="grid gap-1 text-sm font-semibold">Your question<textarea className="input min-h-24" value={text} onChange={(e) => setText(e.target.value)} maxLength={500} required /></label>
        <div className="flex flex-wrap items-center gap-3">
          <button className="btn btn-main" disabled={busy || !info.data.ready || text.trim().length < 3}>{busy ? "Reading your results…" : "Ask"}</button>
          {cost.data?.estimate && <span className="text-sm text-muted">About {cost.data.estimate.toLocaleString("en-IN")} tokens</span>}
        </div>
        {error && <p role="alert" className="font-semibold text-bad">{error}</p>}
      </form>
      {answers.map((a, i) => (
        <article key={answers.length - i} className="card grid gap-2">
          <h2 className="font-bold">{a.question}</h2>
          <p className="whitespace-pre-wrap">{a.answer}</p>
          {a.unsupported.length > 0 && <p role="alert" className="rounded-2xl border-2 border-bad p-2 font-semibold text-bad">Check this answer: it mentions figures that are not in your data ({a.unsupported.join(", ")}).</p>}
          {a.figures.length > 0 && <><h3 className="text-sm font-bold">Figures it relied on</h3><ul className="list-disc pl-5 text-sm">{a.figures.map((f: string, n: number) => <li key={n}>{f}</li>)}</ul></>}
          {a.cautions.map((c: string, n: number) => <p key={n} className="text-sm text-muted">{c}</p>)}
          <p className="text-sm text-muted">Period {a.period.from} to {a.period.to} · {a.dataset.games} games · {a.dataset.gradedAnswers} graded answers</p>
        </article>
      ))}
    </div>
  );
}
