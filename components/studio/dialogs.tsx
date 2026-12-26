"use client";
import { useEffect, useState } from "react";
import { api } from "../../lib/client";
import { blankQuestion, stripIds } from "../../lib/question";
import { DEFAULT_SETTINGS, TYPE_LABEL, QUESTION_TYPES, type Question, type Quiz } from "../../lib/types";
import { useToast } from "../Providers";
import { plain } from "../Rich";
import { Modal, Skeletons } from "../ui";
import { MediaSlot } from "./QuestionForm";

const Check = ({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }) => (
  <label className="flex min-h-9 items-center gap-2"><input type="checkbox" className="size-5 accent-rani" checked={on} onChange={(e) => set(e.target.checked)} /> {label}</label>
);

export function SettingsDialog({ quiz, tags, setTags, meta, onClose }: { quiz: Quiz; tags: string; setTags: (v: string) => void; meta: (p: Partial<Quiz>) => void; onClose: () => void }) {
  const s = quiz.settings;
  const set = (patch: Partial<Quiz["settings"]>) => meta({ settings: { ...s, ...patch } });
  const whole = (v: string, min: number, max: number, fallback: number) => Math.min(max, Math.max(min, Math.round(Number(v)) || fallback));
  return (
    <Modal title="Quiz settings" onClose={onClose}>
      <div className="grid gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <MediaSlot label="Cover image" kind="image" url={quiz.coverUrl} onChange={(coverUrl) => meta({ coverUrl })} />
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {quiz.coverUrl && <img src={quiz.coverUrl} alt="Cover" className="h-16 rounded-xl object-cover" />}
        </div>
        <label>Tags, separated by commas<input className="input" value={tags} onChange={(e) => setTags(e.target.value)} /></label>
        <div className="grid gap-3 sm:grid-cols-2">
          <label>Difficulty<select className="input" value={quiz.difficulty} onChange={(e) => meta({ difficulty: e.target.value as Quiz["difficulty"] })}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select></label>
          <label>Visibility<select className="input" value={quiz.visibility} onChange={(e) => meta({ visibility: e.target.value as Quiz["visibility"] })}><option value="private">Private: only you</option><option value="public">Public: other hosts can copy it</option></select></label>
          <label>Default time (seconds)<input type="number" className="input" min={5} max={120} defaultValue={s.defaultTime} onBlur={(e) => set({ defaultTime: whole(e.target.value, 5, 120, DEFAULT_SETTINGS.defaultTime) })} /></label>
          <label>Default points<input type="number" className="input" min={0} max={2000} step={100} defaultValue={s.defaultPoints} onBlur={(e) => set({ defaultPoints: whole(e.target.value, 0, 2000, DEFAULT_SETTINGS.defaultPoints) })} /></label>
          <label>Maximum participants<input type="number" className="input" min={1} max={1000} defaultValue={s.maxPlayers} onBlur={(e) => set({ maxPlayers: whole(e.target.value, 1, 1000, 200) })} /></label>
          <label>Projector theme<select className="input" value={quiz.theme} onChange={(e) => meta({ theme: e.target.value as Quiz["theme"] })}><option value="dark">Dark</option><option value="light">Light</option></select></label>
        </div>
        <div className="grid sm:grid-cols-2">
          <Check label="Randomize question order" on={s.randomizeQuestions} set={(randomizeQuestions) => set({ randomizeQuestions })} />
          <Check label="Randomize answer order" on={s.randomizeAnswers} set={(randomizeAnswers) => set({ randomizeAnswers })} />
          <Check label="Show leaderboard between questions" on={s.leaderboard} set={(leaderboard) => set({ leaderboard })} />
          <Check label="Background music" on={s.music} set={(music) => set({ music })} />
          <Check label="Faster answers score more" on={s.speedBonus} set={(speedBonus) => set({ speedBonus })} />
          <Check label="Streak bonus" on={s.streakBonus} set={(streakBonus) => set({ streakBonus })} />
          <Check label="Show explanations" on={s.explanations} set={(explanations) => set({ explanations })} />
          <Check label="Allow late joining" on={s.lateJoin} set={(lateJoin) => set({ lateJoin })} />
        </div>
      </div>
    </Modal>
  );
}

type Version = { id: number; label: string; at: string; title: string; questions: number };
export function HistoryDialog({ quizId, onRestore, onClose }: { quizId: string; onRestore: () => void; onClose: () => void }) {
  const toast = useToast();
  const [list, setList] = useState<Version[] | null>(null);
  useEffect(() => { api<Version[]>(`quizzes/${quizId}/versions`).then(setList, (e) => toast(e.message, true)); }, []);
  return (
    <Modal title="Version history" onClose={onClose}>
      <p className="mb-3 text-sm text-muted">Restoring brings a version back as a draft. What you have now is saved to history first. The last 30 versions are kept.</p>
      {!list && <Skeletons count={3} className="h-12" />}
      <ul className="grid gap-2">
        {list?.map((v) => (
          <li key={v.id} className="flex items-center gap-2 rounded-2xl border border-line p-2">
            <span className="grow"><b>{v.label}</b><span className="block text-sm text-muted">{new Date(v.at).toLocaleString()} · {v.questions} questions · {v.title}</span></span>
            <button className="btn" onClick={() => api(`quizzes/${quizId}/versions`, "POST", { versionId: v.id }).then(onRestore, (e) => toast(e.message, true))}>Restore</button>
          </li>
        ))}
      </ul>
    </Modal>
  );
}

