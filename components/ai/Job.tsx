"use client";
import { api } from "../../lib/client";
import type { ProjectView } from "../../lib/gen/types";
import { useToast } from "../Providers";

/** Progress of the running job, or what went wrong with the last one. */
export default function JobStatus({ project, busy, reload }: { project: ProjectView; busy: boolean; reload: () => Promise<void> }) {
  const toast = useToast();
  const job = project.job;
  const post = (what: string) => api(`ai-gen/projects/${project.id}/${what}`, "POST", {}).then(reload, (e) => toast(e.message, true));
  if (busy && job)
    return (
      <div className="card grid gap-2" role="status">
        <p className="font-semibold">{job.message}…</p>
        <progress className="h-3 w-full accent-rani" max={100} value={job.progress} aria-label="Progress" />
        <p className="text-sm text-muted">You can leave this page; the work carries on.</p>
        <button className="btn justify-self-start" onClick={() => post("cancel")}>Cancel</button>
      </div>
    );
  if (job?.status !== "failed") return null;
  return (
    <div className="card flex flex-wrap items-center gap-3 border-bad" role="alert">
      <p className="grow font-semibold text-bad">{job.error}</p>
      <button className="btn btn-main" onClick={() => post("retry")}>Retry from where it stopped</button>
    </div>
  );
}
