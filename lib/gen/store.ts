/** Sources, projects and review actions. Every query is scoped to the owner. */
import { randomUUID } from "node:crypto";
import type pg from "pg";
import { z } from "zod";
import { q, tx } from "../db";
import { addMedia } from "../media";
import { getQuiz, saveQuiz } from "../quizzes";
import { newToken } from "../security";
import { putFile, removeFile } from "../storage";
import { DEFAULT_SETTINGS, type Question, type Quiz } from "../types";
import { problems, questionSchema } from "../validate";
import { decodeText, ExtractError, kindOf, textSections, type Section } from "./extract";
import { cost, setup, tokens } from "./llm";
import { estimate, type Part } from "./pipeline";
import { BLOOMS, settingsSchema, type Estimate, type GenSettings, type Item, type ProjectView, type SourceView, type Topic } from "./types";

export class Refused extends Error {
  constructor(message: string, readonly status = 400) { super(message); }
}

export const MAX_SOURCES = 8, MAX_CHARS = 1_200_000, MAX_ITEMS = 100;
const dailyLimit = () => Number(process.env.AI_DAILY_TOKENS || 2_000_000);

/* ---------- jobs ---------- */

export async function enqueue(c: pg.PoolClient, owner: string, kind: string, ref: { projectId?: string; sourceId?: string }, input: unknown = {}) {
  const busy = await c.query(`select count(*)::int n from ai_jobs where owner_id=$1 and status in ('queued','running')`, [owner]);
  if (busy.rows[0].n >= 10) throw new Refused("You already have several jobs waiting. Let them finish first.", 429);
  const { rows } = await c.query(`insert into ai_jobs(owner_id,project_id,source_id,kind,input,message) values($1,$2,$3,$4,$5,'Waiting to start')
    on conflict do nothing returning id`, [owner, ref.projectId ?? null, ref.sourceId ?? null, kind, JSON.stringify(input)]);
  if (!rows[0]) throw new Refused("This quiz is still being worked on", 409);
  return rows[0].id as string;
}

/* ---------- usage ---------- */

export async function usedToday(owner: string) {
  const [r] = await q(`select coalesce(sum(input_tokens+output_tokens),0)::int n from ai_usage where owner_id=$1 and at > now() - interval '24 hours'`, [owner]);
  return r.n as number;
}
export async function allow(owner: string, extra: number) {
  const s = setup();
  if (!s.ready) throw new Refused(s.problem, 503);
  if ((await usedToday(owner)) + extra > dailyLimit()) throw new Refused("That would pass today's AI limit for your account. Try fewer questions or come back tomorrow.", 429);
}
export const status = async (owner: string) => ({ ...setup(), usedToday: await usedToday(owner), dailyLimit: dailyLimit() });

/* ---------- sources ---------- */

const insertSource = (c: pg.PoolClient, owner: string, kind: string, name: string, size: number, extra: { sections?: Section[]; status?: string; file?: string } = {}) =>
  c.query(`insert into ai_sources(owner_id,kind,name,size,status,sections,file) values($1,$2,$3,$4,$5,$6,$7) returning id`,
    [owner, kind, name.normalize("NFC").slice(0, 200), size, extra.status ?? "processing", JSON.stringify(extra.sections ?? []), extra.file ?? ""]).then((r) => r.rows[0].id as string);

export async function addFile(owner: string, name: string, bytes: Uint8Array, language: string) {
  const [n] = await q(`select count(*)::int n from ai_sources where owner_id=$1`, [owner]);
  if (n.n >= 200) throw new Refused("Delete some old sources first (limit 200)");
  const kind = kindOf(name, bytes);
  // not a name the /uploads route will serve: the original stays private and is deleted after reading
  const file = `src-${newToken().slice(0, 24)}.bin`;
  await putFile(file, bytes, "application/octet-stream");
  return tx(async (c) => {
    const id = await insertSource(c, owner, kind, name, bytes.length, { file });
    await enqueue(c, owner, "extract", { sourceId: id }, { language });
    return { id };
  });
}

export async function addText(owner: string, name: string, text: string) {
  if (text.trim().length < 40) throw new Refused("Paste at least a few sentences");
  if (text.length > MAX_CHARS) throw new Refused("That text is too long. Split it into smaller parts.");
  const sections = textSections(decodeText(new TextEncoder().encode(text)));
  return tx(async (c) => ({ id: await insertSource(c, owner, "text", name || sections[0].title, text.length, { sections, status: "ready" }) }));
}

