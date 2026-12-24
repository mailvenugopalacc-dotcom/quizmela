export const QUESTION_TYPES = ["multiple", "truefalse", "multiselect", "poll", "type", "order"] as const;
export type QuestionType = (typeof QUESTION_TYPES)[number];
export const TYPE_LABEL: Record<QuestionType, string> = {
  multiple: "Multiple choice", truefalse: "True / False", multiselect: "Multiple select",
  poll: "Poll", type: "Type the answer", order: "Puzzle / ordering",
};

export type Option = { id?: string; text: string; correct: boolean };
export type Question = {
  id?: string; type: QuestionType; text: string; imageUrl: string; videoUrl: string;
  timeLimit: number; points: number; explanation: string; difficulty: "easy" | "medium" | "hard";
  options: Option[];
};
export type Settings = { speedBonus: boolean; streakBonus: boolean };
export type Quiz = {
  id?: string; title: string; description: string; category: string; tags: string[];
  status: "draft" | "published"; theme: "dark" | "light"; settings: Settings; questions: Question[];
};

/** Frozen copy used by a live game. Option ids are fresh so they never hint at the answer. */
export type SnapQuestion = Omit<Question, "options" | "id"> & {
  options: { id: string; text: string }[];
  correct: string[]; // option ids (in order for "order"), or accepted texts for "type"
};
export type Snapshot = { title: string; theme: "dark" | "light"; settings: Settings; questions: SnapQuestion[] };

export type Phase = "lobby" | "intro" | "question" | "reveal" | "leaderboard" | "finished";
export type Answer = { optionIds?: string[]; text?: string };
/** delta = points from the last question; move = places climbed (negative = dropped). */
export type Rank = { id: string; nickname: string; score: number; rank: number; avatar: number; delta: number; move: number };

export type PublicQuestion = Omit<SnapQuestion, "correct" | "explanation">;
export type Reveal = { correct: string[]; explanation: string };
type Base = {
  phase: Phase; title: string; theme: "dark" | "light"; index: number; total: number;
  endsAt: number | null; pausedMs: number | null; serverNow: number;
  question: PublicQuestion | null; reveal: Reveal | null; leaderboard: Rank[];
};
export type HostState = Base & {
  role: "host"; gameId: string; pin: string; allowLateJoin: boolean; answered: number;
  quizId: string | null; distribution: Record<string, number> | null;
  players: { id: string; nickname: string; avatar: number; connected: boolean }[];
};
export type PlayerState = Base & {
  role: "player"; id: string; avatar: number; pin: string; others: number[]; nickname: string; score: number; rank: number; streak: number; players: number;
  answered: boolean; result: { correct: boolean | null; points: number } | null; badges: string[];
};
