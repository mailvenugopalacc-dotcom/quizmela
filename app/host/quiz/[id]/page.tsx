"use client";
import { Reorder, useDragControls } from "framer-motion";
import { BookmarkPlus, CheckSquare, Copy, Download, Eye, FileUp, GripVertical, History, Image as ImageIcon, Library, ListOrdered, MapPin, Play, Plus, Settings2, SlidersHorizontal, SplitSquareHorizontal, Trash2, Type, Video, Vote, type LucideIcon } from "lucide-react";
import { useParams, useRouter } from "next/navigation";
import { memo, useEffect, useRef, useState } from "react";
import HostShell from "../../../../components/HostShell";
import PlayerView from "../../../../components/PlayerView";
import { useToast } from "../../../../components/Providers";
import { plain } from "../../../../components/Rich";
import { BankDialog, HistoryDialog, ImportDialog, SettingsDialog } from "../../../../components/studio/dialogs";
import PreviewDialog from "../../../../components/studio/PreviewDialog";
import QuestionForm, { QuestionConfig } from "../../../../components/studio/QuestionForm";
import { Skeletons } from "../../../../components/ui";
import { api } from "../../../../lib/client";
import { useWords } from "../../../../lib/i18n";
import { blankQuestion, stripIds } from "../../../../lib/question";
import { snapQuestion } from "../../../../lib/snapshot";
import { CLASSIC_BASE, PLAIN_PLAYER, DEFAULT_SETTINGS, QUESTION_TYPES, TYPE_LABEL, type PlayerState, type Question, type QuestionType, type Quiz } from "../../../../lib/types";
import { issues, quizProblems } from "../../../../lib/validate";

type Item = Question & { key: string };
const keyed = (q: Question): Item => ({ ...q, key: Math.random().toString(36).slice(2) });
const emptyQuiz: Quiz = { title: "", description: "", category: "", tags: [], status: "draft", theme: "dark", settings: DEFAULT_SETTINGS, coverUrl: "", difficulty: "medium", visibility: "private", questions: [] };
const ICONS: Record<QuestionType, LucideIcon> = { multiple: CheckSquare, truefalse: SplitSquareHorizontal, multiselect: CheckSquare, type: Type, poll: Vote, order: ListOrdered, image: ImageIcon, video: Video, slider: SlidersHorizontal, pin: MapPin };

type RowProps = { item: Item; n: number; total: number; on: boolean; act: (what: "select" | "up" | "down" | "copy" | "delete", key: string) => void };
/** One entry in the question list. Memoised, so typing stays quick with 100 questions. */
const Row = memo(function Row({ item, n, total, on, act }: RowProps) {
  const drag = useDragControls();
  const Icon = ICONS[item.type];
  const thumb = item.imageUrl || item.options.find((o) => o.imageUrl)?.imageUrl;
  const incomplete = issues(item).length > 0;
  const small = "grid size-8 cursor-pointer place-content-center rounded-lg hover:bg-line disabled:opacity-30";
  return (
    <Reorder.Item value={item.key} dragListener={false} dragControls={drag} className={`card grid gap-1 p-2 ${on ? "border-2 border-rani!" : ""}`}>
      <div className="flex items-center gap-2">
        <span className="cursor-grab touch-none text-muted active:cursor-grabbing" onPointerDown={(e) => drag.start(e)} aria-hidden><GripVertical size={18} /></span>
        <button className="flex min-w-0 grow cursor-pointer items-center gap-2 text-left" aria-current={on || undefined} onClick={() => act("select", item.key)}>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          {thumb ? <img src={thumb} alt="" className="size-10 shrink-0 rounded-lg object-cover" /> : <span className="grid size-10 shrink-0 place-content-center rounded-lg bg-line"><Icon size={18} aria-hidden /></span>}
          <span className="min-w-0"><span className="block truncate font-semibold">{n}. {plain(item.text) || "New question"}</span>
            <span className={`text-xs ${incomplete ? "font-semibold text-bad" : "text-muted"}`}>{TYPE_LABEL[item.type]}{incomplete && " · incomplete"}</span></span>
        </button>
      </div>
      <div className="flex justify-end gap-1">
        <button className={small} aria-label={`Move question ${n} up`} disabled={n === 1} onClick={() => act("up", item.key)}>↑</button>
        <button className={small} aria-label={`Move question ${n} down`} disabled={n === total} onClick={() => act("down", item.key)}>↓</button>
        <button className={small} aria-label={`Duplicate question ${n}`} disabled={total >= 100} onClick={() => act("copy", item.key)}><Copy size={15} /></button>
        <button className={small} aria-label={`Delete question ${n}`} disabled={total === 1} onClick={() => act("delete", item.key)}><Trash2 size={15} /></button>
      </div>
    </Reorder.Item>
  );
});

