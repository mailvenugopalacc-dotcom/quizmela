/** Tournaments in the database. Every change happens inside a transaction that holds the tournament's row, so two matches ending at once can't overwrite each other. */
import type pg from "pg";
import { z } from "zod";
import { XP } from "./achievements";
import { champion, complete, fieldFormat, generate, knockout, placePoints, playedAfter, record, replay, roundName, settle, standings, type Format, type Match, type Result, type Side } from "./brackets";
import { q, tx } from "./db";
import { openSession } from "./games";
import { log } from "./log";
import { ensureProfile, grant, totals, unlock } from "./progress";
import { getQuiz } from "./quizzes";
import { rulesSchema, TEAM_COLORS, teamTable, type Rules } from "./rules";
import { missingMedia } from "./media";
import { quizProblems } from "./validate";
import { newToken, sha } from "./security";

export class Refused extends Error {
  constructor(message: string, public status = 400) { super(message); }
}
type C = pg.PoolClient;
export type Tournament = {
  id: string; organizer_id: string; name: string; description: string; rules_text: string; format: Format;
  status: "registration" | "running" | "finished" | "published" | "cancelled"; starts_at: Date | null; max_participants: number;
  approval: boolean; quiz_id: string | null; scoring: Rules; rounds: number; code: string; champion_id: string | null;
};
export type Entry = { id: string; name: string; avatar: number; status: "pending" | "approved" | "withdrawn" | "rejected"; seed: number | null; members: { id: string; name: string }[] };

const name = (max: number) => z.string().transform((s) => s.normalize("NFC").replace(/(?![\u200C\u200D])[\p{Cc}\p{Cf}]/gu, "").trim().replace(/\s+/g, " ")).pipe(z.string().min(1, "Enter a name").max(max, "That name is too long"));
export const tournamentSchema = z.object({
  name: name(80), description: z.string().trim().max(2000).default(""), rulesText: z.string().trim().max(4000).default(""),
  format: z.enum(["single", "double", "round_robin", "league", "team"]), startsAt: z.coerce.date().nullable().default(null),
  maxParticipants: z.number().int().min(2).max(64).optional(), approval: z.boolean().default(false),
  quizId: z.string().uuid(), rounds: z.number().int().min(1).max(10).default(3), scoring: rulesSchema.prefault({}),
});
export const registerSchema = z.object({ name: name(20), teamName: name(30).optional(), teamId: z.string().uuid().optional(), avatar: z.number().int().min(0).max(11).default(0) });
export const LIMIT: Record<Format, number> = { single: 64, double: 64, round_robin: 16, league: 64, team: 8 };

const audit = (c: C, tid: string, actor: string, action: string, data: object = {}) =>
  c.query(`insert into tournament_audit(tournament_id,actor,action,data) values($1,$2,$3,$4)`, [tid, actor, action, JSON.stringify(data)]);

async function locked<T>(tid: string, fn: (c: C, t: Tournament) => Promise<T>): Promise<T> {
  return tx(async (c) => {
    const { rows: [t] } = await c.query(`select * from tournaments where id=$1 for update`, [tid]);
    if (!t) throw new Refused("Tournament not found", 404);
    return fn(c, t);
  });
}
/** As the organizer. Anyone else is told it doesn't exist. */
const owned = <T>(tid: string, userId: string, fn: (c: C, t: Tournament) => Promise<T>) =>
  locked(tid, (c, t) => {
    if (t.organizer_id !== userId) throw new Refused("Tournament not found", 404);
    return fn(c, t);
  });

const run = async (c: C | null, sql: string, params: unknown[]) => (c ? (await c.query(sql, params)).rows : await q(sql, params));
const entriesOf = (tid: string, c: C | null = null): Promise<Entry[]> => run(c, `select p.id,p.name,p.avatar,p.status,p.seed,
    coalesce(json_agg(json_build_object('id',m.id,'name',m.name) order by m.name) filter (where m.id is not null),'[]') members
  from tournament_participants p left join tournament_members m on m.participant_id=p.id
  where p.tournament_id=$1 group by p.id order by p.seed nulls last, p.joined_at, p.id`, [tid]);

