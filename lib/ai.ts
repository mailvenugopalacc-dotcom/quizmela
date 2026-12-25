import { z } from "zod";
import { DEFAULT_SETTINGS, type Question, type Quiz } from "./types";
import { AiError, ask, setup, type Usage } from "./gen/llm";
import { problems, questionSchema } from "./validate";

export { AiError };
export const aiEnabled = () => setup().ready;

export const aiRequest = z.object({
  topic: z.string().trim().min(3, "Describe the topic").max(300),
  count: z.number().int().min(3).max(15),
  difficulty: z.enum(["easy", "medium", "hard"]),
  language: z.enum(["English", "Hindi"]),
});

const reply = z.object({
  title: z.string(),
  questions: z.array(z.object({ text: z.string(), options: z.array(z.string()).describe("4 options, or exactly 2 for true/false"), correctIndex: z.number().int().describe("0-based index of the only correct option"), explanation: z.string() })),
});

/** Returns an unpublished quiz, so a person checks the facts before anyone plays it. */
export async function generateQuiz(input: z.infer<typeof aiRequest>, onUsage?: (u: Usage) => unknown): Promise<Quiz> {
  const data = await ask({
    system: "You write accurate, age-appropriate quiz questions.",
    user: `Write ${input.count} ${input.difficulty} multiple-choice or true/false questions in ${input.language}. Topic: ${input.topic}`,
    schema: reply,
    onUsage,
  });

  const questions: Question[] = data.questions.slice(0, input.count).flatMap((x) => {
    const question: Question = {
      type: x.options.length === 2 ? "truefalse" : "multiple", text: x.text.slice(0, 500), imageUrl: "", videoUrl: "", timeLimit: 20, points: 1000,
      explanation: x.explanation.slice(0, 1000), difficulty: input.difficulty,
      options: x.options.map((text, i) => ({ text: text.slice(0, 200), correct: i === x.correctIndex })),
    };
    return questionSchema.safeParse(question).success && !problems(question).length ? [question] : [];
  });
  if (!questions.length) throw new AiError("No usable questions came back. Try a clearer topic.");
  return {
    title: data.title.slice(0, 150) || input.topic.slice(0, 150), description: "AI draft: check every answer before publishing",
    category: "AI draft", tags: ["ai"], status: "draft", theme: "dark", settings: DEFAULT_SETTINGS, coverUrl: "", difficulty: input.difficulty, visibility: "private", questions,
  };
}
