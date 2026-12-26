"use client";
import { motion } from "framer-motion";
import { UserX } from "lucide-react";
import QRCode from "qrcode";
import { useEffect, useState } from "react";
import type { Words } from "../lib/i18n";
import type { HostState } from "../lib/types";
import Confetti from "./Confetti";
import Leaderboard from "./Leaderboard";
import { AnswerBoard, Media, questionVideo, Video } from "./Question";
import Rich from "./Rich";
import { TeamLobby, TeamScores } from "./Teams";
import { SpecialBanner } from "./PlayerView";
import { Avatar, CountUp, Timer } from "./ui";

type Props = { s: HostState; t: Words; left: number; origin: string; onKick?: (id: string) => void; onAccept?: (text: string) => void; onCommand?: (command: string, arg: string) => void };

/** Scanning it opens the join page with the PIN filled in. */
function JoinCode({ origin, pin }: { origin: string; pin: string }) {
  const [src, setSrc] = useState("");
  useEffect(() => { if (origin) QRCode.toDataURL(`${location.protocol}//${origin}/join?pin=${pin}`, { width: 512, margin: 2 }).then(setSrc, () => {}); }, [origin, pin]);
  // eslint-disable-next-line @next/next/no-img-element
  return src ? <img src={src} alt="QR code to join this game" className="size-[clamp(9rem,24vh,18rem)] rounded-2xl bg-white" /> : null;
}

