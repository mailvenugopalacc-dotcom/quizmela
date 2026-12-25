"use client";
import { useEffect, useState } from "react";
import HostShell from "../../../components/HostShell";
import { api } from "../../../lib/client";

type Health = {
  uptimeSeconds: number; memoryMb: number; eventLoopP99Ms: number; sockets: number;
  database: { ok: boolean; ms: number; connections: number; waiting: number };
  activeGames?: number; jobsWaiting?: number; jobsFailed?: number; filesFailed?: number;
  lastHour: { errors: Record<string, number>; requests: number; serverErrors: number; p95Ms: number };
};

export default function Page() {
  return <HostShell><System /></HostShell>;
}

function System() {
  const [h, setH] = useState<Health>();
  const [error, setError] = useState("");
  useEffect(() => {
    const load = () => api<Health>("admin/system").then((v) => { setH(v); setError(""); }, (e) => setError(e.message));
    void load();
    const id = setInterval(load, 10_000);
    return () => clearInterval(id);
  }, []);
  if (error) return <p role="alert" className="font-semibold text-bad">{error}</p>;
  if (!h) return null;
  const rows: [string, string | number][] = [
    ["Database", h.database.ok ? `OK, ${h.database.ms} ms` : "DOWN"], ["Database connections (waiting)", `${h.database.connections} (${h.database.waiting})`],
    ["Uptime", `${Math.floor(h.uptimeSeconds / 3600)} h ${Math.floor((h.uptimeSeconds % 3600) / 60)} min`], ["Memory", `${h.memoryMb} MB`], ["Event loop delay (p99)", `${h.eventLoopP99Ms} ms`],
    ["Live connections", h.sockets], ["Active games", h.activeGames ?? "?"], ["AI jobs waiting", h.jobsWaiting ?? "?"], ["AI jobs failed (24 h)", h.jobsFailed ?? "?"], ["Files that failed to process (24 h)", h.filesFailed ?? "?"],
    ["Page and API requests (last hour)", h.lastHour.requests], ["Server errors (last hour)", h.lastHour.serverErrors], ["Response time p95", `${h.lastHour.p95Ms} ms`],
  ];
  return (
    <div className="mx-auto grid max-w-xl gap-4">
      <h1 className="text-3xl font-black">System health</h1>
      <table className="card w-full text-left"><tbody>{rows.map(([k, v]) => <tr key={k}><th className="py-1 pr-4 font-semibold">{k}</th><td>{v}</td></tr>)}</tbody></table>
      <section className="card"><h2 className="text-xl font-extrabold">Errors in the last hour</h2>
        {Object.keys(h.lastHour.errors).length ? <ul>{Object.entries(h.lastHour.errors).map(([k, n]) => <li key={k}>{k}: {n}</li>)}</ul> : <p className="text-muted">None.</p>}
      </section>
    </div>
  );
}
