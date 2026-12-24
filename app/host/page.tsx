"use client";
import { BarChart3, Copy, Pencil, Play, Plus, Trash2 } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import HostShell from "../../components/HostShell";
import { api } from "../../lib/client";

type Card = { id: string; title: string; description: string; category: string; tags: string[]; status: string; questions: number; seconds: number };
type Game = { id: string; pin: string; phase: string; title: string; players: number; created_at: string };

function Dashboard() {
  const router = useRouter();
  const [quizzes, setQuizzes] = useState<Card[] | null>(null);
  const [games, setGames] = useState<Game[]>([]);
  const [samples, setSamples] = useState<{ title: string; category: string; questions: number }[]>([]);
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    try {
      const [a, b, c] = await Promise.all([api<Card[]>("quizzes"), api<Game[]>("games"), api("samples")]);
      setQuizzes(a); setGames(b); setSamples(c);
    } catch (e) { setError((e as Error).message); }
  }, []);
  useEffect(() => { void load(); }, [load]);
  const run = async (fn: () => Promise<unknown>) => {
    setError("");
    try { await fn(); } catch (e) { setError((e as Error).message); }
  };

  const categories = [...new Set((quizzes ?? []).map((x) => x.category).filter(Boolean))];
  const needle = search.toLowerCase();
  const shown = (quizzes ?? []).filter((x) =>
    (!category || x.category === category) && (!status || x.status === status) &&
    [x.title, x.description, ...x.tags].join(" ").toLowerCase().includes(needle));

  return (
    <div className="grid gap-8">
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[["Quizzes", quizzes?.length ?? 0], ["Questions", quizzes?.reduce((n, x) => n + x.questions, 0) ?? 0], ["Games hosted", games.length], ["Players", games.reduce((n, g) => n + g.players, 0)]].map(([label, n]) => (
          <div key={label} className="card"><p className="text-3xl font-black">{n}</p><p className="text-muted">{label}</p></div>
        ))}
      </div>

      <section className="grid gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h1 className="mr-auto text-2xl font-black">My quizzes</h1>
          <input className="input w-56!" placeholder="Search title or tag" value={search} onChange={(e) => setSearch(e.target.value)} />
          <select className="input w-44!" value={category} onChange={(e) => setCategory(e.target.value)} aria-label="Category">
            <option value="">All categories</option>{categories.map((c) => <option key={c}>{c}</option>)}
          </select>
          <select className="input w-36!" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status">
            <option value="">Any status</option><option value="draft">Draft</option><option value="published">Published</option>
          </select>
          <Link className="btn btn-main" href="/host/quiz/new"><Plus size={18} /> New quiz</Link>
        </div>
        {error && <p role="alert" className="text-rose-600">{error}</p>}
        {!quizzes && !error && <p className="text-muted">Loading…</p>}
        {quizzes && !shown.length && <p className="card text-muted">{quizzes.length ? "No quizzes match." : "No quizzes yet. Create one, or add a sample below."}</p>}
        <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
          {shown.map((x) => (
            <article key={x.id} className="card flex flex-col gap-3">
              <div className="flex justify-between gap-2"><h2 className="text-lg font-bold break-words">{x.title}</h2>
                <span className={`h-fit rounded-full px-2 text-xs font-bold ${x.status === "published" ? "bg-emerald-200 text-emerald-900" : "bg-amber-200 text-amber-900"}`}>{x.status}</span></div>
              <p className="text-sm text-muted">{x.questions} questions · about {Math.max(1, Math.round(x.seconds / 60))} min{x.category && ` · ${x.category}`}</p>
              <p className="flex flex-wrap gap-1 text-xs">{x.tags.map((tag) => <span key={tag} className="rounded bg-line px-2">{tag}</span>)}</p>
              <div className="mt-auto flex flex-wrap gap-2">
                <button className="btn btn-go" onClick={() => run(async () => { const { gameId } = await api("games", "POST", { quizId: x.id, allowLateJoin: false }); router.push(`/game/${gameId}/host`); })}><Play size={16} /> Host</button>
                <Link className="btn" href={`/host/quiz/${x.id}`} aria-label="Edit"><Pencil size={16} /></Link>
                <button className="btn" aria-label="Duplicate" onClick={() => run(async () => { await api(`quizzes/${x.id}/duplicate`, "POST", {}); await load(); })}><Copy size={16} /></button>
                <button className="btn" aria-label="Delete" onClick={() => confirm(`Delete "${x.title}"?`) && run(async () => { await api(`quizzes/${x.id}`, "DELETE"); await load(); })}><Trash2 size={16} /></button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section className="grid gap-3">
        <h2 className="text-xl font-black">Sample library</h2>
        <div className="flex flex-wrap gap-3">
          {samples.map((s, i) => <button key={s.title} className="btn" onClick={() => run(async () => { await api(`samples/${i}`, "POST", {}); await load(); })}><Plus size={16} /> {s.title} ({s.questions})</button>)}
        </div>
      </section>

      <section className="grid gap-3">
        <h2 className="text-xl font-black">Games and reports</h2>
        {!games.length && <p className="text-muted">Hosted games appear here.</p>}
        {games.map((g) => (
          <div key={g.id} className="card flex flex-wrap items-center gap-3 py-3">
            <b className="mr-auto">{g.title}</b>
            <span className="text-muted">{new Date(g.created_at).toLocaleString()} · PIN {g.pin} · {g.players} players</span>
            {g.phase !== "finished" && <Link className="btn btn-go" href={`/game/${g.id}/host`}><Play size={16} /> Resume</Link>}
            <Link className="btn" href={`/host/report/${g.id}`}><BarChart3 size={16} /> Report</Link>
          </div>
        ))}
      </section>
    </div>
  );
}

export default function Page() {
  return <HostShell><Dashboard /></HostShell>;
}
