"use client";
import { Printer } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { Loading, useData } from "../../../../components/analytics/shared";
import { Bars, Columns, Trend } from "../../../../components/charts";
import HostShell from "../../../../components/HostShell";
import type { Report } from "../../../../lib/analytics/report";

function View() {
  const [query, setQuery] = useState<{ type: string; rest: string } | null>(null);
  useEffect(() => {
    const p = new URLSearchParams(location.search);
    const type = p.get("type") ?? "monthly";
    p.delete("type");
    setQuery({ type, rest: p.toString() });
  }, []);
  const { data: r, error } = useData<Report>(query ? `analytics/report/${query.type}?${query.rest}` : null);
  if (!r || !query) return <Loading error={error} />;
  const file = (ext: string) => `/api/analytics/report/${query.type}/${ext}?${query.rest}`;
  return (
    <article className="report grid grid-cols-[minmax(0,1fr)] gap-4">
      <div className="no-print flex flex-wrap gap-2">
        <button className="btn btn-main" onClick={() => print()}><Printer size={18} aria-hidden /> Print or save as PDF</button>
        <a className="btn" href={file("xlsx")} download>Excel</a>
        <a className="btn" href={file("csv")} download>CSV</a>
        <Link className="btn" href="/host/analytics">Back to analytics</Link>
      </div>
      <header><h1 className="text-3xl font-black">{r.title}</h1><p className="text-muted">Period: {r.period}</p></header>
      <dl className="grid grid-cols-2 gap-2 sm:grid-cols-3">{r.summary.map(([k, v]) => <div key={k} className="card flex flex-col-reverse p-3"><dt className="text-sm text-muted">{k}</dt><dd className="text-xl font-black">{v ?? "–"}</dd></div>)}</dl>
      {r.charts.map((c) => c.kind === "line" ? <Trend key={c.title} title={c.title} unit={c.unit} max={c.max} data={c.data} />
        : c.title.startsWith("Score") ? <Columns key={c.title} title={c.title} data={c.data} /> : <Bars key={c.title} title={c.title} unit={c.unit} max={c.max} data={c.data} />)}
      {r.observations.length > 0 && <section><h2 className="text-xl font-bold">Key observations</h2><ul className="list-disc pl-5">{r.observations.map((o) => <li key={o}>{o}</li>)}</ul></section>}
      {r.recommendations.length > 0 && <section><h2 className="text-xl font-bold">Recommendations</h2><ul className="list-disc pl-5">{r.recommendations.map((o) => <li key={o}>{o}</li>)}</ul></section>}
      {r.tables.map((t) => (
        <section key={t.title} className="min-w-0">
          <h2 className="text-xl font-bold">{t.title}</h2>
          {t.rows.length ? (
            <div className="scroll overflow-x-auto" tabIndex={0} role="region" aria-label={t.title}>
              <table className="w-full text-left text-sm">
                <thead><tr>{t.columns.map((c) => <th key={c} scope="col" className="border-b-2 border-line p-1.5">{c}</th>)}</tr></thead>
                <tbody>{t.rows.map((row, i) => <tr key={i} className="border-b border-line">{row.map((v, j) => <td key={j} className="p-1.5 align-top">{v ?? "–"}</td>)}</tr>)}</tbody>
              </table>
            </div>
          ) : <p className="text-muted">Nothing recorded.</p>}
        </section>
      ))}
    </article>
  );
}

export default function Page() {
  return <HostShell><View /></HostShell>;
}
