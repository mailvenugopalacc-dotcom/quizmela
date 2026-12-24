"use client";
import { Check, Copy, Play, UserX, X } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import Bracket, { Table } from "../../../../components/Bracket";
import HostShell from "../../../../components/HostShell";
import { useToast } from "../../../../components/Providers";
import { Avatar, Confirm, Modal, Skeletons } from "../../../../components/ui";
import { FORMATS } from "../../../../lib/brackets";
import { api } from "../../../../lib/client";
import type { TournamentView } from "../../../../lib/tournaments";

type Managed = Omit<TournamentView, "matches"> & {
  matches: (TournamentView["matches"][number] & { live: { id: string; pin: string; players: number } | null })[];
  history: { actor: string; action: string; data: any; at: string }[];
};
type M = Managed["matches"][number];

/** Set or change a result by hand. The reason is kept in the history. */
function ResultDialog({ t, m, onClose, onSave }: { t: Managed; m: M; onClose: () => void; onSave: (body: object) => void }) {
  const field = m.bracket === "R";
  const entries = t.entries.filter((e) => e.seed !== null);
  function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const f = new FormData(e.currentTarget);
    const num = (k: string) => (f.get(k) ? Number(f.get(k)) : undefined);
    onSave({
      reason: f.get("reason"),
      ...(field ? { results: entries.filter((x) => f.get(x.id)).map((x) => ({ entry: x.id, score: num(x.id) })) } : { winner: f.get("winner") || null, aScore: num("a"), bScore: num("b") }),
    });
    onClose();
  }
  return (
    <Modal title={`Result: ${m.label}`} onClose={onClose}>
      <form onSubmit={submit} className="grid gap-3">
        {field ? entries.map((e) => (
          <label key={e.id} className="flex items-center gap-2"><Avatar id={e.avatar} size={28} /><span className="grow">{e.name}</span><input className="input w-32!" type="number" min={0} name={e.id} aria-label={`Score for ${e.name}`} defaultValue={m.results?.find((r) => r.entry === e.id)?.score} /></label>
        )) : (
          <>
            <label className="font-semibold">Winner<select className="input" name="winner" defaultValue={m.winner ?? ""} required={t.format !== "round_robin"}>
              <option value="">{t.format === "round_robin" ? "Draw" : "Choose…"}</option>
              {[m.a, m.b].map((id) => <option key={id} value={id!}>{entries.find((e) => e.id === id)?.name}</option>)}
            </select></label>
            <div className="grid grid-cols-2 gap-2">
              {(["a", "b"] as const).map((k) => <label key={k} className="text-sm font-semibold">{entries.find((e) => e.id === m[k])?.name} score<input className="input" type="number" min={0} name={k} defaultValue={(k === "a" ? m.aScore : m.bScore) ?? undefined} /></label>)}
            </div>
          </>
        )}
        <label className="font-semibold">Reason<input className="input" name="reason" required minLength={5} maxLength={500} placeholder="e.g. Did not turn up" /></label>
        <button className="btn btn-main">Save result</button>
      </form>
    </Modal>
  );
}

