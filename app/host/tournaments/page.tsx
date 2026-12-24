"use client";
import { Trophy } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { RulesForm } from "../../../components/GameSetup";
import HostShell from "../../../components/HostShell";
import { Skeletons } from "../../../components/ui";
import { FORMATS, type Format } from "../../../lib/brackets";
import { api } from "../../../lib/client";
import { DEFAULT_RULES, type Rules } from "../../../lib/rules";

type Card = { id: string; name: string; code: string; format: Format; status: string; entries: number };
type Quiz = { id: string; title: string; status: string };

function Tournaments() {
  const router = useRouter();
  const [all, setAll] = useState<Card[] | null>(null);
  const [quizzes, setQuizzes] = useState<Quiz[]>([]);
  const [format, setFormat] = useState<Format>("single");
  const [rules, setRules] = useState<Rules>(DEFAULT_RULES);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    Promise.all([api<Card[]>("tournaments"), api<Quiz[]>("quizzes")]).then(([a, b]) => { setAll(a); setQuizzes(b.filter((x) => x.status === "published")); }, (e) => setError(e.message));
  }, []);

  async function create(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    setBusy(true); setError("");
    try {
      const { id } = await api("tournaments", "POST", {
        name: f.get("name"), description: f.get("description"), rulesText: f.get("rulesText"), format, quizId: f.get("quizId"),
        startsAt: f.get("startsAt") || null, maxParticipants: Number(f.get("max")), approval: f.get("approval") === "on", rounds: Number(f.get("rounds") ?? 3), scoring: rules,
      });
      router.push(`/host/tournaments/${id}`);
    } catch (x) { setError((x as Error).message); setBusy(false); }
  }

  const teams = format === "team";
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_26rem]">
      <section className="grid content-start gap-3">
        <h1 className="text-3xl font-extrabold">Tournaments</h1>
        {!all && !error && <Skeletons />}
        {all?.length === 0 && <p className="card text-muted">No tournaments yet. Create your first one.</p>}
        {all?.map((t) => (
          <Link key={t.id} href={`/host/tournaments/${t.id}`} className="card flex flex-wrap items-center gap-3 p-4">
            <Trophy aria-hidden className="text-accent" />
            <span className="mr-auto"><b className="block text-xl">{t.name}</b><span className="text-muted">{FORMATS[t.format][0]} · {t.entries} {t.format === "team" ? "teams" : "players"}</span></span>
            <span className="chip">{t.status}</span>
          </Link>
        ))}
      </section>
      <form onSubmit={create} className="card grid content-start gap-3">
        <h2 className="text-2xl font-extrabold">New tournament</h2>
        <label className="font-semibold">Name<input className="input" name="name" required maxLength={80} /></label>
        <label className="font-semibold">Format<select className="input" value={format} onChange={(e) => setFormat(e.target.value as Format)}>{Object.entries(FORMATS).map(([k, [label]]) => <option key={k} value={k}>{label}</option>)}</select></label>
        <p className="text-sm text-muted">{FORMATS[format][1]}</p>
        <label className="font-semibold">Quiz<select className="input" name="quizId" required defaultValue="">
          <option value="" disabled>{quizzes.length ? "Choose a published quiz" : "Publish a quiz first"}</option>
          {quizzes.map((q) => <option key={q.id} value={q.id}>{q.title}</option>)}
        </select></label>
        <label className="font-semibold">Description<textarea className="input" name="description" rows={2} maxLength={2000} /></label>
        <label className="font-semibold">Rules for competitors<textarea className="input" name="rulesText" rows={2} maxLength={4000} /></label>
        <div className="grid grid-cols-2 gap-2">
          <label className="font-semibold">Start date<input className="input" type="datetime-local" name="startsAt" /></label>
          <label className="font-semibold">{teams ? "Most teams" : "Most players"}<input key={format} className="input" type="number" name="max" min={2} max={format === "team" ? 8 : format === "round_robin" ? 16 : 64} defaultValue={teams ? 4 : 8} /></label>
          {(format === "league" || teams) && <label className="font-semibold">Rounds<input className="input" type="number" name="rounds" min={1} max={10} defaultValue={3} /></label>}
        </div>
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="size-5 accent-rani" name="approval" /> I approve each registration</label>
        <details><summary className="cursor-pointer py-2 font-bold">Match scoring</summary><div className="grid gap-3"><RulesForm rules={rules} onChange={setRules} /></div></details>
        {error && <p role="alert" className="font-semibold text-bad">{error}</p>}
        <button className="btn btn-main" disabled={busy}>Create tournament</button>
      </form>
    </div>
  );
}

export default function Page() {
  return <HostShell><Tournaments /></HostShell>;
}
