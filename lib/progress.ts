/** Turns finished games into history, XP and achievements. Only the server calls this, and calling it twice pays once. */
import type pg from "pg";
import { achievement, ACHIEVEMENTS, DAILY_XP_CAP, FAST_MS, levelOf, XP, type Facts } from "./achievements";
import { AVATAR_NEEDS, BASE_AVATARS, FRAMES, owns, THEMES } from "./cosmetics";
import { q, tx } from "./db";
import { newToken } from "./security";
import { rank } from "./scoring";
import { DEFAULT_RULES, teamTable } from "./rules";
import type { Reward, Snapshot } from "./types";

/** A short code people can read aloud. */
export const shareCode = () => Array.from(newToken().replace(/[^a-z0-9]/gi, "").toUpperCase().replace(/[O0I1L]/g, "")).slice(0, 6).join("").padEnd(6, "X");

export async function ensureProfile(userId: string, c: Pick<pg.PoolClient, "query"> | null = null) {
  const sql = `insert into player_profiles(user_id,nickname,friend_code) select id, left(name,20), $2 from users where id=$1 on conflict(user_id) do nothing`;
  await (c ? c.query(sql, [userId, shareCode()]) : q(sql, [userId, shareCode()]));
}

/** Adds XP once per key. Returns what was actually added. */
export async function grant(c: pg.PoolClient, userId: string, key: string, amount: number, reason: string) {
  const { rows } = await c.query(`insert into xp_ledger(user_id,amount,reason,key) values($1,$2,$3,$4) on conflict(user_id,key) do nothing returning amount`, [userId, amount, reason, key]);
  if (!rows.length) return 0;
  await c.query(`update player_profiles set xp=xp+$2 where user_id=$1`, [userId, amount]);
  return amount;
}

export async function totals(c: pg.PoolClient, userId: string): Promise<Facts["totals"]> {
  const { rows: [t] } = await c.query(`select count(*)::int games, coalesce(sum(correct),0)::int correct, count(*) filter (where won)::int wins,
    (select count(*)::int from tournaments z join tournament_members m on m.participant_id=z.champion_id where z.status='published' and m.user_id=$1) titles
    from player_games where user_id=$1`, [userId]);
  return t;
}

/** Unlocks whatever the facts now allow, and pays each achievement's XP once. */
export async function unlock(c: pg.PoolClient, userId: string, facts: Facts, sessionId: string | null) {
  const out: Reward["unlocked"] = [];
  let xp = 0;
  for (const a of ACHIEVEMENTS.filter((a) => a.unlocked(facts))) {
    const { rowCount } = await c.query(`insert into user_achievements(user_id,code,session_id) values($1,$2,$3) on conflict do nothing`, [userId, a.code, sessionId]);
    if (!rowCount) continue;
    xp += await grant(c, userId, `achievement:${a.code}`, a.xp, a.name);
    const { code, name, description, icon, rarity } = a;
    out.push({ code, name, description, icon, rarity, xp: a.xp });
  }
  return { unlocked: out, xp };
}

export async function reward(c: pg.PoolClient, userId: string, gained: number, unlocked: Reward["unlocked"]): Promise<Reward> {
  const { rows: [p] } = await c.query(`select xp from player_profiles where user_id=$1`, [userId]);
  return { xp: gained, total: p.xp, level: levelOf(p.xp), levelUp: levelOf(p.xp) > levelOf(p.xp - gained), unlocked };
}

