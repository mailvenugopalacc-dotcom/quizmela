/**
 * The background worker. Jobs live in Postgres, so a restart carries on where it stopped:
 * finished steps are kept in the job's state and are not paid for again.
 */
import { q, tx } from "../db";
import { log } from "../log";
import { getFile, removeFile } from "../storage";
import { extract, ExtractError, textSections, type Kind } from "./extract";
import { AiError, type Usage } from "./llm";
import { analyse, chunk, distractors, mergeTopics, plan, planRefine, translate, verify, write, type Ctx, type Part, type Request } from "./pipeline";
import { addVersion, getRow, keepPicture, material, Refused, type ProjectRow } from "./store";
import type { Item } from "./types";
import { fetchPage, type Options } from "./web";
import type { Question } from "../types";

type Job = { id: string; owner_id: string; project_id: string | null; source_id: string | null; kind: string; input: any; state: any };
class Cancelled extends Error {}

export type Deps = { web?: Options };

async function progress(job: Job, done: number, total: number, message: string) {
  const r = await q(`update ai_jobs set progress=$2, message=$3, state=$4, heartbeat=now() where id=$1 and status='running' returning id`,
    [job.id, Math.min(99, Math.round((100 * done) / Math.max(1, total))), message, JSON.stringify(job.state)]);
  if (!r.length) throw new Cancelled();
}

async function loadImage(url: string) {
  const file = url.startsWith("/uploads/") ? await getFile(url.slice(9)) : null;
  if (!file || file.size > 4 * 1024 * 1024) return null;
  const chunks: Buffer[] = [];
  for await (const c of await file.open()) chunks.push(c as Buffer);
  const ext = url.split(".").pop()!;
  return { mime: ext === "jpg" ? "image/jpeg" : `image/${ext}`, base64: Buffer.concat(chunks).toString("base64") };
}

const context = (job: Job): Ctx => ({
  loadImage,
  onUsage: (u: Usage) => q(`insert into ai_usage(owner_id,job_id,operation,provider,model,input_tokens,output_tokens) values($1,$2,$3,$4,$5,$6,$7)`,
    [job.owner_id, job.id, job.kind, u.provider, u.model, u.input, u.output]),
});

/* ---------- sources ---------- */

async function readSource(job: Job, deps: Deps) {
  const [s] = await q(`select id,kind,name,file from ai_sources where id=$1`, [job.source_id]);
  if (!s) return;
  await progress(job, 1, 4, "Reading");
  if (job.kind === "url") {
    const page = await fetchPage(job.input.url, deps.web);
    await q(`update ai_sources set status='ready', name=$2, size=$3, sections=$4 where id=$1`,
      [s.id, page.title.slice(0, 200), page.text.length, JSON.stringify(textSections(page.text))]);
    return;
  }
  const stored = await getFile(s.file);
  if (!stored) throw new ExtractError("The uploaded file is gone. Upload it again.");
  const chunks: Buffer[] = [];
  for await (const c of await stored.open()) chunks.push(c as Buffer);
  const out = await extract(s.kind as Kind, new Uint8Array(Buffer.concat(chunks)), job.input.language);
  await progress(job, 3, 4, "Saving pictures");
  const urls = new Map<string, string>();
  for (const [id, p] of out.pictures) {
    try { urls.set(id, await keepPicture(job.owner_id, `${s.name} ${id}`, p.bytes, p.ext)); }
    catch { out.warnings.push(`One picture (${id}) couldn't be saved.`); }
  }
  const sections = out.sections.map((x) => ({ ...x, images: x.images.map((i) => urls.get(i)).filter(Boolean) }));
  await q(`update ai_sources set status='ready', sections=$2, warnings=$3, file='' where id=$1`, [s.id, JSON.stringify(sections), JSON.stringify(out.warnings)]);
  await removeFile(s.file);
}

/* ---------- projects ---------- */

