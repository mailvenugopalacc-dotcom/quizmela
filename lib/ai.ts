import { z } from "zod";
import { DEFAULT_SETTINGS, type Question, type Quiz } from "./types";
import { problems, questionSchema } from "./validate";

export class AiError extends Error {}
export const aiEnabled = () => !!process.env.ANTHROPIC_API_KEY;

export const aiRequest = z.object({
  topic: z.string().trim().min(3, "Describe the topic").max(300),
  count: z.number().int().min(3).max(15),
  difficulty: z.enum(["easy", "medium", "hard"]),
  language: z.enum(["English", "Hindi"]),
});

const reply = z.object({
  title: z.string(),
  questions: z.array(z.object({ text: z.string(), options: z.array(z.string()).min(2).max(4), correctIndex: z.number().int(), explanation: z.string() })).min(1),
});

const TOOL = {
  name: "save_quiz",
  description: "Save the finished quiz.",
  input_schema: {
    type: "object", required: ["title", "questions"],
    properties: {
      title: { type: "string" },
      questions: { type: "array", items: { type: "object", required: ["text", "options", "correctIndex", "explanation"], properties: {
        text: { type: "string" }, explanation: { type: "string" }, correctIndex: { type: "integer", description: "0-based index of the only correct option" },
        options: { type: "array", items: { type: "string" }, description: "4 options, or exactly 2 for true/false" },
      } } },
    },
  },
};

/** Returns an unpublished quiz, so a person checks the facts before anyone plays it. */
export async function generateQuiz(input: z.infer<typeof aiRequest>): Promise<Quiz> {
  const res = await fetch(`${process.env.ANTHROPIC_BASE_URL ?? "https://api.anthropic.com"}/v1/messages`, {
    method: "POST",
    headers: { "x-api-key": process.env.ANTHROPIC_API_KEY!, "anthropic-version": "2023-06-01", "content-type": "application/json" },
    body: JSON.stringify({
      model: process.env.AI_MODEL ?? "claude-sonnet-5-6",
      max_tokens: 8000,
      system: "You write accurate, age-appropriate quiz questions. Always answer by calling save_quiz exactly once.",
      tools: [TOOL],
      messages: [{ role: "user", content: `Write ${input.count} ${input.difficulty} multiple-choice or true/false questions in ${input.language}. Topic: ${input.topic}` }],
    }),
    signal: AbortSignal.timeout(60_000),
  }).catch(() => null);
  if (!res?.ok) throw new AiError(res?.status === 401 ? "The AI key was rejected" : "The AI service didn't respond. Try again.");
  const body = await res.json();
  const parsed = reply.safeParse(body.content?.find((c: { type: string }) => c.type === "tool_use")?.input);
  if (!parsed.success) throw new AiError("The AI reply couldn't be read. Try again.");

  const questions: Question[] = parsed.data.questions.slice(0, input.count).flatMap((x) => {
    const question: Question = {
      type: x.options.length === 2 ? "truefalse" : "multiple", text: x.text.slice(0, 500), imageUrl: "", videoUrl: "", timeLimit: 20, points: 1000,
      explanation: x.explanation.slice(0, 1000), difficulty: input.difficulty,
      options: x.options.map((text, i) => ({ text: text.slice(0, 200), correct: i === x.correctIndex })),
    };
    return questionSchema.safeParse(question).success && !problems(question).length ? [question] : [];
  });
  if (!questions.length) throw new AiError("No usable questions came back. Try a clearer topic.");
  return {
    title: parsed.data.title.slice(0, 150) || input.topic.slice(0, 150), description: "AI draft: check every answer before publishing",
    category: "AI draft", tags: ["ai"], status: "draft", theme: "dark", settings: DEFAULT_SETTINGS, coverUrl: "", difficulty: input.difficulty, visibility: "private", questions,
  };
}
