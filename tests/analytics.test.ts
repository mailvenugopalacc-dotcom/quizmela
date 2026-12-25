/**
 * Phase 7: analytics. Games are played through real sockets; the expected figures below are worked out by hand
 * from who answered what, not from the code under test.
 *
 * Questions: Q1, Q2 "Science > Plants"; Q3 "Science > Water".   T right, F wrong, - no answer.
 *   Game 1        Q1 Q2 Q3      Game 2 (Dev joins after Q1)   Q1 Q2 Q3
 *     Asha        T  T  F         Asha                        T  T  F
 *     Ben         T  F  F         Ben                         T  T  T
 *     Chitra      F  -  F         Dev                         .  T  -
 */
import { harness, type Harness } from "./harness";
import { strFromU8, unzipSync } from "fflate";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { aiStub, type Stub } from "./aistub";
import { reviewFlags, verdict, observed } from "../lib/analytics/insights";
import { improvement } from "../lib/analytics/query";
import { unsupported } from "../lib/analytics/ask";
import { anonymiseOld } from "../lib/analytics/facts";

let h: Harness;
let stub: Stub;
let api: typeof import("../app/api/analytics/[[...path]]/route");
let host = "", other = "", quizId = "", g1 = "", g2 = "", ashaAccount = "";

async function get(path: string, cookie = host, method: "GET" | "POST" | "PUT" | "DELETE" = "GET", body?: unknown) {
  const [route] = path.split("?");
  const req = new Request(`http://test/api/analytics/${path}`, { method, headers: { cookie, "content-type": "application/json" }, body: body === undefined ? undefined : JSON.stringify(body) });
  const res = await api[method](req, { params: Promise.resolve({ path: route.split("/") }) });
  const type = res.headers.get("content-type") ?? "";
  return { status: res.status, headers: res.headers, data: type.includes("json") ? await res.json() : type.includes("csv") ? await res.text() : new Uint8Array(await res.arrayBuffer()) as any };
}

async function play(first: Record<string, (boolean | null)[]>, late?: { name: string; answers: (boolean | null)[] }) {
  const created = await h.call("POST", "games", { quizId, allowLateJoin: true }, host);
  const game = await h.host(host, created.data.gameId);
  const names = Object.keys(first);
  const players = [];
  for (const n of names) players.push(await game.join(n, n === "Asha" ? { cookie: ashaAccount } : {}));
  await game.command("start");
  for (let i = 0; i < 3; i++) {
    await game.ask(players, players.map((_, p) => (late && p === names.length ? late.answers[i] : first[names[p]] ? first[names[p]][i] : late!.answers[i])));
    if (late && i === 0) { players.push(await game.join(late.name)); names.push(late.name); first[late.name] = late.answers; }
    await game.next();
  }
  await h.until(game.socket, (v) => v.phase === "finished");
  return created.data.gameId as string;
}

beforeAll(async () => {
  h = await harness();
  api = await import("../app/api/analytics/[[...path]]/route");
  stub = await aiStub();
  host = await h.account("Teacher");
  other = await h.account("Other teacher");
  ashaAccount = await h.account("Asha");
  quizId = await h.quiz(host, 3, {
    title: "=Plants and water", questions: [
      h.question("Which part makes food?", { category: "Science > Plants" }),
      h.question("पौधे कौन सी गैस छोड़ते हैं?", { category: "Science > Plants" }),
      h.question("At what temperature does water boil?", { category: "Science > Water" }),
    ],
    settings: { randomizeQuestions: false },
  });
  g1 = await play({ Asha: [true, true, false], Ben: [true, false, false], Chitra: [false, null, false] });
  // the first game happened in March, to test date filters and ordering
  await h.q(`update game_sessions set ended_at='2026-03-10T12:00:00Z' where id=$1`, [g1]);
  g2 = await play({ Asha: [true, true, false], Ben: [true, true, true] }, { name: "Dev", answers: [null, true, null] });
}, 120_000);
afterAll(async () => { stub.close(); delete process.env.ANTHROPIC_API_KEY; delete process.env.ANTHROPIC_BASE_URL; await h.close(); });

