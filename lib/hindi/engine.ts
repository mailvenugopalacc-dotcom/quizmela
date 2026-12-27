// Rules every quest game shares: hints, stars, when the next level opens, and what is remembered per skill.
import { finish, type Progress } from "./progress";

export type Result = { misses: number; seconds: number };
export type Quest = { open: number; stars: number[] };
export type Skill = { right: number; total: number; misses: number; hints: number; seconds: number };

/** 1 says the clue again slowly, 2 lights the area, 3 makes the answer bounce. */
export const hintFor = (misses: number) => Math.min(misses, 3);
export const starsFor = (misses: number) => (misses === 0 ? 3 : misses <= 2 ? 2 : 1);
export const firstTry = (results: Result[]) => results.filter((r) => !r.misses).length;
export const passed = (results: Result[]) => results.length > 0 && firstTry(results) >= results.length * 0.8;

export function record(p: Progress, id: string, level: number, levels: number, skill: string, results: Result[]): Progress {
  const misses = results.reduce((n, r) => n + r.misses, 0);
  const old = p.quests[id] ?? { open: 0, stars: [] };
  const stars = [...old.stars];
  stars[level] = Math.max(starsFor(misses), stars[level] ?? 0);
  const s = p.skills[skill] ?? { right: 0, total: 0, misses: 0, hints: 0, seconds: 0 };
  const next: Progress = {
    ...p,
    quests: { ...p.quests, [id]: { open: Math.max(old.open, passed(results) ? Math.min(level + 1, levels - 1) : level), stars } },
    skills: !skill ? p.skills : { ...p.skills, [skill]: {
      right: s.right + firstTry(results), total: s.total + results.length, misses: s.misses + misses,
      hints: s.hints + results.reduce((n, r) => n + hintFor(r.misses), 0), seconds: s.seconds + results.reduce((n, r) => n + r.seconds, 0),
    } },
  };
  return finish(next, `quest:${id}`, misses).progress;
}
