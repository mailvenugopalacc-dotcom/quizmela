"use client";
import { AnimatePresence, motion } from "framer-motion";
import { Flame, Languages, Trophy } from "lucide-react";
import { useEffect, useState } from "react";
import { AnswerPad, Media } from "../../components/Question";
import Confetti from "../../components/Confetti";
import { api } from "../../lib/client";
import { useWords } from "../../lib/i18n";
import { play } from "../../lib/sound";
import type { Answer, PlayerState } from "../../lib/types";
import { useGame, useSecondsLeft } from "../../lib/useGame";

const KEY = "qm_player"; // per tab, so it survives a refresh
const saved = () => { try { return sessionStorage.getItem(KEY); } catch { return null; } };
const save = (v: string | null) => { try { v ? sessionStorage.setItem(KEY, v) : sessionStorage.removeItem(KEY); } catch {} };

export default function Join() {
  const { t, toggle } = useWords();
  const [pin, setPin] = useState("");
  const [pinOk, setPinOk] = useState(false);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const [removed, setRemoved] = useState(false);

  const { state, setState, online, send, socket, offset } = useGame<PlayerState>(async (s) => {
    const token = saved();
    if (!token) return;
    const r = await s.emitWithAck("player:resume", { token });
    if (r.error) { save(null); setState(null); setError(r.error); }
  });
  const left = useSecondsLeft(state?.endsAt, state?.pausedMs, offset);

  useEffect(() => {
    const p = new URLSearchParams(location.search).get("pin");
    if (p) setPin(p.replace(/\D/g, "").slice(0, 6));
  }, []);
  useEffect(() => {
    const s = socket.current;
    if (!s) return;
    const onKicked = () => {
      save(null); setState(null); setPinOk(false); setRemoved(true);
      s.disconnect().connect(); // drop the old identity
    };
    s.on("kicked", onKicked);
    return () => { s.off("kicked", onKicked); };
  }, [socket, setState]);

  const result = state?.phase === "reveal" ? state.result : undefined;
  useEffect(() => {
    if (result) play(result.correct === false ? "wrong" : "right");
  }, [result?.correct, state?.index, state?.phase]);

  async function checkPin(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError(""); setRemoved(false);
    try { await api(`pin/${pin}`); setPinOk(true); } catch (x) { setError((x as Error).message); }
    setBusy(false);
  }
  async function join(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    play("join");
    const r = await send("player:join", { pin, nickname: name });
    if (r.error) setError(r.error);
    else save(r.token);
    setBusy(false);
  }
  async function answer(a: Answer) {
    if (busy) return;
    setBusy(true); setError("");
    const r = await send("player:answer", { index: state!.index, answer: a });
    if (r.error) setError(r.error);
    setBusy(false);
  }
  function leave() {
    save(null); setState(null); setPinOk(false); setPin("");
    socket.current?.disconnect().connect();
  }

  const s = state;
  return (
    <main className="screen mx-auto flex max-w-xl flex-col gap-4 p-4">
      <header className="flex items-center justify-between">
        <span className="text-xl font-black">Quiz<span className="text-accent">Mela</span></span>
        <button className="btn" onClick={toggle} aria-label="English / हिंदी"><Languages size={18} /> हिं / En</button>
      </header>
      {s && !online && <p role="status" className="rounded-xl bg-amber-500 p-2 text-center font-bold text-black">{t.reconnecting}</p>}
      {removed && <p role="alert" className="card text-center">{t.removed}</p>}

      {!s && (
        <form onSubmit={pinOk ? join : checkPin} className="card my-auto grid gap-4">
          {pinOk ? (
            <input key="name" className="input py-4 text-center text-2xl font-bold" value={name} maxLength={20} onChange={(e) => setName(e.target.value)} placeholder={t.nickname} autoFocus />
          ) : (
            <input key="pin" className="input py-4 text-center text-4xl font-black tracking-[0.3em] placeholder:tracking-normal" value={pin} inputMode="numeric" autoComplete="off"
              onChange={(e) => setPin(e.target.value.replace(/\D/g, "").slice(0, 6))} placeholder={t.pin} aria-label={t.pin} />
          )}
          <button className="btn btn-go py-4 text-xl" disabled={busy || (pinOk ? !name.trim() || !online : pin.length !== 6)}>{t.enter}</button>
        </form>
      )}

      {s && (
        <>
          <div className="flex justify-between text-sm font-semibold text-muted">
            <span>{s.nickname}</span>
            <span>{s.index >= 0 && `${t.question} ${s.index + 1} ${t.of} ${s.total} · `}{t.score}: {s.score}</span>
          </div>
          <AnimatePresence mode="wait">
            <motion.section key={s.phase + s.index} className="my-auto grid gap-4" initial={{ opacity: 0, y: 24 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}>
              {s.phase === "lobby" && <div className="card text-center"><h1 className="text-3xl font-black">{t.ready}</h1><p className="mt-2 text-muted">{t.wait}</p></div>}
              {s.pausedMs !== null && <p className="card text-center text-2xl font-black">⏸ {t.paused}</p>}
              {s.phase === "intro" && <div className="text-center"><p className="text-2xl text-muted">{t.getReady}</p><motion.p key={left} initial={{ scale: 1.8 }} animate={{ scale: 1 }} className="text-9xl font-black text-accent">{left}</motion.p></div>}
              {s.phase === "question" && s.question && (
                <>
                  <div className="flex items-start gap-3">
                    <span className="grid size-14 shrink-0 place-content-center rounded-full bg-violet-600 text-2xl font-black text-white tabular-nums">{left}</span>
                    <h1 className="text-2xl font-bold break-words">{s.question.text}</h1>
                  </div>
                  <Media image={s.question.imageUrl} video={s.question.videoUrl} className="max-h-48" />
                  {s.answered ? <div className="card text-center"><p className="text-2xl font-black">✓ {t.sent}</p><p className="text-muted">{t.waitOthers}</p></div>
                    : <AnswerPad question={s.question} t={t} onAnswer={answer} disabled={busy || !online || s.pausedMs !== null} />}
                </>
              )}
              {s.phase === "reveal" && s.question && s.reveal && (
                <>
                  <div className={`rounded-3xl p-6 text-center text-white ${!s.result ? "bg-slate-600" : s.result.correct === false ? "bg-rose-600" : s.result.correct ? "bg-emerald-600" : "bg-violet-600"}`}>
                    <h1 className="text-4xl font-black">{!s.result ? t.noAnswer : s.result.correct === null ? t.thanks : s.result.correct ? t.correct : t.wrong}</h1>
                    <p className="mt-2 text-2xl font-bold">+{s.result?.points ?? 0} {t.points}</p>
                    {s.streak > 1 && <p className="mt-1 flex justify-center gap-1"><Flame /> {t.streak}: {s.streak}</p>}
                  </div>
                  <div className="card">
                    {s.question.type !== "poll" && (
                      <p><b>{t.answerWas}:</b> {(s.question.type === "type" ? s.reveal.correct : s.reveal.correct.map((id) => s.question!.options.find((o) => o.id === id)?.text)).join(s.question.type === "order" ? " → " : ", ")}</p>
                    )}
                    {s.reveal.explanation && <p className="mt-2 text-muted">{s.reveal.explanation}</p>}
                  </div>
                  <p className="text-center font-bold">{t.rank}: {s.rank} / {s.players}</p>
                </>
              )}
              {(s.phase === "leaderboard" || s.phase === "finished") && (
                <div className="card grid gap-2">
                  {s.phase === "finished" && s.rank <= 3 && <Confetti />}
                  <h1 className="flex justify-center gap-2 text-3xl font-black"><Trophy className="text-accent" size={32} />{s.phase === "finished" ? t.finished : t.leaderboard}</h1>
                  <p className="text-center text-xl font-bold">{t.rank} {s.rank} · {s.score} {t.points}</p>
                  {s.leaderboard.slice(0, 5).map((p) => (
                    <div key={p.id} className={`flex justify-between rounded-xl px-3 py-2 ${p.nickname === s.nickname ? "bg-violet-600 text-white" : "bg-bg"}`}>
                      <span>{p.rank}. {p.nickname}</span><b>{p.score}</b>
                    </div>
                  ))}
                  {s.phase === "finished" && (
                    <>
                      <div className="flex flex-wrap justify-center gap-2">{s.badges.map((b) => <span key={b} className="rounded-full bg-amber-400 px-3 py-1 text-sm font-bold text-black">🏅 {t[`badge_${b}` as keyof typeof t] ?? b}</span>)}</div>
                      <button className="btn btn-main" onClick={leave}>{t.again}</button>
                    </>
                  )}
                </div>
              )}
            </motion.section>
          </AnimatePresence>
        </>
      )}
      {error && <p role="alert" className="rounded-xl bg-rose-600 p-3 text-center text-white">{error}</p>}
    </main>
  );
}
