"use client";
import { FileUp, Globe, Lightbulb, ListChecks, Trash2, Type } from "lucide-react";
import { useCallback, useEffect, useRef, useState } from "react";
import { api } from "../../lib/client";
import { LANGUAGES, type SourceView } from "../../lib/gen/types";
import { useToast } from "../Providers";

const TABS = [["files", "Upload documents", FileUp], ["text", "Paste text", Type], ["url", "Website", Globe], ["topic", "Topic", Lightbulb], ["quiz", "Existing quiz", ListChecks]] as const;
const ACCEPT = ".pdf,.docx,.pptx,.txt,.csv";
type Upload = { name: string; percent: number; error: string };
type Past = { id: string; title: string; questions: number; updatedAt: string };

/** fetch can't report upload progress, so files go through XMLHttpRequest. */
function send(file: File, language: string, onProgress: (p: number) => void) {
  return new Promise<string>((resolve, reject) => {
    const form = new FormData();
    form.set("file", file);
    form.set("language", language);
    const x = new XMLHttpRequest();
    x.open("POST", "/api/ai-gen/sources");
    x.upload.onprogress = (e) => e.lengthComputable && onProgress(Math.round((100 * e.loaded) / e.total));
    x.onload = () => {
      let data: { id?: string; error?: string } = {};
      try { data = JSON.parse(x.responseText); } catch { /* a proxy's error page */ }
      if (x.status === 200 && data.id) resolve(data.id);
      else reject(new Error(data.error ?? (x.status === 413 ? "Files must be 25 MB or smaller" : "The upload failed")));
    };
    x.onerror = () => reject(new Error("The upload failed. Check your connection."));
    x.send(form);
  });
}

