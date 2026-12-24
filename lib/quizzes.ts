import { randomInt, randomUUID } from "node:crypto";
import type pg from "pg";
import { q, tx } from "./db";
import type { Question, Quiz, Snapshot, SnapQuestion } from "./types";

const QUESTION_COLS = `q.id, q.type, q.text, q.image_url as "imageUrl", q.video_url as "videoUrl", q.time_limit as "timeLimit",
  q.points, q.explanation, q.difficulty,
  coalesce((select json_agg(json_build_object('id',o.id,'text',o.text,'correct',o.is_correct) order by o.position)
    from answer_options o where o.question_id=q.id),'[]') as options`;

export async function getQuiz(id: string, ownerId: string): Promise<Quiz | null> {
  const [quiz] = await q<Quiz>(`select id,title,description,category,tags,status,theme,settings from quizzes where id=$1 and owner_id=$2`, [id, ownerId]);
  if (!quiz) return null;
  quiz.questions = await q<Question>(`select ${QUESTION_COLS} from questions q where quiz_id=$1 order by position`, [id]);
  return quiz;
}

export const getBank = (ownerId: string) =>
  q<Question>(`select ${QUESTION_COLS} from questions q where owner_id=$1 and quiz_id is null order by q.text`, [ownerId]);

export async function insertQuestion(c: pg.PoolClient, ownerId: string, quizId: string | null, position: number, x: Question) {
  const { rows } = await c.query(
    `insert into questions(owner_id,quiz_id,position,type,text,image_url,video_url,time_limit,points,explanation,difficulty)
     values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) returning id`,
    [ownerId, quizId, position, x.type, x.text, x.imageUrl, x.videoUrl, x.timeLimit, x.points, x.explanation, x.difficulty]);
  for (const [i, o] of x.options.entries())
    await c.query(`insert into answer_options(question_id,position,text,is_correct) values($1,$2,$3,$4)`, [rows[0].id, i, o.text, o.correct]);
}

/** Creates (id null) or replaces a quiz. Returns null if the quiz isn't the owner's. */
export function saveQuiz(ownerId: string, id: string | null, x: Quiz): Promise<string | null> {
  return tx(async (c) => {
    const vals = [x.title, x.description, x.category, x.tags, x.status, x.theme, JSON.stringify(x.settings), ownerId];
    const { rows } = id
      ? await c.query(`update quizzes set title=$1,description=$2,category=$3,tags=$4,status=$5,theme=$6,settings=$7,updated_at=now()
          where owner_id=$8 and id=$9 returning id`, [...vals, id])
      : await c.query(`insert into quizzes(title,description,category,tags,status,theme,settings,owner_id) values($1,$2,$3,$4,$5,$6,$7,$8) returning id`, vals);
    if (!rows[0]) return null;
    const quizId = rows[0].id as string;
    await c.query(`delete from questions where quiz_id=$1`, [quizId]);
    for (const [i, question] of x.questions.entries()) await insertQuestion(c, ownerId, quizId, i, question);
    return quizId;
  });
}

function shuffle<T>(a: T[]): T[] {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = randomInt(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

export function snapshot(quiz: Quiz): Snapshot {
  return {
    title: quiz.title, theme: quiz.theme, settings: quiz.settings,
    questions: quiz.questions.map(({ id: _id, options, ...rest }): SnapQuestion => {
      if (rest.type === "type") return { ...rest, options: [], correct: options.map((o) => o.text).filter((t) => t.trim()) };
      const withIds = options.map((o) => ({ ...o, id: randomUUID().slice(0, 8) }));
      let shown = withIds;
      if (rest.type === "order") {
        // never present the items already in the right order
        do shown = shuffle(withIds);
        while (new Set(withIds.map((o) => o.text)).size > 1 && shown.every((o, i) => o.text === withIds[i].text));
      }
      return {
        ...rest,
        options: shown.map(({ id, text }) => ({ id, text })),
        correct: rest.type === "order" ? withIds.map((o) => o.id) : rest.type === "poll" ? [] : withIds.filter((o) => o.correct).map((o) => o.id),
      };
    }),
  };
}
