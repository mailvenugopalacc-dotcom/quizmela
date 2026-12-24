import { q, tx } from "./db";
import { log } from "./log";
import { assignSpecials, DEFAULT_RULES, type Rules } from "./rules";
import { newPin } from "./security";
import { buildSnapshot } from "./snapshot";
import { randomInt } from "node:crypto";
import type { Quiz, Snapshot } from "./types";

export type TeamSeed = { name: string; color: string; avatar: number; entryId?: string };

/** Freezes the quiz and its rules into a new session with its own PIN. */
export async function openSession(hostId: string, quiz: Quiz, opts: { rules?: Rules; allowLateJoin?: boolean; match?: Snapshot["match"]; teams?: TeamSeed[] } = {}) {
  const rand = (n: number) => randomInt(n);
  const rules = opts.rules ?? DEFAULT_RULES;
  const base = buildSnapshot(quiz, rand);
  const snap: Snapshot = { ...base, rules, category: quiz.category, match: opts.match, questions: assignSpecials(base.questions, rules.specials, rand) };
  const teams: TeamSeed[] = opts.teams ?? rules.teams?.list ?? [];
  for (let attempt = 0; attempt < 20; attempt++) {
    const id = await tx(async (c) => {
      const { rows: [g] } = await c.query(`insert into game_sessions(pin,host_id,quiz_id,snapshot,allow_late_join,match_id) values($1,$2,$3,$4,$5,$6)
        on conflict (pin) where phase not in ('finished','cancelled') do nothing returning id`,
        [newPin(), hostId, quiz.id, JSON.stringify(snap), opts.allowLateJoin ?? quiz.settings.lateJoin, opts.match?.id ?? null]);
      for (const [i, t] of (g ? teams : []).entries())
        await c.query(`insert into game_teams(session_id,position,name,color,avatar,entry_id) values($1,$2,$3,$4,$5,$6)`, [g.id, i, t.name, t.color, t.avatar, t.entryId ?? null]);
      return g?.id as string | undefined;
    });
    if (id) {
      log("game_created", { sessionId: id, quizId: quiz.id, hostId, mode: rules.mode });
      return id;
    }
  }
  return null;
}

export const presets = {
  list: (ownerId: string) => q(`select id,name,rules from scoring_presets where owner_id=$1 order by name`, [ownerId]),
  save: (ownerId: string, name: string, rules: Rules) =>
    q(`insert into scoring_presets(owner_id,name,rules) values($1,$2,$3) on conflict(owner_id,name) do update set rules=excluded.rules returning id`, [ownerId, name, JSON.stringify(rules)]),
  remove: (ownerId: string, id: string) => q(`delete from scoring_presets where id=$1 and owner_id=$2`, [id, ownerId]),
};
