"use client";
import { Trash2 } from "lucide-react";
import { useEffect, useState } from "react";
import HostShell from "../../../components/HostShell";
import { useToast } from "../../../components/Providers";
import { Confirm, Skeletons } from "../../../components/ui";
import { api } from "../../../lib/client";
import { TYPE_LABEL, type Question } from "../../../lib/types";

function Bank() {
  const [items, setItems] = useState<Question[] | null>(null);
  const [search, setSearch] = useState("");
  const [error, setError] = useState("");
  const [deleting, setDeleting] = useState<Question | null>(null);
  const toast = useToast();
  const load = () => api<Question[]>("bank").then(setItems, (e) => setError(e.message));
  useEffect(() => { void load(); }, []);
  const shown = (items ?? []).filter((x) => x.text.toLowerCase().includes(search.toLowerCase()));
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3"><h1 className="mr-auto text-3xl font-extrabold">Question bank</h1><input className="input w-64!" aria-label="Search questions" placeholder="Search questions" value={search} onChange={(e) => setSearch(e.target.value)} /></div>
      {error && <p role="alert" className="text-bad">{error}</p>}
      {!items && !error && <Skeletons className="h-24" />}
      {items && !shown.length && <p className="card text-muted">Nothing here. Save questions from the quiz editor to reuse them.</p>}
      {shown.map((x) => (
        <div key={x.id} className="card flex items-center gap-3 py-3">
          <div className="mr-auto"><b>{x.text}</b><p className="text-sm text-muted">{TYPE_LABEL[x.type]} · {x.difficulty} · {x.options.map((o) => o.text).join(", ")}</p></div>
          <button className="btn btn-icon" aria-label={`Delete ${x.text}`} onClick={() => setDeleting(x)}><Trash2 size={16} /></button>
        </div>
      ))}
      {deleting && <Confirm title="Delete from bank?" text={deleting.text} action="Delete" onClose={() => setDeleting(null)}
        onYes={() => api(`bank/${deleting.id}`, "DELETE").then(() => { toast("Question deleted"); return load(); }, (e) => toast(e.message, true))} />}
    </div>
  );
}

export default function Page() {
  return <HostShell><Bank /></HostShell>;
}
