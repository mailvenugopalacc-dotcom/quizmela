"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/client";

type User = { name: string; email: string };

/** Sign-in gate and navigation for every host page. */
export default function HostShell({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const load = useCallback(() => api<User>("me").then(setUser, () => setUser(null)), []);
  useEffect(() => { void load(); }, [load]);

  if (user === undefined) return <main data-theme="light" className="screen p-8 text-muted">Loading…</main>;
  if (!user) return <SignIn onDone={load} />;
  return (
    <main data-theme="light" className="screen">
      <nav className="flex flex-wrap items-center gap-4 border-b border-line bg-card px-6 py-3">
        <Link href="/host" className="text-xl font-black">Quiz<span className="text-accent">Mela</span></Link>
        <Link href="/host" className="font-semibold">Dashboard</Link>
        <Link href="/host/bank" className="font-semibold">Question bank</Link>
        <span className="ml-auto text-muted">{user.name}</span>
        <button className="btn" onClick={async () => { await api("auth/logout", "POST", {}); setUser(null); }}>Sign out</button>
      </nav>
      <div className="mx-auto max-w-6xl p-6">{children}</div>
    </main>
  );
}

function SignIn({ onDone }: { onDone: () => void }) {
  const [isNew, setNew] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setBusy(true); setError("");
    try {
      await api(`auth/${isNew ? "register" : "login"}`, "POST", Object.fromEntries(new FormData(e.currentTarget)));
      onDone();
    } catch (x) { setError((x as Error).message); }
    setBusy(false);
  }
  return (
    <main className="screen grid place-content-center p-6">
      <form onSubmit={submit} className="card grid w-80 gap-3">
        <h1 className="text-2xl font-black">{isNew ? "Create a host account" : "Host sign in"}</h1>
        {isNew && <input className="input" name="name" placeholder="Your name" required />}
        <input className="input" name="email" type="email" placeholder="Email" required autoComplete="email" />
        <input className="input" name="password" type="password" placeholder="Password (8+ characters)" required minLength={8} autoComplete={isNew ? "new-password" : "current-password"} />
        {error && <p role="alert" className="text-rose-500">{error}</p>}
        <button className="btn btn-main" disabled={busy}>{isNew ? "Create account" : "Sign in"}</button>
        <button type="button" className="text-sm text-muted underline" onClick={() => { setNew(!isNew); setError(""); }}>{isNew ? "I already have an account" : "Create an account"}</button>
      </form>
    </main>
  );
}
