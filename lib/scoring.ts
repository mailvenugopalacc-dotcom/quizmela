import { SINGLE, TYPED, type Answer, type Settings, type SnapQuestion } from "./types";

export const normalize = (s: string) => s.normalize("NFC").trim().replace(/\s+/g, " ").toLocaleLowerCase();

/** "x,y" or "x,y,radius", in percent of the picture. */
export const point = (s: string) => s.split(",").map(Number);
const inside = (v: number, min: number, max: number) => Number.isFinite(v) && v >= min && v <= max;

/** Returns a cleaned answer, or null if it doesn't fit the question. */
export function cleanAnswer(q: SnapQuestion, a: unknown): Answer | null {
  const x = (a ?? {}) as Answer;
  if (TYPED.includes(q.type)) {
    const text = typeof x.text === "string" ? x.text.slice(0, 100).trim() : "";
    if (!text) return null;
    if (q.type === "slider" && !inside(Number(text), q.min ?? 0, q.max ?? 100)) return null;
    if (q.type === "pin") {
      const p = point(text);
      if (p.length !== 2 || !p.every((v) => inside(v, 0, 100))) return null;
    }
    return { text };
  }
  const ids = Array.isArray(x.optionIds) ? x.optionIds : [];
  const valid = new Set(q.options.map((o) => o.id));
  if (!ids.length || new Set(ids).size !== ids.length || !ids.every((i) => valid.has(i))) return null;
  if (q.type === "order" && ids.length !== q.options.length) return null;
  if ((SINGLE.includes(q.type) || q.type === "poll") && ids.length !== 1) return null;
  return { optionIds: ids };
}

const typed = (q: SnapQuestion, s: string) => {
  let out = s.normalize("NFC");
  if (q.trimSpaces !== false) out = out.trim().replace(/\s+/g, " ");
  return q.caseSensitive ? out : out.toLocaleLowerCase();
};

/** Share of the points (0 to 1) for a multiple-select answer under the question's partial-credit rule. */
export function credit(q: SnapQuestion, a: Answer): number {
  if (isCorrect(q, a)) return 1;
  if (q.type !== "multiselect" || !q.partial || q.partial === "none") return 0;
  const ids = a.optionIds ?? [];
  const right = ids.filter((id) => q.correct.includes(id)).length;
  const wrong = ids.length - right;
  if (q.partial === "correct") return wrong ? 0 : right / q.correct.length;
  return Math.max(0, right - wrong) / q.correct.length;
}

/** null = not graded (poll). Ordering is all-or-nothing; multiple-select is "correct" only when exact. */
export function isCorrect(q: SnapQuestion, a: Answer): boolean | null {
  if (q.type === "poll") return null;
  if (q.type === "type") return q.correct.some((c) => typed(q, c) === typed(q, a.text ?? ""));
  if (q.type === "slider") return !!a.text && Math.abs(Number(a.text) - Number(q.correct[0])) <= (q.margin ?? 0) + 1e-9;
  if (q.type === "pin") {
    if (!a.text) return false;
    const [x, y] = point(a.text), [cx, cy, r] = point(q.correct[0]);
    return Math.hypot(x - cx, (y - cy) * (q.aspect ?? 1)) <= r;
  }
  const ids = a.optionIds ?? [];
  if (q.type === "order") return ids.length === q.correct.length && ids.every((id, i) => id === q.correct[i]);
  return ids.length === q.correct.length && ids.every((id) => q.correct.includes(id));
}

export const STREAK_STEP = 100;
export const STREAK_CAP = 500;

/** `streak` counts consecutive correct answers including this one. */
export function score(opts: { points: number; timeLimit: number; responseMs: number; correct: boolean; streak: number; settings: Pick<Settings, "speedBonus" | "streakBonus"> }) {
  const { points, timeLimit, responseMs, correct, streak, settings } = opts;
  if (!correct || points === 0) return 0;
  const used = Math.min(1, Math.max(0, responseMs / (timeLimit * 1000)));
  const base = settings.speedBonus ? Math.round(points * (1 - used / 2)) : points;
  const bonus = settings.streakBonus ? Math.min(STREAK_CAP, Math.max(0, streak - 1) * STREAK_STEP) : 0;
  return base + bonus;
}

/** Ties: more correct answers first, then less total time on them; still level means a shared rank (1, 1, 3). */
export function rank<T extends { score: number; nickname: string; hits?: number; time?: number; outAt?: number | null }>(players: T[]): (T & { rank: number })[] {
  // in elimination games, whoever lasted longer is ahead
  const lasted = (p: T) => p.outAt ?? 1e9;
  const ahead = (a: T, b: T) => lasted(b) - lasted(a) || b.score - a.score || (b.hits ?? 0) - (a.hits ?? 0) || (a.time ?? 0) - (b.time ?? 0);
  const sorted = [...players].sort((a, b) => ahead(a, b) || a.nickname.localeCompare(b.nickname));
  let r = 0;
  return sorted.map((p, i) => {
    if (i === 0 || ahead(sorted[i - 1], p)) r = i + 1;
    return { ...p, rank: r };
  });
}
