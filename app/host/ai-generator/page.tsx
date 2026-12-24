"use client";
import { Sparkles } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import Options from "../../../components/ai/Options";
import Review from "../../../components/ai/Review";
import Sources from "../../../components/ai/Sources";
import HostShell from "../../../components/HostShell";
import { useToast } from "../../../components/Providers";
import { Skeletons } from "../../../components/ui";
import { api } from "../../../lib/client";
import type { ProjectView } from "../../../lib/gen/types";

export type AiStatus = { ready: boolean; provider: string; model: string; problem: string; usedToday: number; dailyLimit: number };
const STEPS = ["Material", "Options", "Generate", "Review", "Save"];

function Generator() {
  const toast = useToast();
  const [status, setStatus] = useState<AiStatus | null>(null);
  // the open project lives in the address, so a refresh or a bookmark returns to it
  const [id, setId] = useState<string | null | undefined>(undefined);
  const [project, setProject] = useState<ProjectView | null>(null);
  const [adding, setAdding] = useState(false);

  const open = useCallback((next: string | null) => {
    history.pushState(null, "", next ? `?p=${next}` : location.pathname);
    setProject(null); setAdding(false); setId(next);
  }, []);
  useEffect(() => {
    const read = () => { setProject(null); setId(new URLSearchParams(location.search).get("p")); };
    read();
    addEventListener("popstate", read);
    api<AiStatus>("ai-gen/status").then(setStatus, (e) => toast(e.message, true));
    return () => removeEventListener("popstate", read);
  }, [toast]);

  const load = useCallback(async () => {
    if (!id) return;
    try { setProject(await api<ProjectView>(`ai-gen/projects/${id}`)); }
    catch (e) { toast((e as Error).message, true); open(null); }
  }, [id, open, toast]);
  useEffect(() => { void load(); }, [load]);

  const busy = project?.job?.status === "queued" || project?.job?.status === "running";
  useEffect(() => {
    if (!busy) return;
    const t = setInterval(load, 1200);
    return () => clearInterval(t);
  }, [busy, load]);

  const reviewing = !!project?.items.length && !adding;
  const step = !id ? 0 : reviewing ? (project!.quizId ? 4 : 3) : busy ? 2 : 1;

  return (
    <div className="grid gap-6">
      <header data-theme="dark" className="stage rounded-3xl bg-bg p-6 text-ink">
        <h1 className="flex items-center gap-2 text-3xl font-extrabold"><Sparkles aria-hidden /> AI quiz generator</h1>
        <p className="text-muted">Turn your material into questions, check them, then play.</p>
        <ol aria-label="Steps" className="mt-4 flex flex-wrap gap-2">
          {STEPS.map((s, i) => <li key={s} aria-current={i === step ? "step" : undefined} className={`chip ${i === step ? "border-marigold bg-marigold text-ink-night" : i < step ? "" : "text-muted"}`}>{i + 1}. {s}</li>)}
        </ol>
        {status?.ready && <p className="mt-3 text-sm text-muted">Model: {status.provider} {status.model}. Used in the last 24 hours: {status.usedToday.toLocaleString()} of {status.dailyLimit.toLocaleString()} tokens.</p>}
      </header>

      {status && !status.ready && <p role="status" className="rounded-2xl bg-warn p-4 font-semibold text-black">Not set up yet. {status.problem} You can add material and prepare a quiz, but nothing can be generated until then.</p>}

      {id === undefined ? <Skeletons /> : !id ? <Sources onOpen={open} /> : !project ? <Skeletons /> : (
        <>
          <div className="flex flex-wrap items-center gap-2">
            <button className="btn" onClick={() => open(null)}>← Start another</button>
            <h2 className="text-2xl font-extrabold break-words">{project.title}</h2>
          </div>
          {reviewing ? <Review project={project} busy={busy} reload={load} onMore={() => setAdding(true)} />
            : <Options project={project} busy={busy} ready={!!status?.ready} reload={async () => { setAdding(false); await load(); }} onBack={project.items.length ? () => setAdding(false) : undefined} />}
        </>
      )}
    </div>
  );
}

export default function Page() {
  return <HostShell><Generator /></HostShell>;
}
