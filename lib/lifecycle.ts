/** The life of a game session and which host commands are allowed in each state. Enforced by the server. */
export type Status = "CREATED" | "WAITING_FOR_PLAYERS" | "READY" | "IN_PROGRESS" | "QUESTION_ACTIVE" | "QUESTION_COMPLETED" | "PAUSED" | "FINISHED" | "CANCELLED";

export function statusOf(g: { phase: string; pausedMs: number | null; players: number; hostSeen: boolean }): Status {
  if (g.phase === "cancelled") return "CANCELLED";
  if (g.phase === "finished") return "FINISHED";
  if (g.pausedMs !== null) return "PAUSED";
  if (g.phase === "lobby") return g.players ? "READY" : g.hostSeen ? "WAITING_FOR_PLAYERS" : "CREATED";
  if (g.phase === "question") return "QUESTION_ACTIVE";
  if (g.phase === "intro") return "IN_PROGRESS"; // between questions, counting down
  return "QUESTION_COMPLETED"; // reveal, leaderboard
}

const lobby: Status[] = ["CREATED", "WAITING_FOR_PLAYERS", "READY"];
const playing: Status[] = ["IN_PROGRESS", "QUESTION_ACTIVE", "QUESTION_COMPLETED", "PAUSED"];
export const ALLOWED: Record<string, Status[]> = {
  start: ["READY"],
  pause: ["IN_PROGRESS", "QUESTION_ACTIVE"],
  resume: ["PAUSED"],
  skip: ["IN_PROGRESS", "QUESTION_ACTIVE"], // end answering now and reveal
  skipQuestion: ["IN_PROGRESS", "QUESTION_ACTIVE", "PAUSED"], // drop the question, no points
  next: ["QUESTION_COMPLETED"],
  accept: ["QUESTION_COMPLETED"],
  end: playing,
  cancel: lobby,
  lateJoin: [...lobby, ...playing],
  kick: [...lobby, ...playing],
  team: [...lobby, ...playing], // during play only when the host has allowed switching
  captain: [...lobby, ...playing],
  teamSwitch: [...lobby, ...playing],
};
export const TERMINAL = ["finished", "cancelled"];