describe("totals match the hand count", () => {
  it("counts games, people, answers, accuracy and completion", async () => {
    const { overview: o, sessions } = (await get("overview")).data;
    expect(o).toMatchObject({ quizzes: 1, games: 2, participants: 6, active: 4, attempts: 17, correct: 9, incorrect: 6, unanswered: 2, answered: 15, accuracy: 52.9, completionRate: 66.7 });
    expect(sessions.map((s: any) => [s.id, s.players, s.attempts, s.correct, s.unanswered, s.accuracy])).toEqual([[g1, 3, 9, 3, 1, 33.3], [g2, 3, 8, 6, 1, 75]]);
  });

  it("agrees with the raw answer and score records", async () => {
    const o = (await get("overview")).data.overview;
    const [raw] = await h.q(`select count(*)::int n, round(avg(response_ms))::int ms, count(*) filter (where is_correct)::int ok from participant_answers`);
    expect([o.answered, o.ms, o.correct]).toEqual([raw.n, raw.ms, raw.ok]);
    const scores = (await h.q<{ score: number }>(`select score from participants`)).map((r) => r.score);
    expect([o.highScore, o.lowScore, o.avgScore]).toEqual([Math.max(...scores), Math.min(...scores), Math.round(scores.reduce((a, b) => a + b, 0) / scores.length)]);
    const bands = (await get("overview")).data.bands;
    expect(bands.reduce((n: number, b: any) => n + b.players, 0)).toBe(6);
    for (const b of bands) expect(b.players).toBe(scores.filter((s) => s >= b.from && s <= b.to).length);
  });

  it("analyses every question, with median time and the answers chosen", async () => {
    const d = (await get("questions")).data;
    const by = (start: string) => d.all.find((x: any) => x.text.startsWith(start));
    expect(by("Which part")).toMatchObject({ attempts: 5, correct: 4, incorrect: 1, unanswered: 0, accuracy: 80, topic: "Science" });
    expect(by("पौधे")).toMatchObject({ attempts: 6, correct: 4, incorrect: 1, unanswered: 1, accuracy: 66.7 });
    expect(by("At what")).toMatchObject({ attempts: 6, correct: 1, incorrect: 4, unanswered: 1, accuracy: 16.7 });
    expect(by("At what").options.map((o: any) => o.count).reduce((a: number, b: number) => a + b)).toBe(5);
    expect(by("At what").options.find((o: any) => o.correct).count).toBe(1);
    const times = (await h.q<{ response_ms: number }>(`select a.response_ms from participant_answers a join game_sessions s on s.id=a.session_id where s.snapshot->'questions'->a.q_index->>'text' like 'At what%' order by 1`)).map((r) => r.response_ms);
    expect(by("At what").medianMs).toBe(times[2]); // five answers: the third
    // under 10 attempts nothing is ranked or flagged
    expect([d.hardest, d.easiest, by("At what").observed, by("At what").flags]).toEqual([null, null, null, []]);
  });

  it("follows each participant and improvement", async () => {
    const rows = (await get("people")).data.rows;
    const by = (name: string) => rows.find((r: any) => r.name === name);
    expect(by("Asha")).toMatchObject({ games: 2, completed: 2, attempts: 6, correct: 4, accuracy: 66.7, improvement: 0, account: true });
    expect(by("Ben")).toMatchObject({ games: 2, attempts: 6, correct: 4, improvement: 66.7, account: false });
    expect(by("Chitra")).toMatchObject({ games: 1, completed: 0, unanswered: 1, improvement: null });
    expect(by("Dev")).toMatchObject({ games: 1, attempts: 2, correct: 1 });
    const one = (await get(`people/${encodeURIComponent(by("Ben").person)}`)).data;
    expect(one.timeline.map((g: any) => g.accuracy)).toEqual([33.3, 100]);
  });

  it("does not judge a topic on too little evidence", async () => {
    const topics = (await get("topics")).data.topics;
    expect(topics.map((t: any) => [t.name, t.attempts, t.correct, t.questions, t.games, t.level])).toEqual([["Science > Plants", 11, 8, 2, 2, "unknown"], ["Science > Water", 6, 1, 1, 2, "unknown"]]);
    expect(topics[0].trend.map((m: any) => [m.month, m.accuracy])).toContainEqual(["2026-03", 50]);
    expect(topics[1].repeated).toBe(1); // only Asha got the boiling question wrong in both games
  });
});

