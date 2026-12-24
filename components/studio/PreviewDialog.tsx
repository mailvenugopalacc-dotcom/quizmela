"use client";
import { Monitor, Smartphone, X } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import type { Quiz } from "../../lib/types";

const DEVICES = { phone: { w: 390, h: 760, label: "Player's phone", Icon: Smartphone }, screen: { w: 1280, h: 720, label: "Big screen", Icon: Monitor } };

/** The real game screens in a frame of the chosen device's size, scaled to fit. */
export default function PreviewDialog({ quiz, start, onClose }: { quiz: Quiz; start: number; onClose: () => void }) {
  const [index, setIndex] = useState(start);
  const [view, setView] = useState<keyof typeof DEVICES>("phone");
  const [scale, setScale] = useState(1);
  const frame = useRef<HTMLIFrameElement>(null);
  const box = useRef<HTMLDivElement>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const { w, h } = DEVICES[view];
  const send = () => frame.current?.contentWindow?.postMessage({ quiz, index, view }, location.origin);

  useEffect(() => { dialog.current?.showModal(); }, []);
  useEffect(() => {
    const onMessage = (e: MessageEvent) => e.data === "preview-ready" && send();
    const fit = () => box.current && setScale(Math.min(1, box.current.clientWidth / w, box.current.clientHeight / h));
    addEventListener("message", onMessage);
    addEventListener("resize", fit);
    fit();
    send();
    return () => { removeEventListener("message", onMessage); removeEventListener("resize", fit); };
  }, [index, view]);

  return (
    <dialog ref={dialog} onClose={(e) => e.target === e.currentTarget && onClose()} aria-label="Preview" className="m-0 h-dvh max-h-none w-screen max-w-none bg-ink-night p-0 text-white">
      <div data-theme="dark" className="flex h-full flex-col gap-2 p-3 text-ink">
        <div className="flex flex-wrap items-center gap-2">
          <b className="mr-auto">Preview · question {index + 1} of {quiz.questions.length}</b>
          {(Object.keys(DEVICES) as (keyof typeof DEVICES)[]).map((k) => { const { label, Icon } = DEVICES[k]; return <button key={k} className={`btn ${view === k ? "btn-main" : ""}`} aria-pressed={view === k} onClick={() => setView(k)}><Icon size={16} aria-hidden /> {label}</button>; })}
          <button className="btn" disabled={index === 0} onClick={() => setIndex(index - 1)}>Previous</button>
          <button className="btn" disabled={index === quiz.questions.length - 1} onClick={() => setIndex(index + 1)}>Next</button>
          <button className="btn btn-icon" aria-label="Close preview" onClick={onClose}><X size={18} /></button>
        </div>
        <div ref={box} className="relative min-h-0 grow overflow-hidden">
          <iframe ref={frame} title="Preview screen" src="/preview" width={w} height={h} allow="autoplay; encrypted-media"
            className="absolute top-0 left-1/2 rounded-2xl border-4 border-line" style={{ transform: `scale(${scale})`, transformOrigin: "top center", marginLeft: -w / 2 }} />
        </div>
      </div>
    </dialog>
  );
}
