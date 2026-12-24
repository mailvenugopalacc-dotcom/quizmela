"use client";
import { AnimatePresence, motion } from "framer-motion";
import { Check, Dices, Flame, Languages, Trophy, X } from "lucide-react";
import { useEffect, useState } from "react";
import Confetti from "../../components/Confetti";
import Leaderboard from "../../components/Leaderboard";
import { AnswerPad, Media } from "../../components/Question";
import { Avatar, CountUp, FloatingShapes, Logo, Timer } from "../../components/ui";
import { AVATARS, randomNickname } from "../../lib/avatars";
import { api } from "../../lib/client";
import { useWords } from "../../lib/i18n";
import { play } from "../../lib/sound";
import type { Answer, PlayerState } from "../../lib/types";
import { useGame, useSecondsLeft } from "../../lib/useGame";

const KEY = "qm_player"; // per tab, so it survives a refresh
const saved = () => { try { return sessionStorage.getItem(KEY); } catch { return null; } };
const save = (v: string | null) => { try { v ? sessionStorage.setItem(KEY, v) : sessionStorage.removeItem(KEY); } catch {} };

export default function Join() {
  const { t, lang, toggle } = useWords();
  const [pin, setPin] = useState("");
  const [pinOk, setPinOk] = useState(false);
  const [name, setName] = useState("");
  const [avatar, setAvatar] = useState(0);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [removed, setRemoved] = useState(false);
  const [tip, setTip] = useState(0);

  const { state: s, setState, online, send, socket, offset } = useGame<PlayerState>(async (sock) => {
    const token = saved();
    if (!token) return;
    const r = await sock.emitWithAck("player:resume", { token });
    if (r.error) { save(null); setState(null); setError(r.error); }
  });
  const left = useSecondsLeft(s?.endsAt, s?.pausedMs, offset);

  useEffect(() => {
    const p = new URLSearchParams(location.search).get("pin");
    if (p) setPin(p.replace(/\D/g, "").slice(0, 6));
    setAvatar(Math.floor(Math.random() * AVATARS.length));
    const id = setInterval(() => setTip((n) => n + 1), 3500);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    const sock = socket.current;
    if (!sock) return;
    const onKicked = () => {
      save(null); setState(null); setPinOk(false); setRemoved(true);
      sock.disconnect().connect(); // drop the old identity
    };
    sock.on("kicked", onKicked);
    return () => { sock.off("kicked", onKicked); };
  }, [socket, setState]);

  const result = s?.phase === "reveal" ? s.result : undefined;
  useEffect(() => {
    if (!result) return;
    play(result.correct === false ? "wrong" : "right");
    navigator.vibrate?.(result.correct === false ? [60, 60, 60] : 80);
  }, [result?.correct, s?.index, s?.phase]);

  async function checkPin(e: React.FormEvent) {
    e.preventDefault();
    setRemoved(false);
    if (pin.length !== 6) return setError(t.badPin);
    setBusy(true); setError("");
    try { await api(`pin/${pin}`); setPinOk(true); } catch (x) { setError((x as Error).message); }
    setBusy(false);
  }
  async function join(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    play("join");
    const r = await send("player:join", { pin, nickname: name, avatar });
    if (r.error) setError(r.error);
    else save(r.token);
    setBusy(false);
  }
  async function answer(a: Answer) {
    if (busy) return;
    setBusy(true); setError("");
    const r = await send("player:answer", { index: s!.index, answer: a });
    if (r.error) setError(r.error);
    setBusy(false);
  }
  function leave() {
    save(null); setState(null); setPinOk(false); setPin("");
    socket.current?.disconnect().connect();
  }

  return (
    <div className="screen stage">
      {(!s || s.phase === "lobby") && <FloatingShapes />}
      <main className="relative mx-auto flex min-h-dvh max-w-xl flex-col gap-4 p-4">
        <header className="flex items-center justify-between">
          <Logo />
          <button className="btn" onClick={toggle} aria-label="English / हिंदी"><Languages size={18} /> हिं / En</button>
        </header>
        {s && !online && <p role="status" className="rounded-2xl bg-warn p-2 text-center font-bold text-black">{t.reconnecting}</p>}
        {removed && <p role="alert" className="card text-center">{t.removed}</p>}

        {!s && !pinOk && (
          <form onSubmit={checkPin} className="my-auto grid gap-4 text-center">
            <h1 className="text-4xl font-extrabold">{t.tagline}</h1>
            <input className="input pin py-4 text-center text-5xl placeholder:text-3xl placeholder:tracking-normal" value={pin} inputMode="numeric" autoComplete="off" enterKeyHint="go"
              onChange={(e) => { setPin(e.target.value.replace(/\D/g, "").slice(0, 6)); setError(""); }} placeholder={t.pin} aria-label={t.pin} aria-invalid={!!error} />
            <button className="btn btn-go btn-big" disabled={busy}>{t.enter}</button>
          </form>
        )}

        {!s && pinOk && (
          <motion.form onSubmit={join} initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="card my-auto grid gap-4">
            <div className="flex justify-center"><motion.div key={avatar} initial={{ scale: 0.6, rotate: -20 }} animate={{ scale: 1, rotate: 0 }}><Avatar id={avatar} size={104} /></motion.div></div>
            <fieldset>
              <legend className="mb-2 w-full text-center font-semibold text-muted">{t.pickAvatar}</legend>
              <div className="grid grid-cols-6 justify-items-center gap-2">
                {AVATARS.map((a, i) => (
                  <button key={a.name} type="button" aria-pressed={i === avatar} aria-label={a.name} onClick={() => setAvatar(i)} className={`grid size-11 cursor-pointer place-content-center rounded-full ${i === avatar ? "ring-4 ring-marigold" : ""}`}><Avatar id={i} size={40} /></button>
                ))}
              </div>
            </fieldset>
            <input className="input py-3 text-center text-2xl font-bold" value={name} maxLength={20} onChange={(e) => { setName(e.target.value); setError(""); }} placeholder={t.nickname} aria-label={t.nickname} />
            <button type="button" className="btn" onClick={() => { setName(randomNickname(lang)); setError(""); }}><Dices size={18} /> {t.suggest}</button>
            <button className="btn btn-go btn-big" disabled={busy || !name.trim() || !online}>{t.enter}</button>
            <button type="button" className="cursor-pointer font-semibold text-muted underline" onClick={() => setPinOk(false)}>{t.back}</button>
          </motion.form>
        )}

        {error && <motion.p role="alert" initial={{ x: -10 }} animate={{ x: [10, -6, 4, 0] }} className="rounded-2xl bg-bad p-3 text-center font-semibold text-white">{error}</motion.p>}

        {s && (
          <>
            <div className="flex items-center justify-between gap-2 font-semibold">
              <span className="flex min-w-0 items-center gap-2"><Avatar id={s.avatar} size={32} /><span className="truncate">{s.nickname}</span></span>
              <span className="chip shrink-0">{t.score}: <CountUp value={s.score} /></span>
            </div>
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
                {s.pausedMs !== null && <p className="card text-center text-2xl font-extrabold">⏸ {t.paused}</p>}
                {s.phase === "intro" && <div className="text-center"><p className="font-display text-3xl font-bold text-muted">{t.getReady}</p><motion.p key={left} initial={{ scale: 1.8, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} className="font-display text-9xl font-extrabold text-accent">{left}</motion.p></div>}
                {s.phase === "question" && s.question && (
                  <>
                    <div className="card flex items-center gap-3 p-4">
                      <Timer left={left} limit={s.question.timeLimit} className="size-16 text-2xl" />
                      <h1 className="text-2xl font-bold break-words">{s.question.text}</h1>
                    </div>
                    <Media image={s.question.imageUrl} video={s.question.videoUrl} className="max-h-48" />
                    {!s.answered && <AnswerPad question={s.question} t={t} onAnswer={answer} disabled={busy || !online || s.pausedMs !== null} />}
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
                      <p className="font-display text-3xl font-bold">+<CountUp value={s.result?.points ?? 0} /> {t.points}</p>
                      {s.streak > 1 && <p className="flex gap-1 font-bold"><Flame /> {t.streak}: {s.streak}</p>}
                    </div>
                    <div className="card">
                      {s.question.type !== "poll" && <p><b>{t.answerWas}:</b> {(s.question.type === "type" ? s.reveal.correct : s.reveal.correct.map((id) => s.question!.options.find((o) => o.id === id)?.text)).join(s.question.type === "order" ? " → " : ", ")}</p>}
                      {s.reveal.explanation && <p className="mt-2 text-muted">{s.reveal.explanation}</p>}
                    </div>
                    <p className="text-center text-lg font-bold">{t.rank}: {s.rank} / {s.players}</p>
                  </>
                )}
                {(s.phase === "leaderboard" || s.phase === "finished") && (
                  <div className="grid gap-3">
                    {s.phase === "finished" && s.rank <= 3 && <Confetti />}
                    <h1 className="flex items-center justify-center gap-2 text-3xl font-extrabold"><Trophy className="text-accent" size={32} />{s.phase === "finished" ? t.finished : t.leaderboard}</h1>
                    <p className="text-center text-xl font-bold">{t.rank} {s.rank} · {s.score} {t.points}</p>
                    <Leaderboard key={s.phase + s.index} rows={s.leaderboard.slice(0, 5)} me={s.id} />
                    {s.phase === "finished" && (
                      <>
                        <ul className="flex flex-wrap justify-center gap-2" aria-label="Badges">{s.badges.map((b, i) => <motion.li key={b} initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.3 + i * 0.12 }} className="rounded-full bg-marigold px-3 py-1 text-sm font-bold text-ink-night">🏅 {t[`badge_${b}` as keyof typeof t] ?? b}</motion.li>)}</ul>
                        <button className="btn btn-go btn-big" onClick={leave}>{t.playAgain}</button>
                      </>
                    )}
                  </div>
                )}
              </motion.section>
            </AnimatePresence>
          </>
        )}
      </main>
    </div>
  );
}