describe("filters", () => {
  const o = async (q: string) => (await get(`overview?${q}`)).data.overview;
  it("limits by date in the viewer's time zone, session, category, difficulty and quiz", async () => {
    expect(await o("to=2026-03-10")).toMatchObject({ games: 1, attempts: 9, correct: 3 });
    expect(await o("from=2026-03-11")).toMatchObject({ games: 1, attempts: 8, correct: 6 });
    expect((await o("to=2026-03-10&tz=840")).games).toBe(0); // 12:00 UTC is already the 11th at UTC+14
    expect(await o(`session=${g2}`)).toMatchObject({ games: 1, correct: 6 });
    expect((await o("category=Science")).attempts).toBe(17);
    expect((await o("category=History")).games).toBe(0);
    expect((await o("topic=Science")).attempts).toBe(17);
    expect((await o("difficulty=hard")).games).toBe(0);
    expect((await o("difficulty=medium")).attempts).toBe(17);
    expect((await o(`quiz=${quizId}`)).attempts).toBe(17);
  });
  it("rejects nonsense", async () => {
    expect((await get("overview?from=yesterday")).status).toBe(400);
    expect((await get("overview?quiz=1';drop table users;--")).status).toBe(400);
  });
});

describe("classes, comparisons and revision", () => {
  let classId = "";
  it("tracks a class, its assignment and who has not played", async () => {
    classId = (await get("classes", host, "POST", { name: "7B" })).data.id;
    const people = (await get("people")).data.rows;
    const asha = people.find((r: any) => r.name === "Asha");
    expect((await get(`classes/${classId}/members`, host, "POST", { members: [{ person: asha.person, name: "Asha" }, { name: "  BEN " }, { name: "Esha" }] })).status).toBe(200);
    expect((await get(`classes/${classId}/quizzes`, host, "POST", { quizId, due: "2026-12-31" })).status).toBe(200);
    const d = (await get(`classes/${classId}`)).data;
    expect(d.overview).toMatchObject({ attempts: 12, correct: 8, accuracy: 66.7 });
    expect(d.participation).toBe(66.7);
    expect(d.assignments[0]).toMatchObject({ played: 2, missing: ["Esha"], due: "2026-12-31" });
    expect((await get(`overview?group=${classId}`)).data.overview.attempts).toBe(12);
    expect((await get("classes", host, "POST", { name: "7B" })).status).toBe(409);
  });

  it("builds a draft revision quiz from the weakest questions, keeping Hindi intact", async () => {
    const r = (await get("revision", host, "POST", {})).data;
    expect(r.questions).toBe(3);
    const quiz = (await h.call("GET", `quizzes/${r.id}`, undefined, host)).data;
    expect(quiz.status).toBe("draft");
    expect(quiz.questions.map((q: any) => q.text)).toEqual(["At what temperature does water boil?", "पौधे कौन सी गैस छोड़ते हैं?", "Which part makes food?"]);
    for (const q of quiz.questions) expect(q.options.filter((o: any) => o.correct)).toHaveLength(1);
  });

  it("does not show one teacher's data to another, or to a stranger", async () => {
    expect((await get("overview", "")).status).toBe(401);
    expect((await get("overview", other)).data.overview).toMatchObject({ games: 0, attempts: 0, quizzes: 0 });
    expect((await get(`overview?session=${g1}`, other)).data.overview.games).toBe(0);
    expect((await get(`overview?group=${classId}`, other)).data.overview.games).toBe(0);
    expect((await get(`classes/${classId}`, other)).status).toBe(404);
    expect((await get(`classes/${classId}/members`, other, "POST", { members: [{ name: "x" }] })).status).toBe(404);
    expect((await get(`classes/${classId}`, other, "DELETE")).status).toBe(404);
    expect((await get(`live/${g1}`, other)).status).toBe(404);
    expect((await get(`report/class?group=${classId}`, other)).status).toBe(404);
    expect((await get("revision", other, "POST", {})).status).toBe(409);
    const asha = (await h.q(`select id from users where name='Asha'`))[0].id;
    expect((await get(`people/u:${asha}`, other)).status).toBe(404);
    expect((await get("classes", other, "POST", { name: "mine" })).status).toBe(200);
  });

  it("shows players only their own answers", async () => {
    const mine = (await get("me", ashaAccount)).data;
    expect(mine.games.map((g: any) => g.accuracy)).toEqual([66.7, 66.7]);
    expect(mine.organisation).toBeNull();
    // Asha is a player: she hosted nothing, so the host views are empty for her
    expect((await get("overview", ashaAccount)).data.overview.games).toBe(0);
  });

  it("keeps organisation totals anonymous until three members have played", async () => {
    const asha = (await h.q(`select id from users where name='Asha'`))[0].id;
    const [org] = await h.q(`insert into organizations(name,code,created_by) select 'School','SCH123',id from users where name='Teacher' returning id`);
    await h.q(`insert into player_profiles(user_id,nickname,friend_code,org_id) values($1,'Asha','FRIEND01',$2) on conflict(user_id) do update set org_id=excluded.org_id`, [asha, org.id]);
    const d = (await get("me", host)).data.organisation;
    expect(d).toMatchObject({ tooFew: true, active: 1 });
    expect(JSON.stringify(d)).not.toContain("Asha");
  });
});

