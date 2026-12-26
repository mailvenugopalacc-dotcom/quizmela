/** Turns finished games into analytics rows. Reads only what the game recorded; never runs during play. */
import pg from "pg";
import { log } from "../log";

// A small pool of its own, so a heavy report can't take the connections live games need.
const g = globalThis as unknown as { __reads?: pg.Pool };
export const reads = (g.__reads ??= new pg.Pool({
  connectionString: process.env.DATABASE_URL ?? "postgres://quiz:quiz@localhost:5432/quizmela",
  max: 3, statement_timeout: 20_000,
}));
if (!reads.listenerCount("error")) reads.on("error", (e) => log("db_connection_lost", { pool: "reports", message: e.message }, "error"));
export async function rq<T = any>(sql: string, params: unknown[] = []): Promise<T[]> {
  return (await reads.query(sql, params)).rows as T[];
}

/**
 * A question counts for a player if it was opened and they were in the game when it opened (or answered it).
 * Players removed by the host, players already eliminated and skipped questions don't count.
 * Ordering answers are stored as the sequence of texts; others as the texts picked or typed.
 */
const BUILD = `
with s as (
  select id, host_id, quiz_id, snapshot, coalesce(ended_at, last_activity) ended_at from game_sessions where id = $1),
asked as (
  select s.id sid, (e.payload->>'index')::int i, min(e.at) opened
  from s join game_events e on e.session_id = s.id and e.type = 'QUESTION_STARTED' group by 1, 2),
qs as (
  select a.sid, a.i, a.opened, s.host_id, s.quiz_id, s.ended_at, s.snapshot->'questions'->a.i q,
    coalesce(s.snapshot->>'category', (select z.category from quizzes z where z.id = s.quiz_id), '') category
  from asked a join s on s.id = a.sid)
insert into analytics_responses(session_id,participant_id,q_index,host_id,quiz_id,ended_at,category,qkey,topic,subtopic,difficulty,type,time_limit,answered,correct,response_ms,points,picked)
select qs.sid, p.id, qs.i, qs.host_id, qs.quiz_id, qs.ended_at, qs.category,
  md5((qs.q->>'type') || '|' || lower(trim(qs.q->>'text')) || '|' || coalesce(qs.q->>'imageUrl', '')),
  coalesce(nullif(trim(split_part(t.label, '>', 1)), ''), 'No topic'), trim(split_part(t.label, '>', 2)),
  coalesce(qs.q->>'difficulty', 'medium'), qs.q->>'type', (qs.q->>'timeLimit')::int,
  a.participant_id is not null,
  case when qs.q->>'type' = 'poll' then null else coalesce(a.is_correct, false) end,
  a.response_ms, coalesce(a.points, 0),
  case when a.participant_id is null then '{}'::text[]
       when qs.q->>'type' in ('type','slider','pin') then array[lower(trim(a.response->>'text'))]
       else array(select coalesce(nullif(o->>'text', ''), 'Picture ' || n)
              from jsonb_array_elements_text(a.response->'optionIds') with ordinality r(id, pos)
              join jsonb_array_elements(qs.q->'options') with ordinality x(o, n) on x.o->>'id' = r.id order by r.pos) end
from qs
join participants p on p.session_id = qs.sid and not p.kicked
left join participant_answers a on a.participant_id = p.id and a.q_index = qs.i
left join lateral (select coalesce(nullif(trim(qs.q->>'category'), ''), nullif(trim(qs.q->>'topic'), ''), nullif(trim(qs.category), ''), '') label) t on true
where not coalesce((qs.q->>'skipped')::boolean, false)
  and (a.participant_id is not null or (p.joined_at <= qs.opened and (p.out_at is null or qs.i <= p.out_at)))
on conflict do nothing`;

/** Builds rows for this host's finished games that don't have them yet. Cheap when there's nothing to do. */
export async function ensureFacts(hostId: string) {
  for (;;) {
    const due = await rq<{ id: string }>(`select id from game_sessions where host_id=$1 and phase='finished' and analyzed_at is null limit 200`, [hostId]);
    for (const { id } of due) {
      await reads.query(BUILD, [id]);
      await reads.query(`update game_sessions set analyzed_at=now() where id=$1`, [id]);
    }
    if (due.length < 200) return;
  }
}

/**
 * Optional retention (RETENTION_DAYS): after that long, player names in finished games are replaced with numbers.
 * Scores and answers stay, so totals don't change.
 */
export async function anonymiseOld(days: number) {
  const { rows } = await reads.query(
    `update participants p set nickname = 'Player ' || v.n || ' (' || left(p.session_id::text, 4) || ')' from (
       select p2.id, row_number() over (partition by p2.session_id order by p2.joined_at, p2.id) n
       from participants p2 join game_sessions s on s.id=p2.session_id
       where s.phase in ('finished','cancelled') and s.ended_at < now() - make_interval(days => $1)) v
     where p.id = v.id and p.nickname !~ '^Player [0-9]+ \\([0-9a-f]{4}\\)$' and p.user_id is null returning p.session_id`, [days]);
  const sessions = [...new Set(rows.map((r) => r.session_id))];
  if (sessions.length) await reads.query(`delete from game_events where session_id = any($1::uuid[]) and type in ('PLAYER_JOINED','PLAYER_LEFT','PLAYER_RECONNECTED','PLAYER_DISCONNECTED')`, [sessions]);
  return rows.length;
}