/** Search and filters shared by the bank page and the editor's picker. */
export function useBankFilter(list: Question[]) {
  const [f, setF] = useState({ search: "", category: "", difficulty: "", type: "" });
  const categories = [...new Set(list.map((x) => x.category ?? "").filter(Boolean))].sort();
  const shown = list.filter((x) => (!f.category || x.category === f.category) && (!f.difficulty || x.difficulty === f.difficulty) && (!f.type || x.type === f.type)
    && [x.text, ...x.options.map((o) => o.text)].join(" ").toLocaleLowerCase().includes(f.search.toLocaleLowerCase()));
  const select = (key: "category" | "difficulty" | "type", label: string, options: [string, string][]) => (
    <select className="input w-auto!" aria-label={label} value={f[key]} onChange={(e) => setF({ ...f, [key]: e.target.value })}>
      <option value="">{label}: any</option>
      {options.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
    </select>
  );
  const bar = (
    <div className="flex flex-wrap gap-2">
      <input className="input max-w-xs" aria-label="Search questions" placeholder="Search questions" value={f.search} onChange={(e) => setF({ ...f, search: e.target.value })} />
      {select("category", "Category", categories.map((c) => [c, c]))}
      {select("difficulty", "Difficulty", [["easy", "Easy"], ["medium", "Medium"], ["hard", "Hard"]])}
      {select("type", "Type", QUESTION_TYPES.map((t) => [t, TYPE_LABEL[t]]))}
    </div>
  );
  return { shown, bar };
}

export function BankDialog({ onAdd, onClose }: { onAdd: (q: Question) => void; onClose: () => void }) {
  const toast = useToast();
  const [list, setList] = useState<Question[] | null>(null);
  const { shown, bar } = useBankFilter(list ?? []);
  useEffect(() => { api<Question[]>("bank").then(setList, (e) => toast(e.message, true)); }, []);
  return (
    <Modal title="Question bank" onClose={onClose}>
      <div className="grid gap-2">
        {bar}
        {!list && <Skeletons count={3} className="h-12" />}
        {list && !shown.length && <p className="text-muted">{list.length ? "No questions match." : "The bank is empty. Use “Save to bank” on any question."}</p>}
        {shown.map((v) => <button key={v.id} className="btn justify-between text-left" onClick={() => onAdd({ ...blankQuestion(), ...stripIds(v) })}><span>{plain(v.text)}</span> <span className="chip">{TYPE_LABEL[v.type]}</span></button>)}
      </div>
    </Modal>
  );
}

/** Reads a chosen file as UTF-8, so Indian scripts survive. */
export const readText = (file: File) => file.text();
export function downloadTemplate(csv: string) {
  const a = document.createElement("a");
  a.href = URL.createObjectURL(new Blob([csv], { type: "text/csv;charset=utf-8" }));
  a.download = "quizmela-template.csv";
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}

export function ImportDialog({ into, onDone, onClose }: { into: "new" | "editor"; onDone: (result: { id?: string; questions?: Question[] }) => void; onClose: () => void }) {
  const [errors, setErrors] = useState<string[]>([]);
  const [busy, setBusy] = useState(false);
  async function run(file?: File) {
    if (!file) return;
    setBusy(true); setErrors([]);
    const kind = /\.json$/i.test(file.name) ? "json" : "csv";
    if (file.size > 2_000_000) { setErrors(["That file is too large (2 MB at most)"]); return setBusy(false); }
    const res = await fetch("/api/quizzes/import", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ kind, text: await readText(file) }) });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) setErrors(data.errors ?? [data.error ?? "Import failed"]);
    else onDone(data);
    setBusy(false);
  }
  return (
    <Modal title={into === "new" ? "Import a quiz" : "Import questions"} onClose={onClose}>
      <div className="grid gap-3">
        <p>{into === "new" ? "Choose a QuizMela JSON file, or a CSV of questions." : "Choose a CSV of questions. They are added after the ones you have."}</p>
        <p className="text-sm text-muted">CSV columns: type, question, option1 to option8, correct (option numbers such as 2 or 1;3), time, points, explanation, difficulty; for sliders min, max, margin. An exported CSV has a few more for pictures and matching. In Excel, save as “CSV UTF-8” to keep Hindi and other scripts.</p>
        <button className="btn w-fit" onClick={async () => downloadTemplate((await import("../../lib/importers")).CSV_TEMPLATE)}>Download CSV template</button>
        <label className="btn btn-main cursor-pointer">{busy ? "Checking…" : "Choose file"}<input type="file" className="sr-only" accept={into === "new" ? ".json,.csv" : ".csv"} disabled={busy} onChange={(e) => { void run(e.target.files?.[0]); e.target.value = ""; }} /></label>
        {errors.length > 0 && <div role="alert" className="rounded-2xl border-2 border-bad p-3 font-semibold text-bad"><ul className="grid gap-1">{errors.map((e) => <li key={e}>{e}</li>)}</ul></div>}
      </div>
    </Modal>
  );
}
