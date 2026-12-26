/** Every analytics number comes from these queries, always limited to one host's finished games. */
import { z } from "zod";
import { ensureFacts, rq } from "./facts";
import { observed, pct, reviewFlags, THRESHOLDS, verdict, type Thresholds, type TopicNumbers } from "./insights";

const day = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
export const filterSchema = z.object({
  from: day.optional(), to: day.optional(), quiz: z.string().uuid().optional(), session: z.string().uuid().optional(),
  category: z.string().max(60).optional(), difficulty: z.enum(["easy", "medium", "hard"]).optional(),
  group: z.string().uuid().optional(), tournament: z.string().uuid().optional(), person: z.string().max(60).optional(), topic: z.string().max(100).optional(),
  tz: z.coerce.number().int().min(-840).max(840).optional(), // minutes to add to UTC to get the viewer's date
});
export type Filters = z.infer<typeof filterSchema>;

/** The same key for one player across games: their account, or else their nickname. */
export const PERSON = `coalesce('u:' || p.user_id, 'n:' || lower(p.nickname))`;

/** WHERE for analytics_responses r joined to participants p. */
export function scope(hostId: string, f: Filters) {
  const params: unknown[] = [hostId];
  const where = ["r.host_id = $1"];
  const add = (sql: (n: string) => string, v: unknown) => { params.push(v); where.push(sql(`$${params.length}`)); };
  const local = `((r.ended_at at time zone 'UTC') + make_interval(mins => ${Math.trunc(f.tz ?? 0)}))::date`;
  if (f.from) add((n) => `${local} >= ${n}::date`, f.from);
  if (f.to) add((n) => `${local} <= ${n}::date`, f.to);
  if (f.quiz) add((n) => `r.quiz_id = ${n}`, f.quiz);
  if (f.session) add((n) => `r.session_id = ${n}`, f.session);
  if (f.category) add((n) => `r.category = ${n}`, f.category);
  if (f.difficulty) add((n) => `r.difficulty = ${n}`, f.difficulty);
  if (f.topic) add((n) => `r.topic = ${n}`, f.topic);
  if (f.person) add((n) => `${PERSON} = ${n}`, f.person);
  if (f.tournament) add((n) => `r.session_id in (select g.id from game_sessions g join tournament_matches m on m.id=g.match_id where m.tournament_id = ${n})`, f.tournament);
  // the class must belong to this host; someone else's id matches nothing
  if (f.group) add((n) => `${PERSON} in (select m.person from class_members m join class_groups g on g.id=m.group_id where g.id = ${n} and g.owner_id = $1)`, f.group);
  return { from: `analytics_responses r join participants p on p.id = r.participant_id where ${where.join(" and ")}`, params };
}

// graded attempts; an unanswered question counts as wrong
const NUMBERS = `count(r.correct)::int attempts, count(*) filter (where r.correct)::int correct,
  count(*) filter (where r.correct is false and r.answered)::int incorrect, count(*) filter (where not r.answered and r.type <> 'poll')::int unanswered,
  count(*) filter (where r.answered)::int answered, round(avg(r.response_ms) filter (where r.answered))::int ms`;
type Numbers = { attempts: number; correct: number; incorrect: number; unanswered: number; answered: number; ms: number | null };
const withAccuracy = <T extends Numbers>(r: T) => ({ ...r, accuracy: pct(r.correct, r.attempts) });

/** One row per player per game: what each person scored, and whether they answered everything asked. */
const seats = (from: string) => `select r.session_id, r.participant_id, ${PERSON} person, max(p.nickname) nickname, max(p.score) score, max(p.best_streak) streak,
  max(r.ended_at) ended_at, count(*)::int asked, count(*) filter (where r.answered)::int done, ${NUMBERS}
  from ${from} group by r.session_id, r.participant_id, p.user_id, p.nickname`;

