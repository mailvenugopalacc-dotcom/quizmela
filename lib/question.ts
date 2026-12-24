import type { Question, QuestionType } from "./types";

export const blankOptions = (type: QuestionType): Question["options"] =>
  type === "truefalse" ? [{ text: "True", correct: true }, { text: "False", correct: false }]
  : type === "type" ? [{ text: "", correct: true }]
  : [0, 1, 2, 3].map((i) => ({ text: "", correct: i === 0 && ["multiple", "image", "video"].includes(type) }));

export const blankQuestion = (type: QuestionType = "multiple"): Question => ({
  type, text: "", imageUrl: "", videoUrl: "", timeLimit: null, points: null, shuffle: null, explanation: "", difficulty: "medium", options: blankOptions(type),
});

/** Switching type keeps what the host already typed, where the new type can hold it. */
export function changeType(q: Question, type: QuestionType): Question {
  const typed = q.options.some((o) => o.text || o.imageUrl) && q.type !== "truefalse" && type !== "truefalse";
  let options = typed ? q.options : blankOptions(type);
  if (typed && type === "type") options = options.filter((o) => o.text && (o.correct || q.type === "order")).map((o) => ({ text: o.text, correct: true }));
  if (typed && ["multiple", "image", "video"].includes(type)) {
    const first = Math.max(0, options.findIndex((o) => o.correct));
    options = options.map((o, i) => ({ ...o, correct: i === first }));
  }
  if (type !== "type") while (options.length < 2) options = [...options, { text: "", correct: false }];
  return { ...q, type, prompts: undefined, options: options.length ? options : blankOptions(type), points: type === "poll" ? null : q.points };
}

/** Database ids don't belong in a new copy. */
export const stripIds = ({ id: _id, options, ...q }: Question): Question => ({ ...q, options: options.map(({ id: _o, ...o }) => o) });