type Row = Match & { id: string; sessionId: string | null; scheduledAt: Date | null; note: string; dispute: string };
const matchesOf = async (tid: string, c: C | null = null): Promise<Row[]> => (await run(c, `select * from tournament_matches where tournament_id=$1
    order by array_position(array['W','L','F','RR','R'], bracket), round, slot`, [tid])).map((m: any) => ({
  id: m.id, key: m.key, bracket: m.bracket, round: m.round, slot: m.slot, a: m.a_id, b: m.b_id, aNone: m.a_none, bNone: m.b_none,
  next: m.next_key ? [m.next_key, m.next_side as Side] : null, lose: m.lose_key ? [m.lose_key, m.lose_side as Side] : null,
  status: m.status, winner: m.winner_id, aScore: m.a_score, bScore: m.b_score, results: m.results,
  sessionId: m.session_id, scheduledAt: m.scheduled_at, note: m.note, dispute: m.dispute,
}));

/** Writes the progression back, and closes the tournament once nothing is left to play. */
async function save(c: C, t: Tournament, all: Match[]) {
  for (const m of all)
    await c.query(`update tournament_matches set a_id=$3,b_id=$4,a_none=$5,b_none=$6,status=$7,winner_id=$8,a_score=$9,b_score=$10,results=$11 where tournament_id=$1 and key=$2`,
      [t.id, m.key, m.a, m.b, m.aNone, m.bNone, m.status, m.winner, m.aScore, m.bScore, m.results && JSON.stringify(m.results)]);
  const entries = await entriesOf(t.id, c);
  const ids = entries.filter((e) => e.seed !== null).map((e) => e.id);
  const done = complete(all);
  let champ = done ? champion(t.format, all, ids) : null;
  // a league winner who has withdrawn doesn't take the title
  if (done && !knockout(t.format)) champ = standings(t.format, all, ids).find((r) => entries.find((e) => e.id === r.entry)!.status === "approved")?.entry ?? null;
  await c.query(`update tournaments set status=$2, champion_id=$3 where id=$1`, [t.id, done ? "finished" : "running", champ]);
  if (done && t.status !== "finished") await audit(c, t.id, "system", "finished", { champion: champ });
}
const gone = async (c: C, tid: string) => new Set((await entriesOf(tid, c)).filter((e) => e.status === "withdrawn").map((e) => e.id));

// ---------------------------------------------------------------- organizer

async function checkQuiz(quizId: string, userId: string) {
  const quiz = await getQuiz(quizId, userId);
  if (!quiz) throw new Refused("Quiz not found", 404);
  const issue = quizProblems(quiz)[0] ?? (await missingMedia(quiz));
  if (issue) throw new Refused(issue);
  return quiz;
}

export async function create(userId: string, input: z.input<typeof tournamentSchema>) {
  const v = tournamentSchema.parse(input);
  await checkQuiz(v.quizId, userId);
  const max = v.maxParticipants ?? Math.min(16, LIMIT[v.format]);
  if (max > LIMIT[v.format]) throw new Refused(`This format takes at most ${LIMIT[v.format]} ${v.format === "team" ? "teams" : "players"}`);
  // the match decides who is on which team; only the way teams score is the organizer's choice
  const teams: Rules["teams"] = v.format === "team"
    ? { list: [{ name: "A", color: TEAM_COLORS[0], avatar: 0 }, { name: "B", color: TEAM_COLORS[1], avatar: 1 }], assign: "manual", maxSize: 20, scoring: v.scoring.teams?.scoring ?? "average", bonus: v.scoring.teams?.bonus ?? 100, allowSwitch: false }
    : null;
  return tx(async (c) => {
    const { rows: [t] } = await c.query(`insert into tournaments(organizer_id,name,description,rules_text,format,starts_at,max_participants,approval,quiz_id,scoring,rounds,code)
      values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12) returning id,code`,
      [userId, v.name, v.description, v.rulesText, v.format, v.startsAt, max, v.approval, v.quizId, JSON.stringify({ ...v.scoring, teams }), v.rounds, newToken().replace(/[^a-z0-9]/gi, "").slice(0, 8).toLowerCase()]);
    await audit(c, t.id, `organizer:${userId}`, "created", { format: v.format });
    return t as { id: string; code: string };
  });
}

