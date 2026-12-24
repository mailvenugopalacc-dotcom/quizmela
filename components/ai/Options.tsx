"use client";
import { Sparkles } from "lucide-react";
import { useEffect, useState } from "react";
import { api } from "../../lib/client";
import { BLOOMS, COUNTS, FORMATS, LANGUAGES, LEVELS, MAX_COUNT, type Estimate, type GenSettings, type ProjectView, type SourceView } from "../../lib/gen/types";
import { useToast } from "../Providers";
import { Modal } from "../ui";
import JobStatus from "./Job";

type Est = Estimate & { analyse: { calls: number; input: number; output: number; cost: number | null } };
const Check = ({ label, on, set }: { label: string; on: boolean; set: (v: boolean) => void }) => (
  <label className="flex min-h-9 items-center gap-2"><input type="checkbox" className="size-5 shrink-0 accent-rani" checked={on} onChange={(e) => set(e.target.checked)} /> {label}</label>
);
const spend = (e: { calls: number; input: number; output: number; cost: number | null }) =>
  `About ${e.calls} AI request${e.calls > 1 ? "s" : ""} and ${(e.input + e.output).toLocaleString()} tokens${e.cost === null ? "" : `, roughly $${e.cost.toFixed(e.cost < 0.1 ? 3 : 2)}`}.`;

/** A language from the list, or any other the model knows. */
function Language({ label, value, set, none }: { label: string; value: string; set: (v: string) => void; none?: boolean }) {
  const [other, setOther] = useState(!!value && !(LANGUAGES as readonly string[]).includes(value));
  return (
    <div className="grid gap-1">
      <label>{label}<select className="input" value={other ? "other" : value} onChange={(e) => { setOther(e.target.value === "other"); if (e.target.value !== "other") set(e.target.value); }}>
        {none && <option value="">None</option>}{LANGUAGES.map((l) => <option key={l}>{l}</option>)}<option value="other">Other…</option>
      </select></label>
      {other && <input className="input" aria-label={`${label}: name`} placeholder="Language name" defaultValue={value} maxLength={40} onBlur={(e) => e.target.value.trim() && set(e.target.value.trim())} />}
    </div>
  );
}
export { Language };

