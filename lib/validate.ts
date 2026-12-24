import { z } from "zod";
import { QUESTION_TYPES, type Question, type Quiz } from "./types";

const imageUrl = z.string().max(500).refine((u) => !u || u.startsWith("/uploads/") || u.startsWith("https://"), "Image must be an upload or an https link");
const videoUrl = z.string().max(500).refine((u) => !u || u.startsWith("https://"), "Video must be an https link");

export const questionSchema = z.object({
  type: z.enum(QUESTION_TYPES),
  text: z.string().max(500),
  imageUrl, videoUrl,
  timeLimit: z.number().int().min(5).max(120),
  points: z.number().int().min(0).max(2000),
  explanation: z.string().max(1000),
  difficulty: z.enum(["easy", "medium", "hard"]),
  options: z.array(z.object({ text: z.string().max(200), correct: z.boolean() })).max(8),
});

export const quizSchema = z.object({
  title: z.string().trim().min(1, "Give the quiz a title").max(150),
  description: z.string().max(1000),
  category: z.string().trim().max(50),
  tags: z.array(z.string().trim().min(1).max(30)).max(10),
  status: z.enum(["draft", "published"]),
  theme: z.enum(["dark", "light"]),
  settings: z.object({ speedBonus: z.boolean(), streakBonus: z.boolean() }),
  questions: z.array(questionSchema).max(100),
});

/** Why a question can't be played yet. Drafts may be incomplete; published quizzes may not. */
export function problems(q: Question): string[] {
  const out: string[] = [];
  if (!q.text.trim()) out.push("Write the question");
  if (q.type === "type") {
    if (!q.options.some((o) => o.text.trim())) out.push("Add an accepted answer");
    return out;
  }
  if (q.options.length < 2 || q.options.some((o) => !o.text.trim())) out.push("Fill in at least two answers");
  if (q.type === "truefalse" && q.options.length !== 2) out.push("True/False needs exactly two answers");
  const right = q.options.filter((o) => o.correct).length;
  if ((q.type === "multiple" || q.type === "truefalse") && right !== 1) out.push("Mark exactly one correct answer");
  if (q.type === "multiselect" && right < 1) out.push("Mark the correct answers");
  return out;
}

export function quizProblems(quiz: Pick<Quiz, "questions">): string[] {
  if (!quiz.questions.length) return ["Add at least one question"];
  return quiz.questions.flatMap((q, i) => problems(q).map((p) => `Question ${i + 1}: ${p}`));
}
