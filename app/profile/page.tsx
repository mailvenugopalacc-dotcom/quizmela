"use client";
import { motion } from "framer-motion";
import { Lock } from "lucide-react";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import Mine from "../../components/analytics/Mine";
import PlayerShell from "../../components/PlayerShell";
import { useToast } from "../../components/Providers";
import { Avatar, Skeletons } from "../../components/ui";
import { CATEGORIES, xpForLevel, type Achievement } from "../../lib/achievements";
import { AVATARS } from "../../lib/avatars";
import { api } from "../../lib/client";
import { AVATAR_NEEDS, FRAMES, how, owns, THEMES, type Look } from "../../lib/cosmetics";

type Profile = {
  nickname: string; avatar: number; frame: string; theme: string; public: boolean; friendCode: string; xp: number; level: number; earned: string[];
  organization: string | null; orgCode: string | null;
  stats: { games: number; wins: number; winRate: number | null; accuracy: number | null; lifetimePoints: number; bestScore: number; bestStreak: number };
  achievements: (Omit<Achievement, "unlocked"> & { at: string | null })[];
  recent: { title: string; mode: string; competition: string; score: number; place: number; players: number; correct: number; graded: number; won: boolean; at: string }[];
  tournaments: { name: string; code: string; format: string; status: string; entry: string; champion: boolean }[];
  friends: { nickname: string; avatar: number; xp: number; code: string }[];
};

