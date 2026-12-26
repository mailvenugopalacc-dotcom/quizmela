import { buildSnapshot } from "./snapshot";
import { randomInt, randomUUID } from "node:crypto";
import type pg from "pg";
import { q, tx } from "./db";
import { DEFAULT_SETTINGS, type Question, type Quiz } from "./types";

const QUESTION_COLS = `q.id, q.type, q.text, q.image_url as "imageUrl", q.video_url as "videoUrl", q.time_limit as "timeLimit",
  q.points, q.shuffle, q.category, q.explanation, q.difficulty, q.extras,
  coalesce((select json_agg(json_build_object('id',o.id,'text',o.text,'correct',o.is_correct,'imageUrl',o.image_url) order by o.position)
    from answer_options o where o.question_id=q.id),'[]') as options`;

const fromRow = ({ extras, options, ...row }: any): Question => ({
  ...row, ...extras, options: options.map(({ imageUrl, ...o }: any) => (imageUrl ? { ...o, imageUrl } : o)),
});
const EXTRAS = ["partial", "caseSensitive", "trimSpaces", "manualReview", "anonymous", "autoplay", "answerAfterVideo", "videoStart", "videoEnd", "prompts", "ai", "min", "max", "margin", "aspect"] as const;

export async function getQuiz(id: string, ownerId: string): Promise<Quiz | null> {
  const [quiz] = await q<Quiz>(`select id,title,description,category,tags,status,theme,settings,cover_url as "coverUrl",difficulty,visibility,updated_at as "updatedAt"
    from quizzes where id=$1 and owner_id=$2`, [id, ownerId]);
  if (!quiz) return null;
  quiz.settings = { ...DEFAULT_SETTINGS, ...quiz.settings };
  quiz.questions = (await q(`select ${QUESTION_COLS} from questions q where quiz_id=$1 order by position`, [id])).map(fromRow);
  return quiz;
}

export const getBank = async (ownerId: string) =>
  (await q(`select ${QUESTION_COLS} from questions q where owner_id=$1 and quiz_id is null order by q.text`, [ownerId])).map(fromRow);

/** Writes many questions in two statements, so saving 100 of them stays quick. */
export async function insertQuestions(c: pg.PoolClient, ownerId: string, quizId: string | null, list: Question[]) {
  const ids = list.map(() => randomUUID());
  const rows = list.map((x, position) => ({
    id: ids[position], position, type: x.type, text: x.text, image_url: x.imageUrl, video_url: x.videoUrl, time_limit: x.timeLimit, points: x.points,
    shuffle: x.shuffle ?? null, category: x.category ?? "", explanation: x.explanation, difficulty: x.difficulty,
    extras: Object.fromEntries(EXTRAS.filter((k) => x[k] !== undefined).map((k) => [k, x[k]])),
  }));
  await c.query(`insert into questions(id,owner_id,quiz_id,position,type,text,image_url,video_url,time_limit,points,shuffle,category,explanation,difficulty,extras)
    select id,$1,$2,position,type,text,image_url,video_url,time_limit,points,shuffle,category,explanation,difficulty,extras
    from jsonb_to_recordset($3) as r(id uuid,position int,type text,text text,image_url text,video_url text,time_limit int,points int,shuffle boolean,category text,explanation text,difficulty text,extras jsonb)`,
    [ownerId, quizId, JSON.stringify(rows)]);
  const options = list.flatMap((x, n) => x.options.map((o, position) => ({ question_id: ids[n], position, text: o.text, is_correct: o.correct, image_url: o.imageUrl ?? "" })));
  await c.query(`insert into answer_options(question_id,position,text,is_correct,image_url)
    select * from jsonb_to_recordset($1) as r(question_id uuid,position int,text text,is_correct boolean,image_url text)`, [JSON.stringify(options)]);
  return ids;
}

const KEEP_VERSIONS = 30;
/** Stores a restorable copy. */
async function addVersion(c: pg.PoolClient, quizId: string, label: string, data: Quiz) {
  const { id: _id, updatedAt: _u, questions, ...rest } = data;
  await c.query(`insert into quiz_versions(quiz_id,label,data) values($1,$2,$3)`,
    [quizId, label, JSON.stringify({ ...rest, questions: questions.map(({ id: _q, options, ...x }) => ({ ...x, options: options.map(({ id: _o, ...o }) => o) })) })]);
  await c.query(`delete from quiz_versions where quiz_id=$1 and id not in (select id from quiz_versions where quiz_id=$1 order by id desc limit $2)`, [quizId, KEEP_VERSIONS]);
}

/**
 * Creates (id null) or replaces a quiz. Returns null if the quiz isn't the owner's.
 * A version is kept when `label` is given, and at most every 10 minutes during autosaves.
 */
export async function saveQuiz(ownerId: string, id: string | null, x: Quiz, label?: string): Promise<string | null> {
  return tx(async (c) => {
    const vals = [x.title, x.description, x.category, x.tags, x.status, x.theme, JSON.stringify(x.settings), x.coverUrl ?? "", x.difficulty ?? "medium", x.visibility ?? "private", ownerId];
    const { rows } = id
      ? await c.query(`update quizzes set title=$1,description=$2,category=$3,tags=$4,status=$5,theme=$6,settings=$7,cover_url=$8,difficulty=$9,visibility=$10,updated_at=now()
          where owner_id=$11 and id=$12 returning id`, [...vals, id])
      : await c.query(`insert into quizzes(title,description,category,tags,status,theme,settings,cover_url,difficulty,visibility,owner_id)
          values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning id`, vals);
    if (!rows[0]) return null;
    const quizId = rows[0].id as string;
    await c.query(`delete from questions where quiz_id=$1`, [quizId]);
    await insertQuestions(c, ownerId, quizId, x.questions);
    const recent = !label && (await c.query(`select 1 from quiz_versions where quiz_id=$1 and at > now() - interval '10 minutes' limit 1`, [quizId])).rowCount;
    if (!recent) await addVersion(c, quizId, label ?? "Autosave", x);
    return quizId;
  });
}

export const snapshot = (quiz: Quiz) => buildSnapshot(quiz, randomInt);
