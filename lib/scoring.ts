import type { Answer, Settings, SnapQuestion } from "./types";

export const normalize = (s: string) => s.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase();

/** Returns a cleaned answer, or null if it doesn't fit the question. */
export function cleanAnswer(q: SnapQuestion, a: unknown): Answer | null {
  const x = (a ?? {}) as Answer;
  if (q.type === "type") {
    const text = typeof x.text === "string" ? x.text.slice(0, 100).trim() : "";
    return text ? { text } : null;
  }
  const ids = Array.isArray(x.optionIds) ? x.optionIds : [];
  const valid = new Set(q.options.map((o) => o.id));
  if (!ids.length || new Set(ids).size !== ids.length || !ids.every((i) => valid.has(i))) return null;
  if (q.type === "order" && ids.length !== q.options.length) return null;
  if (["multiple", "truefalse", "poll"].includes(q.type) && ids.length !== 1) return null;
  return { optionIds: ids };
}

/** null = not graded (poll). Multiple-select and ordering are all-or-nothing. */
export function isCorrect(q: SnapQuestion, a: Answer): boolean | null {
  if (q.type === "poll") return null;
  if (q.type === "type") return q.correct.some((c) => normalize(c) === normalize(a.text ?? ""));
  const ids = a.optionIds ?? [];
  if (q.type === "order") return ids.length === q.correct.length && ids.every((id, i) => id === q.correct[i]);
  return ids.length === q.correct.length && ids.every((id) => q.correct.includes(id));
}

export const STREAK_STEP = 100;
export const STREAK_CAP = 500;

/** `streak` counts consecutive correct answers including this one. */
export function score(opts: { points: number; timeLimit: number; responseMs: number; correct: boolean; streak: number; settings: Settings }) {
  const { points, timeLimit, responseMs, correct, streak, settings } = opts;
  if (!correct || points === 0) return 0;
  const used = Math.min(1, Math.max(0, responseMs / (timeLimit * 1000)));
  const base = settings.speedBonus ? Math.round(points * (1 - used / 2)) : points;
  const bonus = settings.streakBonus ? Math.min(STREAK_CAP, Math.max(0, streak - 1) * STREAK_STEP) : 0;
  return base + bonus;
}

/** Equal scores share a rank (1, 1, 3). */
export function rank<T extends { score: number; nickname: string }>(players: T[]): (T & { rank: number })[] {
  const sorted = [...players].sort((a, b) => b.score - a.score || a.nickname.localeCompare(b.nickname));
  let r = 0;
  return sorted.map((p, i) => {
    if (i === 0 || p.score !== sorted[i - 1].score) r = i + 1;
    return { ...p, rank: r };
  });
}