describe("live panel", () => {
  it("shows connected play and hides right answers until a question closes", async () => {
    const created = await h.call("POST", "games", { quizId, allowLateJoin: true }, host);
    const game = await h.host(host, created.data.gameId);
    const p = [await game.join("Zed"), await game.join("Yan")];
    await game.command("start");
    await h.until(game.socket, (v) => v.phase === "question");
    const right = game.snapshot.questions[0].correct[0];
    await h.send(p[0], "player:answer", { index: 0, answer: { optionIds: [right] } });
    const open = (await get(`live/${game.gameId}`)).data;
    expect(open).toMatchObject({ players: 2, answeredNow: 1, questionsClosed: 0, accuracy: null, last: null });
    await game.command("skip");
    await h.until(game.socket, (v) => v.phase === "reveal");
    const shut = (await get(`live/${game.gameId}`)).data;
    expect(shut).toMatchObject({ questionsClosed: 1, accuracy: 100, engagement: 50, last: { number: 1, answered: 1 } });
    expect(shut.last.distribution.find((o: any) => o.correct).count).toBe(1);
    // a question nobody answers still counts as closed
    await game.next();
    await h.until(game.socket, (v) => v.phase === "question" && v.index === 1);
    await game.command("skip");
    await h.until(game.socket, (v) => v.phase === "reveal" && v.index === 1);
    expect((await get(`live/${game.gameId}`)).data).toMatchObject({ questionsClosed: 2, engagement: 25, last: { number: 2, answered: 0, accuracy: null } });
    // unfinished games are not part of the analytics yet
    expect((await get("overview")).data.overview.games).toBe(2);
    await game.command("cancel");
  }, 30_000);
});