/** Writes the job's result, unless the job was cancelled in the meantime. */
async function commit(job: Job, p: ProjectRow, patch: { items?: Item[]; outline?: unknown; notes?: string[]; label?: string }) {
  await tx(async (c) => {
    const alive = await c.query(`select 1 from ai_jobs where id=$1 and status='running' for update`, [job.id]);
    if (!alive.rowCount) throw new Cancelled();
    const now = await getRow(job.owner_id, p.id, c);
    if (patch.label) await addVersion(c, p.id, patch.label, now.items);
    await c.query(`update ai_projects set items=$2, outline=$3, notes=$4, updated_at=now() where id=$1`,
      [p.id, JSON.stringify(patch.items ?? now.items), JSON.stringify(patch.outline ?? now.outline), JSON.stringify(patch.notes ?? now.notes)]);
    await c.query(`update ai_jobs set status='done', progress=100, message='Done' where id=$1`, [job.id]);
  });
}

/** When the material is a quiz, its questions shouldn't be handed back as new ones. */
async function sourceQuestions(p: ProjectRow): Promise<Question[]> {
  const rows = await q(`select sections from ai_sources where id = any($1) and owner_id=$2 and kind='quiz'`, [p.source_ids, p.owner_id]);
  return rows.flatMap((r) => r.sections.map((x: { text: string }) => ({ type: "multiple", text: x.text.split("\n")[0], options: [] }) as unknown as Question));
}

/** Writes and checks up to `count` questions from `parts`, keeping each finished step. */
async function produce(job: Job, p: ProjectRow, parts: Part[], count: number, extra: string, key: string) {
  const ctx = context(job);
  const existing = await sourceQuestions(p);
  const s = (job.state[key] ??= { done: 0, items: [] as Item[], rejected: 0, checked: null as Item[] | null });
  const planned = parts.length ? plan(parts, count) : { groups: Array.from({ length: Math.ceil(count / 10) }, (_, i) => ({ parts: [] as Part[], count: Math.min(10, count - i * 10) })), uncovered: [] as Part[] };
  const steps = planned.groups.length * 2 + 1;
  const request = (g: { parts: Part[]; count: number }): Request => ({
    parts: g.parts, count: g.count, settings: p.settings, topic: p.topic, extra,
    avoid: [...existing.map((x) => x.text), ...[...p.items, ...s.items].map((i: Item) => i.question.text)],
  });
  for (; s.done < planned.groups.length; ) {
    await progress(job, s.done, steps, `Writing questions (${s.items.length} of ${count})`);
    const r = await write(request(planned.groups[s.done]), ctx);
    s.items.push(...r.items);
    s.rejected += r.rejected;
    s.done++;
  }
  // one top-up if some replies weren't usable
  if (s.items.length < count && planned.groups.length && !s.toppedUp) {
    await progress(job, s.done, steps, "Replacing unusable questions");
    const r = await write(request({ parts: planned.groups[0].parts, count: Math.min(10, count - s.items.length) }), ctx);
    s.items.push(...r.items);
    s.toppedUp = true;
  }
  if (!s.checked) {
    s.checked = [];
    s.checkedUpTo = 0;
  }
  while (s.checkedUpTo < s.items.length) {
    await progress(job, planned.groups.length + s.checkedUpTo / 10, steps, `Checking answers (${s.checkedUpTo} of ${s.items.length})`);
    const batch = s.items.slice(s.checkedUpTo, s.checkedUpTo + 10);
    s.checked.push(...(await verify(batch, [...p.items, ...s.checked, ...batch], parts, existing, ctx)));
    s.checkedUpTo += batch.length;
  }
  const notes: string[] = [];
  if (s.items.length < count) notes.push(`${s.items.length} of ${count} questions could be made; the rest of the replies weren't usable.`);
  if (planned.uncovered.length) notes.push(`No questions were written from: ${planned.uncovered.map((x) => x.ref).join(", ")}. Ask for more questions, or choose those sections and generate again.`);
  return { items: s.checked as Item[], notes };
}

