"use client";
import { ChartColumn, CircleUser, Images, LayoutDashboard, Library, LogOut, Sparkles, Trophy } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { Logo, Skeletons } from "./ui";
import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/client";

type User = { name: string; email: string };

/** Sign-in gate and navigation for every host page. */
export default function HostShell({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null | undefined>(undefined);
  const path = usePathname();
  const load = useCallback(() => api<User>("me").then(setUser, () => setUser(null)), []);
  useEffect(() => { void load(); }, [load]);

  if (user === undefined) return <main data-theme="light" className="screen p-8"><Skeletons count={6} /></main>;
  if (!user) return <SignIn onDone={load} />;
  return (
    <div data-theme="light" className="screen">
      <nav aria-label="Host" className="sticky top-0 z-30 flex flex-wrap items-center gap-2 border-b border-line bg-card px-4 py-2">
        <Logo href="/host" size="text-xl" />
        {([["/host", "Dashboard", LayoutDashboard], ["/host/bank", "Question bank", Library], ["/host/media", "Media", Images], ["/host/tournaments", "Tournaments", Trophy], ["/host/ai-generator", "AI generator", Sparkles], ["/host/analytics", "Analytics", ChartColumn]] as const).map(([href, label, Icon]) => (
          <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className={`flex min-h-11 items-center gap-2 rounded-2xl px-3 font-semibold ${path === href ? "bg-rani text-white" : ""}`}><Icon size={18} aria-hidden /><span className="max-sm:sr-only">{label}</span></Link>
        ))}
        <Link href="/account" aria-current={path === "/account" ? "page" : undefined} className="ml-auto flex min-h-11 items-center gap-2 text-muted underline"><CircleUser size={18} aria-hidden /><span className="max-sm:sr-only">{user.name}</span></Link>
        <button className="btn max-sm:ml-auto" onClick={async () => { await api("auth/logout", "POST", {}); setUser(null); }}><LogOut size={16} aria-hidden /> Sign out</button>
      </nav>
      <main className="mx-auto max-w-7xl p-4 sm:p-6">{children}</main>
    </div>
  );
}

export function SignIn({ onDone, title = "Host sign in", newTitle = "Create a host account" }: { onDone: () => void; title?: string; newTitle?: string }) {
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
    <main data-theme="light" className="screen grid place-content-center justify-items-center gap-4 p-6">
      <Logo />
      <form onSubmit={submit} className="card grid w-80 gap-3">
        <h1 className="text-2xl font-black">{isNew ? newTitle : title}</h1>
        {isNew && <input className="input" name="name" aria-label="Your name" placeholder="Your name" required />}
        <input className="input" name="email" type="email" aria-label="Email" placeholder="Email" required autoComplete="email" />
        <input className="input" name="password" type="password" aria-label="Password" placeholder="Password (8+ characters)" required minLength={8} autoComplete={isNew ? "new-password" : "current-password"} />
        {error && <p role="alert" className="font-semibold text-bad">{error}</p>}
        <button className="btn btn-main" disabled={busy}>{isNew ? "Create account" : "Sign in"}</button>
        <button type="button" className="text-sm text-muted underline" onClick={() => { setNew(!isNew); setError(""); }}>{isNew ? "I already have an account" : "Create an account"}</button>
        {isNew ? <p className="text-sm text-muted">By creating an account you accept the <a className="underline" href="/legal/terms">terms</a> and <a className="underline" href="/legal/privacy">privacy policy</a>.</p>
          : <a className="justify-self-center text-sm text-muted underline" href="/reset">Forgot your password?</a>}
      </form>
    </main>
  );
}