describe("reports and exports", () => {
  it("builds all six report types", async () => {
    const people = (await get("people")).data.rows;
    const [c] = (await get("classes")).data.classes;
    for (const [type, q] of [["quiz", `quiz=${quizId}`], ["questions", ""], ["monthly", "from=2026-03-01&to=2026-03-31"], ["participant", `person=${encodeURIComponent(people[0].person)}`], ["class", `group=${c.id}`]]) {
      const r = await get(`report/${type}?${q}`);
      expect(r.status, `${type} ${JSON.stringify(r.data).slice(0, 300)}`).toBe(200);
      expect(r.data.period, type).toBeTruthy();
      expect(r.data.summary.length, type).toBeGreaterThan(3);
      expect(r.data.tables.length, type).toBeGreaterThan(0);
    }
    const cupId = (await h.q(`insert into tournaments(organizer_id,code,name,format,scoring) select id,'ABCDEF','Cup','single','{"mode":"classic"}' from users where name='Teacher' returning id`))[0].id;
    expect((await get(`report/tournament?tournament=${cupId}`)).data.title).toBe("Tournament report: Cup");
    expect((await get(`report/tournament?tournament=${cupId}`, other)).status).toBe(404);
    expect((await get("report/quiz")).status).toBe(400);
    expect((await get("report/nothing")).status).toBe(404);
  });

  it("writes CSV and Excel with the same figures, Hindi intact and no live formulas", async () => {
    const csv = await get(`report/quiz/csv?quiz=${quizId}`);
    expect(csv.headers.get("content-disposition")).toContain("quizmela-quiz-report.csv");
    expect(csv.data).toContain("पौधे कौन सी गैस छोड़ते हैं?");
    expect(csv.data).toContain(`"Accuracy %","52.9"`);
    expect(csv.data).toContain(`"'=Plants and water"`);
    expect(csv.data).not.toMatch(/(^|,)"=/m);
    const xlsx = await get(`report/quiz/xlsx?quiz=${quizId}`);
    expect(xlsx.headers.get("content-type")).toContain("spreadsheetml");
    const files = unzipSync(xlsx.data);
    const all = Object.entries(files).filter(([n]) => n.startsWith("xl/worksheets/")).map(([, v]) => strFromU8(v)).join("");
    expect(all).toContain("पौधे");
    expect(all).toContain("<v>52.9</v>");
    expect(all).not.toContain("<f>");
  });

  it("matches the per-game report, which no longer counts a late joiner as skipping", async () => {
    const r = (await h.call("GET", `games/${g2}/report`, undefined, host)).data;
    expect(r.questions.map((q: any) => [q.noAnswer, q.accuracy])).toEqual([[0, 100], [0, 100], [1, 33]]);
  });
});

describe("assistant", () => {
  it("says so when AI is not set up", async () => {
    delete process.env.ANTHROPIC_API_KEY;
    expect((await get("ask")).data.ready).toBe(false);
    expect((await get("ask", host, "POST", { question: "Which questions were hardest?" })).status).toBe(503);
  });

  it("sends recorded figures without names, puts names back, and flags invented numbers", async () => {
    Object.assign(process.env, { ANTHROPIC_API_KEY: "secret-key", ANTHROPIC_BASE_URL: stub.url });
    const r = (await get("ask", host, "POST", { question: "Which students improved the most?" })).data;
    const sent = stub.calls.at(-1)!;
    for (const name of ["Asha", "Ben", "Chitra", "Dev"]) expect(sent.user).not.toContain(name);
    expect(r.answer).toContain("Ben did best"); // Player 1 is the most improved
    expect(r).toMatchObject({ unsupported: [], period: { from: "2026-03-10" }, dataset: { games: 2, gradedAnswers: 17 } });
    expect((await get("ask", host, "POST", { question: "please invent" })).data.unsupported).toEqual(["97.3"]);
    expect((await h.q(`select count(*)::int n from ai_usage where operation='analytics'`))[0].n).toBe(2);
    expect((await get("ask", other, "POST", { question: "anything?" })).status).toBe(409);
  });
});

describe("rules, on their own", () => {
  it("judges difficulty, topics and improvement only with enough data", () => {
    expect([observed(9, 9), observed(10, 8), observed(10, 5), observed(10, 4)]).toEqual([null, "easy", "medium", "hard"]);
    const t = { topic: "T", subtopic: "", attempts: 20, correct: 10, questions: 4, games: 2 };
    expect([verdict(t).level, verdict({ ...t, correct: 14 }).level, verdict({ ...t, correct: 18 }).level]).toEqual(["gap", "practise", "strong"]);
    expect([verdict({ ...t, games: 1 }).level, verdict({ ...t, questions: 1 }).level, verdict({ ...t, attempts: 9, correct: 0 }).level]).toEqual(["unknown", "unknown", "unknown"]);
    expect([improvement([0.5]), improvement([0.25, 0.5, 0.75]), improvement([1, 0.5, 0.5, 0.5])]).toEqual([null, 50, -25]);
    expect(unsupported("Player 14 scored 66.7% in 3 games, about 67%, not 45%", { a: 66.7 })).toEqual(["45"]);
  });
  it("flags a question for review for stated reasons, not just a low score", () => {
    const q = { type: "multiple", difficulty: "medium", attempts: 40, correct: 10, answered: 40, timeShare: 0.3, options: [{ text: "r", correct: true, count: 10 }, { text: "w1", correct: false, count: 10 }, { text: "w2", correct: false, count: 10 }, { text: "w3", correct: false, count: 10 }] };
    expect(reviewFlags({ ...q, options: q.options.map((o) => ({ ...o, count: o.correct ? 16 : 8 })), correct: 16 }, 0.3)).toEqual([]);
    expect(reviewFlags({ ...q, options: [q.options[0], { text: "w1", correct: false, count: 29 }, { text: "w2", correct: false, count: 1 }] }, 0.3).join()).toMatch(/at least as often[\s\S]*Almost nobody picked "w2"/);
    expect(reviewFlags({ ...q, difficulty: "easy", timeShare: 0.9 }, 0.3).join()).toMatch(/longer[\s\S]*Marked beginner/);
  });
});

describe("retention", () => {
  it("replaces old guest names without changing totals or merging people", async () => {
    const before = (await get("overview")).data.overview;
    expect(await anonymiseOld(30)).toBeGreaterThan(0);
    const after = (await get("overview")).data.overview;
    expect([after.attempts, after.correct, after.participants]).toEqual([before.attempts, before.correct, before.participants]);
    const names = (await get("people")).data.rows.map((r: any) => r.name);
    expect(names).toContain("Asha"); // signed-in players keep their name
    expect(names).not.toContain("Chitra");
    expect(await anonymiseOld(30)).toBe(0);
  });
});