/** The selected question on a phone, using the same player screen as the live game. */
function LivePreview({ item, quiz, n, total }: { item: Item; quiz: Quiz; n: number; total: number }) {
  const { t } = useWords();
  // a repeatable random source keeps ids and order still while the host types
  let seed = 0;
  const x = snapQuestion({ ...item, autoplay: false }, { ...quiz.settings, randomizeAnswers: false }, (max) => (seed = (seed * 75 + 74) % 65537) % max);
  const { correct: _c, explanation: _e, ...question } = x;
  const state: PlayerState = {
    role: "player", phase: "question", title: quiz.title, theme: quiz.theme, index: n - 1, total, endsAt: null, pausedMs: null, serverNow: 0, question, reveal: null, leaderboard: [], showRanks: false, music: false, hostOnline: true,
    id: "preview", avatar: 1, pin: "000000", others: [], nickname: "You", score: 0, rank: 1, streak: 0, players: 1, answered: false, result: null, badges: [], ...CLASSIC_BASE, ...PLAIN_PLAYER,
  };
  return (
    <div role="region" aria-label="Live preview" data-theme="dark" className="stage grid gap-3 overflow-hidden rounded-3xl bg-bg p-3 text-ink">
      <p className="text-xs font-semibold text-muted">Live preview · {x.timeLimit}s · {x.points} points</p>
      <div inert className="grid gap-3 text-[0.85em]"><PlayerView s={{ ...state, question: { ...question, text: question.text || "Your question appears here" } }} t={t} left={x.timeLimit} onAnswer={() => {}} /></div>
    </div>
  );
}

type Backup = { at: number; quiz: Quiz };
const backupKey = (id: string | null) => `qm_draft_${id ?? "new"}`;

