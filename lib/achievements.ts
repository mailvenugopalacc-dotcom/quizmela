/** Levels and the achievement catalogue. Shared by the server and the profile screens. */
export type Rarity = "common" | "rare" | "epic" | "legendary";
export const CATEGORIES = ["Participation", "Accuracy", "Speed", "Consistency", "Competition", "Teamwork"] as const;

/** What an unlock condition can look at: the game just finished and the account's totals including it. */
export type Facts = {
  game?: { players: number; correct: number; graded: number; bestStreak: number; fastCorrect: number; won: boolean; midPlace: number | null; teamWon: boolean };
  totals: { games: number; correct: number; wins: number; titles: number };
};
export type Achievement = { code: string; name: string; description: string; icon: string; category: (typeof CATEGORIES)[number]; rarity: Rarity; xp: number; unlocked: (f: Facts) => boolean };

/** A "fast" answer arrives within this time. */
export const FAST_MS = 3000;

export const ACHIEVEMENTS: Achievement[] = [
  { code: "first_game", name: "Warmed Up", description: "Finish your first game", icon: "🎈", category: "Participation", rarity: "common", xp: 50, unlocked: (f) => f.totals.games >= 1 },
  { code: "ten_games", name: "Ten Games Played", description: "Finish 10 games", icon: "🎟️", category: "Participation", rarity: "common", xp: 100, unlocked: (f) => f.totals.games >= 10 },
  { code: "perfect_score", name: "Perfect Score", description: "Get every question right in a game of 5 or more", icon: "💯", category: "Accuracy", rarity: "rare", xp: 150, unlocked: (f) => !!f.game && f.game.graded >= 5 && f.game.correct === f.game.graded },
  { code: "hundred_correct", name: "Hundred Correct Answers", description: "Answer 100 questions correctly", icon: "🎯", category: "Accuracy", rarity: "rare", xp: 200, unlocked: (f) => f.totals.correct >= 100 },
  { code: "speed_demon", name: "Speed Demon", description: "Give 5 right answers within 3 seconds in one game", icon: "⚡", category: "Speed", rarity: "rare", xp: 150, unlocked: (f) => !!f.game && f.game.fastCorrect >= 5 },
  { code: "unbroken_streak", name: "Unbroken Streak", description: "Get 10 right in a row", icon: "🔥", category: "Consistency", rarity: "epic", xp: 200, unlocked: (f) => !!f.game && f.game.bestStreak >= 10 },
  { code: "first_victory", name: "First Victory", description: "Win a game against at least one other player", icon: "🥇", category: "Competition", rarity: "common", xp: 100, unlocked: (f) => f.totals.wins >= 1 },
  { code: "comeback_champion", name: "Comeback Champion", description: "Win after being in the bottom half at the midpoint", icon: "🚀", category: "Competition", rarity: "epic", xp: 200, unlocked: (f) => !!f.game?.won && f.game.players >= 3 && f.game.midPlace !== null && f.game.midPlace > Math.ceil(f.game.players / 2) },
  { code: "quiz_master", name: "Quiz Master", description: "Win 10 games", icon: "🎓", category: "Competition", rarity: "legendary", xp: 500, unlocked: (f) => f.totals.wins >= 10 },
  { code: "tournament_winner", name: "Tournament Winner", description: "Win a tournament", icon: "🏆", category: "Competition", rarity: "legendary", xp: 500, unlocked: (f) => f.totals.titles >= 1 },
  { code: "team_player", name: "Team Player", description: "Be part of a winning team", icon: "🤝", category: "Teamwork", rarity: "common", xp: 100, unlocked: (f) => !!f.game?.teamWon },
];
export const achievement = (code: string) => ACHIEVEMENTS.find((a) => a.code === code);

/** Level 1 starts at 0 XP; each level needs 250 more than the one before. */
export const xpForLevel = (level: number) => (250 * (level - 1) * level) / 2;
export const levelOf = (xp: number) => Math.floor((1 + Math.sqrt(1 + (8 * Math.max(0, xp)) / 250)) / 2);

export const XP = { game: 50, correct: 10, winner: 100, podium: 50, matchWin: 75, champion: 500 };
/** Most XP one account can earn from ordinary games in a day, so farming empty games doesn't pay. */
export const DAILY_XP_CAP = 5000;
