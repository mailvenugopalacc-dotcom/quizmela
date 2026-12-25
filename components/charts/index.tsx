"use client";
/** Charts for recorded results. One hue for one series; every value is also written out or in a table. */
import { useState } from "react";

const HUE = "#257de0";
export type Point = { label: string; value: number };
const show = (v: number, unit = "") => `${Number.isInteger(v) ? v.toLocaleString("en-IN") : v}${unit}`;
export const Empty = ({ text = "Nothing recorded for this selection yet." }) => <p className="rounded-2xl border border-dashed border-line p-4 text-center text-muted">{text}</p>;

export function Tiles({ items }: { items: [string, string | number | null | undefined][] }) {
  return (
    <dl className="grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
      {items.map(([label, value]) => (
        <div key={label} className="card flex flex-col-reverse justify-end p-3"><dt className="text-sm text-muted">{label}</dt><dd className="text-2xl font-black break-words">{value ?? "–"}</dd></div>
      ))}
    </dl>
  );
}

function Panel({ title, empty, children }: { title: string; empty: boolean; children: React.ReactNode }) {
  return <figure className="card grid min-w-0 content-start gap-3"><figcaption className="text-lg font-bold">{title}</figcaption>{empty ? <Empty /> : children}</figure>;
}

/** Horizontal bars for named things: questions, topics, players. */
export function Bars({ title, data, unit = "", max }: { title: string; data: Point[]; unit?: string; max?: number }) {
  const top = max ?? Math.max(1, ...data.map((d) => d.value));
  return (
    <Panel title={title} empty={!data.length}>
      <ul className="grid gap-2">
        {data.map((d, i) => (
          <li key={i} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)_auto] items-center gap-2" title={`${d.label}: ${show(d.value, unit)}`}>
            <span className="truncate text-sm" lang="mul">{d.label}</span>
            <span aria-hidden className="h-3"><span className="block h-full rounded-r" style={{ width: `${(100 * d.value) / top}%`, background: HUE }} /></span>
            <span className="min-w-14 text-right text-sm font-semibold tabular-nums">{show(d.value, unit)}</span>
          </li>
        ))}
      </ul>
    </Panel>
  );
}

/** Vertical bars for a distribution. */
export function Columns({ title, data, unit = "" }: { title: string; data: Point[]; unit?: string }) {
  const top = Math.max(1, ...data.map((d) => d.value));
  return (
    <Panel title={title} empty={!data.some((d) => d.value)}>
      <ol className="flex items-end gap-0.5 overflow-x-auto" tabIndex={0} aria-label={title}>
        {data.map((d, i) => (
          <li key={i} className="flex min-w-12 flex-1 flex-col items-center gap-1" title={`${d.label}: ${show(d.value, unit)}`}>
            <span className="text-sm font-semibold tabular-nums">{show(d.value, unit)}</span>
            <span aria-hidden className="flex h-32 w-full max-w-12 items-end border-b border-line"><span className="block w-full rounded-t" style={{ height: `${(100 * d.value) / top}%`, background: HUE }} /></span>
            <span className="line-clamp-2 w-full text-center text-xs break-words text-muted">{d.label}</span>
          </li>
        ))}
      </ol>
    </Panel>
  );
}

/** A value over games or months. Point at, tap or tab to a marker to read it. */
export function Trend({ title, data, unit = "", max }: { title: string; data: Point[]; unit?: string; max?: number }) {
  const [at, setAt] = useState<number | null>(null);
  const W = 600, H = 200, L = 46, B = 14, T = 12, R = 12;
  const top = max ?? (Math.max(1, ...data.map((d) => d.value)) * 1.1);
  const x = (i: number) => (data.length === 1 ? (L + W - R) / 2 : L + (i * (W - L - R)) / (data.length - 1));
  const y = (v: number) => T + (H - T - B) * (1 - v / top);
  const i = at ?? data.length - 1;
  return (
    <Panel title={title} empty={!data.length}>
      <p className="text-sm" aria-live="polite"><b className="tabular-nums">{data[i] && show(data[i].value, unit)}</b> <span className="text-muted">{data[i]?.label}</span></p>
      <svg viewBox={`0 0 ${W} ${H}`} className="w-full" role="group" aria-label={title} onMouseLeave={() => setAt(null)}>
        {[0, 0.5, 1].map((f) => <g key={f}><line x1={L} x2={W - R} y1={y(top * f)} y2={y(top * f)} stroke="var(--line)" /><text x={L - 6} y={y(top * f) + 4} textAnchor="end" fontSize="12" fill="var(--muted)">{Math.round(top * f)}{unit}</text></g>)}
        <polyline fill="none" stroke={HUE} strokeWidth="2" strokeLinejoin="round" points={data.map((d, n) => `${x(n)},${y(d.value)}`).join(" ")} />
        {data.map((d, n) => (
          <g key={n} tabIndex={0} role="img" aria-label={`${d.label}: ${show(d.value, unit)}`} onMouseEnter={() => setAt(n)} onFocus={() => setAt(n)} onClick={() => setAt(n)}>
            <circle cx={x(n)} cy={y(d.value)} r="14" fill="transparent" />
            <circle cx={x(n)} cy={y(d.value)} r={n === i ? 6 : 4} fill={HUE} stroke="var(--card)" strokeWidth="2" />
          </g>
        ))}
      </svg>
    </Panel>
  );
}

