/** Classes: a teacher's own list of players and the quizzes set for them. */
import { q, tx } from "../db";
import { ensureFacts, rq } from "./facts";
import { pct, verdict } from "./insights";
import { overview, people, PERSON, scope, topics, type Filters } from "./query";

export class Refused extends Error {
  constructor(message: string, public status = 400) { super(message); }
}

async function own(ownerId: string, id: string) {
  const [g] = await q<{ id: string; name: string }>(`select id,name from class_groups where id=$1 and owner_id=$2`, [id, ownerId]);
  if (!g) throw new Refused("Class not found", 404);
  return g;
}

export const list = (ownerId: string) =>
  q(`select g.id, g.name, (select count(*)::int from class_members m where m.group_id=g.id) members,
      (select count(*)::int from class_assignments a where a.group_id=g.id) quizzes from class_groups g where owner_id=$1 order by name`, [ownerId]);

export async function create(ownerId: string, name: string) {
  const [g] = await q<{ id: string }>(`insert into class_groups(owner_id,name) values($1,$2) on conflict do nothing returning id`, [ownerId, name]);
  if (!g) throw new Refused("You already have a class with that name", 409);
  return g;
}
export async function rename(ownerId: string, id: string, name: string) {
  await own(ownerId, id);
  await q(`update class_groups set name=$2 where id=$1 and not exists(select 1 from class_groups where owner_id=$3 and name=$2 and id<>$1)`, [id, name, ownerId]);
}
export async function remove(ownerId: string, id: string) {
  await own(ownerId, id);
  await q(`delete from class_groups where id=$1`, [id]);
}

/** Members are picked from people who have played this host's games, or typed in by the nickname they will use. */
export async function addMembers(ownerId: string, id: string, members: { person?: string; name: string }[]) {
  await own(ownerId, id);
  await ensureFacts(ownerId);
  for (const m of members) {
    const name = m.name.normalize("NFC").trim().replace(/\s+/g, " ").slice(0, 40);
    if (!name) continue;
    let person = `n:${name.toLowerCase()}`;
    if (m.person?.startsWith("u:")) {
      // an account can only be added if it has actually played one of this host's games
      const [seen] = await q(`select 1 from participants p join game_sessions s on s.id=p.session_id where s.host_id=$1 and 'u:' || p.user_id = $2 limit 1`, [ownerId, m.person]);
      if (!seen) throw new Refused("That player hasn't been in your games");
      person = m.person;
    } else if (m.person?.startsWith("n:")) person = m.person.slice(0, 60);
    await q(`insert into class_members(group_id,person,name) values($1,$2,$3) on conflict(group_id,person) do update set name=excluded.name`, [id, person, name]);
  }
}
export async function removeMember(ownerId: string, id: string, person: string) {
  await own(ownerId, id);
  await q(`delete from class_members where group_id=$1 and person=$2`, [id, person]);
}
export async function assign(ownerId: string, id: string, quizId: string, due: string | null) {
  await own(ownerId, id);
  const [z] = await q(`select 1 from quizzes where id=$1 and owner_id=$2`, [quizId, ownerId]);
  if (!z) throw new Refused("Quiz not found", 404);
  await q(`insert into class_assignments(group_id,quiz_id,due) values($1,$2,$3) on conflict(group_id,quiz_id) do update set due=excluded.due`, [id, quizId, due]);
}
export async function unassign(ownerId: string, id: string, quizId: string) {
  await own(ownerId, id);
  await q(`delete from class_assignments where group_id=$1 and quiz_id=$2`, [id, quizId]);
}

