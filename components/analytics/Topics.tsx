"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "../../lib/client";
import { DataTable, Empty, Heatmap } from "../charts";
import { useToast } from "../Providers";
import { Loading, percent, qs, useData, type Query } from "./shared";

const LEVEL: Record<string, string> = { gap: "Revise", practise: "Practise", strong: "Solid", unknown: "Not enough data" };

export default function Topics({ filters }: { filters: Query }) {
  const toast = useToast();
  const router = useRouter();
  const [gap, setGap] = useState("60");
  const [strong, setStrong] = useState("85");
  const [busy, setBusy] = useState(false);
  const { data, error } = useData(`analytics/topics?${qs(filters)}&gap=${Number(gap) || 60}&strong=${Number(strong) || 85}`);
  const make = async () => {
    setBusy(true);
    try {
      const r = await api(`analytics/revision?${qs(filters)}`, "POST", {});
      router.push(`/host/quiz/${r.id}`);
    } catch (e) { toast((e as Error).message, true); setBusy(false); }
  };
  if (!data) return <Loading error={error} />;
  const t: any[] = data.topics;
  if (!t.length) return <Empty />;
  const months = [...new Set(t.flatMap((x) => x.trend.map((m: any) => m.month)))].sort().slice(-6) as string[];
  return (
    <div className="grid gap-4">
      <div className="card flex flex-wrap items-end gap-3">
        <label className="grid gap-1 text-sm font-semibold">Gap: below %<input className="input w-28" type="number" min={1} max={99} value={gap} onChange={(e) => setGap(e.target.value)} /></label>
        <label className="grid gap-1 text-sm font-semibold">Solid: from %<input className="input w-28" type="number" min={1} max={100} value={strong} onChange={(e) => setStrong(e.target.value)} /></label>
        <button className="btn btn-go ml-auto" disabled={busy} onClick={make}>Make a revision quiz from weak questions</button>
      </div>
      <p className="text-sm text-muted">A topic is judged only after 10 answers, 3 different questions and 2 games. Set a question&apos;s category as &quot;Topic &gt; Subtopic&quot; in the editor to split topics.</p>
      <DataTable caption="Topics" columns={["Topic", "Accuracy", "Answers", "Questions", "Games", "Repeated mistakes", "Verdict", "Recommendation"]}
        rows={t.map((x) => [x.name, percent(x.accuracy), x.attempts, x.questions, x.games, x.repeated, LEVEL[x.level], x.advice])} />
      <Heatmap title="Accuracy by topic and month" rows={t.map((x) => x.name)} columns={months} cell={(r, c) => t[r].trend.find((m: any) => m.month === months[c])?.accuracy ?? null} />
    </div>
  );
}