export async function overview(hostId: string, f: Filters) {
  await ensureFacts(hostId);
  const s = scope(hostId, f);
  const [a] = await rq(`select ${NUMBERS}, count(*)::int asked, count(distinct r.session_id)::int games, count(distinct r.participant_id)::int participants,
      count(distinct ${PERSON}) filter (where r.answered)::int active from ${s.from}`, s.params);
  const [t] = await rq(`with seat as (${seats(s.from)}) select round(avg(score))::int avg_score, max(score) high, min(score) low,
      count(*)::int seats, count(*) filter (where done = asked)::int completed from seat`, s.params);
  const [z] = await rq<{ n: number }>(`select count(*)::int n from quizzes where owner_id=$1 and ($2::uuid is null or id=$2) and ($3::text is null or category=$3)
      and ($4::date is null or created_at::date >= $4) and ($5::date is null or created_at::date <= $5)`, [hostId, f.quiz ?? null, f.category ?? null, f.from ?? null, f.to ?? null]);
  return {
    ...withAccuracy(a), quizzes: z.n, asked: a.asked, games: a.games, participants: a.participants, active: a.active,
    avgScore: t.avg_score as number | null, highScore: t.high as number | null, lowScore: t.low as number | null,
    completionRate: pct(t.completed, t.seats),
  };
}

/** One row per game, oldest first, for trends and session comparison. */
export async function sessions(hostId: string, f: Filters) {
  await ensureFacts(hostId);
  const s = scope(hostId, f);
  return (await rq(`with seat as (${seats(s.from)})
    select seat.session_id id, max(g.snapshot->>'title') title, max(g.pin) pin, max(seat.ended_at) at, count(*)::int players,
      round(avg(score))::int "avgScore", sum(attempts)::int attempts, sum(correct)::int correct, sum(incorrect)::int incorrect, sum(unanswered)::int unanswered,
      round(sum(ms::numeric * answered) / nullif(sum(answered), 0))::int ms, count(*) filter (where done = asked)::int completed
    from seat join game_sessions g on g.id = seat.session_id group by seat.session_id order by at, id`, s.params))
    .map((r) => ({ ...r, accuracy: pct(r.correct, r.attempts), completionRate: pct(r.completed, r.players) }));
}

export async function quizzes(hostId: string, f: Filters) {
  await ensureFacts(hostId);
  const s = scope(hostId, f);
  const from = s.from.replace(" where ", " join game_sessions g on g.id=r.session_id left join quizzes z on z.id=r.quiz_id where ");
  return (await rq(`select r.quiz_id id, coalesce(max(z.title), max(g.snapshot->>'title')) title, count(distinct r.session_id)::int games,
      count(distinct r.participant_id)::int participants, max(r.ended_at) last, ${NUMBERS}
    from ${from} group by r.quiz_id order by last desc limit 200`, s.params)).map(withAccuracy);
}

/** Score histogram: how many players finished in each band. */
export async function scoreBands(hostId: string, f: Filters) {
  await ensureFacts(hostId);
  const s = scope(hostId, f);
  const scores = (await rq<{ score: number }>(`with seat as (${seats(s.from)}) select score from seat`, s.params)).map((r) => r.score);
  if (!scores.length) return [];
  const top = Math.max(...scores);
  // a round band width giving at most ten bars
  const width = [100, 200, 250, 500, 1000, 2000, 2500, 5000, 10000].find((w) => top / w < 10) ?? Math.ceil(top / 9);
  return Array.from({ length: Math.floor(top / width) + 1 }, (_, i) => ({ from: i * width, to: (i + 1) * width - 1, players: scores.filter((v) => Math.floor(v / width) === i).length }));
}

export type QuestionRow = Awaited<ReturnType<typeof questions>>["all"][number];

