"use client";
import { Check, Eye, Pencil, Play, Plus, RefreshCw, Shuffle, Trash2, Wand2, X } from "lucide-react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useState } from "react";
import { api } from "../../lib/client";
import { BLOOMS, type Item, type ProjectView } from "../../lib/gen/types";
import { blankQuestion } from "../../lib/question";
import { DEFAULT_SETTINGS, TYPE_LABEL, type Question, type Quiz } from "../../lib/types";
import { issues } from "../../lib/validate";
import { useToast } from "../Providers";
import Rich from "../Rich";
import PreviewDialog from "../studio/PreviewDialog";
import QuestionForm, { QuestionConfig } from "../studio/QuestionForm";
import { Confirm, Modal } from "../ui";
import JobStatus from "./Job";
import { Language } from "./Options";

const LEVEL = { easy: "Beginner", medium: "Intermediate", hard: "Advanced" } as const;
const BADGE = { passed: ["Checks found no problem", "bg-good text-white"], review: ["Needs your review", "bg-warn text-black"], unchecked: ["Not checked", ""] } as const;

function Editor({ start, title, onSave, onClose }: { start: Question; title: string; onSave: (q: Question) => Promise<void>; onClose: () => void }) {
  const [q, setQ] = useState(start);
  const errors = issues(q);
  return (
    <Modal title={title} onClose={onClose}>
      <div className="grid gap-4">
        <QuestionForm q={q} onChange={setQ} settings={DEFAULT_SETTINGS} errors={errors} />
        <QuestionConfig q={q} onChange={setQ} settings={DEFAULT_SETTINGS} errors={errors} />
        <div className="flex justify-end gap-2"><button className="btn" onClick={onClose}>Cancel</button><button className="btn btn-main" onClick={() => onSave(q)}>Save question</button></div>
      </div>
    </Modal>
  );
}

