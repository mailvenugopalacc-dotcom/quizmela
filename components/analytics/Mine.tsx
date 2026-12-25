"use client";
import { DataTable, Tiles, Trend } from "../charts";
import { day, Loading, percent, secs, useData } from "./shared";

/** A player's own answers across every host, and totals for an organisation they created. */
export default function Mine() {
  const { data: d, error } = useData("analytics/me");
  if (!d) return <Loading error={error} />;
  const org = d.organisation;
  return (
    <>
      <section className="grid gap-3" aria-label="Your learning">
        <h2 className="text-2xl font-extrabold">Your learning</h2>
        <p className="text-muted">Only you see this. It covers games you played while signed in.</p>
        <Trend title="Your accuracy by game" unit="%" max={100} data={d.games.filter((g: any) => g.accuracy !== null).map((g: any) => ({ label: `${day(g.at)} · ${g.title}`, value: g.accuracy }))} />
        {d.games.length > 0 && <DataTable caption="Your games" columns={["Date", "Quiz", "Score", "Accuracy", "Average time"]} rows={[...d.games].reverse().map((g: any) => [day(g.at), g.title, g.score, percent(g.accuracy), secs(g.ms)])} />}
        {d.topics.length > 0 && <DataTable caption="Your topics" columns={["Topic", "Accuracy", "Answers", "What to do"]} rows={d.topics.map((t: any) => [t.name, percent(t.accuracy), t.attempts, t.advice])} />}
      </section>
      {org && (
        <section className="grid gap-3" aria-label="Organisation">
          <h2 className="text-2xl font-extrabold">{org.name}: organisation report</h2>
          {org.tooFew ? <p className="card">Totals appear once at least three members have played. No individual results are shown here.</p> : (
            <>
              <Tiles items={[["Members", org.members], ["Members who played", org.active], ["Games", org.games], ["Accuracy", percent(org.accuracy)]]} />
              <DataTable caption="Topics (three or more members)" columns={["Topic", "Accuracy", "Answers"]} rows={org.topics.map((t: any) => [t.topic, percent(t.accuracy), t.attempts])} />
            </>
          )}
        </section>
      )}
    </>
  );
}
