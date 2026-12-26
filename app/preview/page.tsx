"use client";
import { useEffect, useState } from "react";
import HostView from "../../components/HostView";
import PlayerView from "../../components/PlayerView";
import { Logo } from "../../components/ui";
import { useWords } from "../../lib/i18n";
import { credit, isCorrect, score } from "../../lib/scoring";
import { snapQuestion } from "../../lib/snapshot";
import { CLASSIC_BASE, PLAIN_PLAYER, Answer, HostState, Phase, PlayerState, Quiz, SnapQuestion, TYPED } from "../../lib/types";
import { useSecondsLeft } from "../../lib/useGame";

export type PreviewData = { quiz: Quiz; index: number; view: "phone" | "screen" };

/** Runs inside the editor's preview frame and renders the real game screens with the quiz as it is now. */
export default function Preview() {
  const { t } = useWords();
  const [data, setData] = useState<PreviewData | null>(null);
  const [x, setX] = useState<SnapQuestion | null>(null);
  const [phase, setPhase] = useState<Phase>("question");
  const [endsAt, setEndsAt] = useState(0);
  const [answer, setAnswer] = useState<Answer | null>(null);
  const zero = { current: 0 };
  const left = useSecondsLeft(endsAt, null, zero);

  const start = (q: SnapQuestion) => {
    const clip = q.answerAfterVideo && q.videoUrl ? (q.videoEnd ?? 0) - (q.videoStart ?? 0) : 0;
    setAnswer(null);
    setPhase(clip > 0 ? "intro" : "question");
    setEndsAt(Date.now() + 1000 * (clip > 0 ? clip : q.timeLimit));
  };
  useEffect(() => {
    const onMessage = (e: MessageEvent) => {
      if (e.origin !== location.origin || !e.data?.quiz) return;
      const d = e.data as PreviewData;
      const q = snapQuestion(d.quiz.questions[d.index], d.quiz.settings);
      setData(d); setX(q); start(q);
    };
    addEventListener("message", onMessage);
    parent.postMessage("preview-ready", location.origin);
    return () => removeEventListener("message", onMessage);
  }, []);
  useEffect(() => {
    if (!x || !endsAt || Date.now() < endsAt - 100) return;
    if (phase === "intro") { setPhase("question"); setEndsAt(Date.now() + x.timeLimit * 1000); }
    else if (phase === "question") setPhase("reveal");
  });

  if (!data || !x) return <main className="screen grid place-content-center text-muted">Loading preview…</main>;
  const { quiz, index, view } = data;
  const right = answer ? isCorrect(x, answer) : null;
  const share = answer && right === false ? credit(x, answer) : 0;
  const points = answer && (right || share > 0) ? score({ points: share ? Math.round(x.points * share) : x.points, timeLimit: x.timeLimit, responseMs: 0, correct: true, streak: 1, settings: quiz.settings }) : 0;
  const { correct, explanation, ...question } = x;
  const base = {
    phase, title: quiz.title, theme: quiz.theme, index, total: quiz.questions.length, endsAt, pausedMs: null, serverNow: Date.now(),
    question: phase === "intro" && !x.answerAfterVideo ? null : question,
    reveal: phase === "reveal" ? { correct, explanation: quiz.settings.explanations ? explanation : "" } : null,
    leaderboard: [], showRanks: quiz.settings.leaderboard, music: false, hostOnline: true, ...CLASSIC_BASE,
  };
  const player: PlayerState = { ...base, role: "player", id: "you", avatar: 1, pin: "000000", others: [], nickname: "You", score: phase === "reveal" ? points : 0, rank: 1, streak: 0, players: 1, answered: !!answer, result: phase === "reveal" && answer ? { correct: right, points } : null, badges: [], ...PLAIN_PLAYER };
  const distribution = phase === "reveal" ? (answer ? (TYPED.includes(x.type) || x.type === "order" ? { [right ? "right" : "wrong"]: 1 } : Object.fromEntries((answer.optionIds ?? []).map((i) => [i, 1]))) : {}) : null;
  const host: HostState = { ...base, role: "host", status: "QUESTION_ACTIVE", gameId: "preview", pin: "000000", allowLateJoin: false, answered: answer ? 1 : 0, quizId: null, distribution, voters: null, review: null, players: [{ id: "you", nickname: "You", avatar: 1, connected: true, team: null, frame: "none", out: false }], alive: 1, teamSwitch: false, teamSetup: null };

  const controls = (
    <div className="flex justify-center gap-2">
      {phase !== "reveal" && <button className="btn" onClick={() => setPhase("reveal")}>Show answer</button>}
      <button className="btn" onClick={() => start(x)}>Replay</button>
    </div>
  );
  return view === "phone" ? (
    <div className="screen stage">
      <main className="mx-auto flex min-h-dvh max-w-xl flex-col gap-4 p-4">
        <header className="flex items-center justify-between"><Logo /></header>
        <PlayerView s={player} t={t} left={left} onAnswer={(a) => { setAnswer(a); setPhase("reveal"); }} />
        {controls}
      </main>
    </div>
  ) : (
    <main data-theme={quiz.theme} className="screen stage flex flex-col gap-[2vh] px-[2.5vw] py-[2vh]">
      <header className="flex items-center justify-between"><Logo /><span className="chip text-2xl">{quiz.title || "Untitled quiz"}</span></header>
      <HostView s={host} t={t} left={left} origin={location.host} />
      {controls}
    </main>
  );
}
