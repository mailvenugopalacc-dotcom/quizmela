"use client";
import { Activity, BarChart3, FastForward, Languages, Maximize, Minimize, Moon, Pause, Play, RotateCcw, SkipForward, Square, Sun, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import HostView from "../../../../components/HostView";
import LiveStats from "../../../../components/LiveStats";
import { Confirm, Logo } from "../../../../components/ui";
import { api } from "../../../../lib/client";
import { useWords } from "../../../../lib/i18n";
import { play, useMusic } from "../../../../lib/sound";
import type { HostState } from "../../../../lib/types";
import { useGame, useSecondsLeft } from "../../../../lib/useGame";

export default function Presentation() {
  const { gameId } = useParams<{ gameId: string }>();
  const router = useRouter();
  const { t, toggle } = useWords();
  const [error, setError] = useState("");
  const [muted, setMuted] = useState(false);
  const [ending, setEnding] = useState(false);
  const [stats, setStats] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light" | null>(null);
  const [origin, setOrigin] = useState("");
  const { state: s, online, send, offset } = useGame<HostState>(async (sock) => {
    const r = await sock.emitWithAck("host:join", { gameId });
    setError(r.error ?? "");
  });
  const left = useSecondsLeft(s?.endsAt, s?.pausedMs, offset);
  // Flow commands carry the screen they were clicked on, so a double click can't move the game twice.
  const command = async (c: string, arg?: string) => {
    const at = ["start", "next", "skip", "skipQuestion", "pause", "resume"].includes(c) && s ? { phase: s.phase, index: s.index, paused: s.pausedMs !== null } : undefined;
    setError((await send("host:command", { command: c, arg, at })).error ?? "");
  };
  const [full, setFull] = useState(false);
  useEffect(() => {
    const change = () => setFull(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", change);
    return () => document.removeEventListener("fullscreenchange", change);
  }, []);
  const toggleFull = () => (document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen()).catch(() => setError("This browser can't go full screen"));

  useEffect(() => setOrigin(location.host), []);
  const count = useRef(0);
  useEffect(() => {
    if (s && s.players.length > count.current) play("join", muted);
    count.current = s?.players.length ?? 0;
  }, [s?.players.length]);
  useEffect(() => {
    if (s?.phase === "question") play("go", muted);
    if (s?.phase === "finished") play("win", muted);
  }, [s?.phase, s?.index]);
  useEffect(() => {
    if (s?.phase === "question" && s.pausedMs === null && left > 0 && left <= 5) play("tick", muted);
  }, [left]);

  useMusic(!!s?.music && !muted && (s.phase === "lobby" || (s.phase === "question" && s.pausedMs === null)));

  async function again() {
    try {
      const { gameId: next } = await api("games", "POST", { quizId: s!.quizId, allowLateJoin: s!.allowLateJoin });
      location.assign(`/game/${next}/host`); // fresh socket and state for the new game
    } catch (e) { setError((e as Error).message); }
  }

  if (!s) return <main className="screen stage grid place-content-center gap-4 text-center"><p role="status">{error || "Connecting…"}</p>{error && <Link className="btn" href="/host">Go to host sign-in</Link>}</main>;

  const running = s.phase === "intro" || s.phase === "question";
  const over = s.phase === "finished" || s.phase === "cancelled";
  const look = theme ?? s.theme;
  return (
    <main data-theme={look} className="screen stage flex flex-col gap-[2vh] px-[2.5vw] py-[2vh]">
      {!online && <p role="status" className="rounded-2xl bg-warn p-2 text-center font-bold text-black">{t.reconnecting}</p>}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4"><Logo /><span className="font-display text-xl font-bold text-muted">{s.title}</span></div>
        <div className="flex flex-wrap items-center gap-3">
          {s.phase !== "lobby" && <span className="chip text-2xl">{t.pin} <b className="pin text-accent">{s.pin}</b></span>}
          <span className="chip text-2xl">{s.players.length} {t.players}</span>
          {s.phase !== "lobby" && <button className="btn btn-icon" onClick={() => setStats(!stats)} aria-pressed={stats} aria-label="Live statistics"><Activity size={18} /></button>}
          <button className="btn btn-icon" onClick={toggle} aria-label="Switch language"><Languages size={18} /></button>
          <button className="btn btn-icon" onClick={() => setTheme(look === "dark" ? "light" : "dark")} aria-label="Switch theme">{look === "dark" ? <Sun size={18} /> : <Moon size={18} />}</button>
          <button className="btn btn-icon" onClick={() => setMuted(!muted)} aria-label={muted ? "Turn sound on" : "Mute"}>{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
          <button className="btn btn-icon" onClick={toggleFull} aria-label={full ? "Leave full screen" : "Full screen"}>{full ? <Minimize size={18} /> : <Maximize size={18} />}</button>
        </div>
      </header>

      <HostView s={s} t={t} left={left} origin={origin} onKick={(id) => command("kick", id)} onAccept={(text) => command("accept", text)} onCommand={command} />

      {stats && s.phase !== "lobby" && <LiveStats gameId={s.gameId} connected={s.players.filter((p) => p.connected).length} />}

      {error && <p role="alert" className="text-center font-semibold text-link">{error}</p>}
      <footer className="flex flex-wrap items-center justify-center gap-3">
        {s.phase === "lobby" && (
          <>
            <button className="btn btn-go btn-big" disabled={!s.players.length} onClick={() => command("start")}><Play /> Start</button>
            <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="size-5 accent-rani" checked={s.allowLateJoin} onChange={() => command("lateJoin")} /> Allow late joining</label>
            {s.teamSetup && !s.match && <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="size-5 accent-rani" checked={s.teamSwitch} onChange={() => command("teamSwitch")} /> Let players switch teams</label>}
          </>
        )}
        {running && (s.pausedMs === null
          ? <button className="btn" onClick={() => command("pause")}><Pause size={18} /> Pause</button>
          : <button className="btn btn-go" onClick={() => command("resume")}><Play size={18} /> Resume</button>)}
        {running && s.pausedMs === null && <button className="btn" onClick={() => command("skip")}><SkipForward size={18} /> {s.phase === "intro" ? "Start answering" : "End question"}</button>}
        {running && <button className="btn" onClick={() => command("skipQuestion")}><FastForward size={18} /> Skip question</button>}
        {(s.phase === "reveal" || s.phase === "leaderboard") && <button className="btn btn-go btn-big" onClick={() => command("next")}>Next <SkipForward /></button>}
        {!over && s.phase !== "lobby" && <button className="btn" onClick={() => setEnding(true)}><Square size={18} /> End game</button>}
        {s.phase === "lobby" && <button className="btn" onClick={() => setEnding(true)}><Square size={18} /> Cancel game</button>}
        {s.phase === "cancelled" && <button className="btn btn-main" onClick={() => router.push("/host")}>Dashboard</button>}
        {s.phase === "finished" && (
          <>
            {s.quizId && <button className="btn btn-go btn-big" onClick={again}><RotateCcw /> {t.playAgain}</button>}
            {s.match && <Link className="btn" href="/host/tournaments">Back to tournaments</Link>}
            <Link className="btn btn-main" href={`/host/report/${s.gameId}`}><BarChart3 size={18} /> View report</Link>
            <button className="btn" onClick={() => router.push("/host")}>Dashboard</button>
          </>
        )}
      </footer>
      {ending && (s.phase === "lobby"
        ? <Confirm title="Cancel this game?" text="The PIN stops working and waiting players are told." action="Cancel the game" onYes={() => command("cancel")} onClose={() => setEnding(false)} />
        : <Confirm title="End the game now?" text="Scores so far are kept and the podium is shown." action="End the game" onYes={() => command("end")} onClose={() => setEnding(false)} />)}
    </main>
  );
}
