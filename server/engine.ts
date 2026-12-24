import type { Server, Socket } from "socket.io";
import { userFromCookie } from "../lib/auth";
import { AVATARS } from "../lib/avatars";
import { q, tx } from "../lib/db";
import { cleanAnswer, credit, isCorrect, normalize, rank, score } from "../lib/scoring";
import { limited, newToken, sha } from "../lib/security";
import type { Answer, HostState, Phase, PlayerState, PublicQuestion, Snapshot } from "../lib/types";

export const INTRO_MS = Number(process.env.INTRO_MS ?? 3000);
export const MAX_PLAYERS = 200;
const GRACE_MS = 300; // network allowance after the deadline

type Player = {
  id: string; nickname: string; avatar: number; score: number; streak: number; best: number;
  sockets: Set<string>; badges: Set<string>;
};
type Game = {
  id: string; pin: string; hostId: string; quizId: string | null; snap: Snapshot; phase: Phase; index: number;
  endsAt: number | null; pausedMs: number | null; allowLate: boolean;
  players: Map<string, Player>;
  answers: Map<string, { answer: Answer; ms: number; correct?: boolean | null; points?: number; streakBefore?: number }>;
  timer?: NodeJS.Timeout; hostPush?: NodeJS.Timeout; lobbyPush?: NodeJS.Timeout;
  queue: Promise<unknown>;
};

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
      players: new Map(), answers: new Map(), queue: Promise.resolve(),
    };
    for (const p of await q(`select * from participants where session_id=$1 and not kicked order by joined_at`, [id]))
      g.players.set(p.id, { id: p.id, nickname: p.nickname, avatar: p.avatar, score: p.score, streak: p.streak, best: p.best_streak, sockets: new Set(), badges: new Set() });
    for (const a of await q(`select participant_id,code from achievements where participant_id = any($1::uuid[])`, [[...g.players.keys()]]))
      g.players.get(a.participant_id)?.badges.add(a.code);
    for (const a of await q(`select * from participant_answers where session_id=$1 and q_index=$2`, [id, g.index]))
      g.answers.set(a.participant_id, { answer: a.response, ms: a.response_ms, correct: a.is_correct, points: a.points });
    if (g.pausedMs === null && g.endsAt !== null) arm(g);
    return g;
  }

  // ---------- views ----------
  function standings(g: Game) {
    const rows = [...g.players.values()].map((p) => ({ id: p.id, nickname: p.nickname, avatar: p.avatar, score: p.score, delta: g.answers.get(p.id)?.points ?? 0 }));
    const before = new Map(rank(rows.map((r) => ({ id: r.id, nickname: r.nickname, score: r.score - r.delta }))).map((r) => [r.id, r.rank]));
    return rank(rows).map((r) => ({ ...r, move: before.get(r.id)! - r.rank }));
  }

  function base(g: Game, ranked: ReturnType<typeof standings>) {
    const x = g.index >= 0 ? g.snap.questions[g.index] : null;
    const shown = g.phase === "reveal";
    let question: PublicQuestion | null = null;
    // "answer after the video": the clip plays during the countdown, before answering opens
    if (x && (g.phase === "question" || g.phase === "reveal" || (g.phase === "intro" && x.answerAfterVideo && x.videoUrl))) {
      const { correct: _c, explanation: _e, ...pub } = x;
      question = pub;
    }
    return {
      phase: g.phase, title: g.snap.title, theme: g.snap.theme, index: g.index, total: g.snap.questions.length,
      endsAt: g.endsAt, pausedMs: g.pausedMs, serverNow: Date.now(), question,
      reveal: shown && x ? { correct: x.correct, explanation: g.snap.settings.explanations === false ? "" : x.explanation } : null,
      showRanks: g.snap.settings.leaderboard !== false, music: !!g.snap.settings.music,
      leaderboard: g.phase === "leaderboard" || g.phase === "finished" ? ranked.slice(0, g.phase === "finished" ? 10 : 5) : [],
    };
  }

  function hostState(g: Game): HostState {
    let distribution: Record<string, number> | null = null;
    if (g.phase === "reveal") {
      const x = g.snap.questions[g.index];
      distribution = {};
      for (const { answer, correct } of g.answers.values()) {
        const keys = x.type === "type" || x.type === "order" ? [correct ? "right" : "wrong"] : answer.optionIds ?? [];
        for (const k of keys) distribution[k] = (distribution[k] ?? 0) + 1;
      }
    }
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
      ...base(g, standings(g)), role: "host", quizId: g.quizId, gameId: g.id, pin: g.pin, allowLateJoin: g.allowLate,
      answered: g.answers.size, distribution,
      players: [...g.players.values()].map((p) => ({ id: p.id, nickname: p.nickname, avatar: p.avatar, connected: p.sockets.size > 0 })),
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

  /** Named domain event: sent to everyone in the game and recorded. */
  async function announce(g: Game, type: string, payload: object = {}) {
    io.to(`game:${g.id}`).emit(type, payload);
    await q(`insert into game_events(session_id,type,payload) values($1,$2,$3)`, [g.id, type, JSON.stringify(payload)]);
  }

  // ---------- phases ----------
  function arm(g: Game) {
    clearTimeout(g.timer);
    if (g.endsAt === null) return;
    const phase = g.phase;
    const index = g.index;
    const wait = g.endsAt - Date.now() + (phase === "question" ? GRACE_MS : 0);
    g.timer = setTimeout(() => {
      serial(g, async () => {
        if (g.phase !== phase || g.index !== index || g.pausedMs !== null) return;
        if (phase === "intro") await openQuestion(g);
        else if (phase === "question") await closeQuestion(g);
      }).catch(console.error);
    }, Math.max(0, wait));
  }

  const persist = (g: Game) =>
    q(`update game_sessions set phase=$2,q_index=$3,phase_ends_at=$4,paused_ms=$5,
       ended_at=case when $2='finished' then now() else ended_at end where id=$1`,
      [g.id, g.phase, g.index, g.endsAt === null ? null : new Date(g.endsAt), g.pausedMs]);

  async function enter(g: Game, phase: Phase, durationMs: number | null) {
    clearTimeout(g.timer);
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
    const x = g.snap.questions[g.index];
    const clip = x.answerAfterVideo && x.videoUrl ? Math.max(0, (x.videoEnd ?? 0) - (x.videoStart ?? 0)) * 1000 : 0;
    await enter(g, "intro", clip || INTRO_MS);
    pushAll(g);
  }

  async function openQuestion(g: Game) {
    await enter(g, "question", g.snap.questions[g.index].timeLimit * 1000);
    await announce(g, "QUESTION_STARTED", { index: g.index });
    pushAll(g);
  }

  async function closeQuestion(g: Game) {
    const x = g.snap.questions[g.index];
    let fastest: string | null = null;
    let fastestMs = Infinity;
    for (const p of g.players.values()) {
      const a = g.answers.get(p.id);
      const correct = a ? isCorrect(x, a.answer) : x.type === "poll" ? null : false;
      const before = p.streak;
      if (correct !== null) p.streak = correct ? p.streak + 1 : 0; // polls don't break a streak
      p.best = Math.max(p.best, p.streak);
      if (!a) continue;
      a.correct = correct;
      a.streakBefore = before;
      // partial credit earns a share of the points, without a streak bonus
      const share = correct === false ? credit(x, a.answer) : 0;
      a.points = score({ points: share ? Math.round(x.points * share) : x.points, timeLimit: x.timeLimit, responseMs: a.ms, correct: correct === true || share > 0, streak: share ? 1 : p.streak, settings: g.snap.settings });
      p.score += a.points;
      if (correct && a.ms < fastestMs) [fastest, fastestMs] = [p.id, a.ms];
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

    const ranked = standings(g);
    const players = [...g.players.values()];
    const answered = [...g.answers.entries()].filter(([id]) => g.players.has(id));
    g.phase = "reveal";
    g.endsAt = g.pausedMs = null;
    clearTimeout(g.timer);
    // One transaction: either the whole question is scored or none of it is.
    await tx(async (c) => {
      await c.query(`update participants p set score=v.score, streak=v.streak, best_streak=v.best
        from unnest($1::uuid[],$2::int[],$3::int[],$4::int[]) v(id,score,streak,best) where p.id=v.id`,
        [players.map((p) => p.id), players.map((p) => p.score), players.map((p) => p.streak), players.map((p) => p.best)]);
      await c.query(`update participant_answers a set is_correct=v.ok, points=v.points
        from unnest($1::uuid[],$2::bool[],$3::int[]) v(id,ok,points) where a.participant_id=v.id and a.q_index=$4`,
        [answered.map(([id]) => id), answered.map(([, a]) => a.correct), answered.map(([, a]) => a.points), g.index]);
      await c.query(`insert into scores(session_id,participant_id,q_index,score,rank)
        select $1,v.id,$2,v.score,v.rank from unnest($3::uuid[],$4::int[],$5::int[]) v(id,score,rank) on conflict do nothing`,
        [g.id, g.index, ranked.map((r) => r.id), ranked.map((r) => r.score), ranked.map((r) => r.rank)]);
      await c.query(`insert into achievements(participant_id,code) select * from unnest($1::uuid[],$2::text[]) on conflict do nothing`,
        [awards.map((a) => a[0]), awards.map((a) => a[1])]);
      await c.query(`update game_sessions set phase='reveal', phase_ends_at=null, paused_ms=null where id=$1`, [g.id]);
    });
    await announce(g, "ANSWER_EVALUATED", { index: g.index });
    await announce(g, "QUESTION_ENDED", { index: g.index });
    pushAll(g);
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
      a.points = score({ points: x.points, timeLimit: x.timeLimit, responseMs: a.ms, correct: true, streak: p.streak, settings: g.snap.settings });
      p.score += a.points;
      changed.push(p);
    }
    if (!changed.length) return;
    const ranked = standings(g);
    await tx(async (c) => {
      for (const p of changed) {
        await c.query(`update participants set score=$2,streak=$3,best_streak=$4 where id=$1`, [p.id, p.score, p.streak, p.best]);
        await c.query(`update participant_answers set is_correct=true,points=$3 where participant_id=$1 and q_index=$2`, [p.id, g.index, g.answers.get(p.id)!.points]);
      }
      await c.query(`update scores s set score=v.score, rank=v.rank from unnest($1::uuid[],$2::int[],$3::int[]) v(id,score,rank)
        where s.participant_id=v.id and s.q_index=$4`, [ranked.map((r) => r.id), ranked.map((r) => r.score), ranked.map((r) => r.rank), g.index]);
    });
    await announce(g, "ANSWER_ACCEPTED", { index: g.index, text });
    pushAll(g);
  }

  async function finish(g: Game) {
    if (g.phase === "finished") return;
    // Ending mid-question still scores the answers already in.
    if (g.phase === "question") await closeQuestion(g);
    const graded = g.snap.questions.slice(0, g.index + 1).filter((x) => x.type !== "poll").length;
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
    await enter(g, "finished", null);
    await announce(g, "GAME_FINISHED");
    pushAll(g);
    setTimeout(() => games.delete(g.id), 10 * 60_000).unref();
  }

  async function hostCommand(g: Game, command: string, arg?: string) {
    switch (command) {
      case "start":
        if (g.phase !== "lobby") return;
        if (!g.players.size) throw new UserError("Wait for at least one player");
        await announce(g, "GAME_STARTED");
        return nextQuestion(g);
      case "next":
        if (g.phase === "reveal") {
          if (g.index + 1 >= g.snap.questions.length) return finish(g);
          if (g.snap.settings.leaderboard === false) return nextQuestion(g);
          await enter(g, "leaderboard", null);
          await announce(g, "LEADERBOARD_UPDATED");
          return pushAll(g);
        }
        if (g.phase === "leaderboard") return nextQuestion(g);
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
        await announce(g, "GAME_PAUSED");
        return pushAll(g);
      case "resume":
        if (g.pausedMs === null) return;
        g.endsAt = Date.now() + g.pausedMs;
        g.pausedMs = null;
        await persist(g);
        arm(g);
        await announce(g, "GAME_RESUMED");
        return pushAll(g);
      case "accept":
        return accept(g, String(arg ?? ""));
      case "end":
        return finish(g);
      case "lateJoin":
        g.allowLate = !g.allowLate;
        await q(`update game_sessions set allow_late_join=$2 where id=$1`, [g.id, g.allowLate]);
        return pushHost(g);
      case "kick": {
        const p = arg ? g.players.get(arg) : undefined;
        if (!p) return;
        await q(`update participants set kicked=true where id=$1`, [p.id]);
        g.players.delete(p.id);
        g.answers.delete(p.id);
        const theirs = [...p.sockets, "nobody"]; // an empty list would mean "everyone"
        io.to(theirs).emit("kicked");
        io.in(theirs).socketsLeave(`game:${g.id}`);
        await announce(g, "PLAYER_LEFT", { nickname: p.nickname, removed: true });
        return pushAll(g);
      }
    }
  }

  // ---------- connections ----------
  async function attachPlayer(socket: Socket, g: Game, p: Player) {
    socket.data = { ...socket.data, gameId: g.id, playerId: p.id };
    await socket.join(`game:${g.id}`);
    p.sockets.add(socket.id);
    pushPlayer(g, p);
    pushHostSoon(g);
    pushLobbySoon(g);
  }

  io.on("connection", (socket) => {
    const ip: string = socket.data.ip ?? "local";
    const on = (event: string, fn: (payload: any) => Promise<unknown>) =>
      socket.on(event, async (payload: any, ack?: (r: object) => void) => {
        const reply = typeof ack === "function" ? ack : () => {};
        try {
          reply({ ok: true, ...((await fn(payload ?? {})) as object) });
        } catch (e) {
          if (!(e instanceof UserError)) console.error(e);
          reply({ error: e instanceof UserError ? e.message : "Something went wrong" });
        }
      });

    on("time", async () => ({ now: Date.now() }));

    on("host:join", async ({ gameId }) => {
      const user = await userFromCookie(socket.handshake.headers.cookie);
      if (!user) throw new UserError("Sign in as the host");
      const g = /^[0-9a-f-]{36}$/i.test(gameId) ? await load(gameId) : null;
      if (!g || g.hostId !== user.id) throw new UserError("Game not found");
      socket.data.hostGame = g.id;
      await socket.join([`game:${g.id}`, hostRoom(g)]);
      socket.emit("state", hostState(g));
    });

    on("host:command", async ({ command, arg }) => {
      const id = socket.data.hostGame;
      const g = id ? await load(id) : null;
      if (!g) throw new UserError("Not hosting a game");
      await serial(g, () => hostCommand(g, command, arg));
    });

    on("player:join", async ({ pin, nickname, avatar }) => {
      if (socket.data.playerId) throw new UserError("Already joined");
      if (limited(`join:${ip}`, 600)) throw new UserError("Too many joins. Wait a minute.");
      const name = String(nickname ?? "").normalize("NFC").replace(/[\p{Cc}\p{Cf}]/gu, "").trim().replace(/\s+/g, " ");
      if (name.length < 1 || [...name].length > 20) throw new UserError("Nickname must be 1 to 20 characters");
      const [r] = await q(`select id from game_sessions where pin=$1 and phase<>'finished'`, [String(pin)]);
      const g = r ? await load(r.id) : null;
      if (!g) throw new UserError("No game with that PIN");
      return serial(g, async () => {
        if (g.phase === "finished") throw new UserError("That game has ended");
        if (g.phase !== "lobby" && !g.allowLate) throw new UserError("That game has already started");
        if (g.players.size >= Math.min(MAX_PLAYERS, g.snap.settings.maxPlayers ?? MAX_PLAYERS)) throw new UserError("This game is full");
        const token = newToken();
        const face = Number.isInteger(avatar) && avatar >= 0 && avatar < AVATARS.length ? (avatar as number) : 0;
        let row;
        try {
          [row] = await q(`insert into participants(session_id,nickname,token_hash,avatar) values($1,$2,$3,$4) returning id`, [g.id, name, sha(token), face]);
        } catch (e: any) {
          if (e.code === "23505") throw new UserError("That nickname is taken");
          throw e;
        }
        const p: Player = { id: row.id, nickname: name, avatar: face, score: 0, streak: 0, best: 0, sockets: new Set(), badges: new Set() };
        g.players.set(p.id, p);
        await announce(g, "PLAYER_JOINED", { nickname: name });
        await attachPlayer(socket, g, p);
        return { token };
      });
    });

    on("player:resume", async ({ token }) => {
      const [r] = await q(`select id,session_id from participants where token_hash=$1 and not kicked`, [sha(String(token))]);
      const g = r ? await load(r.session_id) : null;
      const p = g?.players.get(r.id);
      if (!g || !p) throw new UserError("Your place in that game has expired");
      await serial(g, () => attachPlayer(socket, g, p));
    });

    on("player:answer", async ({ index, answer }) => {
      const receivedAt = Date.now(); // timed on arrival, never by the client's clock
      const { gameId, playerId } = socket.data;
      const g = gameId ? await load(gameId) : null;
      if (!g) throw new UserError("Join a game first");
      await serial(g, async () => {
        const p = g.players.get(playerId);
        if (!p) throw new UserError("Join a game first");
        if (g.phase !== "question" || g.index !== index) throw new UserError("That question is closed");
        if (g.pausedMs !== null) throw new UserError("The game is paused");
        if (receivedAt > g.endsAt! + GRACE_MS) throw new UserError("Time is up");
        if (g.answers.has(p.id)) throw new UserError("You already answered");
        const x = g.snap.questions[g.index];
        const clean = cleanAnswer(x, answer);
        if (!clean) throw new UserError("That answer isn't valid");
        // endsAt moves on pause/resume, so this excludes paused time
        const ms = Math.max(0, Math.min(x.timeLimit * 1000, x.timeLimit * 1000 - (g.endsAt! - receivedAt)));
        await q(`insert into participant_answers(participant_id,session_id,q_index,response,response_ms) values($1,$2,$3,$4,$5)`,
          [p.id, g.id, g.index, JSON.stringify(clean), ms]);
        g.answers.set(p.id, { answer: clean, ms });
        io.to(hostRoom(g)).emit("ANSWER_SUBMITTED", { count: g.answers.size });
        pushPlayer(g, p);
        pushHostSoon(g);
        const waiting = [...g.players.values()].some((o) => o.sockets.size && !g.answers.has(o.id));
        if (!waiting) await closeQuestion(g);
      });
    });

    socket.on("disconnect", async () => {
      const { gameId, playerId } = socket.data;
      if (!playerId) return;
      const g = await load(gameId);
      const p = g?.players.get(playerId);
      if (!g || !p) return;
      p.sockets.delete(socket.id);
      if (!p.sockets.size) {
        await serial(g, () => announce(g, "PLAYER_LEFT", { nickname: p.nickname })).catch(console.error);
        pushHostSoon(g);
      }
    });
  });

  return {
    /** Stop timers (tests and shutdown). */
    async close() {
      for (const p of games.values()) {
        const g = await p;
        if (g) {
          clearTimeout(g.timer);
          clearTimeout(g.hostPush);
          clearTimeout(g.lobbyPush);
          await g.queue;
        }
      }
      games.clear();
    },
  };
}
