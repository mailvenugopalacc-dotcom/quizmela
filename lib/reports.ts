import { q } from "./db";
import { rank } from "./scoring";
import type { Snapshot } from "./types";

export async function buildReport(gameId: string, hostId: string) {
  const [game] = await q<{ pin: string; snapshot: Snapshot; phase: string; q_index: number; created_at: Date }>(
    `select pin,snapshot,phase,q_index,created_at from game_sessions where id=$1 and host_id=$2`, [gameId, hostId]);
  if (!game) return null;
  const players = await q<{ id: string; nickname: string; avatar: number; score: number; best_streak: number; joined_at: Date; badges: string[] }>(
    `select p.avatar,p.id,p.nickname,p.score,p.best_streak,p.joined_at,
       coalesce((select array_agg(code order by code) from achievements a where a.participant_id=p.id),'{}') badges
     from participants p where session_id=$1 and not kicked`, [gameId]);
  const answers = await q<{ participant_id: string; q_index: number; response: { optionIds?: string[] }; response_ms: number; is_correct: boolean | null; points: number }>(
    `select a.participant_id,a.q_index,a.response,a.response_ms,a.is_correct,a.points from participant_answers a
     join participants p on p.id=a.participant_id where a.session_id=$1 and not p.kicked`, [gameId]);
  const history = await q<{ q_index: number; rank: number; score: number; nickname: string }>(
    `select s.q_index,s.rank,s.score,p.nickname from scores s join participants p on p.id=s.participant_id
     where s.session_id=$1 and s.rank<=5 and not p.kicked order by s.q_index,s.rank,p.nickname`, [gameId]);

  // someone who joined late wasn't asked the earlier questions
  const opened = new Map((await q<{ i: number; at: Date }>(`select (payload->>'index')::int i, min(at) at from game_events where session_id=$1 and type='QUESTION_STARTED' group by 1`, [gameId])).map((r) => [r.i, r.at]));
  const present = (i: number) => players.filter((p) => !opened.has(i) || p.joined_at <= opened.get(i)! || answers.some((a) => a.participant_id === p.id && a.q_index === i)).length;
  const avg = (a: number[]) => (a.length ? Math.round(a.reduce((x, y) => x + y, 0) / a.length) : 0);
  const asked = game.phase === "finished" || game.phase === "reveal" || game.phase === "leaderboard" ? game.q_index + 1 : game.q_index;
  const questions = game.snapshot.questions.slice(0, Math.max(0, asked)).map((x, i) => {
    const mine = answers.filter((a) => a.q_index === i);
    const skipped = !!x.skipped;
    const here = present(i);
    const correct = mine.filter((a) => a.is_correct === true).length;
    const graded = x.type !== "poll" && !skipped;
    return {
      number: i + 1, text: x.text, type: x.type, skipped, answered: mine.length, correct: graded ? correct : null,
      incorrect: graded ? mine.length - correct : null, noAnswer: skipped ? 0 : here - mine.length,
      // unanswered counts as wrong
      accuracy: graded && here ? Math.round((100 * correct) / here) : null,
      avgResponseMs: avg(mine.map((a) => a.response_ms)),
      // only identified polls list who voted for what
      votes: x.type === "poll" && x.anonymous === false
        ? x.options.map((o) => ({ option: o.text, names: mine.filter((a) => a.response.optionIds?.includes(o.id)).map((a) => players.find((p) => p.id === a.participant_id)!.nickname) }))
        : null,
    };
  });
  const graded = questions.filter((x) => x.accuracy !== null);
  const tieBreak = (mine: typeof answers) => ({ hits: mine.filter((a) => a.is_correct).length, time: mine.reduce((t, a) => t + (a.is_correct ? a.response_ms : 0), 0) });
  const ranked = rank(players.map((p) => ({ ...p, ...tieBreak(answers.filter((a) => a.participant_id === p.id)) }))).map((p) => {
    const mine = answers.filter((a) => a.participant_id === p.id);
    return {
      ...p, answered: mine.length, correct: mine.filter((a) => a.is_correct).length,
      incorrect: mine.filter((a) => a.is_correct === false).length, avgResponseMs: avg(mine.map((a) => a.response_ms)),
    };
  });
  return {
    title: game.snapshot.title, pin: game.pin, date: game.created_at, finished: game.phase === "finished",
    totalParticipants: players.length, averageScore: avg(players.map((p) => p.score)),
    highestScore: Math.max(0, ...players.map((p) => p.score)),
    avgResponseMs: avg(answers.map((a) => a.response_ms)),
    averageAccuracy: graded.length ? avg(graded.map((x) => x.accuracy!)) : null,
    correct: answers.filter((a) => a.is_correct === true).length,
    incorrect: answers.filter((a) => a.is_correct === false).length,
    hardest: graded.length ? graded.reduce((a, b) => (b.accuracy! < a.accuracy! ? b : a)) : null,
    questions, players: ranked, history,
  };
}

const cell = (v: unknown) => {
  let s = String(v ?? "");
  if (/^[=+\-@\t\r]/.test(s)) s = "'" + s; // stop spreadsheet formula injection
  return `"${s.replace(/"/g, '""')}"`;
};

export function toCsv(r: NonNullable<Awaited<ReturnType<typeof buildReport>>>) {
  const rows: unknown[][] = [
    ["Rank", "Nickname", "Score", "Correct", "Incorrect", "Answered", "Average response (s)", "Best streak", "Badges"],
    ...r.players.map((p) => [p.rank, p.nickname, p.score, p.correct, p.incorrect, p.answered, (p.avgResponseMs / 1000).toFixed(1), p.best_streak, p.badges.join(" ")]),
    [],
    ["Question", "Text", "Accuracy %", "Correct", "Incorrect", "No answer", "Average response (s)"],
    ...r.questions.map((x) => [x.number, x.text, x.accuracy ?? (x.skipped ? "skipped" : "poll"), x.correct ?? "", x.incorrect ?? "", x.noAnswer, (x.avgResponseMs / 1000).toFixed(1)]),
  ];
  return "\uFEFF" + rows.map((row) => row.map(cell).join(",")).join("\r\n");
}
