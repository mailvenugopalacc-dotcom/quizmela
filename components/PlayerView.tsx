"use client";
import { AnimatePresence, motion } from "framer-motion";
import { ArrowDown, ArrowUp, Check, Flame, Heart, Trophy, X } from "lucide-react";
import { useState } from "react";
import type { Words } from "../lib/i18n";
import type { Answer, PlayerState } from "../lib/types";
import Confetti from "./Confetti";
import Leaderboard from "./Leaderboard";
import { AnswerPad, TargetAnswer, Media, questionVideo, Video } from "./Question";
import Rich from "./Rich";
import RewardCard from "./Reward";
import { TeamScores } from "./Teams";
import { Avatar, CountUp, Timer } from "./ui";

type Props = { s: PlayerState; t: Words; left: number; tip?: number; busy?: boolean; online?: boolean; onAnswer: (a: Answer, wager?: number) => void; onLeave?: () => void; onTeam?: (team: string) => void };

/** High stakes: choose the bet, then answer. */
function Bet({ max, value, t, onChange }: { max: number; value: number; t: Words; onChange: (n: number) => void }) {
  const choices = [...new Set([0, Math.round(max / 4), Math.round(max / 2), max])];
  return (
    <div role="group" aria-label={t.bet} className="card grid gap-2 p-3">
      <p className="font-bold">{t.bet}: <span className="text-accent">{value}</span></p>
      <div className="grid grid-cols-4 gap-2">{choices.map((n) => <button key={n} type="button" aria-pressed={value === n} className={`btn px-1 ${value === n ? "btn-go" : ""}`} onClick={() => onChange(n)}>{n || t.noBet}</button>)}</div>
    </div>
  );
}

export function SpecialBanner({ s, t, big }: { s: { special: PlayerState["special"]; multiplier: number | null }; t: Words; big?: boolean }) {
  if (!s.special) return null;
  return (
    <motion.p key={s.special} initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} role="status"
      className={`mx-auto rounded-full bg-marigold px-5 py-1.5 text-center font-display font-extrabold text-ink-night ${big ? "text-[clamp(1.5rem,2.6vw,2.75rem)]" : "text-lg"}`}>
      ★ {t[`special_${s.special}`]}{s.multiplier ? ` ×${s.multiplier}` : ""}
    </motion.p>
  );
}

