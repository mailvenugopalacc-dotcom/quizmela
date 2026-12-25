import { z } from "zod";
import { credit, isCorrect, score, STREAK_CAP, STREAK_STEP } from "./scoring";
import type { Answer, Difficulty, Settings, SnapQuestion } from "./types";

export const MODES = {
  classic: ["Classic", "Right answers score; faster ones score more"],
  accuracy: ["Accuracy", "Only being right counts, not speed"],
  streak: ["Streak", "Each right answer in a row is worth more"],
  survival: ["Survival", "A wrong or missing answer costs a life"],
  stakes: ["High stakes", "Bet points on your answer before you send it"],
} as const;
export type Mode = keyof typeof MODES;

export const SPECIALS = {
  double: ["Double points", "Worth twice as much"],
  lightning: ["Lightning round", "Half the time to answer"],
  sudden: ["Sudden death", "Only the fastest right answer scores, three times over"],
  mystery: ["Mystery question", "A hidden multiplier, shown after answering"],
  bonus: ["Bonus challenge", "+500 for a right answer"],
  comeback: ["Comeback round", "Players in the bottom half score 1.5×"],
  standing: ["Last player standing", "From here on, one miss and you're out"],
} as const;
export type Special = keyof typeof SPECIALS;
export const BONUS_POINTS = 500;
/** High stakes: everyone may bet at least this much, however low their score. */
export const WAGER_FLOOR = 200;

export const TEAM_COLORS = ["#c4165c", "#1d5fd1", "#08744c", "#a35200", "#6d3fc0", "#0e7490", "#b91c1c", "#334155"];
export const TEAM_NAMES = ["Tigers", "Peacocks", "Elephants", "Parrots", "Foxes", "Pandas", "Rockets", "Lotus"];