export async function questions(hostId: string, f: Filters) {
  await ensureFacts(hostId);
  const s = scope(hostId, f);
  const rows = await rq(`select r.qkey key, max(r.topic) topic, max(r.difficulty) difficulty, max(r.type) type, count(*)::int asked, count(distinct r.session_id)::int games,
      percentile_cont(0.5) within group (order by r.response_ms) filter (where r.answered) median,
      avg(r.response_ms::float / (r.time_limit * 1000)) filter (where r.answered) "timeShare",
      (array_agg(r.session_id || ':' || r.q_index order by r.ended_at desc))[1] latest, ${NUMBERS}
    from ${s.from} group by r.qkey order by r.qkey limit 2000`, s.params);
  if (!rows.length) return { all: [], easiest: null, hardest: null, misunderstood: null, slow: [], ambiguous: [] };
  // wording and options from the most recent game each question appeared in
  const refs = rows.map((r) => String(r.latest).split(":"));
  const texts = await rq<{ ref: string; q: any }>(`select g.id || ':' || v.i ref, g.snapshot->'questions'->v.i q from unnest($1::uuid[],$2::int[]) v(id,i) join game_sessions g on g.id=v.id`,
    [refs.map((r) => r[0]), refs.map((r) => Number(r[1]))]);
  const picks = await rq<{ key: string; text: string; n: number }>(`select r.qkey key, x.text, count(*)::int n from ${s.from.replace(" where ", " cross join lateral unnest(r.picked) x(text) where ")} and r.type not in ('order') group by 1,2`, s.params);
  const bySnap = new Map(texts.map((t) => [t.ref, t.q]));
  const shares = rows.map((r) => r.timeShare).filter((v): v is number => v !== null).sort((a, b) => a - b);
  const typical = shares.length ? shares[Math.floor(shares.length / 2)] : null;
  const all = rows.map((r) => {
    const snap = bySnap.get(r.latest);
    const mine = picks.filter((p) => p.key === r.key);
    let options: { text: string; correct: boolean; count: number }[] = [];
    if (r.type === "type" || r.type === "slider") {
      const right = new Set((snap?.correct ?? []).map((c: string) => c.trim().toLowerCase()));
      options = mine.map((p) => ({ text: p.text, correct: right.has(p.text), count: p.n })).sort((a, b) => b.count - a.count).slice(0, 8);
    } else if (r.type !== "order" && r.type !== "pin") {
      options = (snap?.options ?? []).map((o: { id: string; text: string }, i: number) => {
        const text = o.text || `Picture ${i + 1}`;
        return { text, correct: (snap.correct ?? []).includes(o.id), count: mine.find((p) => p.text === text)?.n ?? 0 };
      });
    }
    const graded = r.type !== "poll";
    const wrongTop = [...options].filter((o) => !o.correct && o.count > 0).sort((a, b) => b.count - a.count)[0];
    const row = {
      key: r.key as string, text: (snap?.text ?? "") as string, topic: r.topic as string, type: r.type as string, difficulty: r.difficulty as string,
      games: r.games as number, asked: r.asked as number, attempts: r.attempts as number, correct: r.correct as number, incorrect: r.incorrect as number,
      unanswered: graded ? (r.unanswered as number) : r.asked - r.answered, answered: r.answered as number,
      accuracy: pct(r.correct, r.attempts), avgMs: r.ms as number | null, medianMs: r.median === null ? null : Math.round(r.median),
      timeShare: r.timeShare as number | null, options, topWrong: graded && wrongTop ? wrongTop : null,
      observed: observed(r.attempts, r.correct), index: r.attempts ? Math.round(100 * (1 - r.correct / r.attempts)) : null,
    };
    return { ...row, flags: reviewFlags({ ...row, options }, typical) };
  });
  const judged = all.filter((x) => x.observed !== null).sort((a, b) => a.accuracy! - b.accuracy! || a.text.localeCompare(b.text));
  const share = (x: (typeof all)[number]) => (x.topWrong ? x.topWrong.count / x.attempts : 0);
  return {
    all,
    hardest: judged[0]?.key ?? null,
    easiest: judged.at(-1)?.key ?? null,
    misunderstood: [...judged].sort((a, b) => share(b) - share(a)).filter((x) => share(x) > 0)[0]?.key ?? null,
    slow: all.filter((x) => x.attempts >= 10 && typical && x.timeShare !== null && x.timeShare > typical * 1.5 && x.timeShare > 0.6).map((x) => x.key),
    ambiguous: all.filter((x) => x.flags.some((t) => t.includes("at least as often"))).map((x) => x.key),
  };
}

