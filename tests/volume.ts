/** Analytics timing on made-up volume. Wipes the database it is given; use a scratch one. */
import { readFileSync } from "node:fs";

const url = process.env.VOLUME_DATABASE_URL;
if (!url) throw new Error("Set VOLUME_DATABASE_URL to a scratch database (it is wiped)");
process.env.DATABASE_URL = url;

async function main() {
  const GAMES = Number(process.env.GAMES ?? 200), PLAYERS = Number(process.env.PLAYERS ?? 100), QUESTIONS = 10;
  const { pool, q } = await import("../lib/db");
  const data = await import("../lib/analytics/query");
  const { reads, ensureFacts } = await import("../lib/analytics/facts");
  await pool.query("drop schema public cascade; create schema public");
  await pool.query(readFileSync("db/schema.sql", "utf8"));
  const [u] = await q(`insert into users(email,name,password_hash) values('v@test.dev','V','x') returning id`);
  const snap = { title: "Volume", questions: Array.from({ length: QUESTIONS }, (_, i) => ({ type: "multiple", text: `Question ${i}`, difficulty: "medium", timeLimit: 20, category: `Topic ${i % 4}`, options: ["a", "b", "c", "d"].map((id) => ({ id, text: id })), correct: ["a"] })) };
  await q(`insert into game_sessions(host_id,pin,snapshot,phase,ended_at) select $1, lpad(n::text,6,'0'), $2, 'finished', now() - make_interval(hours => n) from generate_series(1,$3) n`, [u.id, JSON.stringify(snap), GAMES]);
  await q(`insert into participants(session_id,nickname,token_hash,score,joined_at) select s.id, 'P' || n, s.id || ':' || n, n*10, s.ended_at - interval '1 hour' from game_sessions s, generate_series(1,$1) n`, [PLAYERS]);
  await q(`insert into game_events(session_id,type,payload,at) select s.id,'QUESTION_STARTED',jsonb_build_object('index',i), s.ended_at - interval '30 minutes' from game_sessions s, generate_series(0,$1) i`, [QUESTIONS - 1]);
  await q(`insert into participant_answers(session_id,participant_id,q_index,response,response_ms,is_correct,points)
    select p.session_id,p.id,i,jsonb_build_object('optionIds',jsonb_build_array((array['a','b','c','d'])[1+(random()*3)::int])), (random()*19000)::int, random()<0.6, 100 from participants p, generate_series(0,$1) i`, [QUESTIONS - 1]);
  await pool.query("analyze");
  const time = async (label: string, fn: () => Promise<unknown>) => { const t = performance.now(); await fn(); console.log(label.padEnd(34), `${Math.round(performance.now() - t)} ms`); };
  console.log(`${GAMES} games × ${PLAYERS} players × ${QUESTIONS} questions = ${GAMES * PLAYERS * QUESTIONS} answers`);
  await time("first build of analytics rows", () => ensureFacts(u.id));
  await pool.query("analyze analytics_responses");
  await time("overview", () => data.overview(u.id, {}));
  await time("sessions", () => data.sessions(u.id, {}));
  await time("score distribution", () => data.scoreBands(u.id, {}));
  await time("quizzes", () => data.quizzes(u.id, {}));
  await time("questions", () => data.questions(u.id, {}));
  await time("participants (first page)", () => data.people(u.id, {}));
  await time("topics", () => data.topics(u.id, {}));
  await time("overview, last 7 days", () => data.overview(u.id, { from: new Date(Date.now() - 7 * 864e5).toISOString().slice(0, 10) }));
  await pool.end(); await reads.end();
}
void main();