export const list = (userId: string) => q(`select t.id,t.name,t.code,t.format,t.status,t.starts_at "startsAt",
    (select count(*)::int from tournament_participants p where p.tournament_id=t.id and p.status='approved') entries
  from tournaments t where t.organizer_id=$1 order by t.created_at desc`, [userId]);

export const decide = (tid: string, userId: string, entryId: string, approve: boolean) => owned(tid, userId, async (c, t) => {
  if (t.status !== "registration") throw new Refused("Registration has closed");
  if (approve) await checkRoom(c, t);
  const { rowCount } = await c.query(`update tournament_participants set status=$3 where id=$2 and tournament_id=$1 and status in ('pending','approved')`, [tid, entryId, approve ? "approved" : "rejected"]);
  if (!rowCount) throw new Refused("No such registration", 404);
  if (!approve) await c.query(`delete from tournament_members where participant_id=$1`, [entryId]);
  await audit(c, tid, `organizer:${userId}`, approve ? "approved" : "rejected", { entryId });
});

async function checkRoom(c: C, t: Tournament) {
  const { rows: [n] } = await c.query(`select count(*)::int n from tournament_participants where tournament_id=$1 and status='approved'`, [t.id]);
  if (n.n >= t.max_participants) throw new Refused("The tournament is full");
}

/** `order` lists entry ids, best first. Without it, registration order is the seeding. */
export const start = (tid: string, userId: string, order?: string[]) => owned(tid, userId, async (c, t) => {
  if (t.status !== "registration") throw new Refused("The tournament has already started");
  const approved = (await entriesOf(tid, c)).filter((e) => e.status === "approved");
  if (approved.length < 2) throw new Refused("At least 2 approved entries are needed");
  if (t.format === "team" && approved.some((e) => e.members.length < 2)) throw new Refused("Every team needs at least 2 players");
  const ids = approved.map((e) => e.id);
  const seeded = order ? [...new Set(order)].filter((id) => ids.includes(id)) : [];
  seeded.push(...ids.filter((id) => !seeded.includes(id)));
  for (const [i, id] of seeded.entries()) await c.query(`update tournament_participants set seed=$2 where id=$1`, [id, i + 1]);
  await c.query(`update tournament_participants set status='rejected' where tournament_id=$1 and status='pending'`, [tid]);
  for (const m of generate(t.format, seeded, t.rounds))
    await c.query(`insert into tournament_matches(tournament_id,key,bracket,round,slot,a_id,b_id,a_none,b_none,next_key,next_side,lose_key,lose_side,status,winner_id)
      values($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15)`,
      [tid, m.key, m.bracket, m.round, m.slot, m.a, m.b, m.aNone, m.bNone, m.next?.[0] ?? null, m.next?.[1] ?? null, m.lose?.[0] ?? null, m.lose?.[1] ?? null, m.status, m.winner]);
  await c.query(`update tournaments set status='running' where id=$1`, [tid]);
  await audit(c, tid, `organizer:${userId}`, "started", { seeds: seeded });
});

export function label(_t: Pick<Tournament, "format">, all: Match[], m: Match) {
  const last = Math.max(...all.filter((x) => x.bracket === m.bracket).map((x) => x.round));
  return `${roundName(m.bracket, m.round, last)}${all.filter((x) => x.bracket === m.bracket && x.round === m.round).length > 1 ? `, match ${m.slot + 1}` : ""}`;
}

