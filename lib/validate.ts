import { z } from "zod";
import { DEFAULT_SETTINGS, PARTIAL_RULES, QUESTION_TYPES, SINGLE, type Question, type Quiz } from "./types";

const link = (what: string) => z.string().max(500).refine((u) => !u || /^\/uploads\/[\w-]+\.\w+$/.test(u) || u.startsWith("https://"), `${what} must be an upload or an https link`);
const seconds = z.number().int().min(0).max(36_000);
const time = z.number().int().min(5, "Time must be 5 to 120 seconds").max(120, "Time must be 5 to 120 seconds");
const points = z.number().int().min(0).max(2000, "Points must be 0 to 2000");
const difficulty = z.enum(["easy", "medium", "hard"]);

export const questionSchema = z.object({
  type: z.enum(QUESTION_TYPES),
  text: z.string().max(1000),
  imageUrl: link("Image"), videoUrl: link("Video"),
  timeLimit: time.nullable(),
  points: points.nullable(),
  shuffle: z.boolean().nullable().optional(),
  explanation: z.string().max(2000),
  difficulty,
  category: z.string().trim().max(50).optional(),
  partial: z.enum(Object.keys(PARTIAL_RULES) as [keyof typeof PARTIAL_RULES]).optional(),
  caseSensitive: z.boolean().optional(), trimSpaces: z.boolean().optional(), manualReview: z.boolean().optional(),
  anonymous: z.boolean().optional(), autoplay: z.boolean().optional(), answerAfterVideo: z.boolean().optional(),
  videoStart: seconds.optional(), videoEnd: seconds.optional(),
  min: z.number().min(-1e9).max(1e9).optional(), max: z.number().min(-1e9).max(1e9).optional(),
  margin: z.number().min(0).max(1e9).optional(), aspect: z.number().min(0.05).max(20).optional(),
  prompts: z.array(z.string().max(200)).max(8).optional(),
  ai: z.object({ source: z.string().max(200), ref: z.string().max(40), quote: z.string().max(500), topic: z.string().max(100), bloom: z.string().max(20), check: z.enum(["passed", "review", "unchecked"]) }).optional(),
  options: z.array(z.object({ text: z.string().max(300), correct: z.boolean(), imageUrl: link("Answer image").optional() })).max(8, "Use at most 8 answers"),
});

const d = DEFAULT_SETTINGS;
export const settingsSchema = z.object({
  speedBonus: z.boolean().default(d.speedBonus), streakBonus: z.boolean().default(d.streakBonus),
  defaultTime: time.default(d.defaultTime), defaultPoints: points.default(d.defaultPoints),
  randomizeQuestions: z.boolean().default(d.randomizeQuestions), randomizeAnswers: z.boolean().default(d.randomizeAnswers),
  leaderboard: z.boolean().default(d.leaderboard), music: z.boolean().default(d.music),
  explanations: z.boolean().default(d.explanations), lateJoin: z.boolean().default(d.lateJoin),
  maxPlayers: z.number().int().min(1).max(1000, "At most 1000 players").default(d.maxPlayers),
});

export const quizSchema = z.object({
  title: z.string().trim().min(1, "Give the quiz a title").max(150),
  description: z.string().max(1000),
  category: z.string().trim().max(50),
  tags: z.array(z.string().trim().min(1).max(30)).max(10, "Use at most 10 tags"),
  status: z.enum(["draft", "published"]),
  theme: z.enum(["dark", "light"]),
  settings: settingsSchema,
  coverUrl: link("Cover image").default(""),
  difficulty: difficulty.default("medium"),
  visibility: z.enum(["private", "public"]).default("private"),
  questions: z.array(questionSchema).max(100, "A quiz holds at most 100 questions"),
});

/** `field` says where the editor shows the message: text, answers, "answer:<i>", media. */
export type Issue = { field: string; message: string };

const isVideoLink = (u: string) => /youtu\.be\/|youtube\.com\/|vimeo\.com\/|\.(mp4|webm)(\?|$)/i.test(u);

/** Why a question can't be played yet. Drafts may be incomplete; published quizzes may not. */
export function issues(q: Question): Issue[] {
  const out: Issue[] = [];
  const add = (field: string, message: string) => out.push({ field, message });
  if (!q.text.trim()) add("text", "Write the question");
  if (q.timeLimit !== null && !(q.timeLimit >= 5 && q.timeLimit <= 120)) add("time", "Time must be 5 to 120 seconds");
  if (q.videoUrl && !isVideoLink(q.videoUrl)) add("media", "Use a YouTube, Vimeo, MP4 or WebM video");
  if (q.type === "video") {
    if (!q.videoUrl) add("media", "Add a video");
    else if (q.answerAfterVideo && !((q.videoEnd ?? 0) > (q.videoStart ?? 0))) add("media", "Set where the clip ends so answering can start after it");
  }
  if (q.videoEnd && q.videoEnd <= (q.videoStart ?? 0)) add("media", "The clip must end after it starts");

  if (q.type === "type") {
    if (!q.options.some((o) => o.text.trim())) add("answers", "Add an accepted answer");
    return out;
  }
  if (q.type === "slider") {
    const min = q.min ?? 0, max = q.max ?? 100, text = q.options[0]?.text.trim() ?? "", v = Number(text);
    if (min >= max) add("answers", "The highest number must be above the lowest");
    else if (!text || !(v >= min && v <= max)) add("answers", "The correct number must be inside the range");
    return out;
  }
  if (q.type === "pin") {
    const p = (q.options[0]?.text ?? "").split(",").map(Number);
    if (!q.imageUrl) add("media", "Add a picture to pin on");
    if (q.videoUrl) add("media", "Remove the video: players pin on the picture");
    if (p.length !== 3 || !p.every((n) => n >= 0 && n <= 100) || !(p[2] > 0)) add("answers", "Click the picture to set the target");
    return out;
  }
  if (q.options.length < 2) add("answers", "Add at least two answers");
  if (q.type === "order" && q.prompts && (q.prompts.length !== q.options.length || q.prompts.some((p) => !p.trim()))) add("answers", "Fill in all the matching pairs");
  if (q.type === "truefalse" && q.options.length !== 2) add("answers", "True/False needs exactly two answers");
  const seen = new Map<string, number>();
  q.options.forEach((o, i) => {
    if (q.type === "image" && !o.imageUrl) add(`answer:${i}`, "Add a picture");
    else if (!o.text.trim() && !o.imageUrl) add(`answer:${i}`, "Fill in this answer");
    const same = `${o.text.normalize("NFC").trim().toLocaleLowerCase()}|${o.imageUrl ?? ""}`;
    if (same !== "|" && seen.has(same)) add(`answer:${i}`, `Same as answer ${seen.get(same)! + 1}`);
    else seen.set(same, i);
  });
  const right = q.options.filter((o) => o.correct).length;
  if (SINGLE.includes(q.type) && right !== 1) add("answers", "Mark exactly one correct answer");
  if (q.type === "multiselect" && right < 1) add("answers", "Mark the correct answers");
  return out;
}

export const problems = (q: Question) => issues(q).map((i) => i.message);

export function quizProblems(quiz: Pick<Quiz, "questions">): string[] {
  if (!quiz.questions.length) return ["Add at least one question"];
  return quiz.questions.flatMap((q, i) => problems(q).map((p) => `Question ${i + 1}: ${p}`));
}