/** Right, wrong and unanswered as shares of one whole. */
export function Outcomes({ title, correct, incorrect, unanswered }: { title: string; correct: number; incorrect: number; unanswered: number }) {
  const parts = [["Correct", correct, "var(--color-good)"], ["Incorrect", incorrect, "var(--color-bad)"], ["Unanswered", unanswered, "#8b849c"]] as const;
  const total = correct + incorrect + unanswered;
  let from = 0;
  return (
    <Panel title={title} empty={!total}>
      <div className="flex flex-wrap items-center gap-5">
        <svg viewBox="0 0 42 42" className="size-36 -rotate-90" aria-hidden>
          {parts.map(([label, n, colour]) => {
            const len = (100 * n) / (total || 1), start = from;
            from += len;
            return n > 0 && <circle key={label} cx="21" cy="21" r="15.915" fill="none" stroke={colour} strokeWidth="6" strokeDasharray={`${Math.max(0, len - 0.6)} ${100 - len + 0.6}`} strokeDashoffset={-start}><title>{label}: {n}</title></circle>;
          })}
        </svg>
        <ul className="grid gap-1">
          {parts.map(([label, n, colour]) => <li key={label} className="flex items-center gap-2"><span aria-hidden className="size-3 rounded-sm" style={{ background: colour }} />{label} <b className="tabular-nums">{show(n)}</b> <span className="text-muted">({total ? Math.round((100 * n) / total) : 0}%)</span></li>)}
        </ul>
      </div>
    </Panel>
  );
}

/** Topic by month. The number is in every cell, so the shade is only a help. */
export function Heatmap({ title, rows, columns, cell }: { title: string; rows: string[]; columns: string[]; cell: (row: number, column: number) => number | null }) {
  return (
    <Panel title={title} empty={!rows.length || !columns.length}>
      <div className="overflow-x-auto" tabIndex={0} role="region" aria-label={title}>
        <table className="w-full border-separate border-spacing-0.5 text-sm">
          <thead><tr><th className="text-left">Topic</th>{columns.map((c) => <th key={c} className="px-2">{c}</th>)}</tr></thead>
          <tbody>{rows.map((r, y) => (
            <tr key={r}><th scope="row" className="text-left font-semibold">{r}</th>{columns.map((c, x) => {
              const v = cell(y, x);
              return <td key={c} className="rounded px-2 py-1 text-center tabular-nums" style={v === null ? undefined : { background: `rgb(37 125 224 / ${0.08 + (v / 100) * 0.42})` }}>{v === null ? "–" : `${v}%`}</td>;
            })}</tr>
          ))}</tbody>
        </table>
      </div>
    </Panel>
  );
}

export function DataTable({ caption, columns, rows }: { caption: string; columns: string[]; rows: React.ReactNode[][] }) {
  return (
    <section className="card grid min-w-0 gap-2">
      <h2 className="text-lg font-bold">{caption}</h2>
      {rows.length ? (
        <div className="max-h-[30rem] overflow-auto" tabIndex={0} role="region" aria-label={caption}>
          <table className="w-full text-left text-sm">
            <thead><tr>{columns.map((c) => <th key={c} scope="col" className="sticky top-0 border-b border-line bg-card p-2 whitespace-nowrap">{c}</th>)}</tr></thead>
            <tbody>{rows.map((r, i) => <tr key={i} className="border-b border-line">{r.map((v, j) => <td key={j} className="p-2 align-top">{v ?? "–"}</td>)}</tr>)}</tbody>
          </table>
        </div>
      ) : <Empty />}
    </section>
  );
}
