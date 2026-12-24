"use client";
import { motion } from "framer-motion";
import { Dices, Languages } from "lucide-react";
import { useEffect, useState } from "react";
import PlayerView from "../../components/PlayerView";
import { Avatar, FloatingShapes, Logo } from "../../components/ui";
import { AVATARS, randomNickname } from "../../lib/avatars";
import { api } from "../../lib/client";
import { BASE_AVATARS } from "../../lib/cosmetics";
import { entryKey } from "../../lib/entry";
import { useWords } from "../../lib/i18n";
import { play } from "../../lib/sound";
import type { Answer, PlayerState } from "../../lib/types";
import { useGame, useSecondsLeft } from "../../lib/useGame";

const KEY = "qm_player"; // per tab, so it survives a refresh
const PIN_KEY = "qm_pin"; // which game that seat is in
const saved = () => { try { return sessionStorage.getItem(KEY); } catch { return null; } };
const save = (v: string | null) => { try { v ? sessionStorage.setItem(KEY, v) : sessionStorage.removeItem(KEY); } catch {} };
/** Also remembered across tabs, so a closed browser can get its seat back (offered, never automatic). */
type Seat = { token: string; name: string };
const REJOIN = "qm_rejoin";
const lastSeat = (): Seat | null => { try { return JSON.parse(localStorage.getItem(REJOIN) ?? "null"); } catch { return null; } };
const keepSeat = (v: Seat | null) => { try { v ? localStorage.setItem(REJOIN, JSON.stringify(v)) : localStorage.removeItem(REJOIN); } catch {} };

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
  const [seat, setSeat] = useState<Seat | null>(null);
  const [replaced, setReplaced] = useState(false);
  const [cup, setCup] = useState("");

  const { state: s, setState, online, send, socket, offset } = useGame<PlayerState>(async (sock) => {
    const token = saved();
    if (!token) return;
    // a link to a different game beats the seat this tab still holds
    const wanted = new URLSearchParams(location.search).get("pin");
    let held: string | null = null;
    try { held = sessionStorage.getItem(PIN_KEY); } catch {}
    if (wanted && held && wanted !== held) return save(null);
    const r = await sock.emitWithAck("player:resume", { token });
    if (r.error) { save(null); keepSeat(null); setSeat(null); setState(null); setError(r.error); }
  });
  const left = useSecondsLeft(s?.endsAt, s?.pausedMs, offset);

  useEffect(() => {
    const query = new URLSearchParams(location.search);
    const p = query.get("pin");
    if (p) setPin(p.replace(/\D/g, "").slice(0, 6));
    // coming from a tournament page: the name is the registered one
    setCup(query.get("t") ?? "");
    setName((query.get("name") ?? "").slice(0, 20));
    setAvatar(Math.floor(Math.random() * BASE_AVATARS));
    if (!saved()) setSeat(lastSeat());
    const id = setInterval(() => setTip((n) => n + 1), 3500);
    return () => clearInterval(id);
  }, []);
  useEffect(() => {
    const sock = socket.current;
    if (!sock) return;
    const onReplaced = () => { setReplaced(true); setState(null); sock.disconnect(); }; // stay off, or the two would fight
    sock.on("replaced", onReplaced);
    const onKicked = () => {
      save(null); keepSeat(null); setSeat(null); setState(null); setPinOk(false); setRemoved(true);
      sock.disconnect().connect(); // drop the old identity
    };
    sock.on("kicked", onKicked);
    return () => { sock.off("kicked", onKicked); sock.off("replaced", onReplaced); };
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
    const r = await send("player:join", { pin, nickname: name, avatar, entry: entryKey(cup) ?? undefined });
    if (r.error) setError(r.error);
    else {
      save(r.token); keepSeat({ token: r.token, name: name.trim() });
      try { sessionStorage.setItem(PIN_KEY, pin); } catch {}
    }
    setBusy(false);
  }
  async function answer(a: Answer, wager?: number) {
    if (busy) return;
    setBusy(true); setError("");
    const r = await send("player:answer", { index: s!.index, answer: a, wager });
    if (r.error) setError(r.error);
    setBusy(false);
  }
  async function rejoin() {
    setError("");
    const r = await send("player:resume", { token: seat!.token });
    if (r.error) { keepSeat(null); setSeat(null); setError(r.error); }
    else save(seat!.token);
  }
  function leave() {
    keepSeat(null); setSeat(null); save(null); setState(null); setPinOk(false); setPin("");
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
        {replaced && (
          <div role="alert" className="card my-auto grid gap-3 text-center">
            <p className="text-xl font-bold">{t.replaced}</p>
            <button className="btn btn-go" onClick={() => location.reload()}>{t.useHere}</button>
          </div>
        )}
        {!s && !replaced && seat && <button className="btn" onClick={rejoin}>{t.rejoin} {seat.name}</button>}

        {!s && !replaced && !pinOk && (
          <form onSubmit={checkPin} className="my-auto grid gap-4 text-center">
            <h1 className="text-4xl font-extrabold">{t.tagline}</h1>
            <input className="input pin py-4 text-center text-5xl placeholder:text-3xl placeholder:tracking-normal" value={pin} inputMode="numeric" autoComplete="off" enterKeyHint="go"
              onChange={(e) => { setPin(e.target.value.replace(/\D/g, "").slice(0, 6)); setError(""); }} placeholder={t.pin} aria-label={t.pin} aria-invalid={!!error} />
            <button className="btn btn-go btn-big" disabled={busy}>{t.enter}</button>
          </form>
        )}

        {!s && !replaced && pinOk && (
          <motion.form onSubmit={join} initial={{ x: 40, opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="card my-auto grid gap-4">
            <div className="flex justify-center"><motion.div key={avatar} initial={{ scale: 0.6, rotate: -20 }} animate={{ scale: 1, rotate: 0 }}><Avatar id={avatar} size={104} /></motion.div></div>
            <fieldset>
              <legend className="mb-2 w-full text-center font-semibold text-muted">{t.pickAvatar}</legend>
              <div className="grid grid-cols-6 justify-items-center gap-2">
                {AVATARS.slice(0, BASE_AVATARS).map((a, i) => (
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
            <PlayerView s={s} t={t} left={left} tip={tip} busy={busy} online={online} onAnswer={answer} onLeave={leave} onTeam={async (team) => setError((await send("player:team", { team })).error ?? "")} />
          </>
        )}
      </main>
    </div>
  );
}