export default function Review({ project, busy, reload, onMore }: { project: ProjectView; busy: boolean; reload: () => Promise<void>; onMore: () => void }) {
  const toast = useToast();
  const router = useRouter();
  const [picked, setPicked] = useState<string[]>([]);
  const [editing, setEditing] = useState<Item | "new" | null>(null);
  const [removing, setRemoving] = useState<string[] | null>(null);
  const [preview, setPreview] = useState<{ quiz: Quiz; start: number } | null>(null);
  const [instruction, setInstruction] = useState("");
  const [includeApproved, setIncludeApproved] = useState(false);
  const [language, setLanguage] = useState("Hindi");
  const [second, setSecond] = useState("");
  const [title, setTitle] = useState(project.title);
  const [saved, setSaved] = useState<{ id: string; published: boolean; leftOut: number; keptEarlier: boolean } | null>(null);
  const items = project.items;
  const base = `ai-gen/projects/${project.id}`;
  const chosen = picked.filter((k) => items.some((i) => i.key === k));
  const counts = { approved: items.filter((i) => i.status === "approved").length, passed: items.filter((i) => i.check.state === "passed" && i.status === "pending") };

  const run = async (fn: () => Promise<unknown>, done?: string) => {
    try { await fn(); if (done) toast(done); } catch (e) { toast((e as Error).message, true); }
    await reload();
  };
  const patch = (key: string, body: object) => run(() => api(`${base}/items/${key}`, "PUT", body));
  const bulk = (action: string, keys = chosen) => run(async () => {
    const r = await api(`${base}/bulk`, "POST", { keys, action });
    if (r.skipped) toast(`${r.skipped} couldn't be approved: fix their errors first`, true);
  });
  const model = (body: object) => run(() => api(`${base}/action`, "POST", body));

  async function save(publish: boolean) {
    try {
      await api(base, "PUT", { title });
      const r = await api(`${base}/save`, "POST", { publish });
      setSaved({ ...r, published: publish });
      await reload();
    } catch (e) { toast((e as Error).message, true); }
  }
  const startGame = () => run(async () => router.push(`/game/${(await api("games", "POST", { quizId: saved!.id })).gameId}/host`));
  const asQuiz = (): Quiz => ({ title, description: "", category: "", tags: [], status: "draft", theme: "dark", settings: DEFAULT_SETTINGS, coverUrl: "", difficulty: "medium", visibility: "private", questions: items.filter((i) => i.status !== "rejected").map((i) => i.question) });

  return (
    <div className="grid gap-5">
      <JobStatus project={project} busy={busy} reload={reload} />
      {project.notes.map((n) => <p key={n} className="card p-3 font-semibold">{n}</p>)}
      <p className="text-muted">{items.length} questions, {counts.approved} approved. AI can be wrong even when the checks pass: read each one against its source. Only approved questions are saved.{project.usage.input > 0 && ` AI used so far: ${(project.usage.input + project.usage.output).toLocaleString()} tokens${project.usage.cost === null ? "" : ` (about $${project.usage.cost.toFixed(3)})`}.`}</p>

      <fieldset disabled={busy} className="grid min-w-0 gap-5">
        <legend className="sr-only">Review</legend>
        <div className="card flex flex-wrap items-center gap-2 p-3">
          <label className="flex min-h-11 items-center gap-2 font-semibold"><input type="checkbox" className="size-5 accent-rani" checked={chosen.length === items.length} onChange={(e) => setPicked(e.target.checked ? items.map((i) => i.key) : [])} /> Select all</label>
          {!!chosen.length && (
            <>
              <button className="btn" onClick={() => bulk("approve")}>Approve {chosen.length}</button>
              <button className="btn" onClick={() => bulk("reject")}>Reject</button>
              <button className="btn" onClick={() => setRemoving(chosen)}>Delete</button>
              <select className="input w-auto!" aria-label="Set difficulty of selected" value="" onChange={(e) => e.target.value && bulk(e.target.value)}><option value="">Set difficulty…</option><option value="easy">Beginner</option><option value="medium">Intermediate</option><option value="hard">Advanced</option></select>
              <button className="btn" onClick={() => model({ action: "check", keys: chosen })}>Check again</button>
            </>
          )}
          <span className="grow" />
          {!!counts.passed.length && <button className="btn" onClick={() => bulk("approve", counts.passed.map((i) => i.key))}>Approve the {counts.passed.length} that passed checks</button>}
          <button className="btn" onClick={() => setEditing("new")}><Plus size={16} aria-hidden /> Add by hand</button>
          <button className="btn" onClick={onMore}>Generate more</button>
          <button className="btn" onClick={() => setPreview({ quiz: asQuiz(), start: 0 })}><Eye size={16} aria-hidden /> Preview</button>
        </div>

        <ol className="grid gap-4">
          {items.map((item, n) => {
            const q = item.question;
            const [label, look] = BADGE[item.check.state];
            return (
              <li key={item.key} aria-label={`Question ${n + 1}`} className={`card grid gap-2 ${item.status === "rejected" ? "border-dashed" : ""}`}>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex items-center gap-2 text-lg font-extrabold"><input type="checkbox" className="size-5 accent-rani" checked={picked.includes(item.key)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, item.key] : p.filter((x) => x !== item.key)))} aria-label={`Select question ${n + 1}`} />{n + 1}</label>
                  <span className={`chip ${look}`}>{label}</span>
                  <span className="chip">{q.prompts ? "Matching" : TYPE_LABEL[q.type]}</span>
                  <span className="chip">{LEVEL[q.difficulty]}</span>
                  <span className="chip">{BLOOMS[item.bloom]}</span>
                  {item.status !== "pending" && <span className={`chip border-0 text-white ${item.status === "approved" ? "bg-good" : "bg-bad"}`}>{item.status === "approved" ? "Approved" : "Rejected"}</span>}
                </div>
                <p className="text-xl font-bold break-words" dir="auto"><Rich text={q.text} /></p>
                {q.imageUrl && <img src={q.imageUrl} alt="Picture for this question" className="max-h-48 justify-self-start rounded-2xl" />}
                <ul className="grid gap-1 sm:grid-cols-2">
                  {q.options.map((o, i) => (
                    <li key={i} className={`flex items-center gap-2 rounded-xl border-2 px-3 py-1 break-words ${o.correct && q.type !== "order" ? "border-good" : "border-line"}`} dir="auto">
                      {q.type === "order" ? <b>{q.prompts ? `${q.prompts[i]} =` : `${i + 1}.`}</b> : o.correct ? <Check size={16} aria-label="Right answer" /> : <X size={16} aria-label="Wrong answer" className="text-muted" />}
                      {o.imageUrl && <img src={o.imageUrl} alt="" className="h-10 rounded" />}<Rich text={o.text} />
                    </li>
                  ))}
                </ul>
                {q.explanation && <p className="text-muted" dir="auto">{q.explanation}</p>}
                {!!item.check.flags.length && <ul className="list-disc pl-5 text-sm font-semibold">{item.check.flags.map((f) => <li key={f}>{f}</li>)}</ul>}
                <p className="text-sm text-muted">
                  {item.source ? <>Source: {item.source}, {item.ref}</> : "No source document"}
                  {item.check.confidence !== null && ` · Checker's own confidence ${Math.round(item.check.confidence * 100)}% (not a guarantee)`}
                </p>
                {item.quote && <blockquote className="border-l-4 border-marigold pl-3 text-sm" dir="auto">{item.quote}</blockquote>}
                <div className="flex flex-wrap gap-2">
                  <button className="btn" aria-pressed={item.status === "approved"} onClick={() => patch(item.key, { status: item.status === "approved" ? "pending" : "approved" })}><Check size={16} aria-hidden /> {item.status === "approved" ? "Approved" : "Approve"}</button>
                  <button className="btn" aria-pressed={item.status === "rejected"} onClick={() => patch(item.key, { status: item.status === "rejected" ? "pending" : "rejected" })}><X size={16} aria-hidden /> {item.status === "rejected" ? "Rejected" : "Reject"}</button>
                  <button className="btn" onClick={() => setEditing(item)}><Pencil size={16} aria-hidden /> Edit</button>
                  <button className="btn" onClick={() => model({ action: "regenerate", key: item.key })}><RefreshCw size={16} aria-hidden /> Regenerate</button>
                  {["multiple", "multiselect", "image"].includes(q.type) && <button className="btn" onClick={() => model({ action: "distractors", key: item.key })}><Shuffle size={16} aria-hidden /> New wrong answers</button>}
                  <button className="btn btn-icon" aria-label={`Delete question ${n + 1}`} onClick={() => setRemoving([item.key])}><Trash2 size={16} /></button>
                </div>
              </li>
            );
          })}
        </ol>

        <section className="card grid gap-3">
          <h3 className="flex items-center gap-2 text-xl font-bold"><Wand2 aria-hidden size={20} /> Ask for changes</h3>
          <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); void model({ action: "refine", instruction, includeApproved }).then(() => setInstruction("")); }}>
            <label>What should change?<textarea className="input" rows={2} required minLength={3} maxLength={500} value={instruction} onChange={(e) => setInstruction(e.target.value)} placeholder="e.g. Make these harder. Add 5 scenario questions on chapter 3." /></label>
            <label className="flex items-center gap-2"><input type="checkbox" className="size-5 accent-rani" checked={includeApproved} onChange={(e) => setIncludeApproved(e.target.checked)} /> Also change approved questions</label>
            <button className="btn btn-main justify-self-start">Apply changes</button>
          </form>
          <div className="flex flex-wrap items-end gap-2">
            <Language label="Translate into" value={language} set={setLanguage} />
            <Language label="Keep alongside" value={second} set={setSecond} none />
            <button className="btn" onClick={() => model({ action: "translate", language, secondLanguage: second, keys: chosen })}>Translate {chosen.length ? `${chosen.length} selected` : "all"}</button>
          </div>
          {!!project.versions.length && (
            <details>
              <summary className="cursor-pointer font-semibold">Earlier versions</summary>
              <ul className="mt-2 grid gap-2">
                {project.versions.map((v) => <li key={v.id} className="flex flex-wrap items-center gap-2"><span className="grow">{v.label} <span className="text-sm text-muted">{new Date(v.at).toLocaleString()}</span></span><button className="btn" onClick={() => run(() => api(`${base}/restore`, "POST", { versionId: v.id }), "Restored")}>Restore</button></li>)}
              </ul>
            </details>
          )}
        </section>

        <section className="card grid gap-3">
          <h3 className="text-xl font-bold">Save</h3>
          <label>Quiz title<input className="input" value={title} maxLength={150} onChange={(e) => setTitle(e.target.value)} /></label>
          <div className="flex flex-wrap gap-2">
            <button className="btn" disabled={!counts.approved} onClick={() => save(false)}>Save as draft</button>
            <button className="btn btn-main" disabled={!counts.approved} onClick={() => save(true)}>Publish {counts.approved} approved</button>
          </div>
          {!counts.approved && <p className="text-sm text-muted">Approve at least one question first.</p>}
          {saved && (
            <div role="status" className="grid gap-2 rounded-2xl border-2 border-good p-3">
              <p className="font-semibold">{saved.published ? "Published" : "Saved as a draft"}.{saved.leftOut > 0 && ` ${saved.leftOut} unapproved question${saved.leftOut > 1 ? "s were" : " was"} left out.`}{saved.keptEarlier && " The quiz you edited in the studio was kept; this is a new copy."}</p>
              <div className="flex flex-wrap gap-2">
                <Link className="btn" href={`/host/quiz/${saved.id}`}><Pencil size={16} aria-hidden /> Open in the studio</Link>
                <button className="btn btn-go" onClick={startGame}><Play size={16} aria-hidden /> Start a live game</button>
              </div>
            </div>
          )}
        </section>
      </fieldset>

      {editing && <Editor title={editing === "new" ? "New question" : "Edit question"} start={editing === "new" ? blankQuestion() : editing.question} onClose={() => setEditing(null)}
        onSave={async (q) => {
          try {
            if (editing === "new") await api(`${base}/items`, "POST", q);
            else await api(`${base}/items/${editing.key}`, "PUT", { question: q });
            setEditing(null);
          } catch (e) { toast((e as Error).message, true); }
          await reload();
        }} />}
      {removing && <Confirm title="Delete questions?" text={`${removing.length} question${removing.length > 1 ? "s" : ""} will be deleted. A copy stays under Earlier versions if you delete from here.`} action="Delete" onClose={() => setRemoving(null)} onYes={() => { void bulk("delete", removing); setPicked([]); }} />}
      {preview && <PreviewDialog quiz={preview.quiz} start={preview.start} onClose={() => setPreview(null)} />}
    </div>
  );
}