/** Opens a live game for a match. Only its competitors can join it. */
export async function play(tid: string, userId: string, matchId: string) {
  const first = await owned(tid, userId, async (c, t) => {
    const all = await matchesOf(tid, c);
    const m = all.find((x) => x.id === matchId);
    if (!m) throw new Refused("Match not found", 404);
    if (m.status !== "ready") throw new Refused(m.status === "live" ? "That match is already being played" : "That match isn't ready to play");
    const entries = await entriesOf(tid, c);
    return { t, m, all, teams: t.format === "team" ? entries.filter((e) => e.status === "approved") : [] };
  });
  const { t, m, all } = first;
  const quiz = await checkQuiz(t.quiz_id ?? "00000000-0000-0000-0000-000000000000", userId);
  // claim the match first: a second click finds it live
  await owned(tid, userId, async (c) => {
    const { rowCount } = await c.query(`update tournament_matches set status='live', session_id=null where id=$1 and status='ready'`, [matchId]);
    if (!rowCount) throw new Refused("That match is already being played");
  });
  let gameId: string | null = null;
  try {
    gameId = await openSession(userId, quiz, {
      rules: t.scoring, allowLateJoin: true,
      match: { id: matchId, tournamentId: tid, code: t.code, label: `${t.name}: ${label(t, all, m)}`, teams: t.format === "team" },
      teams: first.teams.map((e, i) => ({ name: e.name, color: TEAM_COLORS[i % TEAM_COLORS.length], avatar: e.avatar, entryId: e.id })),
    });
  } finally {
    await q(`update tournament_matches set session_id=$2, status=$3 where id=$1`, [matchId, gameId, gameId ? "live" : "ready"]);
  }
  if (!gameId) throw new Refused("Could not allocate a PIN. Try again.", 503);
  await q(`insert into tournament_audit(tournament_id,actor,action,data) values($1,$2,'match_opened',$3)`, [tid, `organizer:${userId}`, JSON.stringify({ match: m.key, gameId })]);
  return gameId;
}

export const schedule = (tid: string, userId: string, matchId: string, at: Date | null, note: string) => owned(tid, userId, async (c) => {
  const { rowCount } = await c.query(`update tournament_matches set scheduled_at=$3, note=$4 where id=$2 and tournament_id=$1`, [tid, matchId, at, note.slice(0, 200)]);
  if (!rowCount) throw new Refused("Match not found", 404);
  await audit(c, tid, `organizer:${userId}`, "scheduled", { matchId, at });
});

export const correctionSchema = z.object({
  winner: z.string().uuid().nullable().optional(), aScore: z.number().int().min(0).max(1e7).optional(), bScore: z.number().int().min(0).max(1e7).optional(),
  results: z.array(z.object({ entry: z.string().uuid(), score: z.number().int().min(0).max(1e7) })).optional(),
  reason: z.string().trim().min(5, "Say why, in a few words").max(500),
});

/** Records or changes a result by hand: a walkover, or a dispute upheld. The reason goes in the audit log. */
export const correct = (tid: string, userId: string, matchId: string, input: z.infer<typeof correctionSchema>) => owned(tid, userId, async (c, t) => {
  const v = correctionSchema.parse(input);
  if (t.status !== "running" && t.status !== "finished") throw new Refused(t.status === "published" ? "Published results are final" : "The tournament isn't running");
  let all: Match[] = await matchesOf(tid, c);
  const m = (all as Row[]).find((x) => x.id === matchId);
  if (!m) throw new Refused("Match not found", 404);
  if (!["ready", "done"].includes(m.status)) throw new Refused("That match can't be given a result now");
  const before = { winner: m.winner, aScore: m.aScore, bScore: m.bScore, results: m.results };
  const withdrawn = await gone(c, tid);
  let results: Result[] | undefined;
  let winner = v.winner ?? null;
  if (fieldFormat(t.format)) {
    const approved = new Set((await entriesOf(tid, c)).filter((e) => e.seed !== null).map((e) => e.id));
    const given = v.results ?? [];
    if (!given.length || given.some((r) => !approved.has(r.entry)) || new Set(given.map((r) => r.entry)).size !== given.length) throw new Refused("Give a score for each entry that played");
    results = place(given.map((r) => ({ entry: r.entry, key: [r.score], score: r.score, correct: m.results?.find((x) => x.entry === r.entry)?.correct ?? 0 })));
    winner = results[0].entry;
  } else if (winner !== m.a && winner !== m.b) {
    if (winner !== null || t.format !== "round_robin") throw new Refused("Choose the winner");
  }
  const scores = { a: v.aScore ?? m.aScore ?? undefined, b: v.bScore ?? m.bScore ?? undefined, results };
  if (m.status === "ready") record(all, m.key, winner, scores, withdrawn);
  else {
    if (knockout(t.format) && winner !== m.winner && playedAfter(all, m.key).length) throw new Refused("A later match that depends on this one has been played, so the winner can't change");
    Object.assign(m, { winner, aScore: scores.a ?? null, bScore: scores.b ?? null, results: results ?? m.results });
    if (knockout(t.format)) {
      const seeds = (await entriesOf(tid, c)).filter((e) => e.seed !== null).map((e) => e.id);
      const rebuilt = replay(t.format, seeds, all, withdrawn);
      // a match already open for play keeps its game
      all = rebuilt.map((x) => (all.find((o) => o.key === x.key)!.status === "live" ? all.find((o) => o.key === x.key)! : x));
    }
  }
  await save(c, t, all);
  await c.query(`update tournament_matches set dispute='' where id=$1`, [matchId]);
  await audit(c, tid, `organizer:${userId}`, "result_set", { match: m.key, reason: v.reason, before, after: { winner, ...scores } });
});

