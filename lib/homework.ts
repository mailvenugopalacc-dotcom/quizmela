/** Solo play at the player's own pace. No clock and no speed bonus; answers are marked here, never in the browser. */
import { q, tx } from "./db";
import { missingMedia } from "./media";
import { getQuiz, snapshot } from "./quizzes";
import { cleanAnswer, credit, isCorrect } from "./scoring";
import { newToken, sha } from "./security";
import type { Snapshot } from "./types";
import { quizProblems } from "./validate";

const MAX_ATTEMPTS = 500;

export class Refused extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

type Row = { id: string; snapshot: Snapshot; closes_at: Date | null };
type Attempt = { id: string; nickname: string; answers: unknown[]; score: number; correct: number };

export async function create(ownerId: string, quizId: string, closesAt: Date | null) {
  const quiz = await getQuiz(quizId, ownerId);
  if (!quiz) throw new Refused("Quiz not found", 404);
  const issue = quizProblems(quiz)[0] ?? (await missingMedia(quiz));
  if (issue) throw new Refused(issue);
  if (closesAt && closesAt.getTime() <= Date.now()) throw new Refused("The due date has already passed");
  const [row] = await q<{ code: string }>(`insert into homework(code,owner_id,quiz_id,snapshot,closes_at) values($1,$2,$3,$4,$5) returning code`,
    [newToken().slice(0, 12), ownerId, quizId, JSON.stringify(snapshot(quiz)), closesAt]);
  return row;
}

/** The host's links for one quiz, with everyone's results. */
export const list = (ownerId: string, quizId: string) =>
  q(`select h.id, h.code, h.closes_at "closesAt", h.created_at "createdAt", jsonb_array_length(h.snapshot->'questions') total,
      coalesce((select json_agg(json_build_object('id',a.id,'nickname',a.nickname,'score',a.score,'correct',a.correct,
        'answered',jsonb_array_length(a.answers),'finished',a.finished_at is not null) order by a.score desc, a.created_at)
        from homework_attempts a where a.homework_id=h.id),'[]') attempts
    from homework h where h.owner_id=$1 and h.quiz_id=$2 order by h.created_at desc`, [ownerId, quizId]);

export const remove = (ownerId: string, id: string) => q(`delete from homework where id=$1 and owner_id=$2`, [id, ownerId]);

async function find(code: string) {
  const [h] = await q<Row>(`select id,snapshot,closes_at from homework where code=$1`, [code]);
  if (!h) throw new Refused("That homework link doesn't exist", 404);
  return h;
}
const closed = (h: Row) => !!h.closes_at && h.closes_at.getTime() <= Date.now();

/** What the player may see: the question still to be answered, without its answer. */
function view(h: Row, a: Attempt | null) {
  const { questions, title, theme } = h.snapshot;
  const next = a ? questions[a.answers.length] : undefined;
  let question = null;
  if (next && !closed(h)) {
    const { correct: _c, explanation: _e, mystery: _m, topic: _t, ...pub } = next;
    question = pub;
  }
  return {
    title, theme, total: questions.length, closed: closed(h), closesAt: h.closes_at,
    attempt: a && { nickname: a.nickname, index: a.answers.length, score: a.score, correct: a.correct, done: a.answers.length >= questions.length },
    question,
  };
}

const mine = (h: Row, token: string) =>
  q<Attempt>(`select id,nickname,answers,score,correct from homework_attempts where homework_id=$1 and token_hash=$2`, [h.id, sha(token)]).then((r) => r[0] ?? null);

export async function open(code: string, token: string | null) {
  const h = await find(code);
  return view(h, token ? await mine(h, token) : null);
}

export async function start(code: string, nickname: string) {
  const h = await find(code);
  if (closed(h)) throw new Refused("This homework has closed", 403);
  const [{ n }] = await q<{ n: number }>(`select count(*)::int n from homework_attempts where homework_id=$1`, [h.id]);
  if (n >= MAX_ATTEMPTS) throw new Refused("This homework has had too many attempts", 429);
  const token = newToken();
  const [a] = await q<Attempt>(`insert into homework_attempts(homework_id,token_hash,nickname) values($1,$2,$3) returning id,nickname,answers,score,correct`, [h.id, sha(token), nickname]);
  return { token, ...view(h, a) };
}

export async function answer(code: string, token: string, index: number, given: unknown) {
  const h = await find(code);
  if (closed(h)) throw new Refused("This homework has closed", 403);
  return tx(async (c) => {
    // locked, so two quick sends can't score one question twice
    const { rows: [a] } = await c.query<Attempt>(`select id,nickname,answers,score,correct from homework_attempts where homework_id=$1 and token_hash=$2 for update`, [h.id, sha(token)]);
    if (!a) throw new Refused("Start the homework first", 403);
    const x = h.snapshot.questions[index];
    if (index !== a.answers.length || !x) throw new Refused("That question was already answered", 409);
    const cleaned = cleanAnswer(x, given);
    if (!cleaned) throw new Refused("That answer doesn't fit the question");
    const right = isCorrect(x, cleaned);
    const points = right === null ? 0 : right ? x.points : Math.round(x.points * credit(x, cleaned));
    const answers = [...a.answers, cleaned];
    const after = { ...a, answers, score: a.score + points, correct: a.correct + (right ? 1 : 0) };
    await c.query(`update homework_attempts set answers=$2, score=$3, correct=$4, finished_at=case when $5 then now() end where id=$1`,
      [a.id, JSON.stringify(answers), after.score, after.correct, answers.length >= h.snapshot.questions.length]);
    return {
      result: { correct: right, points },
      reveal: { correct: x.correct, explanation: h.snapshot.settings.explanations === false ? "" : x.explanation },
      next: view(h, after),
    };
  });
}