async function run(job: Job, deps: Deps) {
  if (job.kind === "extract" || job.kind === "url") {
    await readSource(job, deps);
    await q(`update ai_jobs set status='done', progress=100, message='Done' where id=$1 and status='running'`, [job.id]);
    return;
  }
  const p = await getRow(job.owner_id, job.project_id!);
  const ctx = context(job);

  if (job.kind === "analyse") {
    const chunks = chunk(await material(p.owner_id, p.source_ids, p.settings.sections));
    job.state.outline ??= [];
    job.state.done ??= 0;
    while (job.state.done < chunks.length) {
      await progress(job, job.state.done, chunks.length, `Analysing part ${job.state.done + 1} of ${chunks.length}`);
      job.state.outline = mergeTopics(job.state.outline, await analyse(chunks[job.state.done], p.settings.language, ctx));
      job.state.done++;
    }
    return commit(job, p, { outline: job.state.outline });
  }

  if (job.kind === "generate") {
    const parts = await material(p.owner_id, p.source_ids, p.settings.sections);
    const made = await produce(job, p, parts, job.input.count, "", "main");
    return commit(job, p, { items: [...p.items, ...made.items], notes: made.notes, label: "Before generating more" });
  }

  const parts = await material(p.owner_id, p.source_ids).catch(() => [] as Part[]);
  const find = (key: string) => p.items.find((i) => i.key === key);
  const replace = (next: Item[]) => p.items.map((i) => next.find((x) => x.key === i.key) ?? i);
  const own = (item: Item) => parts.filter((x) => x.sourceId === item.sourceId && x.ref === item.ref);
  const rewrite = async (item: Item, instruction: string) => {
    const r = await write({
      parts: own(item), count: 1, settings: p.settings, topic: item.sourceId ? "" : p.topic || item.topic,
      avoid: p.items.map((i) => i.question.text), extra: `It replaces this question, which you should improve on: "${item.question.text}" ${item.check.flags.join("; ")}\n${instruction}`,
    }, ctx);
    // keeps its place in the list; it needs a fresh review
    return r.items[0] ? { ...r.items[0], key: item.key } : null;
  };

  if (job.kind === "check") {
    await progress(job, 0, 1, "Checking");
    const chosen = p.items.filter((i) => job.input.keys.includes(i.key));
    return commit(job, p, { items: replace(await verify(chosen, p.items, parts, [], ctx)) });
  }

  if (job.kind === "regenerate") {
    const item = find(job.input.key)!;
    await progress(job, 0, 2, "Writing a new question");
    const next = await rewrite(item, "");
    if (!next) throw new AiError("No usable replacement came back. Your question is unchanged.");
    await progress(job, 1, 2, "Checking it");
    const [checked] = await verify([next], replace([next]), parts, [], ctx);
    return commit(job, p, { items: replace([checked]), label: "Before regenerating a question" });
  }

  if (job.kind === "distractors") {
    const item = find(job.input.key)!;
    await progress(job, 0, 2, "Writing new wrong answers");
    const question = await distractors(item, parts, p.settings.language, ctx);
    if (!question) throw new AiError("New wrong answers can't be made for this question");
    await progress(job, 1, 2, "Checking it");
    const next: Item = { ...item, question, status: "pending" };
    const [checked] = await verify([next], replace([next]), parts, [], ctx);
    return commit(job, p, { items: replace([checked]), label: "Before new wrong answers" });
  }

  if (job.kind === "translate") {
    const { language, secondLanguage, keys } = job.input;
    const chosen = p.items.filter((i) => !keys.length || keys.includes(i.key));
    const out: Item[] = [];
    let failed = 0;
    for (let i = 0; i < chosen.length; i += 8) {
      await progress(job, i, chosen.length, `Translating (${i} of ${chosen.length})`);
      const r = await translate(chosen.slice(i, i + 8), language, secondLanguage, p.settings.keepTerms, ctx);
      out.push(...r.items);
      failed += r.failed;
    }
    const notes = failed ? [`${failed} question${failed > 1 ? "s" : ""} couldn't be translated safely and were left as they were.`] : [];
    return commit(job, p, { items: replace(out), notes, label: `Before translating into ${language}` });
  }

  if (job.kind === "refine") {
    const { instruction, includeApproved } = job.input;
    await progress(job, 0, 4, "Working out the changes");
    const todo = (job.state.plan ??= await planRefine(instruction, p.items, p.outline, parts.map((x) => x.ref), ctx));
    const open = (key: string) => { const i = find(key); return i && (includeApproved || i.status !== "approved") ? i : null; };
    const remove = new Set(todo.remove.filter((k: string) => open(k)));
    const rewrites = todo.rewrite.filter((k: string) => open(k) && !remove.has(k)).slice(0, 30);
    const kept = [...todo.remove, ...todo.rewrite].filter((k: string) => find(k) && !open(k)).length;
    job.state.replaced ??= {};
    for (const [n, key] of rewrites.entries()) {
      if (key in job.state.replaced) continue;
      await progress(job, 1 + n / rewrites.length, 4, `Rewriting (${n + 1} of ${rewrites.length})`);
      job.state.replaced[key] = await rewrite(find(key)!, todo.rewriteInstruction);
    }
    let changed: Item[] = Object.values(job.state.replaced).filter(Boolean) as Item[];
    if (changed.length) {
      await progress(job, 2, 4, "Checking the rewrites");
      changed = await verify(changed, replace(changed), parts, [], ctx);
    }
    let items = replace(changed).filter((i) => !remove.has(i.key));
    const notes = [todo.reply];
    if (todo.add > 0 && items.length < 100) {
      const from = todo.addRefs.length ? parts.filter((x) => todo.addRefs.includes(x.ref)) : parts;
      const made = await produce(job, { ...p, items }, from.length ? from : parts, Math.min(todo.add, 100 - items.length), todo.addInstruction, "added");
      items = [...items, ...made.items];
      notes.push(...made.notes);
    }
    if (todo.translateTo) {
      // "everything" means everything the request is allowed to touch
      const chosen = items.filter((i) => includeApproved || i.status !== "approved");
      for (let i = 0; i < chosen.length; i += 8) {
        await progress(job, 3, 4, "Translating");
        const r = await translate(chosen.slice(i, i + 8), todo.translateTo, "", p.settings.keepTerms, ctx);
        items = items.map((x) => r.items.find((y) => y.key === x.key) ?? x);
      }
    }
    if (kept) notes.push(`${kept} approved question${kept > 1 ? "s were" : " was"} left unchanged.`);
    return commit(job, p, { items, notes, label: `Before: ${instruction}` });
  }
  throw new Error(`Unknown job ${job.kind}`);
}

