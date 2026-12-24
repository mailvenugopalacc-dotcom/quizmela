"use client";
import { motion } from "framer-motion";
import { BarChart3, Languages, Moon, Pause, Play, SkipForward, Square, Sun, UserX, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Confetti from "../../../../components/Confetti";
import { AnswerBoard, Media } from "../../../../components/Question";
import { useWords } from "../../../../lib/i18n";
import { play } from "../../../../lib/sound";
import type { HostState } from "../../../../lib/types";
import { useGame, useSecondsLeft } from "../../../../lib/useGame";

export default function Presentation() {
  const { gameId } = useParams<{ gameId: string }>();
  const { t, toggle } = useWords();
  const [error, setError] = useState("");
  const [muted, setMuted] = useState(false);
  const [theme, setTheme] = useState<"dark" | "light" | null>(null);
  const [origin, setOrigin] = useState("");
  const { state: s, online, send, offset } = useGame<HostState>(async (sock) => {
    const r = await sock.emitWithAck("host:join", { gameId });
    setError(r.error ?? "");
  });
  const left = useSecondsLeft(s?.endsAt, s?.pausedMs, offset);
  const command = async (c: string, arg?: string) => setError((await send("host:command", { command: c, arg })).error ?? "");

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

  if (!s) return <main className="screen grid place-content-center gap-4 text-center"><p>{error || "Connecting…"}</p>{error && <Link className="btn" href="/host">Go to host sign-in</Link>}</main>;

  const running = s.phase === "intro" || s.phase === "question";
  const podium = [s.leaderboard[1], s.leaderboard[0], s.leaderboard[2]]; // 2nd, 1st, 3rd
  return (
    <main data-theme={theme ?? s.theme} className="screen flex flex-col gap-4 p-6">
      {!online && <p role="status" className="rounded-xl bg-amber-500 p-2 text-center font-bold text-black">{t.reconnecting}</p>}
      <header className="flex items-center justify-between gap-4">
        <h1 className="text-2xl font-black">{s.title}</h1>
        <div className="flex items-center gap-4">
          {s.phase !== "lobby" && <span className="text-xl">{t.pin} <b className="tracking-widest text-accent">{s.pin}</b></span>}
          <span className="text-xl">{s.players.length} {t.players}</span>
          <button className="btn" onClick={toggle} aria-label="Language"><Languages size={18} /></button>
          <button className="btn" onClick={() => setTheme((theme ?? s.theme) === "dark" ? "light" : "dark")} aria-label="Theme">{(theme ?? s.theme) === "dark" ? <Sun size={18} /> : <Moon size={18} />}</button>
          <button className="btn" onClick={() => setMuted(!muted)} aria-label="Sound">{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
        </div>
      </header>

      <section className="mx-auto flex w-full max-w-7xl grow flex-col justify-center gap-6">
        {s.phase === "lobby" && (
          <>
            <div className="card mx-auto px-16 text-center">
              <p className="text-2xl text-muted">{t.joinAt} <b className="text-ink">{origin}/join</b></p>
              <p className="text-9xl font-black tracking-[0.15em] text-accent tabular-nums">{s.pin}</p>
            </div>
            <ul className="flex flex-wrap justify-center gap-3">
              {s.players.map((p) => (
                <motion.li key={p.id} initial={{ scale: 0 }} animate={{ scale: 1 }} className={`card flex items-center gap-2 px-4 py-2 text-xl font-bold ${p.connected ? "" : "opacity-40"}`}>
                  {p.nickname}
                  <button onClick={() => command("kick", p.id)} aria-label={`Remove ${p.nickname}`}><UserX size={18} className="text-muted" /></button>
                </motion.li>
              ))}
            </ul>
          </>
        )}
        {s.phase === "intro" && <div className="text-center"><p className="text-4xl text-muted">{t.question} {s.index + 1} {t.of} {s.total}</p><motion.p key={left} initial={{ scale: 2 }} animate={{ scale: 1 }} className="text-[12rem] font-black text-accent">{left}</motion.p></div>}
        {(s.phase === "question" || s.phase === "reveal") && s.question && (
          <>
            <h2 className="text-center text-5xl font-black break-words">{s.question.text}</h2>
            <div className="flex items-center justify-center gap-10">
              {s.phase === "question" && <div className="grid size-32 shrink-0 place-content-center rounded-full border-8 border-violet-600 text-5xl font-black tabular-nums">{left}</div>}
              <Media image={s.question.imageUrl} video={s.question.videoUrl} className="max-h-[32vh]" />
              {s.phase === "question" && <div className="text-center"><p className="text-6xl font-black tabular-nums">{s.answered}</p><p className="text-muted">{t.answers}</p></div>}
            </div>
            <AnswerBoard question={s.question} reveal={s.reveal} distribution={s.distribution} />
            {s.reveal?.explanation && <p className="text-center text-2xl text-muted">{s.reveal.explanation}</p>}
          </>
        )}
        {s.phase === "leaderboard" && (
          <div className="mx-auto grid w-full max-w-3xl gap-3">
            <h2 className="text-center text-5xl font-black">{t.leaderboard}</h2>
            {s.leaderboard.map((p, i) => (
              <motion.div key={p.id} initial={{ x: -80, opacity: 0 }} animate={{ x: 0, opacity: 1 }} transition={{ delay: i * 0.15 }} className="card flex justify-between text-3xl font-bold">
                <span>{p.rank}. {p.nickname}</span><span className="tabular-nums">{p.score}</span>
              </motion.div>
            ))}
          </div>
        )}
        {s.phase === "finished" && (
          <>
            <Confetti />
            <h2 className="text-center text-6xl font-black">{t.finished}</h2>
            <div className="flex items-end justify-center gap-4">
              {podium.map((p, i) => p && (
                <motion.div key={p.id} className="w-64 text-center" initial={{ y: 200, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: [0.8, 1.6, 0.2][i] }}>
                  <p className="truncate text-3xl font-black">{p.nickname}</p>
                  <p className="text-muted">{p.score} {t.points}</p>
                  <div className={`mt-2 grid place-content-center rounded-t-3xl text-6xl font-black text-slate-900 ${["h-40 bg-slate-300", "h-56 bg-amber-400", "h-28 bg-orange-400"][i]}`}>{p.rank}</div>
                </motion.div>
              ))}
            </div>
          </>
        )}
      </section>

      {error && <p role="alert" className="text-center text-rose-500">{error}</p>}
      <footer className="flex flex-wrap items-center justify-center gap-3">
        {s.phase === "lobby" && (
          <>
            <button className="btn btn-go px-10 py-3 text-xl" disabled={!s.players.length} onClick={() => command("start")}><Play /> Start</button>
            <label className="flex items-center gap-2"><input type="checkbox" checked={s.allowLateJoin} onChange={() => command("lateJoin")} /> Allow late joining</label>
          </>
        )}
        {running && (s.pausedMs === null
          ? <button className="btn" onClick={() => command("pause")}><Pause size={18} /> Pause</button>
          : <button className="btn btn-go" onClick={() => command("resume")}><Play size={18} /> Resume</button>)}
        {s.phase === "question" && s.pausedMs === null && <button className="btn" onClick={() => command("skip")}><SkipForward size={18} /> End question</button>}
        {(s.phase === "reveal" || s.phase === "leaderboard") && <button className="btn btn-go px-10 py-3 text-xl" onClick={() => command("next")}>Next <SkipForward /></button>}
        {s.phase !== "finished" && <button className="btn" onClick={() => confirm("End the game now?") && command("end")}><Square size={18} /> End game</button>}
        {s.phase === "finished" && <><Link className="btn btn-main" href={`/host/report/${s.gameId}`}><BarChart3 size={18} /> View report</Link><Link className="btn" href="/host">Dashboard</Link></>}
      </footer>
    </main>
  );
}
