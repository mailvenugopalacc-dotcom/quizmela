"use client";
import { motion } from "framer-motion";
import { BarChart3, Languages, Moon, Pause, Play, RotateCcw, SkipForward, Square, Sun, UserX, Volume2, VolumeX } from "lucide-react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import Confetti from "../../../../components/Confetti";
import Leaderboard from "../../../../components/Leaderboard";
import { AnswerBoard, Media } from "../../../../components/Question";
import { Avatar, Confirm, CountUp, Logo, Timer } from "../../../../components/ui";
import { api } from "../../../../lib/client";
import { useWords } from "../../../../lib/i18n";
import { play } from "../../../../lib/sound";
import type { HostState } from "../../../../lib/types";
import { useGame, useSecondsLeft } from "../../../../lib/useGame";

export default function Presentation() {
  const { gameId } = useParams<{ gameId: string }>();
  const router = useRouter();
  const { t, toggle } = useWords();
  const [error, setError] = useState("");
  const [muted, setMuted] = useState(false);
  const [ending, setEnding] = useState(false);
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

  async function again() {
    try {
      const { gameId: next } = await api("games", "POST", { quizId: s!.quizId, allowLateJoin: s!.allowLateJoin });
      location.assign(`/game/${next}/host`); // fresh socket and state for the new game
    } catch (e) { setError((e as Error).message); }
  }

  if (!s) return <main className="screen stage grid place-content-center gap-4 text-center"><p role="status">{error || "Connecting…"}</p>{error && <Link className="btn" href="/host">Go to host sign-in</Link>}</main>;

  const running = s.phase === "intro" || s.phase === "question";
  const look = theme ?? s.theme;
  const podium = [s.leaderboard[1], s.leaderboard[0], s.leaderboard[2]]; // 2nd, 1st, 3rd
  return (
    <main data-theme={look} className="screen stage flex flex-col gap-[2vh] px-[2.5vw] py-[2vh]">
      {!online && <p role="status" className="rounded-2xl bg-warn p-2 text-center font-bold text-black">{t.reconnecting}</p>}
      <header className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4"><Logo /><span className="font-display text-xl font-bold text-muted">{s.title}</span></div>
        <div className="flex flex-wrap items-center gap-3">
          {s.phase !== "lobby" && <span className="chip text-2xl">{t.pin} <b className="pin text-accent">{s.pin}</b></span>}
          <span className="chip text-2xl">{s.players.length} {t.players}</span>
          <button className="btn btn-icon" onClick={toggle} aria-label="Switch language"><Languages size={18} /></button>
          <button className="btn btn-icon" onClick={() => setTheme(look === "dark" ? "light" : "dark")} aria-label="Switch theme">{look === "dark" ? <Sun size={18} /> : <Moon size={18} />}</button>
          <button className="btn btn-icon" onClick={() => setMuted(!muted)} aria-label={muted ? "Turn sound on" : "Mute"}>{muted ? <VolumeX size={18} /> : <Volume2 size={18} />}</button>
        </div>
      </header>

      <section className="mx-auto flex w-full max-w-[110rem] grow flex-col justify-center gap-[2.5vh]">
        {s.phase === "lobby" && (
          <>
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="card mx-auto border-4 border-marigold px-[6vw] text-center">
              <p className="text-[clamp(1.25rem,2vw,2.25rem)] text-muted">{t.joinAt} <b className="text-ink">{origin}/join</b></p>
              <p className="pin text-[clamp(4rem,11vw,13rem)] leading-none text-accent">{s.pin}</p>
            </motion.div>
            <p className="text-center font-display text-2xl font-bold" aria-live="polite">{s.players.length ? `${s.players.length} ${t.joined}` : t.wait}</p>
            <ul className="flex max-h-[34vh] flex-wrap justify-center gap-3 overflow-y-auto p-1">
              {s.players.map((p) => (
                <motion.li key={p.id} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring" }} className={`card flex items-center gap-2 px-3 py-1.5 text-xl font-bold ${p.connected ? "" : "opacity-50"}`}>
                  <Avatar id={p.avatar} size={36} />{p.nickname}{!p.connected && <span className="sr-only">(disconnected)</span>}
                  <button className="cursor-pointer p-1 text-muted hover:text-link" onClick={() => command("kick", p.id)} aria-label={`Remove ${p.nickname}`}><UserX size={18} /></button>
                </motion.li>
              ))}
            </ul>
          </>
        )}
        {s.phase === "intro" && <div className="text-center"><p className="font-display text-[clamp(2rem,4vw,4rem)] font-bold text-muted">{t.question} {s.index + 1} {t.of} {s.total}</p><motion.p key={left} initial={{ scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="font-display text-[32vh] leading-none font-extrabold text-accent">{left}</motion.p></div>}
        {(s.phase === "question" || s.phase === "reveal") && s.question && (
          <>
            <p className="text-center font-display text-xl font-bold text-muted">{t.question} {s.index + 1} {t.of} {s.total}{s.pausedMs !== null && ` · ⏸ ${t.paused}`}</p>
            <h2 className="text-center text-[clamp(2rem,4.2vw,5rem)] font-extrabold break-words">{s.question.text}</h2>
            <div className="flex items-center justify-center gap-[5vw]">
              {s.phase === "question" && <Timer left={left} limit={s.question.timeLimit} className="size-[20vh] text-[8vh]" />}
              <Media image={s.question.imageUrl} video={s.question.videoUrl} className="max-h-[28vh]" />
              {s.phase === "question" && <div className="text-center" aria-live="polite"><p className="font-display text-[10vh] leading-none font-extrabold">{s.answered}<span className="text-[0.5em] text-muted">/{s.players.length}</span></p><p className="text-xl text-muted">{t.answers}</p></div>}
            </div>
            <AnswerBoard question={s.question} reveal={s.reveal} distribution={s.distribution} />
            {s.reveal?.explanation && <p className="text-center text-[clamp(1.25rem,2vw,2rem)] text-muted">{s.reveal.explanation}</p>}
          </>
        )}
        {s.phase === "leaderboard" && (
          <div className="mx-auto grid w-full max-w-5xl gap-[2vh]">
            <h2 className="text-center text-[clamp(2.5rem,5vw,5rem)] font-extrabold">{t.leaderboard}</h2>
            <Leaderboard key={s.index} rows={s.leaderboard} big />
          </div>
        )}
        {s.phase === "finished" && (
          <>
            <Confetti />
            <h2 className="text-center text-[clamp(3rem,6vw,6rem)] font-extrabold">{t.finished}</h2>
            <ol className="flex items-end justify-center gap-[1.5vw]" aria-label="Podium">
              {podium.map((p, i) => p && (
                <motion.li key={p.id} className="grid w-[22vw] max-w-80 justify-items-center text-center" initial={{ y: 200, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: [0.9, 1.8, 0.2][i], type: "spring", bounce: 0.35 }}>
                  <Avatar id={p.avatar} size={[80, 112, 72][i]} />
                  <p className="w-full truncate font-display text-[clamp(1.5rem,2.5vw,3rem)] font-extrabold">{p.nickname}</p>
                  <p className="text-xl text-muted"><CountUp value={p.score} /> {t.points}</p>
                  <div className={`mt-2 grid w-full place-content-center rounded-t-3xl font-display text-[7vh] font-extrabold text-ink-night ${["h-[18vh] bg-slate-300", "h-[25vh] bg-marigold", "h-[13vh] bg-orange-300"][i]}`}>{p.rank}</div>
                </motion.li>
              ))}
            </ol>
          </>
        )}
      </section>

      {error && <p role="alert" className="text-center font-semibold text-link">{error}</p>}
      <footer className="flex flex-wrap items-center justify-center gap-3">
        {s.phase === "lobby" && (
          <>
            <button className="btn btn-go btn-big" disabled={!s.players.length} onClick={() => command("start")}><Play /> Start</button>
            <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="size-5 accent-rani" checked={s.allowLateJoin} onChange={() => command("lateJoin")} /> Allow late joining</label>
          </>
        )}
        {running && (s.pausedMs === null
          ? <button className="btn" onClick={() => command("pause")}><Pause size={18} /> Pause</button>
          : <button className="btn btn-go" onClick={() => command("resume")}><Play size={18} /> Resume</button>)}
        {s.phase === "question" && s.pausedMs === null && <button className="btn" onClick={() => command("skip")}><SkipForward size={18} /> End question</button>}
        {(s.phase === "reveal" || s.phase === "leaderboard") && <button className="btn btn-go btn-big" onClick={() => command("next")}>Next <SkipForward /></button>}
        {s.phase !== "finished" && <button className="btn" onClick={() => setEnding(true)}><Square size={18} /> End game</button>}
        {s.phase === "finished" && (
          <>
            {s.quizId && <button className="btn btn-go btn-big" onClick={again}><RotateCcw /> {t.playAgain}</button>}
            <Link className="btn btn-main" href={`/host/report/${s.gameId}`}><BarChart3 size={18} /> View report</Link>
            <button className="btn" onClick={() => router.push("/host")}>Dashboard</button>
          </>
        )}
      </footer>
      {ending && <Confirm title="End the game now?" text="Scores so far are kept and the podium is shown." action="End the game" onYes={() => command("end")} onClose={() => setEnding(false)} />}
    </main>
  );
}