/** Takes one waiting job, or one whose worker died, and runs it. Returns false if there was nothing to do. */
export async function runNextJob(deps: Deps = {}): Promise<boolean> {
  const [job] = await q<Job>(`update ai_jobs set status='running', attempts=attempts+1, heartbeat=now()
    where id = (select id from ai_jobs where status='queued' or (status='running' and heartbeat < now() - interval '10 minutes')
      order by created_at for update skip locked limit 1) returning *`);
  if (!job) return false;
  const beat = setInterval(() => void q(`update ai_jobs set heartbeat=now() where id=$1 and status='running'`, [job.id]).catch(() => {}), 30_000);
  try {
    await run(job, deps);
  } catch (e) {
    if (!(e instanceof Cancelled)) {
      const known = e instanceof AiError || e instanceof ExtractError || e instanceof Refused;
      const message = known ? (e as Error).message : "Something went wrong while processing";
      if (!known) log("ai_job_error", { jobId: job.id, kind: job.kind, error: (e as Error).stack });
      await q(`update ai_jobs set status='failed', error=$2, state=$3 where id=$1 and status='running'`, [job.id, message, JSON.stringify(job.state)]);
      if (job.source_id) {
        const [s] = await q(`select file from ai_sources where id=$1`, [job.source_id]);
        if (s?.file) await removeFile(s.file);
        await q(`update ai_sources set status='failed', error=$2, file='' where id=$1`, [job.source_id, message]);
      }
    }
  } finally {
    clearInterval(beat);
  }
  return true;
}

/** Retries a failed job from where it stopped, so finished steps aren't paid for twice. */
export async function retryJob(owner: string, projectId: string) {
  const r = await q(`update ai_jobs set status='queued', error='', message='Waiting to start'
    where id=(select id from ai_jobs where project_id=$1 and owner_id=$2 order by created_at desc limit 1) and status='failed' returning id`, [projectId, owner]);
  if (!r.length) throw new Refused("There is nothing to retry", 409);
}

export function startWorker(lanes = Number(process.env.AI_WORKERS || 2)) {
  let stopped = false;
  // a restart means nothing is really running any more
  const reset = q(`update ai_jobs set status='queued' where status='running'`).catch(() => {});
  const lane = async () => {
    await reset;
    while (!stopped) {
      const worked = await runNextJob().catch((e) => { log("ai_worker_error", { error: (e as Error).message }); return false; });
      if (!worked) await new Promise((r) => setTimeout(r, 1000));
    }
  };
  for (let i = 0; i < lanes; i++) void lane();
  return () => { stopped = true; };
}
