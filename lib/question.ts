import type { Question, QuestionType } from "./types";

export const blankOptions = (type: QuestionType): Question["options"] =>
  type === "truefalse" ? [{ text: "True", correct: true }, { text: "False", correct: false }]
  : type === "type" ? [{ text: "", correct: true }]
  : type === "slider" ? [{ text: "50", correct: true }]
  : type === "pin" ? [{ text: "50,50,10", correct: true }]
  : [0, 1, 2, 3].map((i) => ({ text: "", correct: i === 0 && ["multiple", "image", "video"].includes(type) }));

export const blankQuestion = (type: QuestionType = "multiple"): Question => ({
  type, text: "", imageUrl: "", videoUrl: "", timeLimit: null, points: null, shuffle: null, explanation: "", difficulty: "medium", options: blankOptions(type), ...(type === "slider" ? { min: 0, max: 100, margin: 0 } : {}),
});

/** Switching type keeps what the host already typed, where the new type can hold it. */
export function changeType(q: Question, type: QuestionType): Question {
  // a slider's number and a pin's target mean nothing to other types
  const own = (t: QuestionType) => t === "slider" || t === "pin";
  const typed = !own(q.type) && !own(type) && q.options.some((o) => o.text || o.imageUrl) && q.type !== "truefalse" && type !== "truefalse";
  let options = typed ? q.options : blankOptions(type);
  if (typed && type === "type") options = options.filter((o) => o.text && (o.correct || q.type === "order")).map((o) => ({ text: o.text, correct: true }));
  if (typed && ["multiple", "image", "video"].includes(type)) {
    const first = Math.max(0, options.findIndex((o) => o.correct));
    options = options.map((o, i) => ({ ...o, correct: i === first }));
  }
  if (type !== "type" && !own(type)) while (options.length < 2) options = [...options, { text: "", correct: false }];
  return { ...q, type, prompts: undefined, ...(type === "slider" ? { min: q.min ?? 0, max: q.max ?? 100, margin: q.margin ?? 0 } : {}), options: options.length ? options : blankOptions(type), points: type === "poll" ? null : q.points };
}

/** Database ids don't belong in a new copy. */
export const stripIds = ({ id: _id, options, ...q }: Question): Question => ({ ...q, options: options.map(({ id: _o, ...o }) => o) });