/** The audience part of the projector screen. Used by the live game and by the editor's preview. */
export default function HostView({ s, t, left, origin, onKick, onAccept, onCommand }: Props) {
  const podium = [s.leaderboard[1], s.leaderboard[0], s.leaderboard[2]]; // 2nd, 1st, 3rd
  return (
      <section className="mx-auto flex w-full max-w-[110rem] grow flex-col justify-center gap-[2.5vh]">
        {s.phase === "lobby" && (
          <>
            {s.match && <p className="chip mx-auto text-xl">🏆 {s.match.label}</p>}
            <motion.div initial={{ scale: 0.9 }} animate={{ scale: 1 }} className="card mx-auto flex flex-wrap items-center justify-center gap-x-[4vw] gap-y-3 border-4 border-marigold px-[4vw] text-center">
              <div>
                <p className="text-[clamp(1.25rem,2vw,2.25rem)] text-muted">{t.joinAt} <b className="text-ink">{origin}/join</b></p>
                <p className="pin text-[clamp(4rem,10vw,12rem)] leading-none text-accent">{s.pin}</p>
              </div>
              <JoinCode origin={origin} pin={s.pin} />
            </motion.div>
            <p className="text-center font-display text-2xl font-bold" aria-live="polite">{s.players.length ? `${s.players.length} ${t.joined}` : t.wait}</p>
            {s.teamSetup ? <TeamLobby s={s} t={t} onCommand={onCommand} /> : <ul className="flex max-h-[34vh] flex-wrap justify-center gap-3 overflow-y-auto p-1">
              {s.players.map((p) => (
                <motion.li key={p.id} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ type: "spring" }} className={`card flex items-center gap-2 px-3 py-1.5 text-xl font-bold ${p.connected ? "" : "opacity-50"}`}>
                  <Avatar id={p.avatar} size={36} frame={p.frame} />{p.nickname}{!p.connected && <span className="sr-only">(disconnected)</span>}
                  <button className="cursor-pointer p-1 text-muted hover:text-link" onClick={() => onKick?.(p.id)} aria-label={`Remove ${p.nickname}`}><UserX size={18} /></button>
                </motion.li>
              ))}
            </ul>}
          </>
        )}
        {(s.phase === "intro" || s.phase === "question" || s.phase === "reveal") && <SpecialBanner s={s} t={t} big />}
        {s.mode === "survival" && s.index >= 0 && s.phase !== "finished" && <p className="text-center font-display text-2xl font-bold"><b className="text-accent">{s.alive}</b>/{s.players.length} {t.stillIn}</p>}
        {s.phase === "cancelled" && <p className="text-center text-3xl font-bold">{t.cancelled}</p>}
        {s.phase === "intro" && s.question && (
          <div className="grid justify-items-center gap-[2vh] text-center">
            <h2 className="text-[clamp(2rem,3.5vw,4rem)] font-extrabold"><Rich text={s.question.text} /></h2>
            <div className="w-full max-w-[120vh]"><Video {...questionVideo(s.question)} autoplay={s.question.autoplay !== false} className="max-h-[52vh]" /></div>
            <p className="font-display text-2xl font-bold text-muted">{t.answerAfter} {left}</p>
          </div>
        )}
        {s.phase === "intro" && !s.question && <div className="text-center"><p className="font-display text-[clamp(2rem,4vw,4rem)] font-bold text-muted">{t.question} {s.index + 1} {t.of} {s.total}</p><motion.p key={left} initial={{ scale: 2, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="font-display text-[32vh] leading-none font-extrabold text-accent">{left}</motion.p></div>}
        {(s.phase === "question" || s.phase === "reveal") && s.question && (
          <>
            <p className="text-center font-display text-xl font-bold text-muted">{t.question} {s.index + 1} {t.of} {s.total}{s.pausedMs !== null && ` · ⏸ ${t.paused}`}</p>
            <h2 className="text-center text-[clamp(2rem,4.2vw,5rem)] font-extrabold break-words"><Rich text={s.question.text} /></h2>
            <div className="flex items-center justify-center gap-[5vw]">
              {s.phase === "question" && <Timer left={left} limit={s.question.timeLimit} className="size-[20vh] text-[8vh]" />}
              <Media image={s.question.type === "pin" && s.reveal ? "" : s.question.imageUrl} {...questionVideo(s.question)} autoplay={s.question.autoplay !== false && !s.question.answerAfterVideo && s.phase === "question"} className="max-h-[28vh]" />
              {s.phase === "question" && <div className="text-center" aria-live="polite"><p className="font-display text-[10vh] leading-none font-extrabold">{s.answered}<span className="text-[0.5em] text-muted">/{s.players.length}</span></p><p className="text-xl text-muted">{t.answers}</p></div>}
            </div>
            <AnswerBoard question={s.question} reveal={s.reveal} distribution={s.distribution} voters={s.voters} />
            {s.review && s.review.length > 0 && (
              <div className="flex flex-wrap items-center justify-center gap-2" role="group" aria-label="Typed answers marked wrong">
                <span className="text-muted">Also accept:</span>
                {s.review.map((r) => <button key={r.text} className="btn" onClick={() => onAccept?.(r.text)}>{r.text} × {r.count}</button>)}
              </div>
            )}
            {s.reveal?.explanation && <p className="text-center text-[clamp(1.25rem,2vw,2rem)] text-muted"><Rich text={s.reveal.explanation} /></p>}
          </>
        )}
        {s.phase === "leaderboard" && (
          <div className="mx-auto grid w-full max-w-5xl gap-[2vh]">
            <h2 className="text-center text-[clamp(2.5rem,5vw,5rem)] font-extrabold">{t.leaderboard}</h2>
            {s.teams.length > 0 && <TeamScores teams={s.teams} t={t} big />}
            <Leaderboard key={s.index} rows={s.teams.length ? s.leaderboard.slice(0, 3) : s.leaderboard} big />
          </div>
        )}
        {s.phase === "finished" && (
          <>
            <Confetti />
            <h2 className="text-center text-[clamp(3rem,6vw,6rem)] font-extrabold">{t.finished}</h2>
            <ol className="flex items-end justify-center gap-[1.5vw]" aria-label="Podium">
              {(s.teams.length ? [s.teams[1], s.teams[0], s.teams[2]].map((x) => x && { ...x, nickname: x.name }) : podium).map((p, i) => p && (
                <motion.li key={p.id} className="grid w-[22vw] max-w-80 justify-items-center text-center" initial={{ y: 200, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: [0.9, 1.8, 0.2][i], type: "spring", bounce: 0.35 }}>
                  <Avatar id={p.avatar} size={[80, 112, 72][i]} />
                  <p className="w-full truncate font-display text-[clamp(1.5rem,2.5vw,3rem)] font-extrabold">{p.nickname}</p>
                  <p className="text-xl text-muted"><CountUp value={p.score} /> {t.points}</p>
                  <div className={`mt-2 grid w-full place-content-center rounded-t-3xl font-display text-[7vh] font-extrabold text-ink-night ${["h-[18vh] bg-slate-300", "h-[25vh] bg-marigold", "h-[13vh] bg-orange-300"][i]}`}>{p.rank}</div>
                </motion.li>
              ))}
            </ol>
            {s.teams.length > 0 && s.leaderboard[0] && <p className="text-center text-2xl font-bold"><span className="mr-2 inline-block align-middle"><Avatar id={s.leaderboard[0].avatar} size={36} /></span>{s.leaderboard[0].nickname} · {s.leaderboard[0].score} {t.points}</p>}
          </>
        )}
      </section>
  );
}
