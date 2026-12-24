"use client";
import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import HostShell from "../../../components/HostShell";
import { api } from "../../../lib/client";
import { TYPE_LABEL, type Question } from "../../../lib/types";

function Bank() {
  const [items, setItems] = useState<Question[] | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const load = () => api<Question[]>("bank").then(setItems, (e) => setError(e.message));
  useEffect(() => { void load(); }, []);
  const shown = (items ?? []).filter((x) => x.text.toLowerCase().includes(search.toLowerCase()));
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3"><h1 className="mr-auto text-2xl font-black">Question bank</h1><input className="input w-64!" placeholder="Search questions" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
      {error && <p role="alert" className="text-rose-600">{error}</p>}
      {!items && !error && <p className="text-muted">Loading…</p>}
      {items && !shown.length && <p className="card text-muted">Nothing here. Save questions from the quiz editor to reuse them.</p>}
      {shown.map((x) => (
        <div key={x.id} className="card flex items-center gap-3 py-3">
          <div className="mr-auto"><b>{x.text}</b><p className="text-sm text-muted">{TYPE_LABEL[x.type]} · {x.difficulty} · {x.options.map((o) => o.text).join(", ")}</p></div>
          <button className="btn" aria-label="Delete" onClick={() => confirm("Delete this question from the bank?") && api(`bank/${x.id}`, "DELETE").then(load, (e) => setError(e.message))}><Trash2 size={16} /></button>
        </div>
      ))}
    </div>
  );
}

export default function Page() {
  return <HostShell><Bank /></HostShell>;
}
