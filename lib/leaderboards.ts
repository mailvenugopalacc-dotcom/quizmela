/** Rankings from finished games. Strangers only ever see players who chose to be listed. */
import { z } from "zod";
import { q } from "./db";

export const PAGE = 25;
export const boardSchema = z.object({
  scope: z.enum(["global", "friends", "org", "teams"]).default("global"),
  period: z.enum(["day", "week", "month", "all"]).default("all"),
  category: z.string().max(60).default(""),
  competition: z.enum(["", "solo", "team", "tournament"]).default(""),
  page: z.coerce.number().int().min(1).max(400).default(1),
});
const SINCE = { day: "date_trunc('day', now())", week: "date_trunc('week', now())", month: "date_trunc('month', now())", all: "'-infinity'::timestamptz" };

export async function leaderboard(userId: string, input: unknown) {
  const v = boardSchema.parse(input);
  if (v.scope === "teams") {
    // team names belong to the games they were played in, so only the people in those games see them
    const rows = await q(`with mine as (
        select id, snapshot->>'category' category, match_id from game_sessions s where phase='finished' and ended_at >= ${SINCE[v.period]}
          and (host_id=$1 or exists(select 1 from participants p where p.session_id=s.id and p.user_id=$1))),
      scored as (
        select t.session_id, t.name, t.avatar, case when s.snapshot->'rules'->'teams'->>'scoring'='sum' then coalesce(sum(p.score),0) else coalesce(round(avg(p.score)),0) end + t.bonus score
        from game_teams t join mine m on m.id=t.session_id join game_sessions s on s.id=t.session_id join participants p on p.team_id=t.id and not p.kicked
        where ($2='' or m.category=$2) and ($3='' or $3 = case when m.match_id is null then 'team' else 'tournament' end)
        group by t.id, s.id),
      placed as (select *, rank() over (partition by session_id order by score desc) place from scored),
      grouped as (select lower(name) key, min(name) nickname, min(avatar) avatar, count(*)::int games, count(*) filter (where place=1 and score>0)::int wins, sum(score)::int points from placed group by 1)
      select nickname, avatar, games, wins, points, rank() over (order by points desc, wins desc)::int rank, count(*) over()::int total, false me
      from grouped order by rank, nickname limit ${PAGE} offset $4`, [userId, v.category, v.competition, (v.page - 1) * PAGE]);
    return { rows, total: rows[0]?.total ?? 0, page: v.page, pageSize: PAGE };
  }
  const who = {
    global: `(pr.public or pr.user_id=$1)`,
    friends: `(pr.user_id=$1 or pr.user_id in (select friend_id from friends where user_id=$1))`,
    org: `pr.org_id = (select org_id from player_profiles where user_id=$1)`,
  }[v.scope];
  const rows = await q(`with grouped as (
      select pr.user_id, pr.nickname, pr.avatar, pr.frame, count(*)::int games, count(*) filter (where g.won)::int wins, sum(g.score)::int points
      from player_games g join player_profiles pr on pr.user_id=g.user_id
      where ${who} and g.finished_at >= ${SINCE[v.period]} and ($2='' or g.category=$2) and ($3='' or g.competition=$3)
      group by pr.user_id),
    ranked as (select *, rank() over (order by points desc, wins desc)::int rank, count(*) over()::int total from grouped)
    select nickname, avatar, frame, games, wins, points, rank, total, user_id=$1 me from ranked order by rank, nickname limit ${PAGE} offset $4`,
    [userId, v.category, v.competition, (v.page - 1) * PAGE]);
  return { rows, total: rows[0]?.total ?? 0, page: v.page, pageSize: PAGE };
}

/** What the filters can offer this viewer. */
export async function filters(userId: string) {
  const categories = (await q<{ category: string }>(`select distinct category from player_games where category<>'' order by 1 limit 50`)).map((r) => r.category);
  const tournaments = await q(`select distinct t.name, t.code, t.created_at from tournaments t left join tournament_members m on m.tournament_id=t.id
    where t.organizer_id=$1 or m.user_id=$1 order by t.created_at desc limit 30`, [userId]);
  return { categories, tournaments };
}