const int = (min: number, max: number) => z.number().int().min(min).max(max);
const teamSchema = z.object({
  list: z.array(z.object({ name: z.string().trim().min(1, "Name every team").max(30), color: z.string().regex(/^#[0-9a-f]{6}$/i), avatar: int(0, 17) })).min(2, "Use at least 2 teams").max(8),
  assign: z.enum(["auto", "manual"]).default("auto"),
  maxSize: int(2, 20).default(20),
  /** average keeps uneven teams fair */
  scoring: z.enum(["average", "sum"]).default("average"),
  /** added to the team when every member gets a question right */
  bonus: int(0, 1000).default(100),
  allowSwitch: z.boolean().default(false),
});
export const rulesSchema = z.object({
  mode: z.enum(Object.keys(MODES) as [Mode]).default("classic"),
  difficulty: z.boolean().default(false),
  multipliers: z.object({ easy: z.number().min(0.5).max(3), medium: z.number().min(0.5).max(3), hard: z.number().min(0.5).max(3) }).default({ easy: 1, medium: 1.25, hard: 1.5 }),
  streakStep: int(0, 500).default(STREAK_STEP),
  streakCap: int(0, 2000).default(STREAK_CAP),
  roundSize: int(2, 20).default(5),
  roundBonus: int(0, 2000).default(0),
  lives: int(1, 5).default(3),
  wagerMax: int(100, 2000).default(500),
  specials: z.array(z.enum(Object.keys(SPECIALS) as [Special])).max(7).default([]),
  teams: teamSchema.nullable().default(null),
}).refine((r) => !r.teams || new Set(r.teams.list.map((t) => t.name.toLocaleLowerCase())).size === r.teams.list.length, "Team names must differ");
export type Rules = z.infer<typeof rulesSchema>;
export const DEFAULT_RULES: Rules = rulesSchema.parse({});

/** Gives each chosen special round its own question. Done once, on the server, when the game is created. */
export function assignSpecials(questions: SnapQuestion[], specials: Special[], rand: (n: number) => number): SnapQuestion[] {
  const out: SnapQuestion[] = questions.map((x) => ({ ...x }));
  const n = out.length;
  // "last player standing" covers the closing third of the game
  const tail = specials.includes("standing") ? Math.max(1, Math.ceil(n / 3)) : 0;
  for (let i = n - tail; i < n; i++) out[i].special = "standing";
  const free = out.map((_, i) => i).filter((i) => i > 0 && i < n - tail && out[i].type !== "poll");
  const order: Special[] = ["comeback", "sudden", "double", "lightning", "mystery", "bonus"];
  for (const s of order.filter((s) => specials.includes(s))) {
    if (!free.length) break;
    // a comeback only makes sense late in the game
    const [i] = free.splice(s === "comeback" ? free.length - 1 : rand(free.length), 1);
    out[i].special = s;
    if (s === "mystery") out[i].mystery = 2 + rand(3);
    if (s === "lightning") out[i].timeLimit = Math.max(5, Math.round(out[i].timeLimit / 2));
  }
  return out;
}

/** True when a miss on this question costs a life. */
export const risky = (rules: Rules, x: SnapQuestion) => x.type !== "poll" && (rules.mode === "survival" || x.special === "standing");

export type Entrant = { id: string; score: number; streak: number; lives: number | null; outAt: number | null };
export type Given = { answer: Answer; ms: number; wager?: number };
export type Outcome = { correct: boolean | null; points: number; streak: number; lives: number | null; outAt: number | null };

const multiplier = (rules: Rules, x: SnapQuestion) =>
  (rules.difficulty ? rules.multipliers[x.difficulty as Difficulty] ?? 1 : 1) * (x.special === "double" ? 2 : x.special === "mystery" ? x.mystery ?? 2 : 1);

/** Points for one graded answer, before any wager. `share` is the part earned by partial credit. */
export function earn(rules: Rules, settings: Pick<Settings, "speedBonus" | "streakBonus">, x: SnapQuestion, ms: number, streak: number, share: number, behind: boolean) {
  const full = share === 1;
  const points = Math.round(x.points * share * multiplier(rules, x));
  if (!points) return 0;
  let out: number;
  if (rules.mode === "accuracy") out = points;
  else if (rules.mode === "streak") out = Math.round(points * (full ? Math.min(2.5, 0.75 + 0.25 * streak) : 0.75));
  else {
    out = score({ points, timeLimit: x.timeLimit, responseMs: ms, correct: true, streak: 1, settings });
    if (full && settings.streakBonus) out += Math.min(rules.streakCap, Math.max(0, streak - 1) * rules.streakStep);
  }
  if (x.special === "comeback" && behind) out = Math.round(out * 1.5);
  if (x.special === "bonus" && full) out += BONUS_POINTS;
  return out;
}

/** Scores one question for everyone. Pure: the engine saves what this returns. */
export function scoreQuestion(rules: Rules, settings: Pick<Settings, "speedBonus" | "streakBonus">, x: SnapQuestion, index: number,
  players: Entrant[], answers: Map<string, Given>, behind: Set<string> = new Set()): Map<string, Outcome> {
  const out = new Map<string, Outcome>();
  let fastest: string | null = null;
  if (x.special === "sudden") {
    let best = Infinity;
    for (const [id, a] of answers) if (isCorrect(x, a.answer) && a.ms < best) [fastest, best] = [id, a.ms];
  }
  for (const p of players) {
    const o: Outcome = { correct: null, points: 0, streak: p.streak, lives: p.lives, outAt: p.outAt };
    out.set(p.id, o);
    if (p.outAt !== null) continue;
    const a = answers.get(p.id);
    o.correct = a ? isCorrect(x, a.answer) : x.type === "poll" ? null : false;
    if (o.correct !== null) o.streak = o.correct ? p.streak + 1 : 0; // polls don't break a streak
    const share = !a ? 0 : o.correct ? 1 : o.correct === false ? credit(x, a.answer) : 0;
    if (x.special === "sudden") o.points = p.id === fastest ? earn(rules, settings, x, a!.ms, o.streak, 1, false) * 3 : 0;
    else if (share) o.points = earn(rules, settings, x, a!.ms, share === 1 ? o.streak : 1, share, behind.has(p.id));
    if (rules.mode === "stakes" && a?.wager && o.correct !== null) o.points += o.correct ? a.wager : -Math.min(a.wager, p.score);
    if (o.correct === false && risky(rules, x)) {
      // a survival game counts down lives; "last player standing" knocks out at once
      o.lives = x.special === "standing" ? 0 : Math.max(0, (p.lives ?? rules.lives) - 1);
      if (o.lives === 0) o.outAt = index;
    }
  }
  return out;
}

export const wagerLimit = (rules: Rules, total: number) => Math.min(rules.wagerMax, Math.max(total, WAGER_FLOOR));

export type TeamRow = { id: string; name: string; color: string; avatar: number; captain: string | null; bonus: number; score: number; size: number; rank: number };
/** Team score is the members' average (or sum) plus team bonuses. */
export function teamTable(scoring: "average" | "sum", teams: { id: string; name: string; color: string; avatar: number; captain: string | null; bonus: number }[], players: { team: string | null; score: number }[]): TeamRow[] {
  const rows = teams.map((t) => {
    const mine = players.filter((p) => p.team === t.id);
    const total = mine.reduce((n, p) => n + p.score, 0);
    return { ...t, size: mine.length, score: (scoring === "sum" || !mine.length ? total : Math.round(total / mine.length)) + t.bonus };
  }).sort((a, b) => b.score - a.score || a.name.localeCompare(b.name));
  return rows.map((t) => ({ ...t, rank: 1 + rows.findIndex((o) => o.score === t.score) }));
}
