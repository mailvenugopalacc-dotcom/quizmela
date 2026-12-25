"use client";
import { useCallback, useEffect, useState } from "react";
import { api } from "../../lib/client";
import { Skeletons } from "../ui";

export type Query = Record<string, string>;
export const tz = () => String(-new Date().getTimezoneOffset());
export const qs = (q: Query) => new URLSearchParams(Object.entries({ ...q, tz: tz() }).filter(([, v]) => v !== "")).toString();
export const secs = (ms: number | null | undefined) => (ms === null || ms === undefined ? "–" : `${(ms / 1000).toFixed(1)} s`);
export const percent = (v: number | null | undefined) => (v === null || v === undefined ? "–" : `${v}%`);
export const day = (d: string) => new Date(d).toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });

export function useData<T = any>(path: string | null) {
  const [data, setData] = useState<{ path: string; value: T } | null>(null);
  const [error, setError] = useState("");
  const [n, setN] = useState(0);
  useEffect(() => {
    if (!path) return;
    let stale = false;
    setError("");
    api<T>(path).then((value) => !stale && setData({ path, value }), (e) => !stale && setError(e.message));
    return () => { stale = true; };
  }, [path, n]);
  const reload = useCallback(() => setN((v) => v + 1), []);
  // never show one selection's numbers under another selection's filters
  return { data: data && data.path === path ? data.value : null, error, reload };
}

export function Loading({ error }: { error: string }) {
  return error ? <p role="alert" className="card border-bad font-semibold text-bad">{error}</p> : <Skeletons count={4} />;
}

export function Select({ label, value, onChange, options, all }: { label: string; value: string; onChange: (v: string) => void; options: [string, string][]; all?: string }) {
  return (
    <label className="grid min-w-0 gap-1 text-sm font-semibold">{label}
      <select className="input" value={value} onChange={(e) => onChange(e.target.value)}>
        {all !== undefined && <option value="">{all}</option>}
        {options.map(([v, text]) => <option key={v} value={v}>{text}</option>)}
      </select>
    </label>
  );
}

export type Choices = {
  quizzes: { id: string; title: string }[]; sessions: { id: string; title: string; pin: string; at: string }[];
  categories: string[]; groups: { id: string; name: string }[]; tournaments: { id: string; name: string }[];
};
export const sessionLabel = (s: Choices["sessions"][number]) => `${day(s.at)} · ${s.title} (${s.pin})`;