export const dismiss = (tid: string, userId: string, matchId: string) => owned(tid, userId, async (c) => {
  const { rows: [m] } = await c.query(`select key,dispute from tournament_matches where id=$2 and tournament_id=$1`, [tid, matchId]);
  if (!m?.dispute) throw new Refused("There is no dispute on that match", 404);
  await c.query(`update tournament_matches set dispute='' where id=$1`, [matchId]);
  await audit(c, tid, `organizer:${userId}`, "dispute_dismissed", { match: m.key, dispute: m.dispute });
});

export const cancel = (tid: string, userId: string) => owned(tid, userId, async (c, t) => {
  if (t.status === "published") throw new Refused("Published results are final");
  await c.query(`update tournaments set status='cancelled' where id=$1`, [tid]);
  await audit(c, tid, `organizer:${userId}`, "cancelled");
});

/** Makes the results final and hands out the tournament's XP. */
export const publish = (tid: string, userId: string) => owned(tid, userId, async (c, t) => {
  if (t.status !== "finished") throw new Refused(t.status === "published" ? "Already published" : "Finish every match first");
  const { rows: [open] } = await c.query(`select count(*)::int n from tournament_matches where tournament_id=$1 and dispute<>''`, [tid]);
  if (open.n) throw new Refused("Resolve the open disputes first");
  await c.query(`update tournaments set status='published' where id=$1`, [tid]);
  const { rows: wins } = await c.query(`select x.id match, m.user_id from tournament_matches x join tournament_members m on m.participant_id=x.winner_id
    where x.tournament_id=$1 and x.status='done' and x.bracket<>'R' and m.user_id is not null order by m.user_id`, [tid]);
  for (const w of wins) {
    await ensureProfile(w.user_id, c);
    await grant(c, w.user_id, `match:${w.match}`, XP.matchWin, `${t.name}: match won`);
  }
  const { rows: champs } = await c.query(`select user_id from tournament_members where participant_id=$1 and user_id is not null order by user_id`, [t.champion_id]);
  for (const { user_id } of champs) {
    await ensureProfile(user_id, c);
    await grant(c, user_id, `champion:${tid}`, XP.champion, `${t.name}: champion`);
    await unlock(c, user_id, { totals: await totals(c, user_id) }, null);
  }
  await audit(c, tid, `organizer:${userId}`, "published", { champion: t.champion_id });
});

/** Everything the organizer's page shows, including what the public never sees. */
export async function manage(tid: string, userId: string) {
  const [t] = await q<Tournament>(`select * from tournaments where id=$1 and organizer_id=$2`, [tid, userId]);
  if (!t) throw new Refused("Tournament not found", 404);
  const history = await q(`select actor,action,data,at from tournament_audit where tournament_id=$1 order by id desc limit 200`, [tid]);
  const pins = await q<{ id: string; pin: string; phase: string; players: number }>(`select s.id,s.pin,s.phase,(select count(*)::int from participants p where p.session_id=s.id and not p.kicked) players
    from game_sessions s join tournament_matches m on m.session_id=s.id where m.tournament_id=$1 and m.status='live'`, [tid]);
  const view = await shape(t);
  return { ...view, matches: view.matches.map((m) => ({ ...m, live: pins.find((p) => p.id === m.sessionId) ?? null })), history };
}

