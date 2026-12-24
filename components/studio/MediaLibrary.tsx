"use client";
import { Crop, Search, Trash2, Upload } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { api } from "../../lib/client";
import type { Asset } from "../../lib/media";
import { useToast } from "../Providers";
import { Confirm, Skeletons } from "../ui";
import Cropper from "./Cropper";

export type Kind = "image" | "video";

/** Reads size and length in the browser, to show in the library and pre-fill clip times. */
function measure(file: File): Promise<Record<string, number>> {
  const url = URL.createObjectURL(file);
  const done = <T,>(v: T) => { URL.revokeObjectURL(url); return v; };
  return new Promise((resolve) => {
    if (file.type.startsWith("video/")) {
      const v = document.createElement("video");
      v.onloadedmetadata = () => resolve(done({ width: v.videoWidth, height: v.videoHeight, duration: v.duration }));
      v.onerror = () => resolve(done({}));
      v.src = url;
    } else {
      const i = new Image();
      i.onload = () => resolve(done({ width: i.width, height: i.height }));
      i.onerror = () => resolve(done({}));
      i.src = url;
    }
  });
}

export async function uploadMedia(file: File): Promise<{ url: string; kind: Kind; duration?: number }> {
  const meta = await measure(file);
  const form = new FormData();
  form.set("file", file);
  for (const [k, v] of Object.entries(meta)) form.set(k, String(v));
  return { ...(await api("upload", "POST", form)), duration: meta.duration };
}

/** The host's uploaded files: upload, search, preview, crop, delete, and (when `onPick`) reuse. */
export default function MediaLibrary({ kind, onPick }: { kind?: Kind; onPick?: (a: { url: string; kind: Kind; duration?: number | null }) => void }) {
  const toast = useToast();
  const [assets, setAssets] = useState<Asset[] | null>(null);
  const [search, setSearch] = useState("");
  const [busy, setBusy] = useState(false);
  const [cropping, setCropping] = useState<Asset | null>(null);
  const [deleting, setDeleting] = useState<Asset | null>(null);
  const load = useCallback(() => api<Asset[]>("media").then(setAssets, (e) => toast(e.message, true)), [toast]);
  useEffect(() => { void load(); }, [load]);

  async function add(file: File | undefined, pick: boolean) {
    if (!file) return;
    setBusy(true);
    try {
      const made = await uploadMedia(file);
      await load();
      if (pick && onPick) onPick(made);
      else toast("Uploaded");
    } catch (e) { toast((e as Error).message, true); }
    setBusy(false);
  }
  const shown = (assets ?? []).filter((a) => (!kind || a.kind === kind) && a.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()));
  const accept = [kind !== "video" && "image/png,image/jpeg,image/gif,image/webp", kind !== "image" && "video/mp4,video/webm"].filter(Boolean).join(",");

  return (
    <div className="grid gap-3">
      <div className="flex flex-wrap items-center gap-3">
        <label className="btn btn-main cursor-pointer"><Upload size={16} aria-hidden /> {busy ? "Uploading…" : "Upload"}
          <input type="file" className="sr-only" accept={accept} disabled={busy} onChange={(e) => { void add(e.target.files?.[0], true); e.target.value = ""; }} />
        </label>
        <label className="relative grow"><Search aria-hidden size={18} className="absolute top-3 left-3 text-muted" /><input className="input pl-10!" aria-label="Search media" placeholder="Search by file name" value={search} onChange={(e) => setSearch(e.target.value)} /></label>
      </div>
      <p className="text-sm text-muted">Images up to 5 MB (PNG, JPG, GIF, WebP). Videos up to 50 MB (MP4, WebM).</p>
      {!assets && <Skeletons count={3} className="h-32" />}
      {assets && !shown.length && <p className="card text-center text-muted">{assets.length ? "No files match." : "Nothing uploaded yet."}</p>}
      <ul className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
        {shown.map((a) => (
          <li key={a.id} className="card grid content-start gap-2 p-3">
            {a.kind === "video" ? <video src={a.url} controls preload="metadata" className="h-28 w-full rounded-xl bg-black" aria-label={a.name} />
              // eslint-disable-next-line @next/next/no-img-element
              : <img src={a.url} alt={a.name} className="h-28 w-full rounded-xl object-contain" />}
            <p className="truncate text-sm font-semibold" title={a.name}>{a.name}</p>
            <p className="text-xs text-muted">{a.width ? `${a.width}×${a.height} · ` : ""}{a.duration ? `${Math.round(a.duration)}s · ` : ""}{(a.size / 1024).toFixed(0)} KB · {a.used ? "in use" : "unused"}</p>
            <div className="flex gap-2">
              {onPick && <button className="btn btn-go grow" onClick={() => onPick(a)}>Use<span className="sr-only"> {a.name}</span></button>}
              {a.kind === "image" && <button className="btn btn-icon" aria-label={`Crop ${a.name}`} onClick={() => setCropping(a)}><Crop size={16} /></button>}
              <button className="btn btn-icon" aria-label={`Delete ${a.name}`} disabled={!!a.used} title={a.used ? "In use, so it can't be deleted" : "Delete"} onClick={() => setDeleting(a)}><Trash2 size={16} /></button>
            </div>
          </li>
        ))}
      </ul>
      {cropping && <Cropper url={cropping.url} name={cropping.name} onClose={() => setCropping(null)} onDone={(file) => { setCropping(null); void add(file, true); }} />}
      {deleting && <Confirm title="Delete file?" text={`“${deleting.name}” will be permanently deleted.`} action="Delete" onClose={() => setDeleting(null)}
        onYes={() => api(`media/${deleting.id}`, "DELETE").then(() => { toast("File deleted"); return load(); }, (e) => toast(e.message, true))} />}
    </div>
  );
}
