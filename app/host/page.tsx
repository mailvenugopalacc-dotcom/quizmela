"use client";
import { BarChart3, Copy, Download, FileUp, Gamepad2, Library, Pencil, Play, Plus, Search, SlidersHorizontal, Sparkles, Trash2, Users } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import GameSetup from "../../components/GameSetup";
import HostShell from "../../components/HostShell";
import { useToast } from "../../components/Providers";
import { ImportDialog } from "../../components/studio/dialogs";
import { Confirm, Modal, Skeletons } from "../../components/ui";
import { api } from "../../lib/client";

type Card = { id: string; title: string; description: string; category: string; tags: string[]; status: string; questions: number; seconds: number; image: string; updated_at: string };
type Game = { id: string; pin: string; phase: string; title: string; players: number; created_at: string };

const HUES = ["#c4165c", "#1d5fd1", "#08744c", "#6d3fc0", "#a35200", "#0e7490"];
const ago = (iso: string) => {
  const s = (Date.now() - new Date(iso).getTime()) / 1000;
  return s < 60 ? "just now" : s < 3600 ? `${Math.floor(s / 60)} min ago` : s < 86400 ? `${Math.floor(s / 3600)} h ago` : new Date(iso).toLocaleDateString();
};

/** First question image, else a pattern coloured by category. */
function Thumb({ quiz }: { quiz: Card }) {
  // eslint-disable-next-line @next/next/no-img-element
  if (quiz.image) return <img src={quiz.image} alt="" className="h-28 w-full rounded-2xl object-cover" />;
  const hue = HUES[[...(quiz.category || quiz.title)].reduce((n, c) => n + c.charCodeAt(0), 0) % HUES.length];
  return (
    <div aria-hidden className="relative h-28 overflow-hidden rounded-2xl" style={{ background: hue }}>
      <span className="absolute top-2 left-4 text-6xl text-white/25">▲</span><span className="absolute top-8 left-1/3 text-4xl text-white/25">◆</span>
      <span className="absolute -bottom-4 left-1/2 text-7xl text-white/25">●</span><span className="absolute right-4 bottom-2 font-display text-5xl font-extrabold text-white">{quiz.title[0]}</span>
    </div>
  );
}