async function shape(t: Tournament) {
  const entries = await entriesOf(t.id);
  const rows = await matchesOf(t.id);
  const ids = entries.filter((e) => e.seed !== null).map((e) => e.id);
  return {
    id: t.id, code: t.code, name: t.name, description: t.description, rulesText: t.rules_text, format: t.format, status: t.status,
    startsAt: t.starts_at, maxParticipants: t.max_participants, approval: t.approval, rounds: t.rounds, mode: t.scoring.mode, championId: t.champion_id,
    entries, matches: rows.map((m) => ({ ...m, label: label(t, rows, m) })), standings: rows.length ? standings(t.format, rows, ids) : [],
  };
}
export type TournamentView = Awaited<ReturnType<typeof shape>>;

// ---------------------------------------------------------------- competitors

export type Who = { token?: string | null; userId?: string | null };
/** The registrations this device or account holds in a tournament. */
async function membership(tid: string, who: Who, c: C | null = null) {
  const [m] = await run(c, `select id, participant_id "entryId", name from tournament_members
    where tournament_id=$1 and (token_hash=$2 or user_id=$3) limit 1`, [tid, who.token ? sha(who.token) : "", who.userId ?? null]);
  return (m ?? null) as { id: string; entryId: string; name: string } | null;
}
const byCode = async (code: string) => {
  const [t] = await q<Tournament>(`select * from tournaments where code=$1`, [code]);
  if (!t) throw new Refused("Tournament not found", 404);
  return t;
};

export async function register(code: string, who: Who, input: z.input<typeof registerSchema>) {
  const v = registerSchema.parse(input);
  const { id } = await byCode(code);
  return locked(id, async (c, t) => {
    if (t.status !== "registration") throw new Refused("Registration has closed");
    if (who.userId === t.organizer_id) throw new Refused("The organizer can't compete: they can see the answers");
    if (await membership(id, who, c)) throw new Refused("You're already registered");
    let entryId = v.teamId, avatar = v.avatar;
    if (who.userId) {
      await ensureProfile(who.userId, c);
      avatar = (await c.query(`select avatar from player_profiles where user_id=$1`, [who.userId])).rows[0].avatar;
    }
    try {
      if (entryId) {
        if (t.format !== "team") throw new Refused("This isn't a team tournament");
        const { rows: [e] } = await c.query(`select (select count(*)::int from tournament_members m where m.participant_id=p.id) n
          from tournament_participants p where p.id=$1 and p.tournament_id=$2 and p.status in ('pending','approved')`, [entryId, id]);
        if (!e) throw new Refused("No such team", 404);
        if (e.n >= 20) throw new Refused("That team is full");
      } else {
        const entryName = t.format === "team" ? v.teamName : v.name;
        if (!entryName) throw new Refused("Name your team, or join one");
        if (!t.approval) await checkRoom(c, t);
        const { rows: [e] } = await c.query(`insert into tournament_participants(tournament_id,name,avatar,status) values($1,$2,$3,$4) returning id`,
          [id, entryName, avatar, t.approval ? "pending" : "approved"]);
        entryId = e.id;
      }
      const token = newToken();
      await c.query(`insert into tournament_members(tournament_id,participant_id,user_id,name,token_hash) values($1,$2,$3,$4,$5)`, [id, entryId, who.userId ?? null, v.name, sha(token)]);
      await audit(c, id, `entry:${v.name}`, "registered", { entryId });
      return { token, entryId: entryId!, pending: t.approval && !v.teamId };
    } catch (e: any) {
      if (e.code === "23505") throw new Refused("That name is taken in this tournament");
      throw e;
    }
  });
}

