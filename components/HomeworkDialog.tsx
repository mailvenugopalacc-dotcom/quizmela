"use client";
import { Copy, Trash2 } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api } from "../lib/client";
import { useToast } from "./Providers";
import { Modal } from "./ui";

type Link = { id: string; code: string; closesAt: string | null; createdAt: string; total: number; attempts: { id: string; nickname: string; score: number; correct: number; answered: number; finished: boolean }[] };

/** Solo-play links for one quiz, and how everyone did. */
export default function HomeworkDialog({ quiz, onClose }: { quiz: { id: string; title: string }; onClose: () => void }) {
  const toast = useToast();
  const [links, setLinks] = useState<Link[] | null>(null);
  const [due, setDue] = useState("");
  const [removing, setRemoving] = useState("");
  const load = useCallback(() => api<Link[]>(`homework?quiz=${quiz.id}`).then(setLinks, (e) => toast(e.message, true)), [quiz.id, toast]);
  useEffect(() => { void load(); }, [load]);
  const run = async (fn: () => Promise<unknown>) => {
    try { await fn(); await load(); } catch (e) { toast((e as Error).message, true); }
  };
  // the due date means the end of that day where the host is
  const create = () => run(() => api("homework", "POST", { quizId: quiz.id, closesAt: due ? new Date(`${due}T23:59:59`).toISOString() : null }));
  const url = (code: string) => `${location.origin}/play/${code}`;

  return (
    <Modal title={`Homework: ${quiz.title}`} onClose={onClose}>
      <div className="grid gap-4">
        <p className="text-muted">Players open the link and answer at their own pace, with no account. Editing the quiz later doesn’t change a link you already made.</p>
        <div className="flex flex-wrap items-end gap-3">
          <label className="font-semibold">Due date (optional)<input type="date" className="input mt-1" value={due} onChange={(e) => setDue(e.target.value)} /></label>
          <button className="btn btn-main" onClick={create}>Create link</button>
        </div>
        {links?.map((l) => (
          <section key={l.id} className="grid gap-2 rounded-2xl border border-line p-3">
            <div className="flex flex-wrap items-center gap-2">
              <input className="input min-w-0 grow" readOnly aria-label="Homework link" value={url(l.code)} onFocus={(e) => e.target.select()} />
              <button className="btn btn-icon" aria-label="Copy link" onClick={async () => { try { await navigator.clipboard.writeText(url(l.code)); toast("Link copied"); } catch { toast("Select the link and copy it", true); } }}><Copy size={16} /></button>
              {removing === l.id
                ? <button className="btn btn-main" onClick={() => run(() => api(`homework/${l.id}`, "DELETE"))}>Delete link and results</button>
                : <button className="btn btn-icon" aria-label="Delete link" onClick={() => setRemoving(l.id)}><Trash2 size={16} /></button>}
            </div>
            <p className="text-sm text-muted">{l.closesAt ? `Closes ${new Date(l.closesAt).toLocaleString()}` : "No due date"} · {l.total} questions</p>
            {!l.attempts.length ? <p className="text-sm text-muted">Nobody has played yet.</p> : (
              <table className="w-full text-left text-sm">
                <thead><tr><th>Name</th><th>Score</th><th>Right</th><th>Progress</th></tr></thead>
                <tbody>{l.attempts.map((a) => <tr key={a.id}><td className="break-all">{a.nickname}</td><td>{a.score}</td><td>{a.correct}</td><td>{a.finished ? "Done" : `${a.answered} of ${l.total}`}</td></tr>)}</tbody>
              </table>
            )}
          </section>
        ))}
      </div>
    </Modal>
  );
}