export async function addUrl(owner: string, url: string) {
  return tx(async (c) => {
    const id = await insertSource(c, owner, "url", url, 0);
    await enqueue(c, owner, "url", { sourceId: id }, { url });
    return { id };
  });
}

/** An existing quiz becomes reading material, one section per question. */
export async function addQuiz(owner: string, quizId: string) {
  const quiz = await getQuiz(quizId, owner);
  if (!quiz) throw new Refused("Quiz not found", 404);
  const sections = quiz.questions.filter((x) => x.text.trim()).map((x, i) => {
    const right = x.options.filter((o) => o.correct || x.type === "order").map((o, n) => (x.prompts ? `${x.prompts[n]} = ${o.text}` : o.text)).filter(Boolean);
    return { ref: `question ${i + 1}`, title: x.text.slice(0, 80), text: [x.text, right.length ? `Answer: ${right.join(", ")}` : "", x.explanation].filter(Boolean).join("\n"), images: x.imageUrl ? [x.imageUrl] : [] };
  });
  if (!sections.length) throw new Refused("That quiz has no questions yet");
  return tx(async (c) => ({ id: await insertSource(c, owner, "quiz", quiz.title, 0, { sections, status: "ready" }) }));
}

const view = (r: any): SourceView => ({
  id: r.id, kind: r.kind, name: r.name, size: r.size, status: r.status, error: r.error, warnings: r.warnings,
  chars: r.sections.reduce((n: number, s: Section) => n + s.text.length, 0),
  sections: r.sections.map((s: Section) => ({ ref: s.ref, title: s.title, chars: s.text.length, preview: s.text.slice(0, 600), images: s.images })),
});

export const listSources = async (owner: string, ids?: string[]) =>
  (await q(`select * from ai_sources where owner_id=$1 and ($2::uuid[] is null or id = any($2)) order by created_at desc limit 50`, [owner, ids ?? null])).map(view);

export async function deleteSource(owner: string, id: string) {
  const [r] = await q(`delete from ai_sources where id=$1 and owner_id=$2 returning file`, [id, owner]);
  if (!r) throw new Refused("Source not found", 404);
  if (r.file) await removeFile(r.file);
}

/** Saves a picture found in a document to the owner's media library. */
export async function keepPicture(owner: string, name: string, bytes: Uint8Array, ext: string) {
  return (await addMedia(owner, new File([bytes as BlobPart], `${name}.${ext}`), {})).url;
}

/** The text the model will read, limited to the sections chosen. */
export async function material(owner: string, sourceIds: string[], chosen: string[] = []): Promise<Part[]> {
  if (!sourceIds.length) return [];
  const rows = await q(`select id,name,sections,status from ai_sources where owner_id=$1 and id = any($2)`, [owner, sourceIds]);
  if (rows.length !== new Set(sourceIds).size) throw new Refused("A source was deleted. Add it again.", 409);
  if (rows.some((r) => r.status !== "ready")) throw new Refused("A source is still being read", 409);
  const want = new Set(chosen);
  return sourceIds.flatMap((id) => {
    const r = rows.find((x) => x.id === id)!;
    return (r.sections as Section[]).filter((s) => !want.size || want.has(`${id}|${s.ref}`)).map((s) => ({ sourceId: id, source: r.name, ref: s.ref, title: s.title, text: s.text, images: s.images }));
  });
}

/* ---------- projects ---------- */

export const projectInput = z.object({
  topic: z.string().trim().max(300).default(""),
  sourceIds: z.array(z.string().uuid()).max(MAX_SOURCES, `Use at most ${MAX_SOURCES} sources`).default([]),
  settings: settingsSchema.partial().default({}),
});

