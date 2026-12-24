"use client";
import { LogOut } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/client";
import { SignIn } from "./HostShell";
import { Logo, Skeletons } from "./ui";

/** Sign-in gate and navigation for a player's own pages. Accounts are the same ones hosts use. */
export default function PlayerShell({ children }: { children: React.ReactNode }) {
  const [signedIn, setSignedIn] = useState<boolean | null>(null);
  const path = usePathname();
  const load = useCallback(() => api("me").then(() => setSignedIn(true), () => setSignedIn(false)), []);
  useEffect(() => { void load(); }, [load]);
  if (signedIn === null) return <main className="screen stage p-8"><Skeletons count={6} /></main>;
  if (!signedIn) return <SignIn onDone={load} title="Player sign in" newTitle="Create a player account" />;
  return (
    <div className="screen stage">
      <nav aria-label="Player" className="flex flex-wrap items-center gap-2 px-4 py-2">
        <Logo size="text-xl" />
        <span className="ml-auto flex flex-wrap gap-2">
          {[["/profile", "Profile"], ["/leaderboards", "Leaderboards"], ["/join", "Join a game"]].map(([href, label]) => <Link key={href} href={href} aria-current={path === href ? "page" : undefined} className={`btn ${path === href ? "btn-main" : ""}`}>{label}</Link>)}
          <button className="btn btn-icon" aria-label="Sign out" onClick={async () => { await api("auth/logout", "POST", {}); setSignedIn(false); }}><LogOut size={16} /></button>
        </span>
      </nav>
      <main className="mx-auto grid max-w-5xl gap-6 p-4">{children}</main>
    </div>
  );
}
