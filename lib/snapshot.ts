import { DEFAULT_SETTINGS, TYPED, type Question, type Quiz, type Snapshot, type SnapQuestion } from "./types";

/** Returns an integer in [0, n). The server passes a cryptographic one. */
export type Rand = (n: number) => number;
const plain: Rand = (n) => Math.floor(Math.random() * n);

export function shuffle<T>(a: T[], rand: Rand = plain): T[] {
  const out = [...a];
  for (let i = out.length - 1; i > 0; i--) {
    const j = rand(i + 1);
    [out[i], out[j]] = [out[j], out[i]];
  }
  return out;
}

/** One question as a live game sees it: defaults resolved, answers shuffled, key separated. Used by the server and the preview. */
export function snapQuestion({ id: _id, options, ai, ...rest }: Question, settings: Settings, rand: Rand = plain): SnapQuestion {
  const base = {
    ...rest,
    topic: ai?.topic, // for analytics; the server never sends it to players
    timeLimit: rest.timeLimit ?? settings.defaultTime,
    points: rest.type === "poll" ? 0 : rest.points ?? settings.defaultPoints,
    // prompts belong to ordering questions only
    prompts: rest.type === "order" ? rest.prompts : undefined,
  };
  if (TYPED.includes(rest.type)) return { ...base, options: [], correct: options.map((o) => o.text).filter((t) => t.trim()) };
  const withIds = options.map((o) => ({ ...o, id: Array.from({ length: 8 }, () => "abcdefghijklmnopqrstuvwxyz0123456789"[rand(36)]).join("") }));
  let shown = withIds;
  const label = (o: { text: string; imageUrl?: string }) => `${o.text}|${o.imageUrl ?? ""}`;
  if (rest.type === "order") {
    // never present the items already in the right order
    do shown = shuffle(withIds, rand);
    while (new Set(withIds.map(label)).size > 1 && shown.every((o, i) => label(o) === label(withIds[i])));
  } else if (rest.type !== "truefalse" && (rest.shuffle ?? settings.randomizeAnswers)) shown = shuffle(withIds, rand);
  return {
    ...base,
    options: shown.map(({ id, text, imageUrl }) => (imageUrl ? { id, text, imageUrl } : { id, text })),
    correct: rest.type === "order" ? withIds.map((o) => o.id) : rest.type === "poll" ? [] : withIds.filter((o) => o.correct).map((o) => o.id),
  };
}
type Settings = Snapshot["settings"];

export function buildSnapshot(quiz: Quiz, rand: Rand = plain): Snapshot {
  const settings = { ...DEFAULT_SETTINGS, ...quiz.settings };
  const questions = settings.randomizeQuestions ? shuffle(quiz.questions, rand) : quiz.questions;
  return { title: quiz.title, theme: quiz.theme, settings, questions: questions.map((q) => snapQuestion(q, settings, rand)) };
}