/** Records a finished game for every signed-in player. Returns their rewards by user id. */
export async function settleGame(sessionId: string): Promise<Map<string, Reward>> {
  return tx(async (c) => {
    const out = new Map<string, Reward>();
    const { rows: [s] } = await c.query(`select host_id, snapshot, q_index, phase, settled_at, match_id from game_sessions where id=$1 for update`, [sessionId]);
    if (!s || s.phase !== "finished" || s.settled_at) return out;
    const snap = s.snapshot as Snapshot;
    const { rows } = await c.query(`select p.id, p.user_id, p.nickname, p.score, p.best_streak, p.out_at, p.team_id,
        count(a.*)::int answered, count(*) filter (where a.is_correct)::int correct, coalesce(sum(a.response_ms) filter (where a.is_correct),0)::int time,
        count(*) filter (where a.is_correct and a.response_ms <= $2)::int fast, coalesce(avg(a.response_ms),0)::int avg_ms
      from participants p left join participant_answers a on a.participant_id=p.id
      where p.session_id=$1 and not p.kicked group by p.id`, [sessionId, FAST_MS]);
    const ranked = rank(rows.map((r) => ({ ...r, hits: r.correct, outAt: r.out_at })));
    const graded = snap.questions.slice(0, s.q_index + 1).filter((x) => x.type !== "poll" && !x.skipped).length;
    const { rows: teams } = await c.query(`select id,name,color,avatar,captain_id captain,bonus from game_teams where session_id=$1`, [sessionId]);
    const table = teamTable((snap.rules ?? DEFAULT_RULES).teams?.scoring ?? "average", teams, rows.map((r) => ({ team: r.team_id, score: r.score })));
    const winners = new Set(table.filter((t) => t.rank === 1 && t.score > 0 && table.length > 1).map((t) => t.id));
    const mid = Math.floor((s.q_index + 1) / 2) - 1;
    const { rows: midway } = await c.query(`select participant_id id, rank from scores where session_id=$1 and q_index=$2`, [sessionId, mid]);

    for (const p of ranked) {
      // no XP from your own game, or for only watching
      if (!p.user_id || p.user_id === s.host_id || !p.answered) continue;
      const contest = ranked.length >= 2 && p.score > 0;
      const teamWon = !!p.team_id && winners.has(p.team_id);
      const won = contest && (teams.length ? teamWon : p.rank === 1);
      await ensureProfile(p.user_id, c);
      // one lock per account, so two games ending at once can't slip past the daily cap
      await c.query(`select 1 from player_profiles where user_id=$1 for update`, [p.user_id]);
      const competition = s.match_id ? "tournament" : teams.length ? "team" : "solo";
      const { rowCount } = await c.query(`insert into player_games(user_id,session_id,title,category,competition,mode,score,place,players,correct,graded,best_streak,won,avg_ms)
        values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14) on conflict do nothing`,
        [p.user_id, sessionId, snap.title, snap.category ?? "", competition, snap.rules?.mode ?? "classic", p.score, p.rank, ranked.length, p.correct, graded, p.best_streak, won, p.avg_ms]);
      if (!rowCount) continue;
      const { rows: [today] } = await c.query(`select coalesce(sum(amount),0)::int n from xp_ledger where user_id=$1 and key like 'game:%' and at >= date_trunc('day', now())`, [p.user_id]);
      const earned = XP.game + p.correct * XP.correct + (contest ? (p.rank === 1 ? XP.winner : p.rank <= 3 ? XP.podium : 0) : 0);
      let gained = await grant(c, p.user_id, `game:${sessionId}`, Math.max(0, Math.min(earned, DAILY_XP_CAP - today.n)), snap.title);
      const got = await unlock(c, p.user_id, {
        game: { players: ranked.length, correct: p.correct, graded, bestStreak: p.best_streak, fastCorrect: p.fast, won, midPlace: midway.find((m) => m.id === p.id)?.rank ?? null, teamWon },
        totals: await totals(c, p.user_id),
      }, sessionId);
      gained += got.xp;
      out.set(p.user_id, await reward(c, p.user_id, gained, got.unlocked));
    }
    await c.query(`update game_sessions set settled_at=now() where id=$1`, [sessionId]);
    return out;
  });
}

/** Changes how a player appears. Only looks they have unlocked can be put on. */
export async function updateProfile(userId: string, v: { nickname?: string; public?: boolean; avatar?: number; frame?: string; theme?: string }) {
  await ensureProfile(userId);
  const [me] = await q(`select xp from player_profiles where user_id=$1`, [userId]);
  const earned = (await q<{ code: string }>(`select code from user_achievements where user_id=$1`, [userId])).map((r) => r.code);
  const level = levelOf(me.xp);
  const ok = (need: Parameters<typeof owns>[0]) => owns(need, level, earned);
  if (v.avatar !== undefined && !(v.avatar < BASE_AVATARS || ok(AVATAR_NEEDS[v.avatar] ?? { level: Infinity }))) return "That avatar is still locked";
  for (const [value, set, what] of [[v.frame, FRAMES, "frame"], [v.theme, THEMES, "theme"]] as const) {
    const look = value === undefined ? undefined : set.find((x) => x.id === value);
    if (value !== undefined && (!look || !ok(look.need))) return `That ${what} is still locked`;
  }
  await q(`update player_profiles set nickname=coalesce($2,nickname), public=coalesce($3,public), avatar=coalesce($4,avatar), frame=coalesce($5,frame), theme=coalesce($6,theme) where user_id=$1`,
    [userId, v.nickname ?? null, v.public ?? null, v.avatar ?? null, v.frame ?? null, v.theme ?? null]);
  return null;
}