export async function people(hostId: string, f: Filters, page = 0, size = 50) {
  await ensureFacts(hostId);
  const s = scope(hostId, f);
  type Row = Numbers & { person: string; name: string; games: number; completed: number; avgScore: number; best: number; streak: number; history: (number | null)[]; total: number };
  const rows = await rq<Row>(`with seat as (${seats(s.from)})
    select person, (array_agg(nickname order by ended_at desc))[1] name, count(*)::int games, count(*) filter (where done = asked)::int completed,
      round(avg(score))::int "avgScore", max(score) best, max(streak) streak, sum(attempts)::int attempts, sum(correct)::int correct,
      sum(incorrect)::int incorrect, sum(unanswered)::int unanswered, sum(answered)::int answered,
      round(sum(ms::numeric * answered) / nullif(sum(answered), 0))::int ms,
      array_agg(case when attempts > 0 then correct::float / attempts end order by ended_at, session_id) history, count(*) over()::int total
    from seat group by person order by sum(correct)::float / nullif(sum(attempts), 0) desc nulls last, sum(attempts) desc, person limit $${s.params.length + 1} offset $${s.params.length + 2}`,
    [...s.params, size, page * size]);
  return {
    total: (rows[0]?.total ?? 0) as number,
    rows: rows.map(({ total: _t, history, ...r }) => ({ ...withAccuracy(r), account: String(r.person).startsWith("u:"), improvement: improvement(history) })),
  };
}

/** Accuracy in the later half of someone's games minus the earlier half, in points. Needs two games. */
export function improvement(history: (number | null)[]) {
  const h = history.filter((v): v is number => v !== null);
  if (h.length < 2) return null;
  const half = Math.floor(h.length / 2);
  const avg = (a: number[]) => a.reduce((x, y) => x + y, 0) / a.length;
  return Math.round(1000 * (avg(h.slice(-half)) - avg(h.slice(0, half)))) / 10;
}

/** One person: every game, oldest first, and what they earned in this host's games. */
export async function person(hostId: string, key: string, f: Filters) {
  await ensureFacts(hostId);
  const s = scope(hostId, { ...f, person: key });
  type Game = Numbers & { id: string; title: string; at: Date; score: number; streak: number; asked: number; done: number };
  const games = await rq<Game>(`with seat as (${seats(s.from)})
    select seat.session_id id, g.snapshot->>'title' title, seat.ended_at at, seat.score, seat.streak, seat.asked, seat.done, seat.attempts, seat.correct, seat.incorrect, seat.unanswered, seat.answered, seat.ms
    from seat join game_sessions g on g.id = seat.session_id order by at, id`, s.params);
  const summary = (await people(hostId, { ...f, person: key })).rows[0] ?? null;
  if (!summary) return null;
  const achievements = await rq<{ code: string; times: number }>(`select a.code, count(*)::int times from achievements a join participants p on p.id=a.participant_id
    join game_sessions g on g.id=p.session_id where g.host_id=$1 and ${PERSON}=$2 group by 1 order by 1`, [hostId, key]);
  return { ...summary, achievements, timeline: games.map(withAccuracy), topics: await topics(hostId, { ...f, person: key }) };
}

export async function topics(hostId: string, f: Filters, th: Thresholds = THRESHOLDS) {
  await ensureFacts(hostId);
  const s = scope(hostId, f);
  const rows = await rq<TopicNumbers & Numbers>(`select r.topic, r.subtopic, count(distinct r.qkey)::int questions, count(distinct r.session_id)::int games, ${NUMBERS}
    from ${s.from} and r.type <> 'poll' group by 1,2 order by 1,2`, s.params);
  const months = await rq<{ topic: string; subtopic: string; month: string; attempts: number; correct: number }>(
    `select r.topic, r.subtopic, to_char((r.ended_at at time zone 'UTC') + make_interval(mins => ${Math.trunc(f.tz ?? 0)}), 'YYYY-MM') "month",
      count(r.correct)::int attempts, count(*) filter (where r.correct)::int correct from ${s.from} and r.type <> 'poll' group by 1,2,3 order by 3`, s.params);
  // a repeated mistake: the same person got the same question wrong in two or more games
  const repeats = await rq<{ topic: string; subtopic: string; n: number }>(`select topic, subtopic, count(*)::int n from (
      select r.topic, r.subtopic, r.qkey, ${PERSON} who from ${s.from} and r.correct is false group by 1,2,3,4 having count(distinct r.session_id) > 1) x group by 1,2`, s.params);
  const same = (a: { topic: string; subtopic: string }, b: { topic: string; subtopic: string }) => a.topic === b.topic && a.subtopic === b.subtopic;
  return rows.map((r) => ({
    ...r, ...verdict(r, th),
    repeated: repeats.find((x) => same(x, r))?.n ?? 0,
    trend: months.filter((m) => same(m, r)).map((m) => ({ month: m.month, accuracy: pct(m.correct, m.attempts), attempts: m.attempts })),
  }));
}

