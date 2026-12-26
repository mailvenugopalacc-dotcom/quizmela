import type { Server, Socket } from "socket.io";
import { anonymiseOld } from "../lib/analytics/facts";
import { userFromCookie } from "../lib/auth";
import { BASE_AVATARS } from "../lib/cosmetics";
import { q, retry, tx } from "../lib/db";
import { ALLOWED, statusOf, TERMINAL } from "../lib/lifecycle";
import { correlationId, log, newId, traced } from "../lib/log";
import { DEFAULT_RULES, earn, risky, scoreQuestion, teamTable, wagerLimit } from "../lib/rules";
import { cleanAnswer, normalize, rank } from "../lib/scoring";
import { ensureProfile, settleGame } from "../lib/progress";
import { seat, syncMatch } from "../lib/tournaments";
import { limited, newToken, sha } from "../lib/security";
import type { Answer, HostState, Phase, PlayerState, PublicQuestion, Reward, Snapshot } from "../lib/types";
import { TYPED } from "../lib/types";

export const INTRO_MS = Number(process.env.INTRO_MS ?? 3000);
export const MAX_PLAYERS = 1000;
const GRACE_MS = 300; // network allowance after the deadline
const TIMER_SYNC_MS = 5000; // how often the deadline is re-sent while a question is open
const TTL_MS = Number(process.env.GAME_TTL_MINUTES ?? 120) * 60_000;
const RETENTION_DAYS = Number(process.env.RETENTION_DAYS) || 0;
let nextCleanUp = 0;
const JOIN_LIMIT = Number(process.env.JOIN_LIMIT ?? 1200); // per network per minute; a whole hall can share one address

type Player = {
  id: string; nickname: string; avatar: number; score: number; streak: number; best: number;
  sockets: Set<string>; badges: Set<string>;
  hits: number; time: number; // tie-break: correct answers and the time spent on them
  lives: number | null; outAt: number | null; // elimination games
  userId: string | null; frame: string; reward?: Reward; // signed-in players earn XP
  team: string | null;
  memberId: string | null; // tournament competitor
};
type Game = {
  id: string; pin: string; hostId: string; quizId: string | null; snap: Snapshot; phase: Phase; index: number;
  endsAt: number | null; pausedMs: number | null; allowLate: boolean;
  players: Map<string, Player>;
  answers: Map<string, { answer: Answer; ms: number; wager?: number; correct?: boolean | null; points?: number; streakBefore?: number; livesBefore?: number | null }>;
  timer?: NodeJS.Timeout; hostPush?: NodeJS.Timeout; lobbyPush?: NodeJS.Timeout; listPush?: NodeJS.Timeout; heartbeat?: NodeJS.Timeout;
  hosts: Set<string>; hostSeen: boolean;
  ranked?: Standing[]; // cached until a score or the player list changes
  queue: Promise<unknown>;
  teams: Team[];
};
type Team = { id: string; name: string; color: string; avatar: number; captain: string | null; bonus: number; entryId: string | null };

type Standing = { frame?: string; id: string; nickname: string; avatar: number; score: number; delta: number; rank: number; move: number; hits: number; time: number; outAt: number | null; out: boolean };
class UserError extends Error {}

