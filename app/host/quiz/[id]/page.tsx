"use client";
import { ArrowDown, ArrowUp, BookmarkPlus, Eye, GripVertical, ImagePlus, Library, Plus, Trash2, X } from "lucide-react";
import { useParams } from "next/navigation";
import { useEffect, useRef, useState } from "react";
import HostShell from "../../../../components/HostShell";
import { useToast } from "../../../../components/Providers";
import { AnswerPad, LOOKS, Media } from "../../../../components/Question";
import { Modal, Skeletons } from "../../../../components/ui";
import { api } from "../../../../lib/client";
import { useWords } from "../../../../lib/i18n";
import { isCorrect } from "../../../../lib/scoring";
import { QUESTION_TYPES, TYPE_LABEL, type Question, type QuestionType, type Quiz, type SnapQuestion } from "../../../../lib/types";
import { problems, quizProblems } from "../../../../lib/validate";

type Item = Question & { key: string };
const key = () => Math.random().toString(36).slice(2);
const blankOptions = (type: QuestionType) =>
  type === "truefalse" ? [{ text: "True", correct: true }, { text: "False", correct: false }]
  : type === "type" ? [{ text: "", correct: true }]
  : [0, 1, 2, 3].map((i) => ({ text: "", correct: i === 0 && type === "multiple" }));
const blank = (): Item => ({ key: key(), type: "multiple", text: "", imageUrl: "", videoUrl: "", timeLimit: 20, points: 1000, explanation: "", difficulty: "medium", options: blankOptions("multiple") });
const emptyQuiz: Quiz = { title: "", description: "", category: "", tags: [], status: "draft", theme: "dark", settings: { speedBonus: true, streakBonus: true }, questions: [] };

/** The question as a player sees it, with the same controls. */
function Preview({ items, start, onClose }: { items: Item[]; start: number; onClose: () => void }) {
  const { t } = useWords();
  const [i, setI] = useState(start);
  const [result, setResult] = useState<string>("");
  const x = items[i];
  const options = x.type === "type" ? [] : x.options.map((o, n) => ({ id: String(n), text: o.text }));
  if (x.type === "order") options.reverse();
  const snap: SnapQuestion = { ...x, options, correct: x.type === "type" ? x.options.map((o) => o.text) : x.options.map((o, n) => [o, n] as const).filter(([o]) => x.type === "order" || o.correct).map(([, n]) => String(n)) };
  return (
    <div role="dialog" aria-modal="true" aria-label="Preview" data-theme="dark" className="fixed inset-0 z-40 overflow-y-auto bg-bg p-4 text-ink">
      <div className="mx-auto grid max-w-xl gap-4">
        <div className="flex items-center justify-between"><b>Preview {i + 1} / {items.length} · {x.timeLimit}s</b><button className="btn" onClick={onClose}><X size={18} /> Close</button></div>
        <h2 className="text-2xl font-bold">{x.text || "(no question text)"}</h2>
        <Media image={x.imageUrl} video={x.videoUrl} />
        <AnswerPad key={x.key} question={snap} t={t} onAnswer={(a) => { const ok = isCorrect(snap, a); setResult(ok === null ? t.thanks : ok ? t.correct : t.wrong); }} />
        {result && <p className="card text-center font-bold">{result}{x.explanation && <span className="block font-normal text-muted">{x.explanation}</span>}</p>}
        <div className="flex justify-between">
          <button className="btn" disabled={i === 0} onClick={() => { setI(i - 1); setResult(""); }}>Previous</button>
          <button className="btn" disabled={i === items.length - 1} onClick={() => { setI(i + 1); setResult(""); }}>Next</button>
        </div>
      </div>
    </div>
  );
}