export default function Sources({ onOpen }: { onOpen: (id: string) => void }) {
  const toast = useToast();
  const [tab, setTab] = useState<(typeof TABS)[number][0]>("files");
  const [sources, setSources] = useState<SourceView[]>([]);
  const [picked, setPicked] = useState<string[]>([]);
  const [uploads, setUploads] = useState<Upload[]>([]);
  const [language, setLanguage] = useState<string>("English");
  const [quizzes, setQuizzes] = useState<{ id: string; title: string; questions: number }[]>([]);
  const [past, setPast] = useState<Past[]>([]);
  const [topic, setTopic] = useState("");
  const [busy, setBusy] = useState(false);
  const [over, setOver] = useState(false);
  const input = useRef<HTMLInputElement>(null);

  const load = useCallback(async () => {
    try { setSources(await api<SourceView[]>("ai-gen/sources")); } catch (e) { toast((e as Error).message, true); }
  }, [toast]);
  useEffect(() => {
    void load();
    api<Past[]>("ai-gen/projects").then(setPast, () => {});
    api("quizzes").then(setQuizzes, () => {});
  }, [load]);
  const reading = sources.some((s) => s.status === "processing");
  useEffect(() => {
    if (!reading) return;
    const t = setInterval(load, 1200);
    return () => clearInterval(t);
  }, [reading, load]);

  const added = async (id: string) => { setPicked((p) => (p.length < 8 ? [...p, id] : p)); await load(); };
  async function files(list: FileList | File[]) {
    for (const file of Array.from(list)) {
      const row: Upload = { name: file.name, percent: 0, error: "" };
      const update = (patch: Partial<Upload>) => { Object.assign(row, patch); setUploads((u) => [...u.filter((x) => x !== row), row]); };
      update({});
      try {
        const id = await send(file, language, (percent) => update({ percent }));
        setUploads((u) => u.filter((x) => x !== row));
        await added(id);
      } catch (e) { update({ error: (e as Error).message }); }
    }
  }
  const act = async (fn: () => Promise<void>) => {
    setBusy(true);
    try { await fn(); } catch (e) { toast((e as Error).message, true); }
    setBusy(false);
  };
  const addSource = (body: object, form?: HTMLFormElement) => act(async () => { await added((await api("ai-gen/sources", "POST", body)).id); form?.reset(); });
  const remove = (id: string) => act(async () => { await api(`ai-gen/sources/${id}`, "DELETE"); setPicked((p) => p.filter((x) => x !== id)); await load(); });
  // a source that failed stays listed with its error but is not used
  const chosen = sources.filter((s) => picked.includes(s.id) && s.status !== "failed");
  const ready = chosen.every((s) => s.status === "ready");
  const next = () => act(async () => onOpen((await api("ai-gen/projects", "POST", { topic, sourceIds: chosen.map((s) => s.id) })).id));

  return (
    <div className="grid gap-5">
      <div role="group" aria-label="Where the questions come from" className="flex flex-wrap gap-2">
        {TABS.map(([key, label, Icon]) => <button key={key} className={`btn ${tab === key ? "btn-main" : ""}`} aria-pressed={tab === key} onClick={() => setTab(key)}><Icon size={18} aria-hidden /> {label}</button>)}
      </div>

      <section className="card grid gap-3">
        {tab === "files" && (
          <>
            <div onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={(e) => { e.preventDefault(); setOver(false); void files(e.dataTransfer.files); }}
              className={`grid justify-items-center gap-2 rounded-3xl border-2 border-dashed p-8 text-center ${over ? "border-rani" : "border-line"}`}>
              <FileUp size={36} aria-hidden />
              <p className="font-semibold">Drop PDF, Word, PowerPoint, text or CSV files here</p>
              <p className="text-sm text-muted">Up to 25 MB each, 8 files per quiz. Scanned PDF pages are read by OCR.</p>
              <button className="btn btn-main" onClick={() => input.current?.click()}>Choose files</button>
              <input ref={input} type="file" multiple accept={ACCEPT} className="sr-only" tabIndex={-1} aria-label="Files to upload" onChange={(e) => { if (e.target.files) void files(e.target.files); e.target.value = ""; }} />
            </div>
            <label className="flex flex-wrap items-center gap-2">Language of scanned pages<select className="input w-auto!" value={language} onChange={(e) => setLanguage(e.target.value)}>{LANGUAGES.map((l) => <option key={l}>{l}</option>)}</select></label>
            {uploads.map((u, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2">
                <span className="break-all">{u.name}</span>
                {u.error ? <><span role="alert" className="font-semibold text-bad">{u.error}</span><button className="btn" onClick={() => setUploads((l) => l.filter((x) => x !== u))}>Dismiss</button></>
                  : <progress className="h-3 grow accent-rani" max={100} value={u.percent} aria-label={`Uploading ${u.name}`} />}
              </div>
            ))}
          </>
        )}
        {tab === "text" && (
          <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); const f = new FormData(e.currentTarget); void addSource({ kind: "text", name: f.get("name"), text: f.get("text") }, e.currentTarget); }}>
            <label>Name (optional)<input name="name" className="input" maxLength={200} /></label>
            <label>Text<textarea name="text" dir="auto" className="input" rows={8} required minLength={40} /></label>
            <button className="btn btn-main justify-self-start" disabled={busy}>Add text</button>
          </form>
        )}
        {tab === "url" && (
          <form className="grid gap-2" onSubmit={(e) => { e.preventDefault(); void addSource({ kind: "url", url: new FormData(e.currentTarget).get("url") }, e.currentTarget); }}>
            <label>Public web page<input name="url" type="url" className="input" required placeholder="https://" /></label>
            <p className="text-sm text-muted">Only the page's text is read. Pages behind a sign-in, or that ask automated tools to stay away, are refused. Use material you're allowed to use.</p>
            <button className="btn btn-main justify-self-start" disabled={busy}>Read page</button>
          </form>
        )}
        {tab === "topic" && (
          <label>Topic<textarea className="input" rows={2} maxLength={300} value={topic} onChange={(e) => setTopic(e.target.value)} placeholder="e.g. The water cycle for class 5" />
            <span className="text-sm text-muted">With no document there is nothing to check answers against, so every question is marked for you to verify.</span>
          </label>
        )}
        {tab === "quiz" && (
          <form className="flex flex-wrap items-end gap-2" onSubmit={(e) => { e.preventDefault(); void addSource({ kind: "quiz", quizId: new FormData(e.currentTarget).get("quizId") }); }}>
            <label className="grow">One of your quizzes<select name="quizId" className="input" required>{quizzes.map((z) => <option key={z.id} value={z.id}>{z.title} ({z.questions})</option>)}</select></label>
            <button className="btn btn-main" disabled={busy || !quizzes.length}>Use this quiz</button>
          </form>
        )}
      </section>

      {!!sources.length && (
        <section className="grid gap-2" aria-label="Your material">
          <h2 className="text-xl font-bold">Your material</h2>
          <ul className="grid gap-2">
            {sources.map((s) => (
              <li key={s.id} className="card grid gap-2 p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <label className="flex min-w-0 grow items-center gap-3 font-semibold">
                    <input type="checkbox" className="size-5 shrink-0 accent-rani" disabled={s.status === "failed"} checked={chosen.includes(s)} onChange={(e) => setPicked((p) => (e.target.checked ? [...p, s.id] : p.filter((x) => x !== s.id)))} />
                    <span className="break-all">{s.name}</span>
                  </label>
                  <span role="status" className={`chip ${s.status === "failed" ? "text-bad" : ""}`}>{s.status === "processing" ? "Reading…" : s.status === "failed" ? "Failed" : `${s.sections.length} part${s.sections.length === 1 ? "" : "s"}, ${s.chars.toLocaleString()} characters`}</span>
                  <button className="btn btn-icon" aria-label={`Remove ${s.name}`} onClick={() => remove(s.id)}><Trash2 size={16} /></button>
                </div>
                {s.error && <p className="font-semibold text-bad">{s.error}</p>}
                {s.warnings.map((w) => <p key={w} className="text-sm font-semibold">⚠ {w}</p>)}
                {s.status === "ready" && (
                  <details>
                    <summary className="cursor-pointer text-sm underline">Preview what was read</summary>
                    <div className="mt-2 grid max-h-80 gap-2 overflow-y-auto" tabIndex={0} role="group" aria-label={`Text read from ${s.name}`}>
                      {s.sections.map((x) => (
                        <div key={x.ref} className="rounded-2xl border border-line p-3">
                          <p className="font-semibold">{x.ref} · {x.title}</p>
                          <p className="text-sm whitespace-pre-wrap" dir="auto">{x.preview}{x.chars > x.preview.length ? "…" : ""}</p>
                          <div className="flex flex-wrap gap-2">{x.images.map((u) => <img key={u} src={u} alt={`Picture from ${x.ref}`} className="h-20 rounded-xl" />)}</div>
                        </div>
                      ))}
                    </div>
                  </details>
                )}
              </li>
            ))}
          </ul>
        </section>
      )}

      <div className="flex flex-wrap items-center gap-3">
        <button className="btn btn-go btn-big" disabled={busy || !ready || (!chosen.length && topic.trim().length < 3)} onClick={next}>Continue</button>
        <span className="text-muted">{!ready ? "Waiting for your files to be read…" : chosen.length ? `${chosen.length} source${chosen.length > 1 ? "s" : ""} selected` : topic.trim() ? "From your topic" : "Select material or type a topic"}</span>
      </div>

      {!!past.length && (
        <section className="grid gap-2">
          <h2 className="text-xl font-bold">Recent drafts</h2>
          <ul className="grid gap-2 sm:grid-cols-2">
            {past.map((p) => <li key={p.id}><button className="btn w-full justify-between" onClick={() => onOpen(p.id)}><span className="truncate">{p.title}</span><span className="shrink-0 text-muted">{p.questions} questions</span></button></li>)}
          </ul>
        </section>
      )}
    </div>
  );
}