export function attachEngine(io: Server) {
  const games = new Map<string, Promise<Game | null>>();
  const hostRoom = (g: Game) => `host:${g.id}`;

  /** Everything that changes one game runs one at a time, so simultaneous events can't race. */
  function serial<T>(g: Game, fn: () => Promise<T>): Promise<T> {
    const run = g.queue.then(fn);
    g.queue = run.catch(() => {});
    return run;
  }

  function load(id: string): Promise<Game | null> {
    let p = games.get(id);
    if (!p) {
      p = hydrate(id);
      games.set(id, p);
      p.then((g) => g || games.delete(id), () => games.delete(id));
    }
    return p;
  }

  /** Rebuild from the database, so a server restart resumes live games. */
  async function hydrate(id: string): Promise<Game | null> {
    const [r] = await q(`select * from game_sessions where id=$1`, [id]);
    if (!r) return null;
    const g: Game = {
      id, pin: r.pin, hostId: r.host_id, quizId: r.quiz_id, snap: r.snapshot, phase: r.phase, index: r.q_index,
      endsAt: r.phase_ends_at?.getTime() ?? null, pausedMs: r.paused_ms, allowLate: r.allow_late_join,
      players: new Map(), answers: new Map(), queue: Promise.resolve(), hosts: new Set(), hostSeen: r.phase !== "lobby",
      teams: await q<Team>(`select id,name,color,avatar,captain_id captain,bonus,entry_id "entryId" from game_teams where session_id=$1 order by position`, [id]),
    };
    for (const p of await q(`select * from participants where session_id=$1 and not kicked order by joined_at`, [id]))
      g.players.set(p.id, { id: p.id, nickname: p.nickname, avatar: p.avatar, score: p.score, streak: p.streak, best: p.best_streak, sockets: new Set(), badges: new Set(), hits: 0, time: 0, lives: p.lives, outAt: p.out_at, userId: p.user_id, frame: p.frame, team: p.team_id, memberId: p.member_id });
    for (const t of await q(`select participant_id id, count(*)::int hits, sum(response_ms)::int time from participant_answers where session_id=$1 and is_correct group by 1`, [id])) {
      const p = g.players.get(t.id);
      if (p) [p.hits, p.time] = [t.hits, t.time];
    }
    for (const a of await q(`select participant_id,code from achievements where participant_id = any($1::uuid[])`, [[...g.players.keys()]]))
      g.players.get(a.participant_id)?.badges.add(a.code);
    for (const a of await q(`select * from participant_answers where session_id=$1 and q_index=$2`, [id, g.index]))
      g.answers.set(a.participant_id, { answer: a.response, ms: a.response_ms, wager: a.response.wager, correct: a.is_correct, points: a.points });
    if (g.pausedMs === null && g.endsAt !== null) arm(g);
    return g;
  }

  const rulesOf = (g: Game) => g.snap.rules ?? DEFAULT_RULES;
  const alive = (g: Game) => [...g.players.values()].filter((p) => p.outAt === null);
  /** An elimination game is over once one player (or none) is left. */
  const lastOne = (g: Game) => g.players.size > 1 && alive(g).length <= 1 && risky(rulesOf(g), g.snap.questions[g.index]);

  // ---------- teams ----------
  const teamsNow = (g: Game) => teamTable(rulesOf(g).teams?.scoring ?? "average", g.teams.map(({ entryId: _e, ...t }) => t), [...g.players.values()]);
  const members = (g: Game, team: string) => [...g.players.values()].filter((p) => p.team === team);
  /** The smallest team with a free place. */
  const openTeam = (g: Game) => g.teams.map((t) => ({ t, n: members(g, t.id).length })).filter((x) => x.n < (rulesOf(g).teams?.maxSize ?? 1000)).sort((a, b) => a.n - b.n)[0]?.t;
  /** Every team keeps one captain, the longest-standing member unless the host picked another. */
  async function captains(g: Game) {
    for (const t of g.teams) {
      const mine = members(g, t.id);
      if (mine.some((p) => p.id === t.captain) || (!mine.length && !t.captain)) continue;
      t.captain = mine[0]?.id ?? null;
      await q(`update game_teams set captain_id=$2 where id=$1`, [t.id, t.captain]);
    }
  }
  async function moveTeam(g: Game, p: Player, teamId: string) {
    const team = g.teams.find((t) => t.id === teamId);
    if (!team) throw new UserError("No such team");
    if (g.snap.match) throw new UserError("Tournament teams are fixed");
    if (p.team === team.id) return;
    if (g.phase !== "lobby" && !rulesOf(g).teams?.allowSwitch) throw new UserError("Teams are locked once the game starts");
    if (members(g, team.id).length >= (rulesOf(g).teams?.maxSize ?? 1000)) throw new UserError("That team is full");
    p.team = team.id;
    await q(`update participants set team_id=$2 where id=$1`, [p.id, team.id]);
    await captains(g);
    pushAll(g);
  }
  /** Why a team game can't start yet. */
  function teamProblem(g: Game) {
    if (g.snap.match) return new Set([...g.players.values()].map((p) => p.team ?? p.id)).size < 2 ? "Wait for both sides to join" : null;
    if (!g.teams.length) return null;
    if ([...g.players.values()].some((p) => !p.team)) return "Put every player in a team first";
    return g.teams.some((t) => members(g, t.id).length < 2) ? "Every team needs at least 2 players" : null;
  }

  // ---------- views ----------
  function standings(g: Game): Standing[] {
    if (g.ranked) return g.ranked;
    const rows = [...g.players.values()].map((p) => ({ id: p.id, nickname: p.nickname, avatar: p.avatar, score: p.score, hits: p.hits, time: p.time, delta: g.answers.get(p.id)?.points ?? 0, outAt: p.outAt, out: p.outAt !== null, frame: p.frame }));
    const before = new Map(rank(rows.map((r) => {
      const a = g.answers.get(r.id);
      return { id: r.id, nickname: r.nickname, score: r.score - r.delta, hits: r.hits - (a?.correct ? 1 : 0), time: r.time - (a?.correct ? a.ms : 0), outAt: r.outAt === g.index ? null : r.outAt };
    })).map((r) => [r.id, r.rank]));
    return (g.ranked = rank(rows).map((r) => ({ ...r, move: before.get(r.id)! - r.rank })));
  }
  /** What players may see of the ranking: no tie-break internals. */
  const publicRows = (rows: Standing[]) => rows.map(({ hits: _h, time: _t, outAt: _o, ...r }) => r);
  const statusNow = (g: Game) => statusOf({ phase: g.phase, pausedMs: g.pausedMs, players: g.players.size, hostSeen: g.hostSeen });

  function base(g: Game, ranked: ReturnType<typeof standings>) {
    const x = g.index >= 0 ? g.snap.questions[g.index] : null;
    const shown = g.phase === "reveal";
    let question: PublicQuestion | null = null;
    // "answer after the video": the clip plays during the countdown, before answering opens
    if (x && (g.phase === "question" || g.phase === "reveal" || (g.phase === "intro" && x.answerAfterVideo && x.videoUrl))) {
      const { correct: _c, explanation: _e, mystery: _m, topic: _t, ...pub } = x;
      question = pub;
    }
    return {
      phase: g.phase, title: g.snap.title, theme: g.snap.theme, index: g.index, total: g.snap.questions.length,
      endsAt: g.endsAt, pausedMs: g.pausedMs, serverNow: Date.now(), question,
      reveal: shown && x ? { correct: x.correct, explanation: g.snap.settings.explanations === false ? "" : x.explanation } : null,
      mode: rulesOf(g).mode, special: x?.special ?? null, multiplier: shown && x?.special === "mystery" ? x.mystery ?? null : null,
      teams: g.teams.length ? teamsNow(g) : [], match: g.snap.match ? { label: g.snap.match.label, code: g.snap.match.code } : null,
      showRanks: g.snap.settings.leaderboard !== false, music: !!g.snap.settings.music, hostOnline: g.hosts.size > 0,
      leaderboard: g.phase === "leaderboard" || g.phase === "finished" ? publicRows(ranked.slice(0, g.phase === "finished" ? 10 : 5)) : [],
    };
  }

  function distributionOf(g: Game) {
    const x = g.snap.questions[g.index];
    const counts: Record<string, number> = {};
    for (const { answer, correct } of g.answers.values()) {
      const keys = TYPED.includes(x.type) || x.type === "order" ? [correct ? "right" : "wrong"] : answer.optionIds ?? [];
      for (const k of keys) counts[k] = (counts[k] ?? 0) + 1;
    }
    return counts;
  }

  function hostState(g: Game): HostState {
    const distribution = g.phase === "reveal" ? distributionOf(g) : null;
    let voters: Record<string, string[]> | null = null;
    let review: HostState["review"] = null;
    if (g.phase === "reveal") {
      const x = g.snap.questions[g.index];
      if (x.type === "poll" && x.anonymous === false) {
        voters = {};
        for (const [pid, { answer }] of g.answers) for (const k of answer.optionIds ?? []) (voters[k] ??= []).push(g.players.get(pid)?.nickname ?? "");
      }
      if (x.type === "type" && x.manualReview) {
        const counts = new Map<string, number>();
        for (const { answer, correct } of g.answers.values()) if (!correct) counts.set(answer.text!, (counts.get(answer.text!) ?? 0) + 1);
        review = [...counts].map(([text, count]) => ({ text, count }));
      }
    }
    return {
      voters, review,
      ...base(g, standings(g)), role: "host", status: statusNow(g), quizId: g.quizId, gameId: g.id, pin: g.pin, allowLateJoin: g.allowLate,
      answered: g.answers.size, distribution, alive: alive(g).length, teamSwitch: !!rulesOf(g).teams?.allowSwitch,
      teamSetup: g.teams.length ? { assign: rulesOf(g).teams?.assign ?? "auto", maxSize: rulesOf(g).teams?.maxSize ?? 1000 } : null,
      players: [...g.players.values()].map((p) => ({ id: p.id, nickname: p.nickname, avatar: p.avatar, connected: p.sockets.size > 0, team: p.team, frame: p.frame, out: p.outAt !== null })),
    };
  }

  function playerState(g: Game, p: Player, ranked = standings(g)): PlayerState {
    const a = g.answers.get(p.id);
    return {
      ...base(g, ranked), role: "player", id: p.id, avatar: p.avatar, pin: g.pin, nickname: p.nickname,
      others: g.phase === "lobby" ? [...g.players.values()].filter((o) => o.id !== p.id).slice(-30).map((o) => o.avatar) : [], score: p.score, streak: p.streak,
      rank: ranked.find((r) => r.id === p.id)?.rank ?? 0, players: g.players.size, answered: !!a,
      result: g.phase === "reveal" && a ? { correct: a.correct ?? null, points: a.points ?? 0 } : null,
      badges: [...p.badges],
      lives: rulesOf(g).mode === "survival" ? p.lives ?? rulesOf(g).lives : null, out: p.outAt !== null,
      wagerMax: rulesOf(g).mode === "stakes" && g.phase === "question" && g.snap.questions[g.index].type !== "poll" ? wagerLimit(rulesOf(g), p.score) : null,
      team: p.team, captain: g.teams.some((t) => t.captain === p.id), canSwitch: !!rulesOf(g).teams?.allowSwitch, move: ranked.find((r) => r.id === p.id)?.move ?? 0, frame: p.frame, account: !!p.userId, reward: p.reward ?? null,
    };
  }

  function pushHost(g: Game) {
    clearTimeout(g.hostPush);
    g.hostPush = undefined;
    io.to(hostRoom(g)).emit("state", hostState(g));
  }
  /** Coalesce bursts (100 joins or answers) into a few host updates. */
  const pushHostSoon = (g: Game) => (g.hostPush ??= setTimeout(() => pushHost(g), 100));

  /** Lobby avatars change with every join, so refresh players, but coalesced. */
  const pushLobbySoon = (g: Game) => (g.lobbyPush ??= setTimeout(() => { g.lobbyPush = undefined; if (g.phase === "lobby") pushAll(g); }, 250));

  function pushPlayer(g: Game, p: Player, ranked?: ReturnType<typeof standings>) {
    if (p.sockets.size) io.to([...p.sockets]).emit("state", playerState(g, p, ranked));
  }
  function pushAll(g: Game) {
    const ranked = standings(g);
    for (const p of g.players.values()) pushPlayer(g, p, ranked);
    pushHost(g);
  }

  /** Every event has the same envelope. */
  const envelope = (g: Game, type: string, data: object) => ({ eventId: newId(), type, sessionId: g.id, at: Date.now(), correlationId: correlationId(), ...data });
  function emit(g: Game, type: string, data: object = {}, to: string | string[] = `game:${g.id}`) {
    if (Array.isArray(to) && !to.length) return; // an empty list would mean "everyone"
    io.to(to).emit(type, envelope(g, type, data));
  }
  /** An event that also goes in the session's history. */
  async function announce(g: Game, type: string, data: object = {}, to?: string | string[]) {
    emit(g, type, data, to);
    await retry(() => q(`insert into game_events(session_id,type,payload) values($1,$2,$3)`, [g.id, type, JSON.stringify({ ...data, correlationId: correlationId() })]));
  }
  const timer = (g: Game) => emit(g, "QUESTION_TIMER_UPDATED", { index: g.index, endsAt: g.endsAt, pausedMs: g.pausedMs, serverNow: Date.now() });
  function beat(g: Game) {
    clearInterval(g.heartbeat);
    if (g.phase === "question" && g.pausedMs === null) g.heartbeat = setInterval(() => timer(g), TIMER_SYNC_MS);
  }

  // ---------- phases ----------
  function arm(g: Game) {
    clearTimeout(g.timer);
    if (g.endsAt === null) return;
    const phase = g.phase;
    const index = g.index;
    const wait = g.endsAt - Date.now() + (phase === "question" ? GRACE_MS : 0);
    g.timer = setTimeout(() => {
      traced(() => serial(g, async () => {
        if (g.phase !== phase || g.index !== index || g.pausedMs !== null) return;
        if (phase === "intro") await openQuestion(g);
        else if (phase === "question") await closeQuestion(g);
      }).catch((e) => failure(g, e)));
    }, Math.max(0, wait));
  }

  const failure = (g: Game | null, e: unknown) => log("error", { sessionId: g?.id, message: (e as Error).message, stack: (e as Error).stack }, "error");

  const persist = (g: Game) =>
    retry(() => q(`update game_sessions set phase=$2,q_index=$3,phase_ends_at=$4,paused_ms=$5,last_activity=now(),
       ended_at=case when $2 in ('finished','cancelled') then now() else ended_at end where id=$1`,
      [g.id, g.phase, g.index, g.endsAt === null ? null : new Date(g.endsAt), g.pausedMs]));

  async function enter(g: Game, phase: Phase, durationMs: number | null) {
    clearTimeout(g.timer);
    clearInterval(g.heartbeat);
    g.phase = phase;
    g.pausedMs = null;
    g.endsAt = durationMs === null ? null : Date.now() + durationMs;
    await persist(g);
    arm(g);
  }

  async function nextQuestion(g: Game) {
    if (g.index + 1 >= g.snap.questions.length) return finish(g);
    g.index++;
    g.answers.clear();
    g.ranked = undefined;
    const x = g.snap.questions[g.index];
    const clip = x.answerAfterVideo && x.videoUrl ? Math.max(0, (x.videoEnd ?? 0) - (x.videoStart ?? 0)) * 1000 : 0;
    await enter(g, "intro", clip || INTRO_MS);
    pushAll(g);
  }

  async function openQuestion(g: Game) {
    await enter(g, "question", g.snap.questions[g.index].timeLimit * 1000);
    await announce(g, "QUESTION_STARTED", { index: g.index, endsAt: g.endsAt, serverNow: Date.now() });
    log("question_started", { sessionId: g.id, index: g.index, players: g.players.size });
    timer(g);
    beat(g);
    pushAll(g);
  }

  async function closeQuestion(g: Game) {
    const started = performance.now();
    const x = g.snap.questions[g.index];
    const rules = rulesOf(g);
    // who was in the bottom half before this question (for the comeback round)
    g.ranked = undefined;
    const places = rank([...g.players.values()].map((p) => ({ id: p.id, nickname: p.nickname, score: p.score })));
    const behind = new Set(places.filter((r) => r.rank > Math.ceil(places.length / 2)).map((r) => r.id));
    const outcomes = scoreQuestion(rules, g.snap.settings, x, g.index, [...g.players.values()], g.answers, behind);
    // perfect round: every graded question of the block answered right
    const perfect = new Set<string>();
    const block = rules.roundBonus && (g.index + 1) % rules.roundSize === 0
      ? g.snap.questions.map((y, i) => [y, i] as const).slice(g.index + 1 - rules.roundSize, g.index + 1).filter(([y]) => y.type !== "poll" && !y.skipped).map(([, i]) => i) : [];
    if (block.length) {
      const earlier = block.filter((i) => i !== g.index);
      const hits = await q<{ id: string; n: number }>(`select participant_id id, count(*)::int n from participant_answers where session_id=$1 and is_correct and q_index = any($2::int[]) group by 1`, [g.id, earlier]);
      for (const [id, o] of outcomes) if ((hits.find((h) => h.id === id)?.n ?? 0) + (o.correct ? 1 : 0) === block.length) perfect.add(id);
    }
    let fastest: string | null = null;
    let fastestMs = Infinity;
    for (const p of g.players.values()) {
      const a = g.answers.get(p.id);
      const o = outcomes.get(p.id)!;
      if (a) [a.streakBefore, a.livesBefore, a.correct] = [p.streak, p.lives, o.correct];
      [p.streak, p.lives, p.outAt] = [o.streak, o.lives, o.outAt];
      p.best = Math.max(p.best, p.streak);
      if (!a) continue;
      a.points = o.points + (perfect.has(p.id) ? rules.roundBonus : 0);
      p.score += a.points;
      if (a.correct) [p.hits, p.time] = [p.hits + 1, p.time + a.ms];
      if (a.correct && a.ms < fastestMs) [fastest, fastestMs] = [p.id, a.ms];
    }
    // a team whose members all got it right earns the bonus
    const bonus = rules.teams?.bonus ?? 0;
    if (bonus && x.type !== "poll") for (const t of g.teams) {
      const playing = members(g, t.id).filter((p) => outcomes.get(p.id)?.correct !== null);
      if (playing.length >= 2 && playing.every((p) => outcomes.get(p.id)!.correct)) t.bonus += bonus;
    }
    const awards: [string, string][] = [];
    const award = (p: Player, code: string) => {
      if (!p.badges.has(code)) {
        p.badges.add(code);
        awards.push([p.id, code]);
      }
    };
    for (const p of g.players.values()) {
      if (g.answers.get(p.id)?.correct) award(p, "first_correct");
      if (p.streak >= 3) award(p, "streak_3");
      if (p.streak >= 5) award(p, "streak_5");
      if (p.id === fastest) award(p, "fastest_finger");
    }

    g.ranked = undefined;
    const ranked = standings(g);
    const players = [...g.players.values()];
    const answered = [...g.answers.entries()].filter(([id]) => g.players.has(id));
    g.phase = "reveal";
    g.endsAt = g.pausedMs = null;
    clearTimeout(g.timer);
    clearInterval(g.heartbeat);
    // One transaction: either the whole question is scored or none of it is.
    await retry(() => tx(async (c) => {
      await c.query(`update participants p set score=v.score, streak=v.streak, best_streak=v.best, lives=v.lives, out_at=v.out_at
        from unnest($1::uuid[],$2::int[],$3::int[],$4::int[],$5::int[],$6::int[]) v(id,score,streak,best,lives,out_at) where p.id=v.id`,
        [players.map((p) => p.id), players.map((p) => p.score), players.map((p) => p.streak), players.map((p) => p.best), players.map((p) => p.lives), players.map((p) => p.outAt)]);
      for (const t of g.teams) await c.query(`update game_teams set bonus=$2 where id=$1`, [t.id, t.bonus]);
      await c.query(`update participant_answers a set is_correct=v.ok, points=v.points
        from unnest($1::uuid[],$2::bool[],$3::int[]) v(id,ok,points) where a.participant_id=v.id and a.q_index=$4`,
        [answered.map(([id]) => id), answered.map(([, a]) => a.correct), answered.map(([, a]) => a.points), g.index]);
      await c.query(`insert into scores(session_id,participant_id,q_index,score,rank)
        select $1,v.id,$2,v.score,v.rank from unnest($3::uuid[],$4::int[],$5::int[]) v(id,score,rank) on conflict do nothing`,
        [g.id, g.index, ranked.map((r) => r.id), ranked.map((r) => r.score), ranked.map((r) => r.rank)]);
      await c.query(`insert into achievements(participant_id,code) select * from unnest($1::uuid[],$2::text[]) on conflict do nothing`,
        [awards.map((a) => a[0]), awards.map((a) => a[1])]);
      await c.query(`update game_sessions set phase='reveal', phase_ends_at=null, paused_ms=null, last_activity=now() where id=$1`, [g.id]);
    }));
    log("scored", { sessionId: g.id, index: g.index, answers: answered.length, players: players.length, ms: Math.round(performance.now() - started) });
    await announce(g, "ANSWER_EVALUATED", { index: g.index });
    await announce(g, "QUESTION_ENDED", { index: g.index });
    emit(g, "ANSWER_DISTRIBUTION_UPDATED", { index: g.index, distribution: distributionOf(g) });
    scoresChanged(g, players, ranked);
    pushAll(g);
  }

  /** Each player hears only about their own score. */
  function scoresChanged(g: Game, players: Player[], ranked: Standing[]) {
    const places = new Map(ranked.map((r) => [r.id, r.rank]));
    for (const p of players) emit(g, "PLAYER_SCORE_UPDATED", { index: g.index, score: p.score, points: g.answers.get(p.id)?.points ?? 0, rank: places.get(p.id) }, [...p.sockets]);
  }

  /** Host marks a typed answer as right after the question has closed. */
  async function accept(g: Game, text: string) {
    const x = g.snap.questions[g.index];
    if (g.phase !== "reveal" || x.type !== "type" || !x.manualReview) return;
    const changed: Player[] = [];
    for (const [pid, a] of g.answers) {
      const p = g.players.get(pid);
      if (!p || a.correct || normalize(a.answer.text ?? "") !== normalize(text)) continue;
      a.correct = true;
      p.streak = (a.streakBefore ?? 0) + 1;
      p.best = Math.max(p.best, p.streak);
      // a miss that is now accepted gives back the life and any lost wager
      if (p.outAt === g.index) p.outAt = null;
      p.lives = a.livesBefore ?? p.lives;
      const points = earn(rulesOf(g), g.snap.settings, x, a.ms, p.streak, 1, false) + (rulesOf(g).mode === "stakes" ? a.wager ?? 0 : 0);
      p.score += points - (a.points ?? 0);
      a.points = points;
      [p.hits, p.time] = [p.hits + 1, p.time + a.ms];
      changed.push(p);
    }
    if (!changed.length) return;
    g.ranked = undefined;
    const ranked = standings(g);
    await tx(async (c) => {
      for (const p of changed) {
        await c.query(`update participants set score=$2,streak=$3,best_streak=$4,lives=$5,out_at=$6 where id=$1`, [p.id, p.score, p.streak, p.best, p.lives, p.outAt]);
        await c.query(`update participant_answers set is_correct=true,points=$3 where participant_id=$1 and q_index=$2`, [p.id, g.index, g.answers.get(p.id)!.points]);
      }
      await c.query(`update scores s set score=v.score, rank=v.rank from unnest($1::uuid[],$2::int[],$3::int[]) v(id,score,rank)
        where s.participant_id=v.id and s.q_index=$4`, [ranked.map((r) => r.id), ranked.map((r) => r.score), ranked.map((r) => r.rank), g.index]);
    });
    await announce(g, "TYPED_ANSWER_APPROVED", { index: g.index }, hostRoom(g));
    scoresChanged(g, changed, ranked);
    pushAll(g);
  }

  async function finish(g: Game) {
    if (TERMINAL.includes(g.phase)) return;
    // Ending mid-question still scores the answers already in.
    if (g.phase === "question") await closeQuestion(g);
    const graded = g.snap.questions.slice(0, g.index + 1).filter((x) => x.type !== "poll" && !x.skipped).length;
    const awards: [string, string][] = [];
    const correct = await q<{ participant_id: string; n: number }>(
      `select participant_id, count(*)::int n from participant_answers where session_id=$1 and is_correct group by 1`, [g.id]);
    for (const r of standings(g)) {
      const p = g.players.get(r.id)!;
      const codes = [r.rank <= 3 && r.score > 0 ? "podium" : "", graded > 0 && correct.find((c) => c.participant_id === r.id)?.n === graded ? "perfect" : ""];
      for (const code of codes) if (code && !p.badges.has(code)) {
        p.badges.add(code);
        awards.push([p.id, code]);
      }
    }
    await q(`insert into achievements(participant_id,code) select * from unnest($1::uuid[],$2::text[]) on conflict do nothing`,
      [awards.map((a) => a[0]), awards.map((a) => a[1])]);
    g.ranked = undefined;
    await enter(g, "finished", null);
    await announce(g, "GAME_FINISHED");
    emit(g, "FINAL_RESULTS", { leaderboard: publicRows(standings(g).slice(0, 10)), players: g.players.size });
    log("game_finished", { sessionId: g.id, players: g.players.size, questions: g.index + 1 });
    await settle(g.id, g);
    pushAll(g);
    setTimeout(() => games.delete(g.id), 10 * 60_000).unref();
  }

  /** XP and history. A failure here never breaks the game: the sweeper tries again. */
  async function settle(id: string, g?: Game) {
    try {
      const rewards = await settleGame(id);
      for (const p of g?.players.values() ?? []) if (p.userId) p.reward = rewards.get(p.userId);
      await syncMatch(id);
    } catch (e) {
      log("error", { sessionId: id, message: `settling: ${(e as Error).message}`, stack: (e as Error).stack }, "error");
    }
  }

  async function cancel(g: Game, reason: "host" | "expired") {
    await enter(g, "cancelled", null);
    await announce(g, "GAME_CANCELLED", { reason });
    await settle(g.id);
    log("game_cancelled", { sessionId: g.id, reason });
    pushAll(g);
    games.delete(g.id);
  }

  /** The host drops the current question: nobody scores and streaks stand. */
  async function skipQuestion(g: Game) {
    g.snap.questions[g.index].skipped = true;
    g.answers.clear();
    await tx(async (c) => {
      await c.query(`delete from participant_answers where session_id=$1 and q_index=$2`, [g.id, g.index]);
      await c.query(`update game_sessions set snapshot=$2 where id=$1`, [g.id, JSON.stringify(g.snap)]);
    });
    await announce(g, "QUESTION_ENDED", { index: g.index, skipped: true });
    return nextQuestion(g);
  }

  /** `at` is the screen the host clicked on. A second click, or a click on an old screen, does nothing. */
  async function hostCommand(g: Game, command: string, arg?: string, at?: { phase?: string; index?: number; paused?: boolean }) {
    if (at && (at.phase !== g.phase || at.index !== g.index || at.paused !== (g.pausedMs !== null))) return { ignored: true };
    const allowed = Object.hasOwn(ALLOWED, command) ? ALLOWED[command] : null;
    if (!allowed) throw new UserError("Unknown command");
    if (command === "start" && g.phase === "lobby") {
      const problem = g.players.size ? teamProblem(g) : "Wait for at least one player";
      if (problem) throw new UserError(problem);
    }
    if (!allowed.includes(statusNow(g))) throw new UserError(command === "start" ? "The game has already started" : "You can't do that right now");
    log("host_command", { sessionId: g.id, command, status: statusNow(g), index: g.index });
    switch (command) {
      case "start":
        await announce(g, "GAME_STARTED");
        return nextQuestion(g);
      case "next":
        if (g.phase === "reveal") {
          if (g.index + 1 >= g.snap.questions.length || lastOne(g)) return finish(g);
          if (g.snap.settings.leaderboard === false) return nextQuestion(g);
          await enter(g, "leaderboard", null);
          await announce(g, "LEADERBOARD_UPDATED", { leaderboard: publicRows(standings(g).slice(0, 5)) });
          log("leaderboard_updated", { sessionId: g.id, index: g.index });
          return pushAll(g);
        }
        if (g.phase === "leaderboard") return lastOne(g) ? finish(g) : nextQuestion(g);
        return;
      case "skip":
        if (g.phase === "intro" && g.pausedMs === null) await openQuestion(g);
        else if (g.phase === "question" && g.pausedMs === null) await closeQuestion(g);
        return;
      case "pause":
        if ((g.phase !== "intro" && g.phase !== "question") || g.pausedMs !== null || g.endsAt === null) return;
        clearTimeout(g.timer);
        g.pausedMs = Math.max(0, g.endsAt - Date.now());
        g.endsAt = null;
        await persist(g);
        clearInterval(g.heartbeat);
        await announce(g, "GAME_PAUSED");
        timer(g);
        return pushAll(g);
      case "resume":
        if (g.pausedMs === null) return;
        g.endsAt = Date.now() + g.pausedMs;
        g.pausedMs = null;
        await persist(g);
        arm(g);
        await announce(g, "GAME_RESUMED");
        timer(g);
        beat(g);
        return pushAll(g);
      case "skipQuestion":
        return skipQuestion(g);
      case "cancel":
        return cancel(g, "host");
      case "accept":
        return accept(g, String(arg ?? ""));
      case "end":
        return finish(g);
      case "lateJoin":
        g.allowLate = !g.allowLate;
        await q(`update game_sessions set allow_late_join=$2 where id=$1`, [g.id, g.allowLate]);
        return pushHost(g);
      case "team": {
        const [player, team] = String(arg ?? "").split(":");
        const p = g.players.get(player);
        if (p) await moveTeam(g, p, team);
        return;
      }
      case "captain": {
        const p = g.players.get(String(arg));
        const t = g.teams.find((t) => t.id === p?.team);
        if (!p || !t) return;
        t.captain = p.id;
        await q(`update game_teams set captain_id=$2 where id=$1`, [t.id, p.id]);
        return pushAll(g);
      }
      case "teamSwitch": {
        if (!g.snap.rules?.teams || g.snap.match) return;
        g.snap.rules.teams.allowSwitch = !g.snap.rules.teams.allowSwitch;
        await q(`update game_sessions set snapshot=$2 where id=$1`, [g.id, JSON.stringify(g.snap)]);
        return pushAll(g);
      }
      case "kick": {
        const p = arg ? g.players.get(arg) : undefined;
        if (!p) return;
        await q(`update participants set kicked=true where id=$1`, [p.id]);
        g.players.delete(p.id);
        g.answers.delete(p.id);
        g.ranked = undefined;
        const theirs = [...p.sockets, "nobody"]; // an empty list would mean "everyone"
        io.to(theirs).emit("kicked");
        io.in(theirs).socketsLeave(`game:${g.id}`);
        await announce(g, "PLAYER_LEFT", { participantId: p.id, nickname: p.nickname, removed: true }, hostRoom(g));
        await captains(g);
        listChanged(g);
        return pushAll(g);
      }
    }
  }

  // ---------- connections ----------
  /** Player count for everyone, once per burst. */
  function listChanged(g: Game) {
    g.listPush ??= setTimeout(() => { g.listPush = undefined; emit(g, "PLAYER_LIST_UPDATED", { players: g.players.size }); }, 250);
  }

  async function attachPlayer(socket: Socket, g: Game, p: Player) {
    if (socket.disconnected) return;
    // one device per player: the newest connection wins
    const old = [...p.sockets].filter((id) => id !== socket.id); // resuming twice must not replace yourself
    if (old.length) {
      p.sockets.clear();
      io.to(old).emit("replaced");
      io.in(old).socketsLeave(`game:${g.id}`);
    }
    socket.data = { ...socket.data, gameId: g.id, playerId: p.id };
    await socket.join(`game:${g.id}`);
    p.sockets.add(socket.id);
    pushPlayer(g, p);
    pushHostSoon(g);
    pushLobbySoon(g);
  }

  /** Cancel or close games nobody has touched for a long time. */
  async function expire() {
    // optional retention: guest nicknames in old games become "Player N"
    if (RETENTION_DAYS && Date.now() > nextCleanUp) {
      nextCleanUp = Date.now() + 3_600_000;
      await anonymiseOld(RETENTION_DAYS);
    }
    await q(`delete from auth_sessions where expires_at < now()`);
    await q(`delete from email_tokens where expires_at < now()`);
    for (const { id } of await q<{ id: string }>(`select id from game_sessions where (phase='finished' and settled_at is null)
      or (phase in ('finished','cancelled') and id in (select session_id from tournament_matches where status='live')) order by ended_at limit 50`)) await settle(id);
    const idle = await q<{ id: string }>(`select id from game_sessions where phase not in ('finished','cancelled') and last_activity < now() - make_interval(secs => $1)`, [TTL_MS / 1000]);
    for (const { id } of idle) {
      const g = await load(id);
      if (!g) continue;
      await serial(g, async () => {
        if (g.hosts.size || [...g.players.values()].some((p) => p.sockets.size)) return q(`update game_sessions set last_activity=now() where id=$1`, [id]);
        if (g.phase === "lobby") return cancel(g, "expired");
        await finish(g); // keep the results of a game that was actually played
        log("game_expired", { sessionId: g.id });
      });
    }
  }
  const sweeper = setInterval(() => traced(() => expire().catch((e) => failure(null, e))), Math.min(60_000, TTL_MS));

  io.on("connection", (socket) => {
    const ip: string = socket.data.ip ?? "local";
    let events: number[] = [];
    const on = (event: string, fn: (payload: any) => Promise<unknown>) =>
      socket.on(event, (payload: any, ack?: (r: object) => void) => traced(async () => {
        const reply = typeof ack === "function" ? ack : () => {};
        try {
          const now = Date.now();
          events = events.filter((t) => now - t < 5000);
          if (events.push(now) > 40) throw new UserError("Slow down a little");
          const data = payload && typeof payload === "object" ? payload : {};
          reply({ ok: true, ...((await fn(data)) as object) });
        } catch (e) {
          if (e instanceof UserError) return reply({ error: e.message });
          const ref = correlationId();
          log("error", { event, sessionId: socket.data.gameId ?? socket.data.hostGame, message: (e as Error).message, stack: (e as Error).stack }, "error");
          reply({ error: `Something went wrong (reference ${ref})` });
        }
      }));

    on("time", async () => ({ now: Date.now() }));

    on("host:join", async ({ gameId }) => {
      const user = await userFromCookie(socket.handshake.headers.cookie);
      if (!user) throw new UserError("Sign in as the host");
      const g = typeof gameId === "string" && /^[0-9a-f-]{36}$/i.test(gameId) ? await load(gameId) : null;
      if (!g || g.hostId !== user.id) throw new UserError("Game not found");
      if (g.phase === "cancelled") throw new UserError("This game was cancelled or has expired. Start a new one.");
      socket.data.hostGame = g.id;
      await socket.join([`game:${g.id}`, hostRoom(g)]);
      const wasAway = !g.hosts.size;
      g.hosts.add(socket.id);
      g.hostSeen = true;
      log("host_joined", { sessionId: g.id });
      if (wasAway) pushAll(g); // players learn the host is back
      else socket.emit("state", hostState(g));
    });

    on("host:command", async ({ command, arg, at }) => {
      const id = socket.data.hostGame;
      const g = id ? await load(id) : null;
      if (!g) throw new UserError("Not hosting a game");
      return serial(g, () => hostCommand(g, String(command), typeof arg === "string" ? arg : undefined, at));
    });

    on("player:join", async ({ pin, nickname, avatar, entry }) => {
      if (socket.data.playerId || socket.data.joining) throw new UserError("Already joined");
      if (limited(`join:${ip}`, JOIN_LIMIT)) throw new UserError("Too many joins. Wait a minute.");
      // drop control and invisible characters, but keep the joiners Indian scripts need
      const name = String(nickname ?? "").normalize("NFC").replace(/(?![\u200C\u200D])[\p{Cc}\p{Cf}]/gu, "").trim().replace(/\s+/g, " ");
      if (!/[\p{L}\p{N}\p{S}]/u.test(name) || [...name].length > 20) throw new UserError("Nickname must be 1 to 20 characters");
      if (!/^\d{6}$/.test(String(pin))) throw new UserError("No game with that PIN");
      socket.data.joining = true;
      try {
        const user = await userFromCookie(socket.handshake.headers.cookie);
        const [r] = await q(`select id from game_sessions where pin=$1 and phase not in ('finished','cancelled')`, [String(pin)]);
        const g = r ? await load(r.id) : null;
        if (!g) throw new UserError("No game with that PIN");
        return await serial(g, async () => {
          if (TERMINAL.includes(g.phase)) throw new UserError("That game has ended");
          // the host of a game doesn't earn from it
          let userId = user && user.id !== g.hostId ? user.id : null;
          // a tournament match seats only its competitors, under the name they registered
          const ticket = g.snap.match ? await seat(g.snap.match.id, { token: typeof entry === "string" ? entry : null, userId }) : null;
          if (g.snap.match && !ticket) throw new UserError("This is a tournament match. Only its competitors can join.");
          if (ticket) userId = ticket.userId;
          // an account (or a competitor) has one seat per game: joining again takes that seat back
          const mine = [...g.players.values()].find((p) => (ticket && p.memberId === ticket.memberId) || (userId && p.userId === userId));
          if (mine) {
            const token = newToken();
            await q(`update participants set token_hash=$2 where id=$1`, [mine.id, sha(token)]);
            await attachPlayer(socket, g, mine);
            return { token, participantId: mine.id };
          }
          if (g.phase !== "lobby" && !g.allowLate) throw new UserError("That game has already started");
          if (g.players.size >= Math.min(MAX_PLAYERS, g.snap.settings.maxPlayers ?? MAX_PLAYERS)) throw new UserError("This game is full");
          const token = newToken();
          let face = Number.isInteger(avatar) && avatar >= 0 && avatar < BASE_AVATARS ? (avatar as number) : 0;
          let frame = "none";
          if (userId) {
            await ensureProfile(userId);
            const [look] = await q(`select avatar, frame from player_profiles where user_id=$1`, [userId]);
            [face, frame] = [look.avatar, look.frame];
          }
          const shown = ticket?.name ?? name;
          if (ticket && !userId) face = ticket.avatar;
          let team: string | null = null;
          if (ticket) team = g.teams.find((t) => t.entryId === ticket.entryId)?.id ?? null;
          else if (g.teams.length) {
            const free = openTeam(g);
            if (!free) throw new UserError("Every team is full");
            // with manual assignment the host places them; someone joining late can't wait for that
            if (rulesOf(g).teams?.assign !== "manual" || g.phase !== "lobby") team = free.id;
          }
          let row: { id: string };
          try {
            [row] = await q(`with touched as (update game_sessions set last_activity=now() where id=$1)
              insert into participants(session_id,nickname,token_hash,avatar,user_id,frame,team_id,member_id) values($1,$2,$3,$4,$5,$6,$7,$8) returning id`, [g.id, shown, sha(token), face, userId, frame, team, ticket?.memberId ?? null]);
          } catch (e: any) {
            if (e.code === "23505") throw new UserError("That nickname is taken");
            throw e;
          }
          const p: Player = { id: row.id, nickname: shown, avatar: face, score: 0, streak: 0, best: 0, hits: 0, time: 0, sockets: new Set(), badges: new Set(), lives: null, outAt: null, userId, frame, team, memberId: ticket?.memberId ?? null };
          g.players.set(p.id, p);
          await captains(g);
          g.ranked = undefined;
          await announce(g, "PLAYER_JOINED", { participantId: p.id, nickname: shown }, hostRoom(g));
          if (g.players.size === 1 && g.phase === "lobby") await announce(g, "GAME_READY");
          log("player_joined", { sessionId: g.id, participantId: p.id, players: g.players.size });
          await attachPlayer(socket, g, p);
          listChanged(g);
          return { token, participantId: p.id };
        });
      } finally {
        socket.data.joining = false;
      }
    });

    on("player:resume", async ({ token }) => {
      const [r] = await q(`select p.id,p.session_id from participants p join game_sessions s on s.id=p.session_id
        where p.token_hash=$1 and not p.kicked and s.phase <> 'cancelled'`, [sha(String(token))]);
      const g = r ? await load(r.session_id) : null;
      const p = g?.players.get(r.id);
      if (!g || !p) throw new UserError("Your place in that game has expired");
      await serial(g, async () => {
        await attachPlayer(socket, g, p);
        await announce(g, "PLAYER_RECONNECTED", { participantId: p.id, nickname: p.nickname }, hostRoom(g));
        log("player_reconnected", { sessionId: g.id, participantId: p.id });
      });
    });

    on("player:team", async ({ team }) => {
      const { gameId, playerId } = socket.data;
      const g = gameId ? await load(gameId) : null;
      if (!g) throw new UserError("Join a game first");
      await serial(g, async () => {
        const p = g.players.get(playerId);
        if (!p || !p.sockets.has(socket.id)) throw new UserError("Join a game first");
        if (!rulesOf(g).teams?.allowSwitch || g.snap.match || TERMINAL.includes(g.phase)) throw new UserError("The host hasn't allowed switching teams");
        await moveTeam(g, p, String(team));
      });
    });

    on("player:answer", async ({ index, answer, wager }) => {
      const receivedAt = Date.now(); // timed on arrival, never by the client's clock
      const { gameId, playerId } = socket.data;
      const g = gameId ? await load(gameId) : null;
      if (!g) throw new UserError("Join a game first");
      await serial(g, async () => {
        const p = g.players.get(playerId);
        const reject = (reason: string) => {
          emit(g, "ANSWER_REJECTED", { index, reason }, socket.id);
          log("answer_rejected", { sessionId: g.id, participantId: playerId, index: g.index, reason });
          return new UserError(reason);
        };
        if (!p || !p.sockets.has(socket.id)) throw reject("Join a game first");
        if (g.phase !== "question" || g.index !== index) throw reject("That question is closed");
        if (g.pausedMs !== null) throw reject("The game is paused");
        if (receivedAt > g.endsAt! + GRACE_MS) throw reject("Time is up");
        if (p.outAt !== null) throw reject("You're out of this game. Keep watching!");
        if (g.answers.has(p.id)) throw reject("You already answered");
        const x = g.snap.questions[g.index];
        const clean = cleanAnswer(x, answer);
        if (!clean) throw reject("That answer isn't valid");
        let bet: number | undefined;
        if (wager !== undefined && wager !== 0) {
          if (rulesOf(g).mode !== "stakes" || x.type === "poll") throw reject("This question takes no bets");
          if (!Number.isInteger(wager) || wager < 0 || wager > wagerLimit(rulesOf(g), p.score)) throw reject("That bet is too high");
          bet = wager as number;
        }
        // endsAt moves on pause/resume, so this excludes paused time
        const ms = Math.max(0, Math.min(x.timeLimit * 1000, x.timeLimit * 1000 - (g.endsAt! - receivedAt)));
        await q(`insert into participant_answers(participant_id,session_id,q_index,response,response_ms) values($1,$2,$3,$4,$5)`,
          [p.id, g.id, g.index, JSON.stringify({ ...clean, wager: bet }), ms]);
        g.answers.set(p.id, { answer: clean, ms, wager: bet });
        emit(g, "ANSWER_SUBMITTED", { index: g.index, count: g.answers.size }, hostRoom(g));
        emit(g, "ANSWER_ACCEPTED", { index: g.index, responseMs: ms }, socket.id);
        log("answer_submitted", { sessionId: g.id, participantId: p.id, index: g.index, responseMs: ms });
        pushPlayer(g, p);
        pushHostSoon(g);
        const waiting = alive(g).some((o) => o.sockets.size && !g.answers.has(o.id));
        if (!waiting) await closeQuestion(g);
      });
    });

    socket.on("disconnect", () => traced(async () => {
      try {
        const { gameId, playerId, hostGame } = socket.data;
        if (hostGame) {
          const g = await load(hostGame);
          if (g?.hosts.delete(socket.id) && !g.hosts.size) {
            log("host_disconnected", { sessionId: g.id });
            pushAll(g);
          }
        }
        if (!playerId) return;
        const g = await load(gameId);
        const p = g?.players.get(playerId);
        if (!g || !p || !p.sockets.delete(socket.id) || p.sockets.size) return;
        log("player_disconnected", { sessionId: g.id, participantId: p.id });
        await serial(g, () => announce(g, "PLAYER_LEFT", { participantId: p.id, nickname: p.nickname }, hostRoom(g)));
        pushHostSoon(g);
      } catch (e) {
        failure(null, e);
      }
    }));
  });

  return {
    expire,
    /** Stop timers (tests and shutdown). */
    async close() {
      clearInterval(sweeper);
      for (const p of games.values()) {
        const g = await p;
        if (g) {
          clearTimeout(g.timer);
          clearTimeout(g.hostPush);
          clearTimeout(g.lobbyPush);
          clearTimeout(g.listPush);
          clearInterval(g.heartbeat);
          await g.queue;
        }
      }
      games.clear();
    },
  };
}