function Profile() {
  const toast = useToast();
  const [p, setP] = useState<Profile | null>(null);
  const load = useCallback(() => api<Profile>("profile").then(setP, (e) => toast(e.message, true)), [toast]);
  useEffect(() => { void load(); }, [load]);
  const run = async (path: string, method: string, body?: object) => {
    try { await api(path, method, body); await load(); return true; } catch (e) { toast((e as Error).message, true); return false; }
  };
  const save = (body: object) => run("profile", "PUT", body);
  const submit = (path: string, field: string) => async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    const form = e.currentTarget;
    if (await run(path, "POST", { [field]: new FormData(form).get(field) })) form.reset();
  };
  if (!p) return <Skeletons />;

  const floor = xpForLevel(p.level), ceiling = xpForLevel(p.level + 1);
  const theme = THEMES.find((t) => t.id === p.theme) ?? THEMES[0];
  const picker = (title: string, looks: Look[], current: string, field: "frame" | "theme") => (
    <fieldset>
      <legend className="mb-2 font-bold">{title}</legend>
      <div className="flex flex-wrap gap-2">
        {looks.map((x) => {
          const mine = owns(x.need, p.level, p.earned);
          return <button key={x.id} type="button" className={`btn ${current === x.id ? "btn-main" : ""}`} aria-pressed={current === x.id} disabled={!mine} onClick={() => save({ [field]: x.id })}>{!mine && <Lock size={14} aria-hidden />} {x.name}{!mine && <span className="text-sm">· {how(x.need)}</span>}</button>;
        })}
      </div>
    </fieldset>
  );

  return (
    <>
      <header className="flex flex-wrap items-center gap-5 rounded-3xl p-6 text-white" style={{ background: theme.background }}>
        <Avatar id={p.avatar} size={96} frame={p.frame} />
        <div className="min-w-0 grow">
          <h1 className="text-3xl font-extrabold break-words">{p.nickname}</h1>
          <p className="font-bold">Level {p.level} · {p.xp} XP</p>
          <div role="progressbar" aria-label="Progress to the next level" aria-valuemin={floor} aria-valuemax={ceiling} aria-valuenow={p.xp} className="mt-2 h-4 max-w-md overflow-hidden rounded-full bg-black/40">
            <motion.div className="h-full rounded-full bg-marigold" initial={{ width: 0 }} animate={{ width: `${(100 * (p.xp - floor)) / (ceiling - floor)}%` }} transition={{ duration: 1 }} />
          </div>
          <p className="mt-1 text-sm">{ceiling - p.xp} XP to level {p.level + 1}</p>
        </div>
      </header>

      <dl className="grid grid-cols-2 gap-3 sm:grid-cols-4">
        {([["Games played", p.stats.games], ["Games won", p.stats.wins], ["Win rate", p.stats.winRate === null ? "–" : `${p.stats.winRate}%`], ["Accuracy", p.stats.accuracy === null ? "–" : `${p.stats.accuracy}%`], ["Lifetime points", p.stats.lifetimePoints], ["Best score", p.stats.bestScore], ["Best streak", p.stats.bestStreak], ["Badges", p.earned.length]] as const).map(([label, v]) => (
          <div key={label} className="card p-4"><dt className="text-muted">{label}</dt><dd className="font-display text-3xl font-extrabold">{v}</dd></div>
        ))}
      </dl>

      <section className="grid gap-3">
        <h2 className="text-2xl font-extrabold">Achievements</h2>
        {CATEGORIES.map((c) => (
          <div key={c}>
            <h3 className="mb-1 font-bold text-muted">{c}</h3>
            <ul className="grid gap-2 sm:grid-cols-2 lg:grid-cols-3">
              {p.achievements.filter((a) => a.category === c).map((a) => (
                <li key={a.code} className={`card flex items-center gap-3 p-3 ${a.at ? "border-marigold" : ""}`}>
                  <span className={`text-4xl ${a.at ? "" : "opacity-30 grayscale"}`} aria-hidden>{a.icon}</span>
                  <span><b className="block">{a.name}</b><span className="block text-sm text-muted">{a.description}</span><span className="text-sm">{a.rarity} · {a.xp} XP · {a.at ? `earned ${new Date(a.at).toLocaleDateString()}` : "locked"}</span></span>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>

      <section className="card grid gap-4">
        <h2 className="text-2xl font-extrabold">Your look</h2>
        <form className="flex max-w-md gap-2" onSubmit={async (e) => { e.preventDefault(); if (await save({ nickname: new FormData(e.currentTarget).get("nickname") })) toast("Saved"); }}>
          <input key={p.nickname} className="input" name="nickname" aria-label="Nickname" defaultValue={p.nickname} maxLength={20} required />
          <button className="btn">Save nickname</button>
        </form>
        <fieldset>
          <legend className="mb-2 font-bold">Avatar</legend>
          <div className="flex flex-wrap gap-2">
            {AVATARS.map((a, i) => {
              const need = AVATAR_NEEDS[i] ?? null, mine = owns(need, p.level, p.earned);
              return (
                <button key={a.name} type="button" disabled={!mine} aria-pressed={i === p.avatar} aria-label={mine ? a.name : `${a.name}, locked: ${how(need)}`} title={mine ? a.name : how(need)} onClick={() => save({ avatar: i })}
                  className={`relative grid size-12 cursor-pointer place-content-center rounded-full disabled:cursor-default ${i === p.avatar ? "ring-4 ring-marigold" : ""}`}>
                  <span className={mine ? "" : "opacity-30"}><Avatar id={i} size={42} /></span>{!mine && <Lock aria-hidden size={16} className="absolute" />}
                </button>
              );
            })}
          </div>
        </fieldset>
        {picker("Frame", FRAMES, p.frame, "frame")}
        {picker("Profile theme", THEMES, p.theme, "theme")}
        <p className="text-sm text-muted">Looks never change how you score.</p>
      </section>

      <section className="grid gap-2">
        <h2 className="text-2xl font-extrabold">Recent matches</h2>
        {!p.recent.length && <p className="card text-muted">Join a game while signed in and it appears here.</p>}
        {p.recent.map((g, i) => (
          <div key={i} className="card flex flex-wrap items-center gap-3 p-3">
            <p className="mr-auto"><b>{g.title}</b><span className="block text-sm text-muted">{new Date(g.at).toLocaleString()} · {g.competition} · {g.mode}</span></p>
            <p>{g.won && <span className="chip mr-2">won</span>}Place {g.place} of {g.players} · {g.correct}/{g.graded} right · <b>{g.score}</b></p>
          </div>
        ))}
      </section>

      {p.tournaments.length > 0 && (
        <section className="grid gap-2">
          <h2 className="text-2xl font-extrabold">Tournaments</h2>
          {p.tournaments.map((t) => <Link key={t.code} href={`/t/${t.code}`} className="card flex flex-wrap items-center gap-3 p-3"><b className="mr-auto">{t.name}</b><span>{t.entry}</span><span className="chip">{t.champion && t.status === "published" ? "🏆 champion" : t.status}</span></Link>)}
        </section>
      )}

      <section className="card grid gap-3">
        <h2 className="text-2xl font-extrabold">Privacy, friends and school</h2>
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="size-5 accent-rani" checked={p.public} onChange={(e) => { const listed = e.target.checked; setP({ ...p, public: listed }); void save({ public: listed }); }} /> List me on the public leaderboards</label>
        <p>Your friend code: <b className="pin">{p.friendCode}</b>. Anyone you give it to can add you, and you will see each other on the friends board.</p>
        <form className="flex max-w-md gap-2" onSubmit={submit("friends", "code")}><input className="input" name="code" aria-label="Friend's code" placeholder="Friend's code" required maxLength={12} /><button className="btn">Add friend</button></form>
        <ul className="flex flex-wrap gap-2">{p.friends.map((f) => <li key={f.code} className="chip gap-2 py-1"><Avatar id={f.avatar} size={24} />{f.nickname}<button className="cursor-pointer underline" onClick={() => run("friends", "DELETE", { code: f.code })}>remove</button></li>)}</ul>
        {p.organization ? (
          <p>School or organisation: <b>{p.organization}</b> (code <b className="pin">{p.orgCode}</b>) <button className="btn ml-2" onClick={() => run("organization", "DELETE")}>Leave</button></p>
        ) : (
          <div className="grid gap-2 sm:grid-cols-2">
            <form className="flex gap-2" onSubmit={submit("organization", "code")}><input className="input" name="code" aria-label="Organisation code" placeholder="Join with a code" required maxLength={12} /><button className="btn">Join</button></form>
            <form className="flex gap-2" onSubmit={submit("organization", "name")}><input className="input" name="name" aria-label="New organisation name" placeholder="Or start a new one" required minLength={2} maxLength={80} /><button className="btn">Create</button></form>
          </div>
        )}
      </section>
      <Mine />
    </>
  );
}

export default function Page() {
  return <PlayerShell><Profile /></PlayerShell>;
}
