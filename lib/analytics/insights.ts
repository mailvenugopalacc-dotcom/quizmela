/** What the numbers are allowed to say. Pure functions, so every rule can be checked by hand. */

/** Below this many graded attempts a question is not judged. */
export const MIN_ATTEMPTS = 10;

export const pct = (part: number, whole: number) => (whole ? Math.round((1000 * part) / whole) / 10 : null);

/** Observed difficulty comes from what players did, not from what the author chose. */
export function observed(attempts: number, correct: number): "easy" | "medium" | "hard" | null {
  if (attempts < MIN_ATTEMPTS) return null;
  const p = correct / attempts;
  return p >= 0.75 ? "easy" : p >= 0.45 ? "medium" : "hard";
}

export type QuestionNumbers = {
  type: string; difficulty: string; attempts: number; correct: number; answered: number; timeShare: number | null;
  options: { text: string; correct: boolean; count: number }[];
};

/** Reasons a person should look at a question. Low accuracy alone is never one: it may just be hard. */
export function reviewFlags(q: QuestionNumbers, typicalTimeShare: number | null): string[] {
  const out: string[] = [];
  if (q.attempts < MIN_ATTEMPTS || q.type === "poll") return out;
  const choice = ["multiple", "truefalse", "image", "video"].includes(q.type);
  const right = Math.max(0, ...q.options.filter((o) => o.correct).map((o) => o.count));
  const wrong = q.options.filter((o) => !o.correct);
  const top = [...wrong].sort((a, b) => b.count - a.count)[0];
  if (choice && top && top.count > 0 && top.count >= right) out.push(`"${top.text}" was picked at least as often as the right answer. It may be ambiguous, mis-keyed, or a common misunderstanding.`);
  if (choice && q.options.length > 2 && q.answered >= 20) for (const o of wrong) if (o.count / q.answered < 0.05) out.push(`Almost nobody picked "${o.text}", so it isn't working as a wrong answer.`);
  if (q.timeShare !== null && typicalTimeShare && q.timeShare > typicalTimeShare * 1.5 && q.timeShare > 0.6) out.push("Takes much longer to answer than usual here. The wording may be hard to follow.");
  if (q.attempts >= MIN_ATTEMPTS && (q.attempts - q.answered) / q.attempts >= 0.25) out.push("A quarter or more of players did not answer in time.");
  const seen = observed(q.attempts, q.correct);
  if ((q.difficulty === "easy" && seen === "hard") || (q.difficulty === "hard" && seen === "easy")) out.push(`Marked ${q.difficulty === "easy" ? "beginner" : "advanced"} by the author, but players found it ${seen}.`);
  return out;
}

export type Thresholds = { gap: number; strong: number };
export const THRESHOLDS: Thresholds = { gap: 60, strong: 85 };
export type TopicNumbers = { topic: string; subtopic: string; attempts: number; correct: number; questions: number; games: number; hardAccuracy?: number | null };

/** A verdict needs at least 10 answers, 3 different questions and 2 games. */
export function verdict(t: TopicNumbers, th: Thresholds = THRESHOLDS) {
  const name = t.subtopic ? `${t.topic} > ${t.subtopic}` : t.topic;
  const accuracy = pct(t.correct, t.attempts);
  const short: string[] = [];
  if (t.attempts < MIN_ATTEMPTS) short.push(`${MIN_ATTEMPTS - t.attempts} more answers`);
  if (t.questions < 3) short.push(`${3 - t.questions} more different question${3 - t.questions > 1 ? "s" : ""}`);
  if (t.games < 2) short.push("a second game");
  if (short.length || accuracy === null) return { name, accuracy, level: "unknown" as const, advice: `Not enough to judge yet: needs ${short.join(", ")}.` };
  if (accuracy < th.gap) return { name, accuracy, level: "gap" as const, advice: `Revise ${name}, then repeat a beginner or intermediate quiz on it.` };
  if (accuracy < th.strong) return { name, accuracy, level: "practise" as const, advice: `Practise more questions on ${name}.` };
  return { name, accuracy, level: "strong" as const, advice: `${name} looks solid: try advanced questions on it.` };
}
