"use client";
import { Download } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import HostShell from "../../components/HostShell";
import { api } from "../../lib/client";

type Account = { email: string; name: string; verified: boolean; mail: boolean };

export default function Page() {
  return <HostShell><Account /></HostShell>;
}

function Account() {
  const [me, setMe] = useState<Account>();
  const [note, setNote] = useState<{ ok: boolean; text: string }>();
  const load = useCallback(() => api<Account>("account").then(setMe), []);
  useEffect(() => { void load(); }, [load]);
  const run = (fn: () => Promise<unknown>, done: string) => fn().then(() => setNote({ ok: true, text: done }), (e) => setNote({ ok: false, text: (e as Error).message }));
  if (!me) return null;
  return (
    <div className="mx-auto grid max-w-xl gap-4">
      <h1 className="text-3xl font-black">Your account</h1>
      {note && <p role="status" className={`font-semibold ${note.ok ? "text-good" : "text-bad"}`}>{note.text}</p>}
      <section className="card grid gap-2">
        <p><b>{me.name}</b><br /><span className="text-muted break-all">{me.email}</span></p>
        {me.mail && (me.verified ? <p className="text-muted">Email confirmed.</p>
          : <button className="btn justify-self-start" onClick={() => run(() => api("account/verify", "POST", {}), "Check your inbox.")}>Send confirmation email</button>)}
      </section>
      <form className="card grid gap-3" onSubmit={(e) => {
        e.preventDefault();
        const form = e.currentTarget;
        void run(async () => { await api("account/password", "PUT", Object.fromEntries(new FormData(form))); form.reset(); }, "Password changed. Other devices are signed out.");
      }}>
        <h2 className="text-xl font-extrabold">Change password</h2>
        <input className="input" type="password" name="password" aria-label="Current password" placeholder="Current password" autoComplete="current-password" required />
        <input className="input" type="password" name="newPassword" aria-label="New password" placeholder="New password (8+ characters)" autoComplete="new-password" minLength={8} required />
        <button className="btn btn-main justify-self-start">Change password</button>
        <button type="button" className="btn justify-self-start" onClick={() => run(async () => { await api("account/sessions", "DELETE"); location.assign("/host"); }, "Signed out")}>Sign out on every device</button>
      </form>
      <section className="card grid gap-3">
        <h2 className="text-xl font-extrabold">Your data</h2>
        <p className="text-muted">Quizzes, question bank, results and history as one JSON file.</p>
        <a className="btn justify-self-start" href="/api/account/export" download><Download size={16} aria-hidden /> Download my data</a>
      </section>
      <form className="card grid gap-3" onSubmit={(e) => {
        e.preventDefault();
        void run(async () => { await api("account", "DELETE", Object.fromEntries(new FormData(e.currentTarget))); location.assign("/"); }, "Account deleted");
      }}>
        <h2 className="text-xl font-extrabold">Delete account</h2>
        <p className="text-muted">Removes your quizzes, games, reports and media for good. This can't be undone.</p>
        <input className="input" type="password" name="password" aria-label="Password to confirm deletion" placeholder="Your password" autoComplete="current-password" required />
        <label className="flex items-center gap-2"><input type="checkbox" required /> I understand this is permanent</label>
        <button className="btn justify-self-start text-bad">Delete my account</button>
      </form>
    </div>
  );
}