export async function detail(ownerId: string, id: string, f: Filters) {
  const group = await own(ownerId, id);
  await ensureFacts(ownerId);
  const filters = { ...f, group: id };
  const members = await q<{ person: string; name: string }>(`select person,name from class_members where group_id=$1 order by name`, [id]);
  const stats = await people(ownerId, filters, 0, 500);
  const s = scope(ownerId, filters);
  // who of the class has played each assigned quiz (in the chosen period)
  const played = await rq<{ quiz: string; person: string }>(`select distinct r.quiz_id quiz, ${PERSON} person from ${s.from} and r.answered`, s.params);
  const assigned = await q<{ id: string; title: string; due: string | null }>(
    `select z.id, z.title, to_char(a.due,'YYYY-MM-DD') due from class_assignments a join quizzes z on z.id=a.quiz_id where a.group_id=$1 order by a.due nulls last, z.title`, [id]);
  const assignments = assigned.map((a) => {
    const done = new Set(played.filter((p) => p.quiz === a.id).map((p) => p.person));
    return { ...a, played: done.size, missing: members.filter((m) => !done.has(m.person)).map((m) => m.name) };
  });
  const active = new Set(played.map((p) => p.person)).size;
  return {
    ...group,
    members: members.map((m) => ({ ...m, stats: stats.rows.find((r) => r.person === m.person) ?? null })),
    participation: pct(active, members.length),
    assignmentParticipation: pct(assignments.reduce((n, a) => n + a.played, 0), assignments.length * members.length),
    assignments,
    overview: await overview(ownerId, filters),
    topics: await topics(ownerId, filters),
  };
}

/** Organisation totals for the person who created it. No names, and nothing until three members have played. */
export async function organisation(userId: string) {
  const [org] = await q<{ id: string; name: string; members: number }>(
    `select o.id, o.name, (select count(*)::int from player_profiles p where p.org_id=o.id) members from organizations o where o.created_by=$1 limit 1`, [userId]);
  if (!org) return null;
  const hosts = await q<{ host_id: string }>(`select distinct s.host_id from participants p join game_sessions s on s.id=p.session_id
    join player_profiles pp on pp.user_id=p.user_id where pp.org_id=$1`, [org.id]);
  for (const h of hosts) await ensureFacts(h.host_id);
  const from = `analytics_responses r join participants p on p.id=r.participant_id join player_profiles pp on pp.user_id=p.user_id where pp.org_id=$1 and not p.kicked`;
  const [t] = await rq(`select count(distinct p.user_id)::int active, count(distinct r.session_id)::int games, count(r.correct)::int attempts,
    count(*) filter (where r.correct)::int correct from ${from}`, [org.id]);
  if (t.active < 3) return { ...org, active: t.active, tooFew: true as const };
  // a topic is shown only when three different members have answered it
  const rows = await rq(`select r.topic, count(r.correct)::int attempts, count(*) filter (where r.correct)::int correct
    from ${from} group by 1 having count(distinct p.user_id) >= 3 order by 1`, [org.id]);
  return { ...org, tooFew: false as const, active: t.active, games: t.games, accuracy: pct(t.correct, t.attempts), topics: rows.map((r) => ({ topic: r.topic, attempts: r.attempts, accuracy: pct(r.correct, r.attempts) })) };
}

/** A signed-in player's own record across every host. Only ever their own rows. */
export async function mine(userId: string) {
  const hosts = await q<{ host_id: string }>(`select distinct s.host_id from participants p join game_sessions s on s.id=p.session_id where p.user_id=$1`, [userId]);
  for (const h of hosts) await ensureFacts(h.host_id);
  const from = `analytics_responses r join participants p on p.id=r.participant_id where p.user_id=$1 and not p.kicked`;
  const games = await rq(`select r.session_id id, g.snapshot->>'title' title, max(r.ended_at) at, max(p.score) score, count(r.correct)::int attempts,
      count(*) filter (where r.correct)::int correct, round(avg(r.response_ms) filter (where r.answered))::int ms
    from ${from.replace(" where ", " join game_sessions g on g.id=r.session_id where ")} group by r.session_id, g.snapshot->>'title' order by at desc limit 100`, [userId]);
  const rows = await rq(`select r.topic, r.subtopic, count(distinct r.qkey)::int questions, count(distinct r.session_id)::int games,
    count(r.correct)::int attempts, count(*) filter (where r.correct)::int correct from ${from} and r.type <> 'poll' group by 1,2 order by 1,2`, [userId]);
  return { games: games.map((g) => ({ ...g, accuracy: pct(g.correct, g.attempts) })).reverse(), topics: rows.map((r) => ({ ...r, ...verdict(r) })) };
}