/** Everything a player sees once joined. Used by the live game and by the editor's preview. */
export default function PlayerView({ s, t, left, tip = 0, busy = false, online = true, onAnswer, onLeave, onTeam }: Props) {
  const team = s.teams.find((x) => x.id === s.team);
  const [bet, setBet] = useState({ index: -1, value: 0 });
  const wager = bet.index === s.index ? bet.value : 0;
  return (
    <>
            <div className="flex items-center justify-between gap-2 font-semibold">
              <span className="flex min-w-0 items-center gap-2"><Avatar id={s.avatar} size={32} /><span className="truncate">{s.nickname}</span></span>
              {s.streak > 1 && s.phase !== "finished" && <motion.span key={s.streak} initial={{ scale: 1.6 }} animate={{ scale: 1 }} className="chip ml-auto shrink-0 border-marigold text-accent"><Flame size={16} aria-hidden /> <span className="sr-only">{t.streak}: </span>{s.streak}</motion.span>}
              <span className="chip shrink-0">{t.score}: <CountUp value={s.score} /></span>
            </div>
            {s.match && <p className="chip mx-auto">🏆 {s.match.label}</p>}
            {s.phase === "lobby" && <p className="text-center text-sm text-muted">{s.account ? t.signedIn : <>{t.guest} <a className="underline" href="/profile" target="_blank" rel="noopener">{t.signIn}</a></>}</p>}
            {s.teams.length > 0 && s.phase !== "finished" && (
              <div className="flex flex-wrap items-center justify-center gap-2 font-bold">
                <span className="chip text-base" style={{ borderColor: team?.color, borderWidth: 3 }}>{team ? <><Avatar id={team.avatar} size={22} /> {team.name}{s.captain && <> · 👑 {t.captain}</>}</> : t.noTeam}</span>
                {s.canSwitch && <select className="input w-40!" aria-label={t.pickTeam} value={s.team ?? ""} onChange={(e) => onTeam?.(e.target.value)}><option value="" disabled>{t.pickTeam}</option>{s.teams.map((x) => <option key={x.id} value={x.id}>{x.name}</option>)}</select>}
              </div>
            )}
            {s.lives !== null && !s.out && <p className="flex items-center justify-center gap-1 font-bold" aria-label={`${t.lives}: ${s.lives}`}>{Array.from({ length: s.lives }, (_, i) => <Heart key={i} size={22} className="fill-current text-link" aria-hidden />)}</p>}
            {s.out && s.phase !== "finished" && <p role="status" className="card py-2 text-center font-bold">{t.youreOut}</p>}
            {(s.phase === "intro" || s.phase === "question" || s.phase === "reveal") && <SpecialBanner s={s} t={t} />}
            {s.index >= 0 && s.phase !== "finished" && (
              <div>
                <p className="text-sm font-semibold text-muted">{t.question} {s.index + 1} {t.of} {s.total}</p>
                <progress className="h-2 w-full overflow-hidden rounded-full [&::-webkit-progress-bar]:bg-line [&::-webkit-progress-value]:bg-rani" value={s.index + 1} max={s.total} aria-label={t.question} />
              </div>
            )}
            <AnimatePresence mode="wait">
              <motion.section key={s.phase + s.index} className="my-auto grid gap-4" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.2 }}>
                {s.phase === "lobby" && (
                  <div className="card grid justify-items-center gap-3 text-center">
                    <motion.div animate={{ y: [0, -10, 0] }} transition={{ repeat: Infinity, duration: 1.8 }}><Avatar id={s.avatar} size={96} /></motion.div>
                    <h1 className="text-3xl font-extrabold">{t.ready}</h1>
                    <p className="chip">{t.pin} <b className="pin">{s.pin}</b></p>
                    <p className="font-semibold"><b className="text-2xl text-accent">{s.players}</b> {t.joined}</p>
                    <div className="flex flex-wrap justify-center gap-1">{s.others.map((a, i) => <motion.span key={i} initial={{ scale: 0 }} animate={{ scale: 1 }}><Avatar id={a} size={32} /></motion.span>)}</div>
                    <p className="text-muted" aria-live="off">{[t.wait, t.warmup1, t.warmup2, t.warmup3][tip % 4]}</p>
                  </div>
                )}
                {s.phase === "cancelled" && <div className="card grid gap-3 text-center"><p className="text-2xl font-extrabold">{t.cancelled}</p><button className="btn btn-go" onClick={onLeave}>{t.playAgain}</button></div>}
                {!s.hostOnline && s.phase !== "finished" && s.phase !== "cancelled" && <p role="status" className="rounded-2xl bg-warn p-2 text-center font-bold text-black">{t.hostAway}</p>}
                {s.pausedMs !== null && <p className="card text-center text-2xl font-extrabold">⏸ {t.paused}</p>}
                {s.phase === "intro" && s.question && (
                  <div className="card grid gap-3 text-center">
                    <p className="font-display text-2xl font-bold">{t.watch} · {left}</p>
                    <p className="text-lg"><Rich text={s.question.text} /></p>
                    <Video {...questionVideo(s.question)} autoplay={s.question.autoplay !== false} />
                  </div>
                )}
                {s.phase === "intro" && !s.question && <div className="text-center"><p className="font-display text-3xl font-bold text-muted">{t.getReady}</p><motion.p key={left} initial={{ scale: 1.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="font-display text-9xl font-extrabold text-accent">{left}</motion.p></div>}
                {s.phase === "question" && s.question && (
                  <>
                    <div className="card flex items-center gap-3 p-4">
                      <Timer left={left} limit={s.question.timeLimit} className="size-16 text-2xl" />
                      <h1 className="text-2xl font-bold break-words"><Rich text={s.question.text} /></h1>
                    </div>
                    <Media image={s.question.type === "pin" ? "" : s.question.imageUrl} {...questionVideo(s.question)} autoplay={s.question.autoplay !== false} className="max-h-48" />
                    {!s.answered && !s.out && s.wagerMax !== null && <Bet max={s.wagerMax} value={wager} t={t} onChange={(value) => setBet({ index: s.index, value })} />}
                    {!s.answered && !s.out && <AnswerPad key={s.index} question={s.question} t={t} onAnswer={(a) => onAnswer(a, wager || undefined)} disabled={busy || !online || s.pausedMs !== null} />}
                    {s.answered && (
                      <motion.div initial={{ scale: 0.8 }} animate={{ scale: 1 }} className="card grid justify-items-center gap-2 text-center" role="status">
                        <span className="grid size-16 place-content-center rounded-full bg-good text-white"><Check size={36} /></span>
                        <p className="font-display text-2xl font-extrabold">{t.sent}</p>
                        <p className="text-muted">{t.waitOthers}</p>
                        <div className="flex gap-2" aria-hidden>{[0, 1, 2].map((i) => <motion.span key={i} className="size-3 rounded-full bg-marigold" animate={{ y: [0, -10, 0] }} transition={{ repeat: Infinity, duration: 0.9, delay: i * 0.15 }} />)}</div>
                      </motion.div>
                    )}
                  </>
                )}
                {s.phase === "reveal" && s.question && s.reveal && (
                  <>
                    <div className={`grid justify-items-center gap-1 rounded-3xl p-6 text-center text-white shadow-lift ${!s.result ? "bg-[#475569]" : s.result.correct === false ? "bg-bad" : s.result.correct ? "bg-good" : "bg-[#6d3fc0]"}`}>
                      <motion.span initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }} className="grid size-16 place-content-center rounded-full bg-white/20" aria-hidden>{s.result && s.result.correct !== false ? <Check size={40} /> : <X size={40} />}</motion.span>
                      <h1 className="text-4xl font-extrabold">{!s.result ? t.noAnswer : s.result.correct === null ? t.thanks : s.result.correct ? t.correct : t.wrong}</h1>
                      <p className="font-display text-3xl font-bold">{(s.result?.points ?? 0) < 0 ? "−" : "+"}<CountUp value={Math.abs(s.result?.points ?? 0)} /> {t.points}</p>
                      {s.streak > 1 && <p className="flex gap-1 font-bold"><Flame /> {t.streak}: {s.streak}</p>}
                    </div>
                    <div className="card">
                      {(s.question.type === "slider" || s.question.type === "pin") && <div><b>{t.answerWas}:</b> <TargetAnswer question={s.question} reveal={s.reveal} /></div>}
                      {!["poll", "slider", "pin"].includes(s.question.type) && <p><b>{t.answerWas}:</b> <Rich text={(s.question.type === "type" ? s.reveal.correct : s.reveal.correct.map((id) => s.question!.options.find((o) => o.id === id)).map((o, i) => `${s.question!.prompts ? `${s.question!.prompts[i]} = ` : ""}${o?.text || "🖼"}`)).join(s.question.prompts ? " · " : s.question.type === "order" ? " → " : ", ")} /></p>}
                      {!["type", "slider", "pin"].includes(s.question.type) && s.reveal.correct.map((id) => s.question!.options.find((o) => o.id === id)).filter((o) => o?.imageUrl).map((o) => <Media key={o!.id} image={o!.imageUrl!} video="" className="mt-2 max-h-24" />)}
                      {s.reveal.explanation && <p className="mt-2 text-muted"><Rich text={s.reveal.explanation} /></p>}
                    </div>
                    {s.showRanks && (
                      <p className="flex items-center justify-center gap-2 text-lg font-bold">{t.rank}: {s.rank} / {s.players}
                        {s.move !== 0 && <motion.span initial={{ y: s.move > 0 ? 14 : -14, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.4 }} className={`chip ${s.move > 0 ? "border-good" : "border-bad"}`}>{s.move > 0 ? <ArrowUp size={16} aria-label="up" /> : <ArrowDown size={16} aria-label="down" />}{Math.abs(s.move)}</motion.span>}
                      </p>
                    )}
                  </>
                )}
                {(s.phase === "leaderboard" || s.phase === "finished") && (
                  <div className="grid gap-3">
                    {s.phase === "finished" && s.rank <= 3 && <Confetti />}
                    <h1 className="flex items-center justify-center gap-2 text-3xl font-extrabold"><Trophy className="text-accent" size={32} />{s.phase === "finished" ? t.finished : t.leaderboard}</h1>
                    <p className="text-center text-xl font-bold">{t.rank} {s.rank} · {s.score} {t.points}</p>
                    {s.teams.length > 0 && <TeamScores teams={s.teams} t={t} mine={s.team} />}
                    <Leaderboard key={s.phase + s.index} rows={s.leaderboard.slice(0, s.teams.length ? 3 : 5)} me={s.id} />
                    {s.phase === "finished" && (
                      <>
                        <ul className="flex flex-wrap justify-center gap-2" aria-label="Badges">{s.badges.map((b, i) => <motion.li key={b} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.3 + i * 0.12 }} className="rounded-full bg-marigold px-3 py-1 text-sm font-bold text-ink-night">🏅 {t[`badge_${b}` as keyof typeof t] ?? b}</motion.li>)}</ul>
                        {s.reward && <RewardCard reward={s.reward} t={t} />}
                        {s.match && <a className="btn" href={`/t/${s.match.code}`}>{t.bracket}</a>}
                        <button className="btn btn-go btn-big" onClick={onLeave}>{t.playAgain}</button>
                      </>
                    )}
                  </div>
                )}
              </motion.section>
            </AnimatePresence>
    </>
  );
}
