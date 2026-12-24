"use client";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Bracket, { Table } from "../../../components/Bracket";
import { Avatar, Logo, Skeletons } from "../../../components/ui";
import { FORMATS } from "../../../lib/brackets";
import { AVATARS } from "../../../lib/avatars";
import { BASE_AVATARS } from "../../../lib/cosmetics";
import { entryKey, keepEntry } from "../../../lib/entry";
import type { TournamentView } from "../../../lib/tournaments";

type View = TournamentView & { me: { id: string; entryId: string; name: string; pin: string | null; matchId: string | null } | null; mine: boolean };

export default function Page() {
  const { code } = useParams<{ code: string }>();
  const [t, setT] = useState<View | null>(null);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [avatar, setAvatar] = useState(0);
  const [team, setTeam] = useState("");

  const call = useCallback(async (path: string, body?: object) => {
    const key = entryKey(code);
    const res = await fetch(`/api/t/${code}${path}`, { method: body ? "POST" : "GET", headers: { ...(body ? { "content-type": "application/json" } : {}), ...(key ? { "x-entry": key } : {}) }, body: body && JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? "Something went wrong");
    return data;
  }, [code]);
  const load = useCallback(() => call("").then(setT, (e) => setError(e.message)), [call]);
  useEffect(() => {
    void load();
    const timer = setInterval(load, 3000);
    return () => clearInterval(timer);
  }, [load]);
  const act = async (path: string, body: object) => {
    setBusy(true); setError("");
    try {
      const r = await call(path, body);
      if (r.token) keepEntry(code, r.token);
      await load();
    } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };

  if (!t) return <main className="screen stage grid place-content-center gap-3 p-6 text-center">{error ? <p role="alert" className="card">{error}</p> : <Skeletons />}</main>;

  const myEntry = t.entries.find((e) => e.id === t.me?.entryId);
  const teams = t.entries.filter((e) => e.status === "approved" || e.status === "pending");
  const next = t.me && t.matches.find((m) => (m.status === "ready" || m.status === "live") && (m.bracket === "R" || m.a === t.me!.entryId || m.b === t.me!.entryId));

  return (
    <div className="screen stage">
      <main className="mx-auto grid max-w-6xl gap-5 p-4">
        <header className="flex flex-wrap items-center gap-3"><Logo /><Link className="btn ml-auto" href="/profile">My profile</Link></header>
        <div>
          <h1 className="text-3xl font-extrabold">{t.name}</h1>
          <p className="text-muted">{FORMATS[t.format][0]} · {t.status === "registration" ? "Sign-up open" : t.status}{t.startsAt && ` · starts ${new Date(t.startsAt).toLocaleString()}`}</p>
          {t.description && <p className="mt-2 max-w-prose whitespace-pre-line">{t.description}</p>}
          {t.rulesText && <details className="mt-2"><summary className="cursor-pointer font-bold">Rules</summary><p className="max-w-prose whitespace-pre-line">{t.rulesText}</p></details>}
        </div>
        {error && <p role="alert" className="rounded-2xl bg-bad p-3 font-semibold text-white">{error}</p>}

        {t.me && myEntry && (
          <section aria-label="Your place" className="card grid gap-3 border-4 border-marigold">
            <p className="flex items-center gap-3 text-xl font-bold"><Avatar id={myEntry.avatar} size={48} />{t.me.name}{t.format === "team" && ` · ${myEntry.name}`}</p>
            {myEntry.status === "pending" && <p>Waiting for the organizer to approve you.</p>}
            {myEntry.status === "withdrawn" && <p>You have withdrawn.</p>}
            {myEntry.status === "approved" && t.me.pin && <Link className="btn btn-go btn-big" href={`/join?pin=${t.me.pin}&t=${code}&name=${encodeURIComponent(t.me.name)}`}>Join your match now</Link>}
            {myEntry.status === "approved" && !t.me.pin && next && <p>Your next match: <b>{next.label}</b>{next.scheduledAt && `, ${new Date(next.scheduledAt).toLocaleString()}`}. This page shows a button when the organizer opens it.</p>}
            {(t.status === "registration" || t.status === "running") && myEntry.status !== "withdrawn" && <button className="btn justify-self-start" disabled={busy} onClick={() => confirm("Withdraw from this tournament?") && act("/withdraw", {})}>Withdraw</button>}
          </section>
        )}

        {!t.me && !t.mine && t.status === "registration" && (
          <form className="card grid max-w-md gap-3" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void act("/register", { name: f.get("name"), avatar, teamId: team || undefined, teamName: team ? undefined : f.get("teamName") || undefined }); }}>
            <h2 className="text-2xl font-extrabold">Sign up</h2>
            <label className="font-semibold">Your name<input className="input" name="name" required maxLength={20} /></label>
            {t.format === "team" && <>
              <label className="font-semibold">Team<select className="input" value={team} onChange={(e) => setTeam(e.target.value)}><option value="">Start a new team</option>{teams.map((e) => <option key={e.id} value={e.id}>Join {e.name} ({e.members.length})</option>)}</select></label>
              {!team && <label className="font-semibold">Team name<input className="input" name="teamName" required maxLength={30} /></label>}
            </>}
            <div role="group" aria-label="Avatar" className="grid grid-cols-6 justify-items-center gap-2">
              {AVATARS.slice(0, BASE_AVATARS).map((a, i) => <button key={a.name} type="button" aria-pressed={i === avatar} aria-label={a.name} onClick={() => setAvatar(i)} className={`grid size-11 cursor-pointer place-content-center rounded-full ${i === avatar ? "ring-4 ring-marigold" : ""}`}><Avatar id={i} size={36} /></button>)}
            </div>
            <button className="btn btn-go btn-big" disabled={busy}>Register</button>
            <p className="text-sm text-muted">Sign in on <Link className="underline" href="/profile">your profile</Link> first if you want this to count towards your XP. This browser remembers your place.</p>
          </form>
        )}
        {t.mine && <p className="card">You organize this tournament. <Link className="underline" href={`/host/tournaments/${t.id}`}>Manage it</Link>.</p>}

        {t.matches.length > 0 ? (
          <>
            <Bracket view={t} mine={t.me?.entryId} actions={(m) => {
              const inIt = t.me && (m.bracket === "R" || m.a === t.me.entryId || m.b === t.me.entryId);
              if (m.status !== "done" || !inIt || t.status === "published") return null;
              if ("disputed" in m && m.disputed) return <p>A dispute is open.</p>;
              return (
                <form className="grid gap-1" onSubmit={(e) => { e.preventDefault(); void act("/dispute", { matchId: m.id, text: new FormData(e.currentTarget).get("text") }); }}>
                  <input className="input" name="text" required minLength={5} maxLength={500} aria-label={`What was wrong in ${m.label}`} placeholder="What was wrong?" />
                  <button className="btn">Ask the organizer to check</button>
                </form>
              );
            }} />
            <Table view={t} mine={t.me?.entryId} />
          </>
        ) : (
          <section className="grid gap-2">
            <h2 className="text-2xl font-extrabold">Signed up ({teams.length}/{t.maxParticipants})</h2>
            <ul className="flex flex-wrap gap-2">{teams.map((e) => <li key={e.id} className="card flex items-center gap-2 p-2"><Avatar id={e.avatar} size={28} />{e.name}{e.status === "pending" && <span className="chip">waiting</span>}</li>)}</ul>
          </section>
        )}
      </main>
    </div>
  );
}
