export const QUESTION_TYPES = ["multiple", "truefalse", "multiselect", "type", "poll", "order", "image", "video", "slider", "pin"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];
export const TYPE_LABEL: Record<QuestionType, string> = {
  multiple: "Multiple choice", truefalse: "True / False", multiselect: "Multiple select", type: "Type the answer",
  poll: "Poll", order: "Puzzle / ordering", image: "Image choice", video: "Video question", slider: "Slider", pin: "Pin on image",
};
/** Types answered with a piece of text (words, a number, a point) instead of picking options. */
export const TYPED: QuestionType[] = ["type", "slider", "pin"];
/** Types where exactly one option is right. */
export const SINGLE: QuestionType[] = ["multiple", "truefalse", "image", "video"];

/** How a multiple-select question awards part of the points. */
export const PARTIAL_RULES = { none: "All or nothing", correct: "Share per right pick (a wrong pick scores 0)", minus: "Right picks minus wrong picks" } as const;

export type Option = { id?: string; text: string; correct: boolean; imageUrl?: string };
/** Per-type settings; absent means the default noted here. */
export type Extras = {
  partial?: keyof typeof PARTIAL_RULES; // none
  caseSensitive?: boolean; // false
  trimSpaces?: boolean; // true
  manualReview?: boolean; // false: host may accept typed answers at reveal
  anonymous?: boolean; // true (polls)
  videoStart?: number; videoEnd?: number; // seconds
  autoplay?: boolean; // true
  answerAfterVideo?: boolean; // false
  min?: number; max?: number; // slider range: 0 to 100
  margin?: number; // slider: how far off still counts (0)
  aspect?: number; // pin: picture height / width, so the target is a true circle (1)
};
export type Difficulty = "easy" | "medium" | "hard";
export type Question = Extras & {
  id?: string; type: QuestionType; text: string; imageUrl: string; videoUrl: string;
  /** null = use the quiz default */
  timeLimit: number | null; points: number | null; shuffle?: boolean | null;
  explanation: string; difficulty: Difficulty; category?: string;
  options: Option[];
  /** matching: the fixed left-hand side of an "order" question; answer i belongs to prompt i */
  prompts?: string[];
  /** where an AI-written question came from. Host only: never sent to players. */
  ai?: AiOrigin;
};
export type AiOrigin = { source: string; ref: string; quote: string; topic: string; bloom: string; check: "passed" | "review" | "unchecked" };
export type Settings = {
  speedBonus: boolean; streakBonus: boolean;
  defaultTime: number; defaultPoints: number;
  randomizeQuestions: boolean; randomizeAnswers: boolean;
  leaderboard: boolean; music: boolean; explanations: boolean; lateJoin: boolean; maxPlayers: number;
};
export const DEFAULT_SETTINGS: Settings = {
  speedBonus: true, streakBonus: true, defaultTime: 20, defaultPoints: 1000, randomizeQuestions: false, randomizeAnswers: false,
  leaderboard: true, music: false, explanations: true, lateJoin: false, maxPlayers: 200,
};
export type Quiz = {
  id?: string; title: string; description: string; category: string; tags: string[];
  status: "draft" | "published"; theme: "dark" | "light"; settings: Settings; questions: Question[];
  coverUrl: string; difficulty: Difficulty; visibility: "private" | "public"; updatedAt?: string;
};

export type SnapOption = { id: string; text: string; imageUrl?: string };
/** Frozen copy used by a live game. Option ids are fresh so they never hint at the answer. */
export type SnapQuestion = Omit<Question, "options" | "id" | "timeLimit" | "points"> & {
  timeLimit: number; points: number; options: SnapOption[];
  topic?: string;
  correct: string[]; // option ids (in order for "order"), or accepted texts for "type"
  skipped?: boolean; // the host dropped it during the game
  special?: import("./rules").Special;
  mystery?: number; // hidden multiplier: never sent before the reveal
};
export type Snapshot = {
  title: string; theme: "dark" | "light"; settings: Settings; questions: SnapQuestion[];
  rules?: import("./rules").Rules; category?: string;
  /** set for tournament matches */
  match?: { id: string; tournamentId: string; code: string; label: string; teams: boolean };
};

export type Phase = "lobby" | "intro" | "question" | "reveal" | "leaderboard" | "finished" | "cancelled";
export type Answer = { optionIds?: string[]; text?: string };
/** delta = points from the last question; move = places climbed (negative = dropped). */
export type Rank = { id: string; nickname: string; score: number; rank: number; avatar: number; delta: number; move: number; out?: boolean; team?: string | null; frame?: string };
export type Unlock = { code: string; name: string; description: string; icon: string; rarity: string; xp: number };
export type Reward = { xp: number; total: number; level: number; levelUp: boolean; unlocked: Unlock[] };

export type PublicQuestion = Omit<SnapQuestion, "correct" | "explanation">;
export type Reveal = { correct: string[]; explanation: string };
type Base = {
  phase: Phase; title: string; theme: "dark" | "light"; index: number; total: number;
  endsAt: number | null; pausedMs: number | null; serverNow: number;
  question: PublicQuestion | null; reveal: Reveal | null; leaderboard: Rank[];
  showRanks: boolean; music: boolean; hostOnline: boolean;
  mode: import("./rules").Mode; special: import("./rules").Special | null; multiplier: number | null;
  teams: import("./rules").TeamRow[]; match: { label: string; code: string } | null;
};
export const CLASSIC_BASE = { mode: "classic" as const, special: null, multiplier: null, teams: [], match: null };
export const PLAIN_PLAYER = { lives: null, out: false, wagerMax: null, team: null, captain: false, move: 0, frame: "none", account: false, reward: null, canSwitch: false };

export type HostState = Base & {
  role: "host"; status: string; gameId: string; pin: string; allowLateJoin: boolean; answered: number;
  quizId: string | null; distribution: Record<string, number> | null;
  /** Names per option, only for polls with identified voting. */
  voters: Record<string, string[]> | null;
  /** Typed answers marked wrong that the host may accept. */
  review: { text: string; count: number }[] | null;
  players: { id: string; nickname: string; avatar: number; connected: boolean; team: string | null; frame: string; out: boolean }[];
  alive: number; teamSwitch: boolean; teamSetup: { assign: "auto" | "manual"; maxSize: number } | null;
};
export type PlayerState = Base & {
  role: "player"; id: string; avatar: number; pin: string; others: number[]; nickname: string; score: number; rank: number; streak: number; players: number;
  answered: boolean; result: { correct: boolean | null; points: number } | null; badges: string[];
  lives: number | null; out: boolean; wagerMax: number | null; team: string | null; captain: boolean;
  /** places climbed since the last question */
  move: number; frame: string; account: boolean; reward: Reward | null; canSwitch: boolean;
};