/** What the current question looks like on a phone, updated as you type. */
function LivePreview({ x }: { x: Item }) {
  return (
    <div data-theme="dark" className="stage grid gap-2 rounded-3xl bg-bg p-3 text-ink" aria-label="Live preview" role="region">
      <p className="text-xs font-semibold text-muted">Live preview · {x.timeLimit}s · {x.points} points</p>
      <p className="font-display text-lg font-bold break-words">{x.text || "Your question appears here"}</p>
      <Media image={x.imageUrl} video="" className="max-h-28" />
      {x.type === "type" ? <p className="input text-center text-muted">Player types an answer</p> : (
        <div className={`grid gap-2 ${x.type === "order" ? "" : "grid-cols-2"}`}>
          {x.options.map((o, i) => { const [color, Shape] = LOOKS[i % LOOKS.length]; return <p key={i} className={`${color} flex items-center gap-2 rounded-xl p-2 text-sm font-bold text-white`}><Shape size={14} aria-hidden className="shrink-0 fill-white" /><span className="break-words">{o.text || `Answer ${i + 1}`}</span></p>; })}
        </div>
      )}
    </div>
  );
}

function Editor() {
  const { id } = useParams<{ id: string }>();
  const toast = useToast();
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [tags, setTags] = useState("");
  const [at, setAt] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const [preview, setPreview] = useState<number | null>(null);
  const [bank, setBank] = useState<Question[] | null>(null);
  const [status, setStatus] = useState<{ text: string; bad?: boolean }>({ text: "" });
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const quizId = useRef(id === "new" ? null : id);
  const version = useRef(0); // bumps on every edit
  const left = useRef(false); // true once the host has navigated away
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const latest = useRef<() => Quiz | null>(() => null);

  useEffect(() => {
    const use = (x: Quiz) => { setQuiz(x); setTags(x.tags.join(", ")); setItems(x.questions.length ? x.questions.map((v) => ({ ...v, key: key() })) : [blank()]); };
    if (quizId.current === null) use(emptyQuiz);
    else api<Quiz>(`quizzes/${quizId.current}`).then(use, (e) => setStatus({ text: e.message, bad: true }));
  }, []);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => dirty && e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);

  latest.current = () => quiz && { ...quiz, tags: tags.split(",").map((s) => s.trim()).filter(Boolean), questions: items.map(({ key: _k, id: _i, ...v }) => ({ ...v, options: v.options.map(({ text, correct }) => ({ text, correct })) })) };

  /** Saves run one after another, always with the newest content. */
  function save(to?: Quiz["status"]) {
    const run = async () => {
      const current = latest.current();
      if (!current) return;
      const data = { ...current, status: to ?? current.status };
      // a published quiz is never overwritten with something unplayable
      const issues = [...(data.title.trim() ? [] : ["Add a title"]), ...(data.status === "published" ? quizProblems(data) : [])];
      if (issues.length) {
        setStatus({ text: `Not saved: ${issues[0]}`, bad: true });
        if (to) toast(issues.join(". "), true);
        else if (left.current) toast(`Last changes not saved: ${issues[0]}`, true);
        return;
      }
      const saved = version.current;
      setStatus({ text: "Saving…" });
      try {
        const r = await api(quizId.current ? `quizzes/${quizId.current}` : "quizzes", quizId.current ? "PUT" : "POST", data);
        if (!quizId.current) { quizId.current = r.id; if (!left.current) history.replaceState(null, "", `/host/quiz/${r.id}`); }
        if (to) { setQuiz((q) => q && { ...q, status: to }); toast(to === "published" ? "Published" : "Draft saved"); }
        if (saved === version.current) setDirty(false);
        setStatus({ text: "All changes saved" });
      } catch (e) {
        setStatus({ text: `Not saved: ${(e as Error).message}`, bad: true });
        if (to) toast((e as Error).message, true);
      }
    };
    const next = saving.current.then(run);
    saving.current = next;
    return next;
  }
  const saveRef = useRef(save);
  saveRef.current = save;
  useEffect(() => {
    if (!dirty) return;
    const timer = setTimeout(() => void saveRef.current(), 1200);
    return () => clearTimeout(timer);
  }, [dirty, quiz, items, tags]);
  const dirtyRef = useRef(dirty);
  dirtyRef.current = dirty;
  useEffect(() => {
    left.current = false;
    return () => { left.current = true; if (dirtyRef.current) void saveRef.current(); }; // leaving the editor
  }, []);

  if (!quiz) return status.bad ? <p role="alert" className="card text-bad">{status.text}</p> : <Skeletons count={3} className="h-96" />;

  const x = items[Math.min(at, items.length - 1)];
  const touch = () => { version.current++; setDirty(true); setStatus({ text: "Unsaved changes" }); };
  const meta = (patch: Partial<Quiz>) => { touch(); setQuiz({ ...quiz, ...patch }); };
  const list = (next: Item[]) => { touch(); setItems(next); };
  const edit = (patch: Partial<Item>) => list(items.map((v) => (v.key === x.key ? { ...v, ...patch } : v)));
  const option = (i: number, patch: Partial<Question["options"][number]>) =>
    edit({ options: x.options.map((o, n) => (n === i ? { ...o, ...patch } : x.type !== "multiselect" && patch.correct ? { ...o, correct: false } : o)) });
  const move = (from: number, to: number) => {
    if (to < 0 || to >= items.length) return;
    const next = [...items];
    next.splice(to, 0, ...next.splice(from, 1));
    list(next);
    setAt(to);
  };
  async function publish(to: Quiz["status"]) {
    setBusy(true);
    await save(to);
    setBusy(false);
  }
  async function upload(file?: File) {
    if (!file) return;
    const form = new FormData();
    form.set("file", file);
    try { edit({ imageUrl: (await api("upload", "POST", form)).url }); } catch (e) { toast((e as Error).message, true); }
  }
  const attempt = (fn: () => Promise<unknown>) => fn().catch((e) => toast(e.message, true));

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="text-3xl font-extrabold">Quiz studio</h1>
        <p role="status" className={`chip mr-auto ${status.bad ? "border-bad text-bad" : ""}`}>{status.text || (quiz.status === "published" ? "Published" : "Draft · autosaves")}</p>
        <span className="text-muted">{items.length} questions · {Math.ceil(items.reduce((n, v) => n + v.timeLimit, 0) / 60)} min of answering</span>
        <button className="btn" onClick={() => setPreview(0)}><Eye size={18} /> Preview quiz</button>
        <button className="btn" disabled={busy} onClick={() => publish("draft")}>Save draft</button>
        <button className="btn btn-main" disabled={busy} onClick={() => publish("published")}>Publish</button>
      </div>
      <div className="card grid gap-3 md:grid-cols-2">
        <input className="input text-lg font-bold" aria-label="Quiz title" placeholder="Quiz title" value={quiz.title} maxLength={150} onChange={(e) => meta({ title: e.target.value })} />
        <input className="input" aria-label="Description" placeholder="Description" value={quiz.description} onChange={(e) => meta({ description: e.target.value })} />
        <input className="input" aria-label="Category" placeholder="Category" value={quiz.category} maxLength={50} onChange={(e) => meta({ category: e.target.value })} />
        <input className="input" aria-label="Tags, separated by commas" placeholder="Tags, separated by commas" value={tags} onChange={(e) => { setTags(e.target.value); touch(); }} />
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[15rem_1fr] xl:grid-cols-[16rem_1fr_19rem]">
        <aside className="grid content-start gap-2">
          {items.map((v, i) => (
            <div key={v.key} draggable onDragStart={() => setDrag(i)} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (drag !== null) move(drag, i); setDrag(null); }}
              className={`card flex items-center gap-1 p-2 ${v.key === x.key ? "border-2 border-rani!" : ""}`}>
              <GripVertical size={16} className="shrink-0 cursor-grab text-muted" />
              <button className="min-w-0 grow text-left" onClick={() => setAt(i)}>
                <span className="block truncate font-semibold">{i + 1}. {v.text || "New question"}</span>
                <span className="text-xs text-muted">{TYPE_LABEL[v.type]}{problems(v).length > 0 && " · incomplete"}</span>
              </button>
              <button className="grid size-8 cursor-pointer place-content-center rounded-lg" aria-label={`Move question ${i + 1} up`} onClick={() => move(i, i - 1)}><ArrowUp size={16} /></button>
              <button className="grid size-8 cursor-pointer place-content-center rounded-lg" aria-label={`Move question ${i + 1} down`} onClick={() => move(i, i + 1)}><ArrowDown size={16} /></button>
            </div>
          ))}
          <button className="btn" disabled={items.length >= 100} onClick={() => { list([...items, blank()]); setAt(items.length); }}><Plus size={16} /> Add question</button>
          <details className="card p-3">
            <summary className="cursor-pointer font-semibold">Add by question type</summary>
            <div className="mt-2 grid gap-2">
              {QUESTION_TYPES.map((type) => <button key={type} className="btn" disabled={items.length >= 100} onClick={() => { list([...items, { ...blank(), type, options: blankOptions(type), points: type === "poll" ? 0 : 1000 }]); setAt(items.length); }}>{TYPE_LABEL[type]}</button>)}
            </div>
          </details>
          <button className="btn" onClick={() => attempt(async () => setBank(await api("bank")))}><Library size={16} /> Add from bank</button>
        </aside>

        <div className="card grid content-start gap-4">
          <div className="flex flex-wrap gap-3">
            <select className="input w-auto!" aria-label="Question type" value={x.type} onChange={(e) => { const type = e.target.value as QuestionType; edit({ type, options: blankOptions(type), points: type === "poll" ? 0 : x.points || 1000 }); }}>
              {QUESTION_TYPES.map((v) => <option key={v} value={v}>{TYPE_LABEL[v]}</option>)}
            </select>
            <label>Seconds <input type="number" className="input w-20!" min={5} max={120} value={x.timeLimit} onChange={(e) => edit({ timeLimit: Number(e.target.value) })} onBlur={() => edit({ timeLimit: Math.min(120, Math.max(5, Math.round(x.timeLimit) || 20)) })} /></label>
            {x.type !== "poll" && <label>Points <input type="number" className="input w-24!" min={0} max={2000} step={100} value={x.points} onChange={(e) => edit({ points: Math.min(2000, Math.max(0, Math.round(Number(e.target.value)) || 0)) })} /></label>}
          </div>
          <textarea className="input text-xl font-bold" rows={2} maxLength={500} aria-label="Question" placeholder="Question" value={x.text} onChange={(e) => edit({ text: e.target.value })} />
          <div className="flex flex-wrap items-center gap-3">
            <label className="btn cursor-pointer"><ImagePlus size={16} /> Upload image<input type="file" accept="image/png,image/jpeg,image/gif,image/webp" className="sr-only" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} /></label>
            {x.imageUrl && <button className="btn" onClick={() => edit({ imageUrl: "" })}>Remove image</button>}
            <input className="input max-w-sm" aria-label="Video link (https, optional)" placeholder="Video link (https, optional)" value={x.videoUrl} onChange={(e) => edit({ videoUrl: e.target.value })} />
          </div>
          <Media image={x.imageUrl} video={x.videoUrl} className="max-h-48" />

          <p className="font-semibold">{x.type === "type" ? "Accepted answers (capitals and extra spaces don't matter)" : x.type === "order" ? "Enter the items in the correct order. Players see them shuffled." : x.type === "poll" ? "Poll choices" : "Tick the correct answer"}</p>
          {x.options.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              {["multiple", "truefalse", "multiselect"].includes(x.type) && <input className="size-7 shrink-0 accent-rani" type={x.type === "multiselect" ? "checkbox" : "radio"} checked={o.correct} aria-label={`Answer ${i + 1} is correct`} onChange={(e) => option(i, { correct: e.target.checked })} />}
              {x.type === "order" && <b>{i + 1}</b>}
              <input className="input" aria-label={`Answer ${i + 1} text`} placeholder={`Answer ${i + 1}`} maxLength={200} value={o.text} onChange={(e) => option(i, { text: e.target.value })} />
              {x.type !== "truefalse" && <button className="btn btn-icon shrink-0" aria-label={`Remove answer ${i + 1}`} disabled={x.options.length <= (x.type === "type" ? 1 : 2)} onClick={() => edit({ options: x.options.filter((_, n) => n !== i) })}><X size={18} /></button>}
            </div>
          ))}
          {x.type !== "truefalse" && x.options.length < 8 && <button className="btn w-fit" onClick={() => edit({ options: [...x.options, { text: "", correct: x.type === "type" }] })}><Plus size={16} /> Add answer</button>}

          <div className="flex flex-wrap gap-2 border-t border-line pt-3">
            <button className="btn" onClick={() => setPreview(items.indexOf(x))}><Eye size={16} /> Preview question</button>
            <button className="btn" onClick={() => attempt(async () => { const { key: _k, id: _i, ...v } = x; await api("bank", "POST", v); toast("Saved to question bank"); })}><BookmarkPlus size={16} /> Save to bank</button>
            <button className="btn ml-auto" disabled={items.length === 1} onClick={() => { list(items.filter((v) => v.key !== x.key)); setAt(Math.max(0, at - 1)); }}><Trash2 size={16} /> Delete question</button>
          </div>
        </div>

        <aside aria-label="Preview and settings" className="grid gap-3 lg:col-start-2 xl:col-start-3">
          <LivePreview x={x} />
          <div className="card grid gap-3">
            <label className="font-semibold">Difficulty
            <select className="input mt-1" aria-label="Difficulty" value={x.difficulty} onChange={(e) => edit({ difficulty: e.target.value as Item["difficulty"] })}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select>
            </label>
            <label className="font-semibold">Explanation
          <textarea className="input mt-1 font-normal" rows={3} maxLength={1000} placeholder="Explanation shown after answering (optional)" value={x.explanation} onChange={(e) => edit({ explanation: e.target.value })} />
            </label>
            <fieldset className="grid gap-2 border-t border-line pt-3">
              <legend className="font-semibold">Quiz settings</legend>
              <label className="flex items-center gap-2"><input type="checkbox" className="size-5 accent-rani" checked={quiz.settings.speedBonus} onChange={(e) => meta({ settings: { ...quiz.settings, speedBonus: e.target.checked } })} /> Faster answers score more</label>
              <label className="flex items-center gap-2"><input type="checkbox" className="size-5 accent-rani" checked={quiz.settings.streakBonus} onChange={(e) => meta({ settings: { ...quiz.settings, streakBonus: e.target.checked } })} /> Streak bonus</label>
              <label>Projector theme <select className="input" value={quiz.theme} onChange={(e) => meta({ theme: e.target.value as Quiz["theme"] })}><option value="dark">Dark</option><option value="light">Light</option></select></label>
            </fieldset>
          </div>
        </aside>
      </div>

      {preview !== null && <Preview items={items} start={preview} onClose={() => setPreview(null)} />}
      {bank && (
        <Modal title="Question bank" onClose={() => setBank(null)}>
          <div className="grid gap-2">
            {!bank.length && <p className="text-muted">The bank is empty. Use “Save to bank” on any question.</p>}
            {bank.map((v) => <button key={v.id} className="btn justify-start text-left" onClick={() => { list([...items, { ...v, key: key() }]); setAt(items.length); setBank(null); }}>{v.text} <span className="text-xs text-muted">{TYPE_LABEL[v.type]}</span></button>)}
          </div>
        </Modal>
      )}
    </div>
  );
}

export default function Page() {
  return <HostShell><Editor /></HostShell>;
}
