/** Looks a player can unlock. They change how you appear, never how you score. */
import { achievement } from "./achievements";

type Need = { level: number } | { achievement: string } | null;
export type Look = { id: string; name: string; need: Need };

export const BASE_AVATARS = 12; // guests choose from these
/** Unlockable avatars, by index into AVATARS. */
export const AVATAR_NEEDS: Record<number, Need> = { 12: { level: 3 }, 13: { level: 5 }, 14: { level: 10 }, 15: { achievement: "first_victory" }, 16: { achievement: "perfect_score" }, 17: { achievement: "tournament_winner" } };
export const FRAMES: (Look & { ring: string })[] = [
  { id: "none", name: "No frame", need: null, ring: "transparent" },
  { id: "bronze", name: "Bronze", need: { level: 2 }, ring: "#b9733a" },
  { id: "silver", name: "Silver", need: { level: 5 }, ring: "#aab4c4" },
  { id: "gold", name: "Gold", need: { level: 10 }, ring: "#ffb000" },
  { id: "champion", name: "Champion", need: { achievement: "tournament_winner" }, ring: "#c4165c" },
];
export const THEMES: (Look & { background: string })[] = [
  { id: "night", name: "Night fair", need: null, background: "linear-gradient(160deg,#17102e,#3b2470)" },
  { id: "sunrise", name: "Sunrise", need: { level: 3 }, background: "linear-gradient(160deg,#7a1f3d,#a34a00)" },
  { id: "forest", name: "Forest", need: { level: 6 }, background: "linear-gradient(160deg,#06372a,#0b6b52)" },
  { id: "royal", name: "Royal", need: { achievement: "tournament_winner" }, background: "linear-gradient(160deg,#2a0f5e,#8a1050)" },
];
export const owns = (need: Need, level: number, earned: string[]) => !need || ("level" in need ? level >= need.level : earned.includes(need.achievement));
export const how = (need: Need) => (!need ? "" : "level" in need ? `Reach level ${need.level}` : `Earn “${achievement(need.achievement)!.name}”`);
