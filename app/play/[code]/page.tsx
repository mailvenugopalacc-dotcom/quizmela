"use client";
import { Check, X } from "lucide-react";
import { useParams } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { AnswerPad, Media, questionVideo, TargetAnswer } from "../../../components/Question";
import Rich from "../../../components/Rich";
import { Logo, Skeletons } from "../../../components/ui";
import { useWords } from "../../../lib/i18n";
import type { Answer, PublicQuestion, Reveal } from "../../../lib/types";

type View = {
  title: string; theme: "dark" | "light"; total: number; closed: boolean; closesAt: string | null; question: PublicQuestion | null;
  attempt: { nickname: string; index: number; score: number; correct: number; done: boolean } | null;
};
type Marked = { asked: PublicQuestion; reveal: Reveal; result: { correct: boolean | null; points: number }; next: View };

export default function Page() {
  const { code } = useParams<{ code: string }>();
  const { t, toggle, lang } = useWords();
  const [view, setView] = useState<View | null>(null);
  const [marked, setMarked] = useState<Marked | null>(null);
  const [name, setName] = useState("");
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const key = `homework:${code}`;

  const call = useCallback(async (path: string, body?: object) => {
    let token: string | null = null;
    try { token = localStorage.getItem(key); } catch {}
    const res = await fetch(`/api/hw/${code}${path}`, { method: body ? "POST" : "GET", headers: { ...(body ? { "content-type": "application/json" } : {}), ...(token ? { "x-entry": token } : {}) }, body: body && JSON.stringify(body) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.error ?? "Something went wrong");
    return data;
  }, [code, key]);
  useEffect(() => { call("").then(setView, (e) => setError(e.message)); }, [call]);

  const run = async (fn: () => Promise<void>) => {
    setBusy(true); setError("");
    try { await fn(); } catch (e) { setError((e as Error).message); }
    setBusy(false);
  };
  const start = () => run(async () => {
    const data = await call("/start", { nickname: name });
    try { localStorage.setItem(key, data.token); } catch {}
    setView(data);
  });
  const send = (answer: Answer) => run(async () => {
    const asked = view!.question!;
    setMarked({ asked, ...(await call("/answer", { index: view!.attempt!.index, answer })) });
  });

  const a = view?.attempt;
  const q = marked?.asked ?? view?.question;
  return (
    <div className="screen stage">
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-4 p-4">
        <header className="flex items-center justify-between"><Logo /><button className="btn" onClick={toggle}>{lang === "en" ? "हिंदी" : "English"}</button></header>
        {error && <p role="alert" className="card border-2 border-bad font-semibold text-bad">{error}</p>}
        {!view && !error && <Skeletons className="h-64" />}
        {view && (
          <>
            <h1 className="text-center text-3xl font-extrabold break-words">{view.title}</h1>
            {view.closesAt && <p className="text-center text-muted">{view.closed ? "Closed" : "Open until"} {new Date(view.closesAt).toLocaleString()}</p>}
            {!a && !view.closed && (
              <form className="card grid gap-3" onSubmit={(e) => { e.preventDefault(); if (name.trim()) void start(); }}>
                <p className="text-center">{view.total} {view.total === 1 ? "question" : "questions"} · take your time</p>
                <input className="input text-center text-xl" aria-label={t.nickname} placeholder={t.nickname} maxLength={20} value={name} onChange={(e) => setName(e.target.value)} />
                <button className="btn btn-go btn-big" disabled={busy || !name.trim()}>Start</button>
              </form>
            )}
            {a && q && !(a.done && !marked) && (
              <>
                <p className="text-center text-muted">{t.question} {a.index + 1} {t.of} {view.total} · {a.score} {t.points}</p>
                <div className="card text-center text-2xl font-bold break-words"><Rich text={q.text} /></div>
                <Media image={q.type === "pin" ? "" : q.imageUrl} {...questionVideo(q)} className="max-h-48" />
                {!marked && <AnswerPad key={a.index} question={q} t={t} onAnswer={send} disabled={busy} />}
              </>
            )}
            {marked && (
              <>
                <div role="status" className={`flex items-center justify-center gap-3 rounded-3xl p-4 text-2xl font-extrabold text-white ${marked.result.correct === false ? "bg-bad" : marked.result.correct ? "bg-good" : "bg-[#6d3fc0]"}`}>
                  {marked.result.correct === false ? <X aria-hidden /> : <Check aria-hidden />}
                  {marked.result.correct === null ? t.thanks : marked.result.correct ? t.correct : t.wrong} +{marked.result.points}
                </div>
                <Key asked={marked.asked} reveal={marked.reveal} label={t.answerWas} />
                <button className="btn btn-go btn-big" autoFocus onClick={() => { setView(marked.next); setMarked(null); }}>{marked.next.attempt?.done ? "See my score" : "Next question"}</button>
              </>
            )}
            {a?.done && !marked && (
              <div className="card grid gap-2 text-center">
                <p className="text-xl">{a.nickname}, you finished.</p>
                <p className="font-display text-5xl font-extrabold">{a.score} {t.points}</p>
                <p className="text-muted">✓ {a.correct} / {view.total}</p>
              </div>
            )}
          </>
        )}
      </main>
    </div>
  );
}

function Key({ asked, reveal, label }: { asked: PublicQuestion; reveal: Reveal; label: string }) {
  const { type, options, prompts } = asked;
  const answers = type === "type" ? reveal.correct.join(" / ")
    : reveal.correct.map((id, i) => `${prompts ? `${prompts[i]} = ` : ""}${options.find((o) => o.id === id)?.text || "🖼"}`).join(prompts ? " · " : type === "order" ? " → " : ", ");
  return (
    <div className="card grid gap-2">
      {type !== "poll" && <div><b>{label}:</b> {type === "slider" || type === "pin" ? <TargetAnswer question={asked} reveal={reveal} /> : <Rich text={answers} />}</div>}
      {!["type", "slider", "pin"].includes(type) && reveal.correct.map((id) => options.find((o) => o.id === id)).filter((o) => o?.imageUrl).map((o) => <Media key={o!.id} image={o!.imageUrl!} video="" className="max-h-24" />)}
      {reveal.explanation && <p className="text-muted"><Rich text={reveal.explanation} /></p>}
    </div>
  );
}
