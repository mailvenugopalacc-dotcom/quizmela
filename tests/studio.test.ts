import { execFileSync, spawn } from "node:child_process";
import { readFileSync } from "node:fs";
import { rm } from "node:fs/promises";
import type { AddressInfo } from "node:net";
import { io as connect, type Socket } from "socket.io-client";
import { afterAll, beforeAll, describe, expect, it } from "vitest";

process.env.DATABASE_URL = "postgres://quiz:quiz@localhost:5432/quizmela_test";
process.env.INTRO_MS = "50";
process.env.LOG_LEVEL = "silent";
process.env.UPLOAD_DIR = "/tmp/quizmela-test-uploads";
const { pool, q } = await import("../lib/db");
const api = await import("../app/api/[...path]/route");
const { createApp } = await import("../server/create");
const { credit, isCorrect } = await import("../lib/scoring");
const { snapQuestion } = await import("../lib/snapshot");
const { blankQuestion, changeType } = await import("../lib/question");
const { issues, quizSchema } = await import("../lib/validate");
const { CSV_TEMPLATE, fromCsv, fromJson, parseCsv, toExport } = await import("../lib/importers");
const { DEFAULT_SETTINGS } = await import("../lib/types");
const { SAMPLES } = await import("../lib/samples");

const PNG = Uint8Array.from(Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhWpH9AAAAABJRU5ErkJggg==", "base64"));
let cookie = "", other = "";
async function call(method: "GET" | "POST" | "PUT" | "DELETE", path: string, body?: unknown, auth = cookie) {
  const form = body instanceof FormData;
  const req = new Request(`http://test/api/${path}`, {
    method, headers: { cookie: auth, "x-client-ip": "2.2.2.2", ...(form ? {} : { "content-type": "application/json" }) },
    body: body === undefined ? undefined : form ? body : JSON.stringify(body),
  });
  const res = await api[method](req, { params: Promise.resolve({ path: path.split("/") }) });
  const text = await res.text();
  return { status: res.status, headers: res.headers, data: res.headers.get("content-type")?.includes("json") ? JSON.parse(text) : text };
}
const file = (bytes: Uint8Array, name = "चित्र.png") => { const f = new FormData(); f.set("file", new File([bytes as BlobPart], name)); return f; };
const register = async (email: string) => (await call("POST", "auth/register", { email, password: "correct horse", name: "Host" }, "")).headers.get("set-cookie")!.split(";")[0];
const quizOf = (questions: any[], extra: object = {}) => ({ ...SAMPLES[0], title: "Studio", status: "draft", settings: DEFAULT_SETTINGS, questions, ...extra });
const make = (type: any, patch: object = {}) => ({ ...blankQuestion(type), text: "Q?", options: blankQuestion(type).options.map((o, i) => ({ ...o, text: o.text || `opt ${i}`, correct: o.correct || (type === "multiselect" && i === 0), ...(type === "image" ? { imageUrl: "https://example.org/a.png" } : {}) })), ...(type === "video" ? { videoUrl: "https://youtu.be/dQw4w9WgXcQ" } : {}), ...patch });

let app: ReturnType<typeof createApp>;
let url = "";
const sockets: Socket[] = [];
const latest = new Map<Socket, any>();
function client(extraHeaders?: Record<string, string>) {
  const s = connect(url, { transports: ["websocket"], forceNew: true, extraHeaders });
  s.on("state", (v) => latest.set(s, v));
  sockets.push(s);
  return s;
}
const send = (s: Socket, event: string, payload: object = {}): Promise<any> => s.timeout(10_000).emitWithAck(event, payload);
async function until(s: Socket, test: (v: any) => boolean) {
  const end = Date.now() + 15_000;
  while (Date.now() < end) {
    const v = latest.get(s);
    if (v && test(v)) return v;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error(`timed out; last state: ${JSON.stringify(latest.get(s))?.slice(0, 300)}`);
}

beforeAll(async () => {
  await pool.query("drop schema public cascade; create schema public");
  await pool.query(readFileSync("db/schema.sql", "utf8"));
  cookie = await register("studio@test.dev");
  other = await register("studio2@test.dev");
  app = createApp((_req, res) => res.writeHead(404).end());
  await new Promise<void>((r) => app.http.listen(0, r));
  url = `http://localhost:${(app.http.address() as AddressInfo).port}`;
});
afterAll(async () => {
  sockets.forEach((s) => s.disconnect());
  await new Promise((r) => setTimeout(r, 200));
  await app.engine.close();
  await new Promise((r) => app.io.close(r));
  await pool.end();
  await rm("/tmp/quizmela-test-uploads", { recursive: true, force: true });
});

describe("question rules", () => {
  it("accepts a complete question of all eight types", () => {
    for (const type of ["multiple", "truefalse", "multiselect", "type", "poll", "order", "image", "video"]) expect(issues(make(type)), type).toEqual([]);
  });
  it("points each problem at its field", () => {
    expect(issues(blankQuestion()).map((i) => i.field)).toEqual(["text", "answer:0", "answer:1", "answer:2", "answer:3"]);
    const dup = make("multiple"); dup.options[2].text = " OPT 0 ";
    expect(issues(dup)).toEqual([{ field: "answer:2", message: "Same as answer 1" }]);
    expect(issues(make("multiple", { timeLimit: 2 }))[0].field).toBe("time");
    expect(issues(make("video", { videoUrl: "https://example.org/page" }))[0].field).toBe("media");
    expect(issues(make("image", { options: make("multiple").options })).map((i) => i.message)).toContain("Add a picture");
  });
  it("keeps typed answers when the type changes", () => {
    const q = make("multiple");
    expect(changeType(q, "multiselect").options.map((o) => o.text)).toEqual(q.options.map((o) => o.text));
    expect(changeType(q, "type").options).toEqual([{ text: "opt 0", correct: true }]);
    expect(changeType(q, "truefalse").options.map((o) => o.text)).toEqual(["True", "False"]);
  });
  it("awards partial credit by the chosen rule", () => {
    const x = (partial: any) => snapQuestion(make("multiselect", { partial, options: ["a", "b", "c", "d"].map((t, i) => ({ text: t, correct: i < 2 })) }), DEFAULT_SETTINGS);
    for (const [rule, oneRight, oneRightOneWrong] of [["none", 0, 0], ["correct", 0.5, 0], ["minus", 0.5, 0]] as const) {
      const s = x(rule);
      const wrong = s.options.find((o) => !s.correct.includes(o.id))!.id;
      expect(credit(s, { optionIds: [s.correct[0]] })).toBe(oneRight);
      expect(credit(s, { optionIds: [s.correct[0], wrong] })).toBe(oneRightOneWrong);
      expect(credit(s, { optionIds: [...s.correct, wrong] })).toBe(rule === "minus" ? 0.5 : 0);
    }
  });
  it("honours case and space settings for typed answers, in any script", () => {
    const x = (patch: object) => snapQuestion(make("type", { options: [{ text: "New  Delhi", correct: true }, { text: "नई दिल्ली", correct: true }], ...patch }), DEFAULT_SETTINGS);
    expect(isCorrect(x({}), { text: " new delhi " })).toBe(true);
    expect(isCorrect(x({ caseSensitive: true }), { text: "new Delhi" })).toBe(false);
    expect(isCorrect(x({ trimSpaces: false }), { text: "new delhi" })).toBe(false);
    expect(isCorrect(x({}), { text: "नई  दिल्ली" })).toBe(true);
  });
  it("fills in quiz defaults and lets a question override them", () => {
    const settings = { ...DEFAULT_SETTINGS, defaultTime: 45, defaultPoints: 500 };
    expect(snapQuestion(make("multiple"), settings)).toMatchObject({ timeLimit: 45, points: 500 });
    expect(snapQuestion(make("multiple", { timeLimit: 10, points: 0 }), settings)).toMatchObject({ timeLimit: 10, points: 0 });
  });
});

describe("import and export", () => {
  it("reads the documented CSV template, Hindi included", () => {
    const out = fromCsv(CSV_TEMPLATE);
    expect(out.errors).toEqual([]);
    expect(out.value!.map((x) => x.type)).toEqual(["multiple", "truefalse", "multiselect", "type", "poll", "order"]);
    expect(out.value![0].options[1]).toEqual({ text: "नई दिल्ली", correct: true });
    expect(out.value!.flatMap((x) => issues(x))).toEqual([]);
  });
  it("handles quoted commas and line breaks", () => {
    expect(parseCsv('a,"b, ""c""\nd"\r\n1,2')).toEqual([["a", 'b, "c"\nd'], ["1", "2"]]);
  });
  it("names the row and the reason when something is wrong", () => {
    const out = fromCsv("type,question,option1,option2,correct,time\nmultiple,,a,b,3,500\nessay,x,a,b,1,");
    expect(out.value).toBeNull();
    expect(out.errors.join(" | ")).toMatch(/Row 2: question is empty.*Row 2: correct “3”.*Row 2: time must be.*Row 3: type “essay”/);
    expect(fromCsv("question,answer\nx,y").errors[0]).toMatch(/Missing columns: type, option1, correct/);
    expect(fromCsv("type,question,option1,correct\ntype,\uFFFD,a,").errors[0]).toMatch(/UTF-8/);
  });
  it("round-trips a quiz through JSON as a private draft", () => {
    const text = "ಕನ್ನಡ · తెలుగు · தமிழ் · हिन्दी · $x^2$ **bold**";
    const quiz = quizSchema.parse(quizOf([make("multiple", { text })], { status: "published", visibility: "public" }));
    const out = fromJson(JSON.parse(JSON.stringify(toExport(quiz))));
    expect(out.value).toMatchObject({ status: "draft", visibility: "private", questions: [{ text }] });
    expect(fromJson({ hello: 1 }).errors).toEqual(["This isn't a QuizMela quiz file"]);
    expect(fromJson({ format: "quizmela-quiz", quiz: { title: "x", questions: [{ type: "nope" }] } }).errors[0]).toMatch(/^Question 1, type/);
  });
});

describe("saving, history, bank and media", () => {
  it("stores every field and every script exactly", async () => {
    const text = "ಕನ್ನಡ తెలుగు தமிழ் हिन्दी ₹ π";
    const sent = quizOf(["multiple", "truefalse", "multiselect", "type", "poll", "order", "image", "video"].map((t) => make(t, { text })), { title: text, visibility: "public", difficulty: "hard", coverUrl: "https://example.org/c.png" });
    sent.questions[2].partial = "minus"; sent.questions[3].manualReview = true; sent.questions[7].videoEnd = 9; sent.questions[0].timeLimit = 33;
    const { id } = (await call("POST", "quizzes", sent)).data;
    const got = (await call("GET", `quizzes/${id}`)).data;
    expect(got).toMatchObject({ title: text, visibility: "public", difficulty: "hard", coverUrl: "https://example.org/c.png" });
    expect(got.questions.map((x: any) => x.type)).toEqual(sent.questions.map((x) => x.type));
    expect(got.questions[2].partial).toBe("minus");
    expect(got.questions[3].manualReview).toBe(true);
    expect(got.questions[7]).toMatchObject({ videoEnd: 9, text });
    expect([got.questions[0].timeLimit, got.questions[1].timeLimit]).toEqual([33, null]);
    expect(got.questions[6].options[0].imageUrl).toBe("https://example.org/a.png");
  });
  it("saves 100 questions quickly and refuses 101", async () => {
    const hundred = Array.from({ length: 100 }, (_, i) => make("multiple", { text: `Question ${i}` }));
    const t0 = Date.now();
    const { id } = (await call("POST", "quizzes", quizOf(hundred))).data;
    expect((await call("PUT", `quizzes/${id}`, quizOf(hundred))).status).toBe(200);
    expect(Date.now() - t0).toBeLessThan(3000);
    expect((await call("GET", `quizzes/${id}`)).data.questions.map((x: any) => x.text)).toEqual(hundred.map((x) => x.text));
    expect((await call("POST", "quizzes", quizOf([...hundred, make("multiple")]))).data.error).toMatch(/at most 100/);
  });
  it("keeps versions and restores one", async () => {
    const { id } = (await call("POST", "quizzes", quizOf([make("multiple", { text: "first" })]))).data;
    await call("PUT", `quizzes/${id}`, quizOf([make("multiple", { text: "second" })])); // autosave within 10 minutes: no new version
    await call("PUT", `quizzes/${id}`, { ...quizOf([make("multiple", { text: "third" })]), manual: true });
    const versions = (await call("GET", `quizzes/${id}/versions`)).data;
    expect(versions.map((v: any) => v.label)).toEqual(["Saved draft", "Created"]);
    expect((await call("GET", `quizzes/${id}/versions`, undefined, other)).status).toBe(404);
    await call("POST", `quizzes/${id}/versions`, { versionId: versions[1].id });
    expect((await call("GET", `quizzes/${id}`)).data.questions[0].text).toBe("first");
  });
  it("lets the bank be edited without touching quizzes that copied from it", async () => {
    const { id } = (await call("POST", "bank", make("multiple", { text: "original", category: "Maths" }))).data;
    const [copy] = (await call("GET", "bank")).data;
    const quiz = (await call("POST", "quizzes", quizOf([copy]))).data.id;
    expect((await call("PUT", `bank/${id}`, make("multiple", { text: "changed" }), other)).status).toBe(404);
    expect((await call("PUT", `bank/${id}`, make("multiple", { text: "changed" }))).status).toBe(200);
    expect((await call("GET", "bank")).data.map((x: any) => x.text)).toEqual(["changed"]);
    expect((await call("GET", `quizzes/${quiz}`)).data.questions[0].text).toBe("original");
  });
  it("shares public quizzes only once published, as independent copies", async () => {
    const hidden = (await call("POST", "quizzes", quizOf([make("multiple")], { visibility: "public" }))).data.id;
    const open = (await call("POST", "quizzes", quizOf([make("multiple")], { title: "Open one", visibility: "public", status: "published" }))).data.id;
    const listed = (await call("GET", "public", undefined, other)).data.map((x: any) => x.id);
    expect(listed).toContain(open);
    expect(listed).not.toContain(hidden);
    expect((await call("POST", `public/${hidden}`, {}, other)).status).toBe(404);
    const copy = (await call("POST", `public/${open}`, {}, other)).data.id;
    expect((await call("GET", `quizzes/${copy}`, undefined, other)).data).toMatchObject({ status: "draft", visibility: "private" });
  });
  it("uploads, serves, protects and deletes media", async () => {
    expect((await call("POST", "upload", file(new TextEncoder().encode("<script>"), "x.png"))).status).toBe(415);
    const { url: link } = (await call("POST", "upload", file(PNG))).data;
    const res = await fetch(url + link);
    expect([res.status, res.headers.get("content-type")]).toEqual([200, "image/png"]);
    const part = await fetch(url + link, { headers: { range: "bytes=1-3" } });
    expect([part.status, await part.text()]).toEqual([206, "PNG"]);
    expect((await fetch(`${url}/uploads/..%2F..%2Fpackage.json`)).status).toBe(404);
    const [asset] = (await call("GET", "media")).data;
    expect(asset).toMatchObject({ name: "चित्र.png", used: 0 });
    expect((await call("GET", "media", undefined, other)).data).toEqual([]);
    expect((await call("DELETE", `media/${asset.id}`, undefined, other)).status).toBe(404);
    const quiz = (await call("POST", "quizzes", quizOf([make("multiple", { imageUrl: link })]))).data.id;
    expect((await call("DELETE", `media/${asset.id}`)).status).toBe(409);
    await call("DELETE", `quizzes/${quiz}`);
    expect((await call("DELETE", `media/${asset.id}`)).status).toBe(200);
    expect((await fetch(url + link)).status).toBe(404);
    const broken = await call("POST", "quizzes", quizOf([make("multiple", { imageUrl: link })], { status: "published" }));
    expect(broken.data.error).toBe("Question 1: a media file is missing");
  });
  it("works the same against an S3-compatible bucket", async () => {
    const server = spawn("moto_server", ["-p", "5077"], { stdio: "ignore" });
    try {
      Object.assign(process.env, { S3_ENDPOINT: "http://127.0.0.1:5077", AWS_ACCESS_KEY_ID: "test", AWS_SECRET_ACCESS_KEY: "test" });
      for (let i = 0; i < 100; i++) if (await fetch("http://127.0.0.1:5077").then(() => true, () => false)) break; else await new Promise((r) => setTimeout(r, 100));
      execFileSync("python3", ["-c", "import boto3; boto3.client('s3', endpoint_url='http://127.0.0.1:5077', region_name='us-east-1', aws_access_key_id='t', aws_secret_access_key='t').create_bucket(Bucket='media')"]);
      process.env.S3_BUCKET = "media";
      const { url: link } = (await call("POST", "upload", file(PNG))).data;
      const part = await fetch(url + link, { headers: { range: "bytes=1-3" } });
      expect([part.status, await part.text()]).toEqual([206, "PNG"]);
      const [asset] = (await call("GET", "media")).data;
      expect((await call("DELETE", `media/${asset.id}`)).status).toBe(200);
      expect((await fetch(url + link)).status).toBe(404);
    } finally {
      delete process.env.S3_BUCKET;
      server.kill();
    }
  }, 30_000);
});

describe("live game with studio settings", () => {
  it("applies late join, player limit, video-first, manual review, identified polls and no leaderboard", async () => {
    const quiz = quizOf([
      make("video", { answerAfterVideo: true, videoEnd: 1 }),
      make("type", { manualReview: true, options: [{ text: "Tokyo", correct: true }] }),
      make("poll", { anonymous: false }),
    ], { status: "published", settings: { ...DEFAULT_SETTINGS, leaderboard: false, explanations: false, maxPlayers: 1, lateJoin: true } });
    quiz.questions[1].explanation = "secret";
    const { id } = (await call("POST", "quizzes", quiz)).data;
    const { gameId } = (await call("POST", "games", { quizId: id })).data;
    const [{ pin, allow_late_join }] = await q(`select pin, allow_late_join from game_sessions where id=$1`, [gameId]);
    expect(allow_late_join).toBe(true);
    const host = client({ cookie }), a = client(), b = client();
    await send(host, "host:join", { gameId });
    await send(a, "player:join", { pin, nickname: "आशा" });
    expect((await send(b, "player:join", { pin, nickname: "B" })).error).toBe("This game is full");

    await send(host, "host:command", { command: "start" });
    const intro = await until(a, (v) => v.phase === "intro");
    expect(intro.question.videoUrl).toContain("youtu"); // clip first, answering closed
    expect(intro.question.correct).toBeUndefined();
    expect((await send(a, "player:answer", { index: 0, answer: { optionIds: [intro.question.options[0].id] } })).error).toMatch(/closed/);
    const asked = await until(a, (v) => v.phase === "question");
    await send(a, "player:answer", { index: 0, answer: { optionIds: [asked.question.options[0].id] } });
    await until(host, (v) => v.phase === "reveal");

    await send(host, "host:command", { command: "next" }); // no leaderboard step
    await until(a, (v) => v.phase === "question" && v.index === 1);
    expect(latest.get(a).showRanks).toBe(false);
    await send(a, "player:answer", { index: 1, answer: { text: "東京" } });
    const review = await until(host, (v) => v.phase === "reveal" && v.index === 1);
    expect(review.review).toEqual([{ text: "東京", count: 1 }]);
    expect(review.reveal.explanation).toBe("");
    const before = latest.get(a).score;
    await send(host, "host:command", { command: "accept", arg: "東京" });
    const after = await until(a, (v) => v.result?.correct === true);
    expect(after.score).toBe(before + after.result.points);
    expect(after.result.points).toBeGreaterThan(1000); // speed points plus a streak bonus
    const report = (await call("GET", `games/${gameId}/report`)).data;
    expect(report.players[0].score).toBe(after.score);

    await send(host, "host:command", { command: "next" });
    const poll = await until(a, (v) => v.phase === "question" && v.index === 2);
    await send(a, "player:answer", { index: 2, answer: { optionIds: [poll.question.options[1].id] } });
    const shown = await until(host, (v) => v.phase === "reveal" && v.index === 2);
    expect(shown.voters[poll.question.options[1].id]).toEqual(["आशा"]);
    expect((await call("GET", `games/${gameId}/report`)).data.questions[2].votes[1].names).toEqual(["आशा"]);
  }, 30_000);
});
