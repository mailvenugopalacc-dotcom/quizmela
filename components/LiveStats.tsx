"use client";
import { useEffect, useState } from "react";
import { api } from "../lib/client";
import { Columns, Tiles } from "./charts";

/** Figures for the host while a game runs. Fetched only while open, apart from the game connection. */
export default function LiveStats({ gameId, connected }: { gameId: string; connected: number }) {
  const [d, setD] = useState<any>(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>, stopped = false;
    const load = () => api(`analytics/live/${gameId}`).then((x) => { setD(x); setError(""); }, (e) => setError(e.message))
      .finally(() => { if (!stopped) timer = setTimeout(load, 3000); });
    void load();
    return () => { stopped = true; clearTimeout(timer); };
  }, [gameId]);
  return (
    <section aria-label="Live statistics" data-theme="light" className="card grid gap-3 bg-card">
      <h2 className="text-xl font-black">Live statistics</h2>
      {error && <p role="alert" className="font-semibold text-bad">{error}</p>}
      {d && (
        <>
          <Tiles items={[["Connected", `${connected} of ${d.players}`], ["Answered now", d.answeredNow ?? "–"], ["Correct so far", d.accuracy === null ? "–" : `${d.accuracy}%`], ["Average time", d.ms === null ? "–" : `${(d.ms / 1000).toFixed(1)} s`], ["Engagement", d.engagement === null ? "–" : `${d.engagement}%`]]} />
          {d.last?.distribution && <Columns title={`Answers to question ${d.last.number} (✓ marks the right one)`} data={d.last.distribution.map((o: any) => ({ label: `${o.correct ? "✓ " : ""}${o.text}`, value: o.count }))} />}
          {!d.questionsClosed && <p className="text-muted">Right and wrong figures appear after the first question closes.</p>}
          <p className="text-sm text-muted">Engagement is the share of closed questions that players answered.</p>
        </>
      )}
    </section>
  );
}