export default function Options({ project, busy, ready, reload, onBack }: { project: ProjectView; busy: boolean; ready: boolean; reload: () => Promise<void>; onBack?: () => void }) {
  const toast = useToast();
  const [s, setS] = useState<GenSettings>(project.settings);
  const [sources, setSources] = useState<SourceView[]>([]);
  const [confirm, setConfirm] = useState<{ what: "analyse" | "generate"; est: Est } | null>(null);
  const [sending, setSending] = useState(false);
  useEffect(() => {
    if (project.sourceIds.length) api<SourceView[]>("ai-gen/sources").then((l) => setSources(l.filter((x) => project.sourceIds.includes(x.id))), () => {});
  }, [project.sourceIds]);

  const set = (patch: Partial<GenSettings>) => setS((v) => ({ ...v, ...patch }));
  const toggle = <T extends string>(list: T[], v: T, on: boolean) => (on ? [...list, v] : list.filter((x) => x !== v));
  const all = sources.flatMap((src) => src.sections.map((x) => ({ id: `${src.id}|${x.ref}`, source: src.name, ...x })));
  const selected = (id: string) => !s.sections.length || s.sections.includes(id);
  const pick = (ids: string[], on: boolean) => {
    const now = new Set(all.filter((x) => selected(x.id)).map((x) => x.id));
    for (const id of ids) if (on) now.add(id); else now.delete(id);
    if (!now.size) return toast("Keep at least one part selected", true);
    // every part selected is stored as "all"
    set({ sections: now.size === all.length ? [] : [...now] });
  };

  async function ask(what: "analyse" | "generate") {
    try {
      await api(`ai-gen/projects/${project.id}`, "PUT", { settings: s });
      setConfirm({ what, est: await api<Est>(`ai-gen/projects/${project.id}/estimate`) });
    } catch (e) { toast((e as Error).message, true); }
  }
  async function go() {
    setSending(true);
    try {
      await api(`ai-gen/projects/${project.id}/${confirm!.what}`, "POST", {});
      setConfirm(null);
      await reload();
    } catch (e) { toast((e as Error).message, true); }
    setSending(false);
  }

  return (
    <div className="grid gap-5">
      <JobStatus project={project} busy={busy} reload={reload} />
      {project.notes.map((n) => <p key={n} className="card p-3 font-semibold">{n}</p>)}

      <fieldset disabled={busy} className="card grid gap-4">
        <legend className="sr-only">Options</legend>
        <div className="flex flex-wrap items-end gap-2">
          <div role="group" aria-label="Number of questions" className="flex flex-wrap gap-2">
            {COUNTS.map((n) => <button type="button" key={n} className={`btn ${s.count === n ? "btn-main" : ""}`} aria-pressed={s.count === n} onClick={() => set({ count: n })}>{n}</button>)}
          </div>
          <label>Custom<input type="number" className="input w-24!" min={1} max={MAX_COUNT} value={s.count} onChange={(e) => set({ count: Math.min(MAX_COUNT, Math.max(1, Math.round(Number(e.target.value)) || 1)) })} /></label>
        </div>
        <div className="grid gap-3 sm:grid-cols-3">
          <label>Difficulty<select className="input" value={s.level} onChange={(e) => set({ level: e.target.value as GenSettings["level"] })}>{Object.entries(LEVELS).map(([k, v]) => <option key={k} value={k}>{v}</option>)}</select></label>
          <Language label="Language" value={s.language} set={(language) => set({ language })} />
          <Language label="Second language (bilingual)" value={s.secondLanguage} set={(secondLanguage) => set({ secondLanguage })} none />
        </div>
        <fieldset><legend className="font-semibold">Question formats</legend>
          <div className="grid gap-x-4 sm:grid-cols-3">{Object.entries(FORMATS).map(([k, v]) => <Check key={k} label={v} on={s.formats.includes(k as never)} set={(on) => set({ formats: toggle(s.formats, k as GenSettings["formats"][number], on) })} />)}</div>
        </fieldset>
        <fieldset><legend className="font-semibold">Thinking levels (Bloom); leave empty to let the material decide</legend>
          <div className="flex flex-wrap gap-x-4">{Object.entries(BLOOMS).map(([k, v]) => <Check key={k} label={v} on={s.blooms.includes(k as never)} set={(on) => set({ blooms: toggle(s.blooms, k as GenSettings["blooms"][number], on) })} />)}</div>
        </fieldset>
        <div className="flex flex-wrap gap-x-6">
          {!!project.sourceIds.length && <label className="flex items-center gap-2">Focus<select className="input w-auto!" value={s.focus} onChange={(e) => set({ focus: e.target.value as GenSettings["focus"] })}><option value="whole">Cover the whole material</option><option value="important">Important concepts</option></select></label>}
          <Check label="Explanations" on={s.explanations} set={(explanations) => set({ explanations })} />
          <Check label="Keep technical terms" on={s.keepTerms} set={(keepTerms) => set({ keepTerms })} />
        </div>
        <label>Audience (optional)<input className="input" maxLength={100} value={s.audience} placeholder="e.g. Grade 5 students" onChange={(e) => set({ audience: e.target.value })} /></label>
        <p className="text-sm text-muted">Each question keeps its source reference, and repeats are flagged.</p>
      </fieldset>

      {!!project.sourceIds.length && (
        <section className="card grid gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="grow text-xl font-bold">Outline and sections</h3>
            <button className="btn" disabled={busy || !ready} onClick={() => ask("analyse")}>{project.outline.length ? "Analyse again" : "Analyse the material"}</button>
          </div>
          {!project.outline.length && <p className="text-muted">Optional: see the main topics before writing any questions.</p>}
          {!!project.outline.length && (
            <ul className="grid max-h-96 gap-2 overflow-y-auto">
              {project.outline.map((t) => (
                <li key={t.name} className="rounded-2xl border border-line p-3">
                  <details>
                    <summary className="cursor-pointer font-semibold">{t.name} <span className="text-sm text-muted">({t.refs.join(", ")})</span></summary>
                    {!!t.subtopics.length && <p className="text-sm">{t.subtopics.join(" · ")}</p>}
                    <ul className="list-disc pl-5 text-sm">{t.points.map((p, i) => <li key={i}><b>{p.kind}:</b> {p.text}</li>)}</ul>
                  </details>
                </li>
              ))}
            </ul>
          )}
          {all.length > 1 && (
            <details>
              <summary className="cursor-pointer font-semibold">Choose chapters, pages or slides ({all.filter((x) => selected(x.id)).length} of {all.length} selected)</summary>
              {sources.map((src) => (
                <fieldset key={src.id} className="mt-2" disabled={busy}>
                  <legend className="font-semibold break-all">{src.name}</legend>
                  <div className="max-h-64 overflow-y-auto">{src.sections.map((x) => <Check key={x.ref} label={`${x.ref}: ${x.title}`} on={selected(`${src.id}|${x.ref}`)} set={(on) => pick([`${src.id}|${x.ref}`], on)} />)}</div>
                </fieldset>
              ))}
            </details>
          )}
        </section>
      )}

      <div className="flex flex-wrap gap-3">
        <button className="btn btn-main btn-big" disabled={busy || !ready || !s.formats.length} onClick={() => ask("generate")}><Sparkles aria-hidden /> Generate questions</button>
        {onBack && <button className="btn btn-big" disabled={busy} onClick={onBack}>Back to review</button>}
      </div>

      {confirm && (
        <Modal title={confirm.what === "analyse" ? "Analyse the material?" : `Generate ${s.count} questions?`} onClose={() => setConfirm(null)}>
          <p className="mb-2">{spend(confirm.what === "analyse" ? confirm.est.analyse : confirm.est)}</p>
          <p className="mb-4 text-sm text-muted">This sends your material to {confirm.est.provider} ({confirm.est.model}) and is billed to the server's API key. The estimate can be off; the actual use is shown afterwards.{confirm.est.cost === null ? " Set AI_PRICE_INPUT and AI_PRICE_OUTPUT on the server to see a cost." : ""}</p>
          <div className="flex justify-end gap-2"><button className="btn" onClick={() => setConfirm(null)}>Cancel</button><button className="btn btn-main" disabled={sending} onClick={go}>Go ahead</button></div>
        </Modal>
      )}
    </div>
  );
}