export async function createProject(owner: string, input: z.infer<typeof projectInput>) {
  const { topic, sourceIds } = input;
  if (!sourceIds.length && topic.length < 3) throw new Refused("Add some material or describe a topic");
  const parts = await material(owner, sourceIds);
  if (parts.reduce((n, p) => n + p.text.length, 0) > MAX_CHARS) throw new Refused("This is more material than one quiz can use. Remove a file or split it.");
  const settings = settingsSchema.parse(input.settings);
  const [names] = await q(`select string_agg(name, ', ') n from ai_sources where id = any($1)`, [sourceIds]);
  return tx(async (c) => {
    const { rows } = await c.query(`insert into ai_projects(owner_id,title,topic,source_ids,settings) values($1,$2,$3,$4,$5) returning id`,
      [owner, (topic || names.n || "New quiz").slice(0, 150), topic, sourceIds, JSON.stringify(settings)]);
    return { id: rows[0].id as string };
  });
}

export type ProjectRow = { id: string; owner_id: string; title: string; topic: string; source_ids: string[]; settings: GenSettings; outline: Topic[]; items: Item[]; notes: string[]; quiz_id: string | null; saved_at: Date | null };

export async function getRow(owner: string, id: string, c?: pg.PoolClient): Promise<ProjectRow> {
  const sql = `select * from ai_projects where id=$1 and owner_id=$2${c ? " for update" : ""}`;
  const rows = c ? (await c.query(sql, [id, owner])).rows : await q(sql, [id, owner]);
  if (!rows[0]) throw new Refused("Not found", 404);
  return { ...rows[0], settings: settingsSchema.parse(rows[0].settings) };
}

export const listProjects = (owner: string) =>
  q(`select id,title,jsonb_array_length(items) as questions,quiz_id as "quizId",updated_at as "updatedAt" from ai_projects where owner_id=$1 order by updated_at desc limit 30`, [owner]);

export async function getProject(owner: string, id: string): Promise<ProjectView> {
  const p = await getRow(owner, id);
  const [job] = await q(`select id,kind,status,progress,message,error from ai_jobs where project_id=$1 order by created_at desc limit 1`, [id]);
  const [u] = await q(`select coalesce(sum(input_tokens),0)::int input, coalesce(sum(output_tokens),0)::int output from ai_usage where job_id in (select id from ai_jobs where project_id=$1)`, [id]);
  const versions = await q(`select id::int,label,at from ai_versions where project_id=$1 order by id desc`, [id]);
  return {
    id: p.id, title: p.title, topic: p.topic, sourceIds: p.source_ids, settings: p.settings, outline: p.outline, items: p.items, notes: p.notes, quizId: p.quiz_id,
    job: job ?? null, usage: { ...u, cost: cost(u.input, u.output) }, versions,
  };
}

export async function deleteProject(owner: string, id: string) {
  await q(`delete from ai_projects where id=$1 and owner_id=$2`, [id, owner]);
}

async function idle(c: pg.PoolClient, projectId: string) {
  const busy = await c.query(`select 1 from ai_jobs where project_id=$1 and status in ('queued','running')`, [projectId]);
  if (busy.rowCount) throw new Refused("Wait for the current job to finish, or cancel it", 409);
}

/** Changes items under a row lock, refusing while a job is writing them. */
async function edit<T>(owner: string, id: string, fn: (p: ProjectRow, c: pg.PoolClient) => T | Promise<T>): Promise<T> {
  return tx(async (c) => {
    const p = await getRow(owner, id, c);
    await idle(c, id);
    const out = await fn(p, c);
    await c.query(`update ai_projects set items=$2, settings=$3, title=$4, updated_at=now() where id=$1`, [id, JSON.stringify(p.items), JSON.stringify(p.settings), p.title]);
    return out;
  });
}

export async function addVersion(c: pg.PoolClient, projectId: string, label: string, items: Item[]) {
  if (!items.length) return;
  await c.query(`insert into ai_versions(project_id,label,items) values($1,$2,$3)`, [projectId, label.slice(0, 120), JSON.stringify(items)]);
  await c.query(`delete from ai_versions where project_id=$1 and id not in (select id from ai_versions where project_id=$1 order by id desc limit 20)`, [projectId]);
}

export const updateProject = (owner: string, id: string, patch: { title?: string; settings?: unknown }) => edit(owner, id, (p) => {
  if (patch.title !== undefined) p.title = z.string().trim().min(1, "Give the quiz a title").max(150).parse(patch.title);
  if (patch.settings !== undefined) p.settings = settingsSchema.parse({ ...p.settings, ...(patch.settings as object) });
});