/** The public page. A registered competitor also learns the PIN of their own open match. */
export async function view(code: string, who: Who) {
  const t = await byCode(code);
  const me = await membership(t.id, who);
  const full = await shape(t);
  let pin: string | null = null;
  const mine = me && full.matches.find((m) => m.status === "live" && m.sessionId && (fieldFormat(t.format) || m.a === me.entryId || m.b === me.entryId));
  if (mine) pin = (await q(`select pin from game_sessions where id=$1 and phase not in ('finished','cancelled')`, [mine.sessionId]))[0]?.pin ?? null;
  return {
    ...full,
    entries: full.entries.filter((e) => e.status !== "rejected").map((e) => ({ ...e, members: e.members.map((m) => ({ id: m.id, name: m.name })) })),
    matches: full.matches.map(({ sessionId: _s, dispute, ...m }) => ({ ...m, disputed: !!dispute })),
    me: me && { ...me, pin, matchId: mine ? mine.id : null },
    mine: !!who.userId && who.userId === t.organizer_id,
  };
}

/** A competitor leaving, or the organizer removing them. Unplayed matches become walkovers. */
export async function withdraw(tid: string, entryId: string, by: Who & { organizer?: boolean }) {
  return locked(tid, async (c, t) => {
    if (by.organizer) {
      if (t.organizer_id !== by.userId) throw new Refused("Tournament not found", 404);
    } else {
      const me = await membership(tid, by, c);
      if (me?.entryId !== entryId) throw new Refused("That isn't your registration", 403);
    }
    if (t.status !== "registration" && t.status !== "running") throw new Refused("The tournament is over");
    const { rows: [e] } = await c.query(`update tournament_participants set status='withdrawn' where id=$1 and tournament_id=$2 and status in ('pending','approved') returning name`, [entryId, tid]);
    if (!e) throw new Refused("No such registration", 404);
    await audit(c, tid, by.organizer ? `organizer:${by.userId}` : `entry:${e.name}`, "withdrawn", { entryId });
    if (t.status === "running") await save(c, t, settle(await matchesOf(tid, c), await gone(c, tid)));
  });
}

export async function dispute(code: string, who: Who, matchId: string, text: string) {
  const reason = z.string().trim().min(5, "Describe the problem").max(500).parse(text);
  const { id } = await byCode(code);
  return locked(id, async (c, t) => {
    const me = await membership(id, who, c);
    if (!me) throw new Refused("Only competitors can raise a dispute", 403);
    if (t.status === "published" || t.status === "cancelled") throw new Refused("Results are final");
    const m = (await matchesOf(id, c)).find((x) => x.id === matchId);
    if (!m || m.status !== "done" || (!fieldFormat(t.format) && m.a !== me.entryId && m.b !== me.entryId)) throw new Refused("You can only dispute a finished match you played in", 403);
    if (m.dispute) throw new Refused("A dispute is already open for that match");
    await c.query(`update tournament_matches set dispute=$2 where id=$1`, [matchId, `${me.name}: ${reason}`]);
    await audit(c, id, `entry:${me.name}`, "disputed", { match: m.key, reason });
  });
}

// ---------------------------------------------------------------- the live game

/** Who may take a seat in a match game, or null. */
export async function seat(matchId: string, who: Who) {
  const [m] = await q(`select m.*, t.format from tournament_matches m join tournaments t on t.id=m.tournament_id where m.id=$1 and m.status='live'`, [matchId]);
  if (!m) return null;
  const me = await membership(m.tournament_id, who);
  if (!me) return null;
  const [e] = await q(`select avatar from tournament_participants where id=$1 and status='approved'`, [me.entryId]);
  if (!e || (!fieldFormat(m.format) && m.a_id !== me.entryId && m.b_id !== me.entryId)) return null;
  const [u] = await q(`select user_id from tournament_members where id=$1`, [me.id]);
  return { memberId: me.id, entryId: me.entryId, name: me.name, avatar: e.avatar as number, userId: u.user_id as string | null };
}

type Line = { entry: string; key: number[]; score: number; correct: number };
/** Orders by each key in turn (bigger is better) and gives places their points. Equal keys share a place. */
function place(lines: Line[]): Result[] {
  const cmp = (a: Line, b: Line) => a.key.reduce((d, v, i) => d || b.key[i] - v, 0);
  const sorted = [...lines].sort(cmp);
  let at = 1;
  return sorted.map((l, i) => {
    if (i && cmp(sorted[i - 1], l)) at = i + 1;
    return { entry: l.entry, score: l.score, correct: l.correct, points: placePoints(at) };
  });
}