function AiDialog({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const [enabled, setEnabled] = useState<boolean | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  useEffect(() => { api("ai").then((r) => setEnabled(r.enabled), (e) => setError(e.message)); }, []);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError("");
    try {
      const { id } = await api("ai", "POST", { topic: f.get("topic"), count: Number(f.get("count")), difficulty: f.get("difficulty"), language: f.get("language") });
      router.push(`/host/quiz/${id}`);
    } catch (x) { setError((x as Error).message); setBusy(false); }
  }
  return (
    <Modal title="AI quiz generator" onClose={onClose}>
      {enabled === false && <p className="mb-3 rounded-2xl bg-warn p-3 font-semibold text-black">Not set up yet. Add ANTHROPIC_API_KEY to the server's settings and restart it.</p>}
      <form onSubmit={submit} className="grid gap-3">
        <label>Topic<textarea name="topic" className="input" rows={2} required minLength={3} maxLength={300} placeholder="e.g. The water cycle for class 5" /></label>
        <div className="grid grid-cols-3 gap-2">
          <label>Questions<input name="count" type="number" className="input" min={3} max={15} defaultValue={8} required /></label>
          <label>Difficulty<select name="difficulty" className="input" defaultValue="medium"><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></label>
          <label>Language<select name="language" className="input"><option>English</option><option>Hindi</option></select></label>
        </div>
        <p className="text-sm text-muted">The result is saved as a draft. AI can be wrong, so check each answer.</p>
        {error && <p role="alert" className="font-semibold text-bad">{error}</p>}
        <button className="btn btn-main btn-big" disabled={busy || !enabled}><Sparkles aria-hidden /> {busy ? "Writing questions…" : "Generate draft"}</button>
      </form>
    </Modal>
  );
}

function Dashboard() {
  const router = useRouter();
  const toast = useToast();
  const [quizzes, setQuizzes] = useState<Card[] | null>(null);
  const [games, setGames] = useState<Game[]>([]);
  const [samples, setSamples] = useState<{ title: string; category: string; questions: number }[]>([]);
  const [name, setName] = useState("");
  const [search, setSearch] = useState("");
  const [category, setCategory] = useState("");
  const [status, setStatus] = useState("");
  const [ai, setAi] = useState(false);
  const [importing, setImporting] = useState(false);
  const [shared, setShared] = useState<{ id: string; title: string; author: string; questions: number }[]>([]);
  const [deleting, setDeleting] = useState<Card | null>(null);
  const [setup, setSetup] = useState<Card | null>(null);

  const load = useCallback(async () => {
    try {
      const [a, b, c, me] = await Promise.all([api<Card[]>("quizzes"), api<Game[]>("games"), api("samples"), api("me")]);
      setQuizzes(a); setGames(b); setSamples(c); setName(me.name);
      setShared(await api("public"));
    } catch (e) { toast((e as Error).message, true); }
  }, [toast]);
  useEffect(() => { void load(); }, [load]);
  const run = async (fn: () => Promise<unknown>, done?: string) => {
    try { await fn(); if (done) toast(done); } catch (e) { toast((e as Error).message, true); }
  };
  const hostGame = (quizId: string) => run(async () => { const { gameId } = await api("games", "POST", { quizId }); router.push(`/game/${gameId}/host`); });

  const all = quizzes ?? [];
  const categories = [...new Set(all.map((x) => x.category).filter(Boolean))].sort();
  const needle = search.toLowerCase();
  const shown = all.filter((x) => (!category || x.category === category) && (!status || x.status === status) && [x.title, x.description, ...x.tags].join(" ").toLowerCase().includes(needle));
  const activity = [
    ...games.filter((g) => g.phase !== "cancelled").map((g) => ({ at: g.created_at, text: `${g.phase === "finished" ? "Hosted" : "Opened"} “${g.title}” with ${g.players} players`, href: `/host/report/${g.id}`, Icon: Gamepad2 })),
    ...all.map((x) => ({ at: x.updated_at, text: `Saved “${x.title}”`, href: `/host/quiz/${x.id}`, Icon: Pencil })),
  ].sort((a, b) => b.at.localeCompare(a.at)).slice(0, 5);
  const stats = [["Quizzes", all.length, Library], ["Games hosted", games.length, Gamepad2], ["Participants", games.reduce((n, g) => n + g.players, 0), Users]] as const;

  return (
    <div className="grid gap-8">
      <header data-theme="dark" className="stage flex flex-wrap items-center justify-between gap-4 rounded-3xl bg-bg p-6 text-ink">
        <div><h1 className="text-3xl font-extrabold">Namaste, {name || "host"}!</h1><p className="text-muted">Ready for the next round?</p></div>
        <div className="flex flex-wrap gap-3">
          <Link className="btn btn-go btn-big" href="/host/quiz/new"><Plus aria-hidden /> Create quiz</Link>
          <button className="btn btn-big" onClick={() => setImporting(true)}><FileUp aria-hidden /> Import</button>
          <button className="btn btn-main btn-big" onClick={() => setAi(true)}><Sparkles aria-hidden /> AI quiz generator</button>
        </div>
      </header>

      <div className="grid gap-4 sm:grid-cols-3">
        {stats.map(([label, n, Icon]) => <div key={label} className="card flex items-center gap-4"><span className="grid size-12 place-content-center rounded-2xl bg-line"><Icon aria-hidden /></span><p><b className="block font-display text-3xl">{quizzes ? n : "–"}</b><span className="text-muted">{label}</span></p></div>)}
      </div>

      {all.length > 0 && (
        <section aria-labelledby="recent" className="grid gap-3">
          <h2 id="recent" className="text-2xl font-extrabold">Recent quizzes</h2>
          <div className="flex gap-3 overflow-x-auto pb-2">
            {all.slice(0, 4).map((x) => <Link key={x.id} href={`/host/quiz/${x.id}`} className="card w-56 shrink-0 p-3"><Thumb quiz={x} /><p className="mt-2 truncate font-bold">{x.title}</p><p className="text-sm text-muted">{ago(x.updated_at)}</p></Link>)}
          </div>
        </section>
      )}

      <section aria-labelledby="library" className="grid gap-4">
        <div className="flex flex-wrap items-center gap-3">
          <h2 id="library" className="mr-auto text-2xl font-extrabold">My quiz library</h2>
          <label className="relative"><Search aria-hidden size={18} className="absolute top-3 left-3 text-muted" /><input className="input w-60! pl-10!" aria-label="Search quizzes" placeholder="Search title or tag" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
          <select className="input w-36!" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="Status"><option value="">Any status</option><option value="draft">Draft</option><option value="published">Published</option></select>
        </div>
        {categories.length > 0 && (
          <div role="group" aria-label="Categories" className="flex flex-wrap gap-2">
            {["", ...categories].map((c) => <button key={c} aria-pressed={category === c} onClick={() => setCategory(c)} className={`btn ${category === c ? "btn-main" : ""}`}>{c || "All"}</button>)}
          </div>
        )}
        {!quizzes && <Skeletons className="h-72" />}
        {quizzes && !shown.length && <p className="card text-center text-muted">{all.length ? "No quizzes match your search." : "No quizzes yet. Create one, ask AI, or add a sample below."}</p>}
        <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {shown.map((x) => (
            <article key={x.id} className="card flex flex-col gap-3 p-4 transition hover:-translate-y-1">
              <Thumb quiz={x} />
              <div className="flex justify-between gap-2"><h3 className="text-xl font-bold break-words">{x.title}</h3>
                <span className={`chip h-fit border-0 text-white ${x.status === "published" ? "bg-good" : "bg-[#8a4b00]"}`}>{x.status}</span></div>
              <p className="text-sm text-muted">{x.questions} questions · {x.category || "No category"} · edited {ago(x.updated_at)}</p>
              <p className="flex flex-wrap gap-1">{x.tags.map((tag) => <span key={tag} className="chip">{tag}</span>)}</p>
              <div className="mt-auto flex flex-wrap gap-2">
                <button className="btn btn-go grow" onClick={() => hostGame(x.id)}><Play size={16} aria-hidden /> Host</button>
                <button className="btn btn-icon" aria-label={`Game options for ${x.title}`} onClick={() => setSetup(x)}><SlidersHorizontal size={16} /></button>
                <Link className="btn btn-icon" href={`/host/quiz/${x.id}`} aria-label={`Edit ${x.title}`}><Pencil size={16} /></Link>
                <button className="btn btn-icon" aria-label={`Duplicate ${x.title}`} onClick={() => run(async () => { await api(`quizzes/${x.id}/duplicate`, "POST", {}); await load(); }, "Quiz duplicated")}><Copy size={16} /></button>
                <a className="btn btn-icon" href={`/api/quizzes/${x.id}/export`} download aria-label={`Export ${x.title}`}><Download size={16} /></a>
                <button className="btn btn-icon" aria-label={`Delete ${x.title}`} onClick={() => setDeleting(x)}><Trash2 size={16} /></button>
              </div>
            </article>
          ))}
        </div>
      </section>

      <section aria-labelledby="samples" className="grid gap-3">
        <h2 id="samples" className="text-2xl font-extrabold">Sample library</h2>
        <div className="flex flex-wrap gap-3">
          {samples.map((s, i) => <button key={s.title} className="btn" onClick={() => run(async () => { await api(`samples/${i}`, "POST", {}); await load(); }, "Sample added")}><Plus size={16} aria-hidden /> {s.title} ({s.questions})</button>)}
        </div>
      </section>

      {shared.length > 0 && (
        <section aria-labelledby="public" className="grid gap-3">
          <h2 id="public" className="text-2xl font-extrabold">Public quizzes from other hosts</h2>
          <div className="flex flex-wrap gap-3">
            {shared.map((x) => <button key={x.id} className="btn" onClick={() => run(async () => { await api(`public/${x.id}`, "POST", {}); await load(); }, "Copied to your library")}><Copy size={16} aria-hidden /> {x.title} · {x.author} ({x.questions})</button>)}
          </div>
        </section>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        <section aria-labelledby="activity" className="grid content-start gap-2">
          <h2 id="activity" className="text-2xl font-extrabold">Recent activity</h2>
          {!activity.length && <p className="card text-muted">Your saves and games will show here.</p>}
          {activity.map((a) => <Link key={a.href + a.at} href={a.href} className="card flex items-center gap-3 p-3"><a.Icon size={18} aria-hidden className="shrink-0 text-link" /><span className="grow">{a.text}</span><span className="shrink-0 text-sm text-muted">{ago(a.at)}</span></Link>)}
        </section>
        <section aria-labelledby="reports" className="grid content-start gap-2">
          <h2 id="reports" className="text-2xl font-extrabold">Games and reports</h2>
          {!games.length && <p className="card text-muted">Host a quiz and its report appears here.</p>}
          {games.slice(0, 10).map((g) => (
            <div key={g.id} className="card flex flex-wrap items-center gap-2 p-3">
              <p className="mr-auto"><b>{g.title}</b><span className="block text-sm text-muted">{ago(g.created_at)} · PIN {g.pin} · {g.players} players</span></p>
              {g.phase !== "finished" && g.phase !== "cancelled" && <Link className="btn btn-go" href={`/game/${g.id}/host`}><Play size={16} aria-hidden /> Resume</Link>}
              <Link className="btn" href={`/host/report/${g.id}`}><BarChart3 size={16} aria-hidden /> Report</Link>
            </div>
          ))}
        </section>
      </div>

      {setup && <GameSetup quiz={setup} onClose={() => setSetup(null)} />}
      {ai && <AiDialog onClose={() => setAi(false)} />}
      {importing && <ImportDialog into="new" onClose={() => setImporting(false)} onDone={async (r) => {
        setImporting(false);
        try {
          // a CSV arrives as questions, so wrap them in a new draft
          const id = r.id ?? (await api("quizzes", "POST", { title: "Imported quiz", description: "", category: "", tags: [], status: "draft", theme: "dark", settings: {}, questions: r.questions })).id;
          router.push(`/host/quiz/${id}`);
        } catch (e) { toast((e as Error).message, true); }
      }} />}
      {deleting && <Confirm title="Delete quiz?" text={`“${deleting.title}” will be permanently deleted. Past game reports are kept.`} action="Delete" onClose={() => setDeleting(null)}
        onYes={() => run(async () => { await api(`quizzes/${deleting.id}`, "DELETE"); await load(); }, "Quiz deleted")} />}
    </div>
  );
}

export default function Page() {
  return <HostShell><Dashboard /></HostShell>;
}