export const itemPatch = z.object({
  question: questionSchema.optional(), status: z.enum(["pending", "approved", "rejected"]).optional(),
  bloom: z.enum(Object.keys(BLOOMS) as [keyof typeof BLOOMS]).optional(),
});

const EDITED = "Edited by you since it was checked";

export const updateItem = (owner: string, id: string, key: string, patch: z.infer<typeof itemPatch>) => edit(owner, id, (p) => {
  const item = p.items.find((x) => x.key === key);
  if (!item) throw new Refused("Question not found", 404);
  if (patch.question) {
    const before = JSON.stringify({ ...item.question, ai: undefined, difficulty: undefined });
    item.question = { ...patch.question, ai: undefined };
    // the old verdict was about different words
    if (JSON.stringify({ ...item.question, difficulty: undefined }) !== before) item.check = { state: "unchecked", flags: [EDITED], confidence: null };
  }
  if (patch.bloom) item.bloom = patch.bloom;
  if (patch.status === "approved") {
    const issue = problems(item.question)[0];
    if (issue) throw new Refused(`Fix this before approving: ${issue}`);
  }
  if (patch.status) item.status = patch.status;
  return item;
});

export const addItem = (owner: string, id: string, question: Question) => edit(owner, id, (p) => {
  if (p.items.length >= MAX_ITEMS) throw new Refused(`A quiz holds at most ${MAX_ITEMS} questions`);
  const item: Item = { key: randomUUID(), question: { ...question, ai: undefined }, status: "pending", bloom: "knowledge", style: "standard", topic: "", sourceId: "", source: "", ref: "", quote: "", check: { state: "unchecked", flags: ["Written by you"], confidence: null } };
  p.items.push(item);
  return item;
});

export const bulkInput = z.object({
  keys: z.array(z.string()).min(1, "Select some questions").max(MAX_ITEMS),
  action: z.enum(["approve", "reject", "pending", "delete", "easy", "medium", "hard"]),
});
export const bulk = (owner: string, id: string, x: z.infer<typeof bulkInput>) => edit(owner, id, async (p, c) => {
  const chosen = new Set(x.keys);
  let skipped = 0;
  if (x.action === "delete") {
    await addVersion(c, id, "Before deleting", p.items);
    p.items = p.items.filter((i) => !chosen.has(i.key));
    return { skipped };
  }
  for (const item of p.items.filter((i) => chosen.has(i.key))) {
    if (x.action === "approve") {
      if (problems(item.question).length) skipped++;
      else item.status = "approved";
    } else if (x.action === "reject") item.status = "rejected";
    else if (x.action === "pending") item.status = "pending";
    else item.question.difficulty = x.action;
  }
  return { skipped };
});

export async function restore(owner: string, id: string, versionId: number) {
  return edit(owner, id, async (p, c) => {
    const { rows } = await c.query(`select items from ai_versions where id=$1 and project_id=$2`, [versionId, id]);
    if (!rows[0]) throw new Refused("Version not found", 404);
    await addVersion(c, id, "Before restoring", p.items);
    p.items = rows[0].items;
  });
}

/* ---------- starting model work ---------- */

export async function estimateFor(owner: string, id: string): Promise<Estimate & { analyse: { calls: number; input: number; output: number; cost: number | null } }> {
  const p = await getRow(owner, id);
  const parts = await material(owner, p.source_ids, p.settings.sections);
  const e = estimate(parts, p.settings.count, !p.source_ids.length);
  const read = tokens(parts.map((x) => x.text).join("\n"));
  const a = { calls: parts.length ? Math.max(1, Math.ceil(read / 3000)) : 0, input: parts.length ? Math.ceil(read + 600) : 0, output: parts.length ? Math.min(12_000, Math.ceil(read / 4) + 500) : 0 };
  const s = setup();
  return { ...e, cost: cost(e.input, e.output), provider: s.provider, model: s.model, analyse: { ...a, cost: cost(a.input, a.output) } };
}

export async function startAnalyse(owner: string, id: string) {
  const p = await getRow(owner, id);
  if (!p.source_ids.length) throw new Refused("There is no material to analyse for a topic-only quiz");
  const e = await estimateFor(owner, id);
  await allow(owner, e.analyse.input + e.analyse.output);
  return tx((c) => enqueue(c, owner, "analyse", { projectId: id }));
}