/** Carries a finished (or abandoned) match game into the bracket. Safe to call more than once. */
export async function syncMatch(sessionId: string) {
  const [row] = await q(`select m.id, m.tournament_id tid from tournament_matches m where m.session_id=$1 and m.status='live'`, [sessionId]);
  if (!row) return;
  await locked(row.tid, async (c, t) => {
    const all = await matchesOf(row.tid, c);
    const m = all.find((x) => x.id === row.id)!;
    const { rows: [s] } = await c.query(`select phase, snapshot from game_sessions where id=$1`, [sessionId]);
    if (m.status !== "live" || m.sessionId !== sessionId) return;
    // abandoned, or the tournament was called off while it was being played
    if (s.phase === "cancelled" || t.status !== "running") {
      await c.query(`update tournament_matches set status='ready', session_id=null where id=$1`, [m.id]);
      await audit(c, t.id, "system", "match_abandoned", { match: m.key });
      return;
    }
    if (s.phase !== "finished") return;
    const { rows: players } = await c.query(`select p.score, p.out_at, p.team_id, tm.participant_id entry,
        count(a.*) filter (where a.is_correct)::int correct, coalesce(sum(a.response_ms) filter (where a.is_correct),0)::int time
      from participants p left join tournament_members tm on tm.id=p.member_id left join participant_answers a on a.participant_id=p.id
      where p.session_id=$1 and not p.kicked group by p.id, tm.participant_id`, [sessionId]);
    const entries = await entriesOf(t.id, c);
    const line = (entry: string): Line & { time: number; played: boolean; lasted: number } => {
      const mine = players.filter((p) => p.entry === entry);
      const sum = (k: "score" | "correct" | "time") => mine.reduce((n, p) => n + p[k], 0);
      const lasted = Math.max(-1, ...mine.map((p) => p.out_at ?? 1e9));
      return { entry, score: sum("score"), correct: sum("correct"), time: sum("time"), lasted, played: mine.length > 0, key: [lasted, sum("score"), sum("correct")] };
    };
    if (fieldFormat(t.format)) {
      let lines: Line[];
      if (t.format === "team") {
        const { rows: teams } = await c.query(`select id,name,color,avatar,captain_id captain,bonus,entry_id from game_teams where session_id=$1`, [sessionId]);
        const table = teamTable(s.snapshot.rules.teams.scoring, teams, players.map((p) => ({ team: p.team_id, score: p.score })));
        lines = teams.filter((x) => players.some((p) => p.team_id === x.id)).map((x) => {
          const score = table.find((r) => r.id === x.id)!.score;
          const right = players.filter((p) => p.team_id === x.id).reduce((n, p) => n + p.correct, 0);
          return { entry: x.entry_id, score, correct: right, key: [score, right] };
        });
      } else lines = entries.filter((e) => e.status === "approved").map((e) => line(e.id)).filter((l) => l.played);
      const results = place(lines);
      record(all, m.key, results[0]?.entry ?? null, { results }, await gone(c, t.id));
    } else {
      const [a, b] = [line(m.a!), line(m.b!)];
      // level scores: more right answers, then faster; a knockout must still pick someone, so then the higher seed
      let diff = a.lasted - b.lasted || a.score - b.score || a.correct - b.correct || (knockout(t.format) ? b.time - a.time : 0);
      if (!diff && knockout(t.format)) diff = entries.find((e) => e.id === m.b)!.seed! - entries.find((e) => e.id === m.a)!.seed!;
      record(all, m.key, diff > 0 ? m.a : diff < 0 ? m.b : null, { a: a.score, b: b.score }, await gone(c, t.id));
    }
    await save(c, t, all);
    await audit(c, t.id, "system", "match_finished", { match: m.key, gameId: sessionId });
    log("match_finished", { tournamentId: t.id, sessionId, match: m.key });
  });
}