export const friends = {
  async add(userId: string, code: string) {
    await ensureProfile(userId);
    const [other] = await q(`select user_id from player_profiles where friend_code=$1`, [code.toUpperCase()]);
    if (!other || other.user_id === userId) return "No player has that code";
    await q(`insert into friends(user_id,friend_id) values($1,$2),($2,$1) on conflict do nothing`, [userId, other.user_id]);
    return null;
  },
  async remove(userId: string, code: string) {
    await q(`delete from friends f using player_profiles p where p.friend_code=$2 and ((f.user_id=$1 and f.friend_id=p.user_id) or (f.friend_id=$1 and f.user_id=p.user_id))`, [userId, code.toUpperCase()]);
  },
};

export const organizations = {
  async create(userId: string, name: string) {
    await ensureProfile(userId);
    const [o] = await q(`insert into organizations(name,code,created_by) values($1,$2,$3) returning id`, [name, shareCode(), userId]);
    await q(`update player_profiles set org_id=$2 where user_id=$1`, [userId, o.id]);
  },
  async join(userId: string, code: string) {
    await ensureProfile(userId);
    const [o] = await q(`select id from organizations where code=$1`, [code.toUpperCase()]);
    if (!o) return "No school or organisation has that code";
    await q(`update player_profiles set org_id=$2 where user_id=$1`, [userId, o.id]);
    return null;
  },
  leave: (userId: string) => q(`update player_profiles set org_id=null where user_id=$1`, [userId]),
};

/** Everything on a player's own profile page. */
export async function profile(userId: string) {
  await ensureProfile(userId);
  const [me] = await q(`select p.nickname,p.avatar,p.frame,p.theme,p.public,p.friend_code "friendCode",p.xp,o.name organization,o.code "orgCode"
    from player_profiles p left join organizations o on o.id=p.org_id where p.user_id=$1`, [userId]);
  const [stats] = await q(`select count(*)::int games, count(*) filter (where won)::int wins, coalesce(sum(score),0)::bigint::int "lifetimePoints",
      coalesce(sum(correct),0)::int correct, coalesce(sum(graded),0)::int graded, coalesce(max(best_streak),0)::int "bestStreak",
      coalesce(max(score),0)::int "bestScore" from player_games where user_id=$1`, [userId]);
  const recent = await q(`select title,mode,competition,score,place,players,correct,graded,won,finished_at at from player_games where user_id=$1 order by finished_at desc limit 20`, [userId]);
  const earned = await q<{ code: string; at: Date }>(`select code,at from user_achievements where user_id=$1`, [userId]);
  const tournaments = await q(`select t.name,t.code,t.format,t.status,e.name entry, (t.champion_id=e.id) champion
    from tournament_members m join tournament_participants e on e.id=m.participant_id join tournaments t on t.id=m.tournament_id where m.user_id=$1 order by t.created_at desc limit 20`, [userId]);
  const friends = await q(`select p.nickname,p.avatar,p.xp,p.friend_code code from friends f join player_profiles p on p.user_id=f.friend_id where f.user_id=$1 order by p.nickname`, [userId]);
  return {
    ...me, level: levelOf(me.xp), earned: earned.map((e) => e.code), stats: { ...stats, winRate: stats.games ? Math.round((100 * stats.wins) / stats.games) : null, accuracy: stats.graded ? Math.round((100 * stats.correct) / stats.graded) : null },
    achievements: ACHIEVEMENTS.map(({ unlocked: _u, ...a }) => ({ ...a, at: earned.find((e) => e.code === a.code)?.at ?? null })).filter((a) => achievement(a.code)),
    recent, tournaments, friends,
  };
}