function Manage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const [t, setT] = useState<Managed | null>(null);
  const [result, setResult] = useState<M | null>(null);
  const [ask, setAsk] = useState<{ title: string; text: string; action: string; yes: () => void } | null>(null);
  const load = useCallback(() => api<Managed>(`tournaments/${id}`).then(setT, (e) => toast(e.message, true)), [id, toast]);
  useEffect(() => {
    void load();
    const timer = setInterval(load, 3000); // matches finish while this page is open
    return () => clearInterval(timer);
  }, [load]);
  const act = async (body: object) => {
    try { const r = await api(`tournaments/${id}`, "POST", body); await load(); return r; } catch (e) { toast((e as Error).message, true); }
  };
  if (!t) return <Skeletons />;

  const link = `${location.origin}/t/${t.code}`;
  const waiting = t.status === "registration";
  const active = t.status === "running" || t.status === "finished";
  const name = (e: string | null) => t.entries.find((x) => x.id === e)?.name ?? "";

  const actions = (m: M) => (
    <div className="grid gap-2">
      {m.dispute && <p className="rounded-xl bg-warn p-2 font-semibold text-black">Dispute from {m.dispute}</p>}
      {m.live && <p><b>PIN {m.live.pin}</b> · {m.live.players} joined</p>}
      <div className="flex flex-wrap gap-2">
        {t.status === "running" && m.status === "ready" && <button className="btn btn-go" onClick={async () => { const r = await act({ action: "play", matchId: m.id }); if (r) router.push(`/game/${r.gameId}/host`); }}><Play size={16} aria-hidden /> Open match</button>}
        {m.live && <Link className="btn btn-go" href={`/game/${m.live.id}/host`}>Watch and control</Link>}
        {m.status === "done" && m.sessionId && <Link className="btn" href={`/host/report/${m.sessionId}`}>Review answers</Link>}
        {active && (m.status === "ready" || m.status === "done") && <button className="btn" onClick={() => setResult(m)}>{m.status === "done" ? "Correct result" : "Set result"}</button>}
        {m.dispute && <button className="btn" onClick={() => act({ action: "dismiss", matchId: m.id })}>Dismiss dispute</button>}
      </div>
      {(m.status === "ready" || m.status === "pending") && (
        <form className="grid gap-1" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void act({ action: "schedule", matchId: m.id, at: f.get("at") || null, note: f.get("note") }); toast("Schedule saved"); }}>
          <input className="input" type="datetime-local" name="at" aria-label={`Time for ${m.label}`} />
          <input className="input" name="note" aria-label={`Note for ${m.label}`} placeholder="Note" defaultValue={m.note} maxLength={200} />
          <button className="btn">Save schedule</button>
        </form>
      )}
    </div>
  );

  return (
    <div className="grid gap-5">
      <header className="flex flex-wrap items-center gap-3">
        <div className="mr-auto">
          <h1 className="text-3xl font-extrabold">{t.name}</h1>
          <p className="text-muted">{FORMATS[t.format][0]} · {t.status}{t.startsAt && ` · starts ${new Date(t.startsAt).toLocaleString()}`}</p>
        </div>
        <button className="btn" onClick={() => navigator.clipboard.writeText(link).then(() => toast("Link copied"), () => toast(link))}><Copy size={16} aria-hidden /> Copy sign-up link</button>
        <Link className="btn" href={`/t/${t.code}`} target="_blank">Public page</Link>
        {waiting && <button className="btn btn-go" onClick={() => act({ action: "start" })}>Close sign-up and start</button>}
        {t.status === "finished" && <button className="btn btn-main" onClick={() => setAsk({ title: "Publish final rankings?", text: "Results become final and can no longer be corrected. Tournament XP is awarded.", action: "Publish", yes: () => act({ action: "publish" }) })}>Publish rankings</button>}
        {t.status !== "published" && t.status !== "cancelled" && <button className="btn" onClick={() => setAsk({ title: "Cancel this tournament?", text: "No more matches can be played. This can't be undone.", action: "Cancel tournament", yes: () => act({ action: "cancel" }) })}>Cancel tournament</button>}
      </header>

      {t.matches.length > 0 && <><Bracket view={t} actions={(m) => actions(m as M)} /><p className="text-sm text-muted">Select a match to open, schedule or correct it.</p><Table view={t} /></>}

      <section className="grid gap-2">
        <h2 className="text-2xl font-extrabold">{t.format === "team" ? "Teams" : "Competitors"} ({t.entries.filter((e) => e.status === "approved").length}/{t.maxParticipants})</h2>
        {!t.entries.length && <p className="card text-muted">Share the sign-up link to collect registrations.</p>}
        <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
          {t.entries.map((e) => (
            <li key={e.id} className="card flex items-center gap-2 p-3">
              <Avatar id={e.avatar} size={36} />
              <span className="min-w-0 grow"><b className="block truncate">{e.name}</b><span className="block truncate text-sm text-muted">{e.status}{t.format === "team" && ` · ${e.members.map((m) => m.name).join(", ")}`}</span></span>
              {waiting && e.status === "pending" && <>
                <button className="btn btn-icon btn-go" aria-label={`Approve ${e.name}`} onClick={() => act({ action: "decide", entryId: e.id, approve: true })}><Check size={16} /></button>
                <button className="btn btn-icon" aria-label={`Reject ${e.name}`} onClick={() => act({ action: "decide", entryId: e.id, approve: false })}><X size={16} /></button>
              </>}
              {(waiting || t.status === "running") && e.status === "approved" && <button className="btn btn-icon" aria-label={`Remove ${e.name}`} onClick={() => setAsk({ title: `Remove ${e.name}?`, text: "Their unplayed matches become walkovers.", action: "Remove", yes: () => act({ action: "remove", entryId: e.id }) })}><UserX size={16} /></button>}
            </li>
          ))}
        </ul>
      </section>

      <details className="card">
        <summary className="cursor-pointer font-bold">History ({t.history.length})</summary>
        <ol className="mt-2 grid gap-1 text-sm">
          {t.history.map((h, i) => <li key={i} className="border-t border-line pt-1"><b>{h.action.replaceAll("_", " ")}</b> · {h.actor.startsWith("organizer:") ? "organizer" : h.actor} · {new Date(h.at).toLocaleString()}{h.data.match && ` · ${h.data.match}`}{h.data.entryId && ` · ${name(h.data.entryId)}`}{h.data.reason && ` · “${h.data.reason}”`}</li>)}
        </ol>
      </details>

      {result && <ResultDialog t={t} m={result} onClose={() => setResult(null)} onSave={(body) => act({ action: "result", matchId: result.id, ...body })} />}
      {ask && <Confirm title={ask.title} text={ask.text} action={ask.action} onYes={ask.yes} onClose={() => setAsk(null)} />}
    </div>
  );
}

export default function Page() {
  return <HostShell><Manage /></HostShell>;
}