/** Values the filter menus can offer. */
export async function choices(hostId: string) {
  await ensureFacts(hostId);
  const [quizList, sessionList, categories, groups] = await Promise.all([
    rq(`select r.quiz_id id, coalesce(max(z.title), max(g.snapshot->>'title')) title from analytics_responses r join game_sessions g on g.id=r.session_id
        left join quizzes z on z.id=r.quiz_id where r.host_id=$1 and r.quiz_id is not null group by 1 order by 2`, [hostId]),
    rq(`select id, snapshot->>'title' title, pin, coalesce(ended_at, last_activity) at from game_sessions where host_id=$1 and phase='finished' order by at desc limit 200`, [hostId]),
    rq<{ category: string }>(`select distinct category from analytics_responses where host_id=$1 and category<>'' order by 1`, [hostId]),
    rq(`select id, name from class_groups where owner_id=$1 order by name`, [hostId]),
  ]);
  return { quizzes: quizList, sessions: sessionList, categories: categories.map((c) => c.category), groups };
}

/** The host's side panel during a game. Reads saved answers only, so it never touches the game engine.
 *  Right/wrong figures exist only for questions that have closed. */
export async function live(hostId: string, gameId: string) {
  const [g] = await rq<{ id: string; phase: string; index: number; q: any }>(
    `select id, phase, q_index index, snapshot->'questions'->q_index q from game_sessions where id=$1 and host_id=$2`, [gameId, hostId]);
  if (!g) return null;
  // from the questions that were opened, so one nobody answered still counts
  const rows = await rq(`with asked as (select distinct (e.payload->>'index')::int i from game_events e join game_sessions g on g.id=e.session_id
        where e.session_id=$1 and e.type='QUESTION_STARTED' and not coalesce((g.snapshot->'questions'->(e.payload->>'index')::int->>'skipped')::boolean, false))
      select asked.i index, count(a.participant_id)::int answered, count(a.is_correct)::int graded, count(*) filter (where a.is_correct)::int correct,
      round(avg(a.response_ms))::int ms from asked left join (participant_answers a join participants p on p.id=a.participant_id and not p.kicked)
        on p.session_id=$1 and a.q_index=asked.i group by 1 order by 1`, [gameId]);
  const [p] = await rq<{ n: number }>(`select count(*)::int n from participants where session_id=$1 and not kicked`, [gameId]);
  const open = g.phase === "question" || g.phase === "intro";
  const closed = rows.filter((r) => !(open && r.index === g.index));
  const sum = (k: string) => closed.reduce((n, r) => n + r[k], 0);
  let distribution: { text: string; correct: boolean; count: number }[] | null = null;
  const last = closed.at(-1);
  if (last) {
    const [{ q: x }] = await rq(`select snapshot->'questions'->$2::int q from game_sessions where id=$1`, [gameId, last.index]);
    if (x && !["type", "slider", "pin", "order"].includes(x.type)) {
      const picks = await rq<{ id: string; n: number }>(`select o.id, count(*)::int n from participant_answers a join participants p on p.id=a.participant_id
        cross join lateral jsonb_array_elements_text(a.response->'optionIds') o(id) where p.session_id=$1 and a.q_index=$2 and not p.kicked group by 1`, [gameId, last.index]);
      distribution = x.options.map((o: { id: string; text: string }, i: number) => ({ text: o.text || `Picture ${i + 1}`, correct: x.correct.includes(o.id), count: picks.find((c) => c.id === o.id)?.n ?? 0 }));
    }
  }
  return {
    phase: g.phase, players: p.n,
    answeredNow: open ? (rows.find((r) => r.index === g.index)?.answered ?? 0) : null,
    questionsClosed: closed.length,
    accuracy: pct(sum("correct"), sum("graded")),
    ms: sum("answered") ? Math.round(closed.reduce((n, r) => n + (r.ms ?? 0) * r.answered, 0) / sum("answered")) : null,
    engagement: pct(sum("answered"), closed.length * p.n),
    last: last ? { number: last.index + 1, answered: last.answered, accuracy: pct(last.correct, last.graded), ms: last.ms, distribution } : null,
  };
}
