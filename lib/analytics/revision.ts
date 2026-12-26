/** A draft quiz made from the questions players got wrong most. No AI involved: it reuses the recorded wording. */
import { getQuiz, saveQuiz } from "../quizzes";
import { DEFAULT_SETTINGS, TYPED, type Question, type SnapQuestion } from "../types";
import { Refused } from "./groups";
import { questions, type Filters } from "./query";
import { rq } from "./facts";

function restore(x: SnapQuestion): Question {
  const { correct, options, topic, ...rest } = x;
  const restored = TYPED.includes(x.type) ? correct.map((text) => ({ text, correct: true }))
    : (x.type === "order" ? correct.map((id) => options.find((o) => o.id === id)!) : options).map(({ id, ...o }) => ({ ...o, correct: x.type !== "order" && correct.includes(id) }));
  return { ...rest, category: rest.category || topic?.slice(0, 50) || undefined, options: restored } as Question;
}

export async function revisionQuiz(hostId: string, f: Filters, count = 10) {
  // only questions someone actually got wrong
  const weak = (await questions(hostId, f)).all.filter((x) => x.type !== "poll" && x.attempts > 0 && x.correct < x.attempts).sort((a, b) => a.accuracy! - b.accuracy! || b.attempts - a.attempts).slice(0, count);
  if (!weak.length) throw new Refused("No question in this selection was answered wrongly, so there is nothing to revise", 409);
  const found: Question[] = [];
  for (const w of weak) {
    const [row] = await rq<{ q: SnapQuestion }>(`select g.snapshot->'questions'->r.q_index q from analytics_responses r join game_sessions g on g.id=r.session_id
      where r.host_id=$1 and r.qkey=$2 order by r.ended_at desc limit 1`, [hostId, w.key]);
    if (row) found.push(restore(row.q));
  }
  const id = await saveQuiz(hostId, null, {
    title: `Revision ${new Date().toISOString().slice(0, 10)}`, description: "Questions your players got wrong most often.", category: "", tags: ["revision"],
    status: "draft", theme: "dark", difficulty: "medium", visibility: "private", coverUrl: "", settings: DEFAULT_SETTINGS, questions: found,
  }, "Revision draft");
  if (!id || !(await getQuiz(id, hostId))) throw new Refused("Could not save the revision quiz");
  return { id, questions: found.length };
}