function Editor() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const toast = useToast();
  const [quiz, setQuiz] = useState<Quiz | null>(null);
  const [items, setItems] = useState<Item[]>([]);
  const [tags, setTags] = useState("");
  const [selected, setSelected] = useState("");
  const [preview, setPreview] = useState<{ quiz: Quiz; start: number } | null>(null);
  const [dialog, setDialog] = useState<"settings" | "history" | "bank" | "import" | null>(null);
  const [status, setStatus] = useState<{ text: string; bad?: boolean }>({ text: "" });
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);
  const [backup, setBackup] = useState<Backup | null>(null);
  const quizId = useRef(id === "new" ? null : id);
  const version = useRef(0); // bumps on every edit
  const left = useRef(false); // true once the host has navigated away
  const saving = useRef<Promise<unknown>>(Promise.resolve());
  const latest = useRef<() => Quiz | null>(() => null);

  const use = (x: Quiz) => {
    const next = x.questions.length ? x.questions.map(keyed) : [keyed(blankQuestion())];
    setQuiz(x); setTags(x.tags.join(", ")); setItems(next); setSelected(next[0].key);
  };
  const load = () => api<Quiz>(`quizzes/${quizId.current}`).then((x) => {
    use(x);
    // edits that never reached the server (closed tab, lost connection, invalid published change)
    try {
      const b = JSON.parse(localStorage.getItem(backupKey(quizId.current)) ?? "null") as Backup | null;
      if (b && b.at > Date.parse(x.updatedAt!)) setBackup(b);
    } catch {}
  }, (e) => setStatus({ text: e.message, bad: true }));
  useEffect(() => {
    if (quizId.current !== null) return void load();
    use(emptyQuiz);
    try { setBackup(JSON.parse(localStorage.getItem(backupKey(null)) ?? "null")); } catch {}
  }, []);
  useEffect(() => {
    const warn = (e: BeforeUnloadEvent) => dirty && e.preventDefault();
    addEventListener("beforeunload", warn);
    return () => removeEventListener("beforeunload", warn);
  }, [dirty]);

  latest.current = () => quiz && { ...quiz, tags: tags.split(",").map((s) => s.trim()).filter(Boolean), questions: items.map(({ key: _k, ...v }) => stripIds(v)) };

  useEffect(() => {
    if (!dirty) return;
    try { localStorage.setItem(backupKey(quizId.current), JSON.stringify({ at: Date.now(), quiz: latest.current() })); } catch {}
  }, [dirty, quiz, items, tags]);

  /** Saves run one after another, always with the newest content. `to` marks a manual save. */
  function save(to?: Quiz["status"]): Promise<boolean> {
    const run = async () => {
      const current = latest.current();
      if (!current) return false;
      const data = { ...current, title: current.title.trim() || "Untitled quiz", status: to ?? current.status };
      // a published quiz is never overwritten with something unplayable
      const problems = data.status === "published" ? quizProblems(data) : [];
      if (problems.length) {
        setStatus({ text: `Not saved: ${problems[0]}`, bad: true });
        if (to) toast(problems.slice(0, 3).join(". "), true);
        else if (left.current) toast(`Last changes not saved: ${problems[0]}`, true);
        return false;
      }
      const saved = version.current;
      setStatus({ text: "Saving…" });
      try {
        const before = quizId.current;
        const r = await api(before ? `quizzes/${before}` : "quizzes", before ? "PUT" : "POST", { ...data, manual: !!to });
        if (!before) {
          quizId.current = r.id;
          try { localStorage.removeItem(backupKey(null)); } catch {}
          if (!left.current) history.replaceState(null, "", `/host/quiz/${r.id}`);
        }
        if (to) setQuiz((q) => q && { ...q, status: to });
        if (saved === version.current) {
          setDirty(false);
          try { localStorage.removeItem(backupKey(r.id)); } catch {}
        }
        setStatus({ text: "All changes saved" });
        return true;
      } catch (e) {
        setStatus({ text: `Not saved: ${(e as Error).message}`, bad: true });
        if (to) toast((e as Error).message, true);
        return false;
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

  const touch = () => { version.current++; setDirty(true); setStatus({ text: "Unsaved changes" }); };
  const list = (next: Item[]) => { touch(); setItems(next); };
  // row buttons go through a ref so memoised rows don't re-render on every keystroke
  const actRef = useRef<RowProps["act"]>(() => {});
  actRef.current = (what, key) => {
    const i = items.findIndex((x) => x.key === key);
    if (what === "select") return setSelected(key);
    const next = [...items];
    if (what === "copy") {
      const copy = keyed(stripIds(items[i]));
      next.splice(i + 1, 0, copy);
      setSelected(copy.key);
    } else if (what === "delete") {
      next.splice(i, 1);
      if (selected === key) setSelected(next[Math.min(i, next.length - 1)].key);
      toast("Question deleted. Version history keeps earlier saves.");
    } else next.splice(what === "up" ? i - 1 : i + 1, 0, ...next.splice(i, 1));
    list(next);
  };
  const act = useRef<RowProps["act"]>((what, key) => actRef.current(what, key)).current;

  if (!quiz) return status.bad ? <p role="alert" className="card text-bad">{status.text}</p> : <Skeletons count={3} className="h-96" />;

  const at = Math.max(0, items.findIndex((v) => v.key === selected));
  const x = items[at];
  const errors = issues(x);
  const incomplete = items.filter((v) => issues(v).length).length;
  const meta = (patch: Partial<Quiz>) => { touch(); setQuiz({ ...quiz, ...patch }); };
  const change = (next: Question) => list(items.map((v) => (v.key === x.key ? { ...next, key: x.key } : v)));
  const append = (questions: Question[]) => {
    const blankOnly = items.length === 1 && !items[0].text && items[0].options.every((o) => !o.text && !o.imageUrl);
    const added = questions.map(keyed).slice(0, 100 - (blankOnly ? 0 : items.length));
    if (!added.length) return toast("A quiz holds at most 100 questions", true);
    list(blankOnly ? added : [...items, ...added]);
    setSelected(added[0].key);
    if (added.length < questions.length) toast(`Only ${added.length} fitted: a quiz holds 100 questions`, true);
  };
  async function publish(to: Quiz["status"]) {
    setBusy(true);
    if (await save(to)) toast(to === "published" ? "Published" : "Draft saved");
    setBusy(false);
  }
  async function host() {
    setBusy(true);
    // make sure the server has the latest edits before the game copies them
    if (await save(quiz!.status)) {
      try { router.push(`/game/${(await api("games", "POST", { quizId: quizId.current })).gameId}/host`); }
      catch (e) { toast((e as Error).message, true); }
    }
    setBusy(false);
  }
  const attempt = (fn: () => Promise<unknown>) => fn().catch((e) => toast(e.message, true));

  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-center gap-2">
        <h1 className="text-3xl font-extrabold">Quiz studio</h1>
        <p role="status" className={`chip mr-auto ${status.bad ? "border-bad text-bad" : ""}`}>{status.text || (quiz.status === "published" ? "Published" : "Draft · autosaves")}</p>
        <button className="btn" onClick={() => setDialog("settings")}><Settings2 size={18} aria-hidden /> Settings</button>
        <button className="btn" onClick={() => setPreview({ quiz: latest.current()!, start: at })}><Eye size={18} aria-hidden /> Preview</button>
        <button className="btn" disabled={busy} onClick={() => publish("draft")}>{quiz.status === "published" ? "Unpublish to draft" : "Save draft"}</button>
        <button className="btn btn-main" disabled={busy} onClick={() => publish("published")}>{quiz.status === "published" ? "Save and republish" : "Publish"}</button>
        <button className="btn btn-go" disabled={busy} onClick={host}><Play size={18} aria-hidden /> Host live game</button>
      </div>

      {backup && (
        <div role="alert" className="card flex flex-wrap items-center gap-2 border-marigold">
          <p className="mr-auto">You have changes from {new Date(backup.at).toLocaleString()} that weren't saved.</p>
          <button className="btn btn-go" onClick={() => { use({ ...backup.quiz, status: "draft" }); touch(); setBackup(null); }}>Restore as draft</button>
          <button className="btn" onClick={() => { try { localStorage.removeItem(backupKey(quizId.current)); } catch {} setBackup(null); }}>Discard</button>
        </div>
      )}

      <div className="card grid gap-3 md:grid-cols-[2fr_2fr_1fr]">
        <input className="input text-lg font-bold" dir="auto" aria-label="Quiz title" placeholder="Quiz title" value={quiz.title} maxLength={150} onChange={(e) => meta({ title: e.target.value })} />
        <input className="input" dir="auto" aria-label="Description" placeholder="Description" value={quiz.description} maxLength={1000} onChange={(e) => meta({ description: e.target.value })} />
        <input className="input" dir="auto" aria-label="Category" placeholder="Category" value={quiz.category} maxLength={50} onChange={(e) => meta({ category: e.target.value })} />
      </div>

      <div className="flex flex-wrap items-center gap-2">
        <p className="mr-auto text-muted">{items.length} questions · {Math.ceil(items.reduce((n, v) => n + (v.timeLimit ?? quiz.settings.defaultTime), 0) / 60)} min of answering{incomplete > 0 && ` · ${incomplete} incomplete`}</p>
        <button className="btn" onClick={() => setDialog("bank")}><Library size={16} aria-hidden /> Add from bank</button>
        <button className="btn" onClick={() => setDialog("import")}><FileUp size={16} aria-hidden /> Import CSV</button>
        <button className="btn" onClick={() => attempt(async () => { if (await save()) location.assign(`/api/quizzes/${quizId.current}/export`); })}><Download size={16} aria-hidden /> Export JSON</button>
        <button className="btn" onClick={() => attempt(async () => { if (await save()) location.assign(`/api/quizzes/${quizId.current}/export?format=csv`); })}><Download size={16} aria-hidden /> Export CSV</button>
        <button className="btn" disabled={!quizId.current} onClick={() => setDialog("history")}><History size={16} aria-hidden /> History</button>
      </div>

      <div className="grid items-start gap-4 lg:grid-cols-[16rem_1fr] xl:grid-cols-[17rem_1fr_21rem]">
        <nav aria-label="Questions" className="grid content-start gap-2">
          <Reorder.Group axis="y" values={items.map((v) => v.key)} onReorder={(keys: string[]) => list(keys.map((k) => items.find((v) => v.key === k)!))}
            layoutScroll className="grid max-h-[55vh] content-start gap-2 overflow-y-auto p-0.5 lg:max-h-[70vh]">
            {items.map((v, i) => <Row key={v.key} item={v} n={i + 1} total={items.length} on={v.key === x.key} act={act} />)}
          </Reorder.Group>
          <details className="card p-2">
            <summary className="btn btn-main w-full list-none"><Plus size={16} aria-hidden /> Add question</summary>
            <div className="mt-2 grid grid-cols-2 gap-2">
              {QUESTION_TYPES.map((type) => { const Icon = ICONS[type]; return (
                <button key={type} className="btn flex-col gap-0 px-1 text-sm leading-tight" disabled={items.length >= 100} onClick={(e) => { e.currentTarget.closest("details")!.open = false; append([blankQuestion(type)]); }}><Icon size={18} aria-hidden />{TYPE_LABEL[type]}</button>
              ); })}
            </div>
          </details>
        </nav>

        <section aria-label="Question editor" className="card grid content-start gap-4">
          <QuestionForm key={x.key} q={x} onChange={change} settings={quiz.settings} errors={errors} />
          <div className="flex flex-wrap gap-2 border-t border-line pt-3">
            <button className="btn" onClick={() => attempt(async () => { await api("bank", "POST", { ...stripIds((({ key: _k, ...q }) => q)(x)), category: quiz.category }); toast("Saved to question bank"); })}><BookmarkPlus size={16} aria-hidden /> Save to bank</button>
          </div>
        </section>

        <aside aria-label="Question settings and preview" className="grid gap-3 lg:col-start-2 xl:col-start-3">
          <div className="card"><QuestionConfig q={x} onChange={change} settings={quiz.settings} errors={errors} /></div>
          <LivePreview item={x} quiz={quiz} n={at + 1} total={items.length} />
        </aside>
      </div>

      {preview && <PreviewDialog quiz={preview.quiz} start={preview.start} onClose={() => setPreview(null)} />}
      {dialog === "settings" && <SettingsDialog quiz={quiz} tags={tags} setTags={(v) => { touch(); setTags(v); }} meta={meta} onClose={() => setDialog(null)} />}
      {dialog === "bank" && <BankDialog onClose={() => setDialog(null)} onAdd={(q) => { append([q]); setDialog(null); }} />}
      {dialog === "import" && <ImportDialog into="editor" onClose={() => setDialog(null)} onDone={(r) => { append(r.questions!); setDialog(null); toast(`${r.questions!.length} questions imported`); }} />}
      {dialog === "history" && <HistoryDialog quizId={quizId.current!} onClose={() => setDialog(null)} onRestore={() => { setDialog(null); setDirty(false); void load(); toast("Version restored"); }} />}
    </div>
  );
}

export default function Page() {
  return <HostShell><Editor /></HostShell>;
}
