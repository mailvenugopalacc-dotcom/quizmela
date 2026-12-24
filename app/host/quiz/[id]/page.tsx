"use client";
import { ArrowDown, ArrowUp, BookmarkPlus, Eye, GripVertical, ImagePlus, Library, Plus, Trash2, X } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import HostShell from "../../../../components/HostShell";
import { AnswerPad, Media } from "../../../../components/Question";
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

function Editor() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [tags, setTags] = useState("");
  const [at, setAt] = useState(0);
  const [drag, setDrag] = useState<number | null>(null);
  const [preview, setPreview] = useState<number | null>(null);
  const [bank, setBank] = useState<Question[] | null>(null);
  const [message, setMessage] = useState<{ text: string; bad?: boolean } | null>(null);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const use = (x: Quiz) => { setQuiz(x); setTags(x.tags.join(", ")); setItems(x.questions.length ? x.questions.map((v) => ({ ...v, key: key() })) : [blank()]); };
    if (id === "new") use(emptyQuiz);
    else api<Quiz>(`quizzes/${id}`).then(use, (e) => setMessage({ text: e.message, bad: true }));
  }, [id]);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => dirty && e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);

  if (!quiz) return <p className={message ? "text-rose-600" : "text-muted"}>{message?.text ?? "Loading…"}</p>;

  const x = items[Math.min(at, items.length - 1)];
  const touch = () => { setDirty(true); setMessage(null); };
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
  const body = (): Quiz => ({ ...quiz, tags: tags.split(",").map((s) => s.trim()).filter(Boolean), questions: items.map(({ key: _k, id: _i, ...v }) => ({ ...v, options: v.options.map(({ text, correct }) => ({ text, correct })) })) });

  async function save(status: Quiz["status"]) {
    const data = { ...body(), status };
    const issues = [...(data.title.trim() ? [] : ["Give the quiz a title"]), ...(status === "published" ? quizProblems(data) : [])];
    if (issues.length) return setMessage({ text: issues.join(". "), bad: true });
    setBusy(true);
    try {
      const saved = await api(id === "new" ? "quizzes" : `quizzes/${id}`, id === "new" ? "POST" : "PUT", data);
      setQuiz({ ...quiz!, status }); setDirty(false);
      setMessage({ text: status === "published" ? "Published" : "Draft saved" });
      if (id === "new") router.replace(`/host/quiz/${saved.id}`);
    } catch (e) { setMessage({ text: (e as Error).message, bad: true }); }
    setBusy(false);
  }
  async function upload(file?: File) {
    if (!file) return;
    const form = new FormData();
    form.set("file", file);
    try { edit({ imageUrl: (await api("upload", "POST", form)).url }); } catch (e) { setMessage({ text: (e as Error).message, bad: true }); }
  }
  const attempt = (fn: () => Promise<unknown>) => fn().catch((e) => setMessage({ text: e.message, bad: true }));

  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center gap-3">
        <h1 className="mr-auto text-2xl font-black">{id === "new" ? "New quiz" : "Edit quiz"}</h1>
        <span className="text-muted">{items.length} questions · {Math.ceil(items.reduce((n, v) => n + v.timeLimit, 0) / 60)} min of answering</span>
        <button className="btn" onClick={() => setPreview(0)}><Eye size={18} /> Preview quiz</button>
        <button className="btn" disabled={busy} onClick={() => save("draft")}>Save draft</button>
        <button className="btn btn-main" disabled={busy} onClick={() => save("published")}>Publish</button>
      </div>
      {message && <p role="alert" className={`card py-3 ${message.bad ? "text-rose-600" : "text-emerald-600"}`}>{message.text}</p>}

      <div className="card grid gap-3 md:grid-cols-2">
        <input className="input text-lg font-bold" placeholder="Quiz title" value={quiz.title} maxLength={150} onChange={(e) => meta({ title: e.target.value })} />
        <input className="input" placeholder="Description" value={quiz.description} onChange={(e) => meta({ description: e.target.value })} />
        <input className="input" placeholder="Category" value={quiz.category} maxLength={50} onChange={(e) => meta({ category: e.target.value })} />
        <input className="input" placeholder="Tags, separated by commas" value={tags} onChange={(e) => { setTags(e.target.value); touch(); }} />
        <label>Projector theme <select className="input w-auto!" value={quiz.theme} onChange={(e) => meta({ theme: e.target.value as Quiz["theme"] })}><option value="dark">Dark</option><option value="light">Light</option></select></label>
        <div className="flex flex-wrap items-center gap-4">
          <label><input type="checkbox" checked={quiz.settings.speedBonus} onChange={(e) => meta({ settings: { ...quiz.settings, speedBonus: e.target.checked } })} /> Faster answers score more</label>
          <label><input type="checkbox" checked={quiz.settings.streakBonus} onChange={(e) => meta({ settings: { ...quiz.settings, streakBonus: e.target.checked } })} /> Streak bonus</label>
        </div>
      </div>

      <div className="grid gap-5 lg:grid-cols-[18rem_1fr]">
        <aside className="grid content-start gap-2">
          {items.map((v, i) => (
            <div key={v.key} draggable onDragStart={() => setDrag(i)} onDragOver={(e) => e.preventDefault()} onDrop={() => { if (drag !== null) move(drag, i); setDrag(null); }}
              className={`card flex items-center gap-2 p-2 ${v.key === x.key ? "border-violet-600! border-2" : ""}`}>
              <GripVertical size={16} className="shrink-0 cursor-grab text-muted" />
              <button className="min-w-0 grow text-left" onClick={() => setAt(i)}>
                <span className="block truncate font-semibold">{i + 1}. {v.text || "New question"}</span>
                <span className="text-xs text-muted">{TYPE_LABEL[v.type]}{problems(v).length > 0 && " · incomplete"}</span>
              </button>
              <button aria-label="Move up" onClick={() => move(i, i - 1)}><ArrowUp size={14} /></button>
              <button aria-label="Move down" onClick={() => move(i, i + 1)}><ArrowDown size={14} /></button>
            </div>
          ))}
          <button className="btn" disabled={items.length >= 100} onClick={() => { list([...items, blank()]); setAt(items.length); }}><Plus size={16} /> Add question</button>
          <button className="btn" onClick={() => attempt(async () => setBank(await api("bank")))}><Library size={16} /> Add from bank</button>
        </aside>

        <div className="card grid content-start gap-4">
          <div className="flex flex-wrap gap-3">
            <select className="input w-auto!" aria-label="Question type" value={x.type} onChange={(e) => { const type = e.target.value as QuestionType; edit({ type, options: blankOptions(type), points: type === "poll" ? 0 : x.points || 1000 }); }}>
              {QUESTION_TYPES.map((v) => <option key={v} value={v}>{TYPE_LABEL[v]}</option>)}
            </select>
            <label>Seconds <input type="number" className="input w-20!" min={5} max={120} value={x.timeLimit} onChange={(e) => edit({ timeLimit: Number(e.target.value) })} onBlur={() => edit({ timeLimit: Math.min(120, Math.max(5, Math.round(x.timeLimit) || 20)) })} /></label>
            {x.type !== "poll" && <label>Points <input type="number" className="input w-24!" min={0} max={2000} step={100} value={x.points} onChange={(e) => edit({ points: Math.min(2000, Math.max(0, Math.round(Number(e.target.value)) || 0)) })} /></label>}
            <select className="input w-auto!" aria-label="Difficulty" value={x.difficulty} onChange={(e) => edit({ difficulty: e.target.value as Item["difficulty"] })}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select>
          </div>
          <textarea className="input text-xl font-bold" rows={2} maxLength={500} placeholder="Question" value={x.text} onChange={(e) => edit({ text: e.target.value })} />
          <div className="flex flex-wrap items-center gap-3">
            <label className="btn cursor-pointer"><ImagePlus size={16} /> Upload image<input type="file" accept="image/png,image/jpeg,image/gif,image/webp" className="sr-only" onChange={(e) => { void upload(e.target.files?.[0]); e.target.value = ""; }} /></label>
            {x.imageUrl && <button className="btn" onClick={() => edit({ imageUrl: "" })}>Remove image</button>}
            <input className="input max-w-sm" placeholder="Video link (https, optional)" value={x.videoUrl} onChange={(e) => edit({ videoUrl: e.target.value })} />
          </div>
          <Media image={x.imageUrl} video={x.videoUrl} className="max-h-48" />

          <p className="text-sm text-muted">{x.type === "type" ? "Accepted answers (capitals and extra spaces don't matter)" : x.type === "order" ? "Enter the items in the correct order. Players see them shuffled." : x.type === "poll" ? "Poll choices" : "Tick the correct answer"}</p>
          {x.options.map((o, i) => (
            <div key={i} className="flex items-center gap-2">
              {["multiple", "truefalse", "multiselect"].includes(x.type) && <input className="size-6" type={x.type === "multiselect" ? "checkbox" : "radio"} checked={o.correct} aria-label={`Answer ${i + 1} is correct`} onChange={(e) => option(i, { correct: e.target.checked })} />}
              {x.type === "order" && <b>{i + 1}</b>}
              <input className="input" placeholder={`Answer ${i + 1}`} maxLength={200} value={o.text} onChange={(e) => option(i, { text: e.target.value })} />
              {x.type !== "truefalse" && <button aria-label="Remove answer" disabled={x.options.length <= (x.type === "type" ? 1 : 2)} onClick={() => edit({ options: x.options.filter((_, n) => n !== i) })}><X size={18} /></button>}
            </div>
          ))}
          {x.type !== "truefalse" && x.options.length < 8 && <button className="btn w-fit" onClick={() => edit({ options: [...x.options, { text: "", correct: x.type === "type" }] })}><Plus size={16} /> Add answer</button>}
          <textarea className="input" rows={2} maxLength={1000} placeholder="Explanation shown after answering (optional)" value={x.explanation} onChange={(e) => edit({ explanation: e.target.value })} />

          <div className="flex flex-wrap gap-2 border-t border-line pt-3">
            <button className="btn" onClick={() => setPreview(items.indexOf(x))}><Eye size={16} /> Preview question</button>
            <button className="btn" onClick={() => attempt(async () => { const { key: _k, id: _i, ...v } = x; await api("bank", "POST", v); setMessage({ text: "Saved to question bank" }); })}><BookmarkPlus size={16} /> Save to bank</button>
            <button className="btn ml-auto" disabled={items.length === 1} onClick={() => { list(items.filter((v) => v.key !== x.key)); setAt(Math.max(0, at - 1)); }}><Trash2 size={16} /> Delete question</button>
          </div>
        </div>
      </div>

      {preview !== null && <Preview items={items} start={preview} onClose={() => setPreview(null)} />}
      {bank && (
        <div role="dialog" aria-modal="true" aria-label="Question bank" className="fixed inset-0 z-40 grid place-content-center bg-black/60 p-4">
          <div className="card grid max-h-[80vh] w-[min(40rem,90vw)] gap-2 overflow-y-auto">
            <div className="flex justify-between"><b>Question bank</b><button onClick={() => setBank(null)} aria-label="Close"><X /></button></div>
            {!bank.length && <p className="text-muted">The bank is empty. Use “Save to bank” on any question.</p>}
            {bank.map((v) => <button key={v.id} className="btn justify-start" onClick={() => { list([...items, { ...v, key: key() }]); setAt(items.length); setBank(null); }}>{v.text} <span className="text-xs text-muted">{TYPE_LABEL[v.type]}</span></button>)}
          </div>
        </div>
      )}
    </div>
  );
}

export default function Page() {
  return <HostShell><Editor /></HostShell>;
}