export async function startGenerate(owner: string, id: string) {
  const p = await getRow(owner, id);
  const e = await estimateFor(owner, id);
  if (p.source_ids.length && !(await material(owner, p.source_ids, p.settings.sections)).length) throw new Refused("Choose at least one section");
  if (p.items.length + p.settings.count > MAX_ITEMS) throw new Refused(`A quiz holds at most ${MAX_ITEMS} questions. Delete some first.`);
  await allow(owner, e.input + e.output);
  return tx((c) => enqueue(c, owner, "generate", { projectId: id }, { count: p.settings.count }));
}

export const actionInput = z.discriminatedUnion("action", [
  z.object({ action: z.literal("refine"), instruction: z.string().trim().min(3, "Say what to change").max(500), includeApproved: z.boolean().default(false) }),
  z.object({ action: z.literal("translate"), language: settingsSchema.shape.language, secondLanguage: settingsSchema.shape.secondLanguage, keys: z.array(z.string()).max(MAX_ITEMS).default([]) }),
  z.object({ action: z.literal("regenerate"), key: z.string() }),
  z.object({ action: z.literal("distractors"), key: z.string() }),
  z.object({ action: z.literal("check"), keys: z.array(z.string()).min(1).max(MAX_ITEMS) }),
]);

export async function startAction(owner: string, id: string, x: z.infer<typeof actionInput>) {
  const p = await getRow(owner, id);
  if (!p.items.length) throw new Refused("There are no questions yet");
  const keys = "keys" in x && x.keys.length ? x.keys : "key" in x ? [x.key] : p.items.map((i) => i.key);
  if ("key" in x && !p.items.some((i) => i.key === x.key)) throw new Refused("Question not found", 404);
  await allow(owner, keys.length * 1500);
  return tx((c) => enqueue(c, owner, x.action, { projectId: id }, x));
}

export async function cancelJob(owner: string, projectId: string) {
  await q(`update ai_jobs set status='cancelled', message='Cancelled' where project_id=$1 and owner_id=$2 and status in ('queued','running')`, [projectId, owner]);
}

/* ---------- saving as a real quiz ---------- */

export const saveInput = z.object({ publish: z.boolean().default(false), theme: z.enum(["dark", "light"]).default("dark") });

/** Only approved questions go into the quiz; nothing unreviewed can reach a game from here. */
export async function saveAsQuiz(owner: string, id: string, x: z.infer<typeof saveInput>) {
  const p = await getRow(owner, id);
  const approved = p.items.filter((i) => i.status === "approved");
  if (!approved.length) throw new Refused("Approve at least one question first");
  const questions: Question[] = approved.map((i) => ({
    ...i.question,
    ai: { source: i.source.slice(0, 200), ref: i.ref, quote: i.quote, topic: i.topic, bloom: i.bloom, check: i.check.state },
  }));
  const bad = questions.flatMap((question, n) => problems(question).map((m) => `Question ${n + 1}: ${m}`));
  if (bad.length) throw new Refused(bad[0]);
  // replacing a quiz that was since edited in the studio would undo that work
  let target: Quiz | null = p.quiz_id ? await getQuiz(p.quiz_id, owner) : null;
  const edited = !!target && !!p.saved_at && new Date(target.updatedAt!).getTime() > new Date(p.saved_at).getTime() + 1000;
  if (edited) target = null;
  const rank = { easy: 0, medium: 1, hard: 2 } as const;
  const levels = questions.map((question) => rank[question.difficulty]);
  const quiz: Quiz = {
    ...(target ?? { description: "", category: "", tags: ["ai"], settings: DEFAULT_SETTINGS, coverUrl: "", visibility: "private" as const }),
    title: p.title, theme: x.theme, status: x.publish ? "published" : "draft",
    difficulty: (["easy", "medium", "hard"] as const)[Math.round(levels.reduce<number>((a, b) => a + b, 0) / levels.length)],
    questions,
  };
  const quizId = await saveQuiz(owner, target?.id ?? null, quiz, x.publish ? "Published" : "AI draft");
  await q(`update ai_projects set quiz_id=$2, saved_at=now() where id=$1`, [id, quizId]);
  return { id: quizId!, questions: questions.length, leftOut: p.items.length - questions.length, keptEarlier: edited };
}

export { ExtractError };
