"use client";
import { Copy, Pencil, Plus, Trash2 } from "lucide-react";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import HostShell from "../../../components/HostShell";
import { useToast } from "../../../components/Providers";
import { plain } from "../../../components/Rich";
import { useBankFilter } from "../../../components/studio/dialogs";
import QuestionForm, { QuestionConfig } from "../../../components/studio/QuestionForm";
import { Confirm, Modal, Skeletons } from "../../../components/ui";
import { api } from "../../../lib/client";
import { blankQuestion, stripIds } from "../../../lib/question";
import { DEFAULT_SETTINGS, TYPE_LABEL, type Question } from "../../../lib/types";
import { issues } from "../../../lib/validate";

function Bank() {
  const router = useRouter();
  const toast = useToast();
  const [items, setItems] = useState<Question[] | null>(null);
  const [editing, setEditing] = useState<Question | null>(null);
  const [deleting, setDeleting] = useState<Question | null>(null);
  const [picked, setPicked] = useState<string[]>([]);
  const { shown, bar } = useBankFilter(items ?? []);
  const load = useCallback(() => api<Question[]>("bank").then(setItems, (e) => toast(e.message, true)), [toast]);
  useEffect(() => { void load(); }, [load]);
  const run = (fn: () => Promise<unknown>, done: string) => fn().then(() => { toast(done); return load(); }, (e) => toast(e.message, true));

  async function save() {
    const { id, ...q } = editing!;
    try {
      await api(id ? `bank/${id}` : "bank", id ? "PUT" : "POST", stripIds(q));
      setEditing(null); toast("Question saved"); await load();
    } catch (e) { toast((e as Error).message, true); }
  }
  async function makeQuiz() {
    try {
      const questions = items!.filter((q) => picked.includes(q.id!)).map(stripIds);
      const { id } = await api("quizzes", "POST", { title: "Quiz from question bank", description: "", category: "", tags: [], status: "draft", theme: "dark", settings: DEFAULT_SETTINGS, questions });
      router.push(`/host/quiz/${id}`);
    } catch (e) { toast((e as Error).message, true); }
  }

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-3xl font-extrabold">Question bank</h1>
        <button className="btn btn-go" onClick={() => setEditing(blankQuestion())}><Plus size={16} aria-hidden /> New question</button>
        <button className="btn btn-main" disabled={!picked.length} onClick={makeQuiz}>Create quiz from {picked.length || ""} selected</button>
      </div>
      <p className="text-muted">Quizzes get their own copy of a bank question, so editing one here never changes a quiz that already uses it.</p>
      {bar}
      {!items && <Skeletons className="h-24" />}
      {items && !shown.length && <p className="card text-center text-muted">{items.length ? "No questions match." : "The bank is empty. Add one here, or use “Save to bank” in the studio."}</p>}
      {shown.map((x) => (
        <article key={x.id} className="card flex flex-wrap items-center gap-3 p-4">
          <input type="checkbox" className="size-6 accent-rani" aria-label={`Select ${plain(x.text)}`} checked={picked.includes(x.id!)} onChange={(e) => setPicked(e.target.checked ? [...picked, x.id!] : picked.filter((p) => p !== x.id))} />
          <div className="mr-auto min-w-0">
            <h2 className="text-lg font-bold break-words">{plain(x.text)}</h2>
            <p className="text-sm text-muted">{TYPE_LABEL[x.type]} · {x.difficulty}{x.category && ` · ${x.category}`}</p>
          </div>
          <button className="btn btn-icon" aria-label={`Edit ${plain(x.text)}`} onClick={() => setEditing(x)}><Pencil size={16} /></button>
          <button className="btn btn-icon" aria-label={`Duplicate ${plain(x.text)}`} onClick={() => run(() => api("bank", "POST", stripIds(x)), "Question duplicated")}><Copy size={16} /></button>
          <button className="btn btn-icon" aria-label={`Delete ${plain(x.text)}`} onClick={() => setDeleting(x)}><Trash2 size={16} /></button>
        </article>
      ))}
      {editing && (
        <Modal title={editing.id ? "Edit question" : "New question"} onClose={() => setEditing(null)}>
          <div className="grid gap-4">
            <QuestionForm q={editing} onChange={setEditing} settings={DEFAULT_SETTINGS} errors={issues(editing)} />
            <QuestionConfig q={editing} onChange={setEditing} settings={DEFAULT_SETTINGS} errors={issues(editing)} />
            <label className="font-semibold">Category<input className="input mt-1" maxLength={50} value={editing.category ?? ""} onChange={(e) => setEditing({ ...editing, category: e.target.value })} /></label>
            <button className="btn btn-main btn-big" onClick={save}>Save question</button>
          </div>
        </Modal>
      )}
      {deleting && <Confirm title="Delete from bank?" text={plain(deleting.text)} action="Delete" onClose={() => setDeleting(null)}
        onYes={() => run(() => api(`bank/${deleting.id}`, "DELETE"), "Question deleted")} />}
    </div>
  );
}

export default function Page() {
  return <HostShell><Bank /></HostShell>;
}
