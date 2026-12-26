"use client";
import { Reorder, useDragControls } from "framer-motion";
import { ArrowDown, ArrowUp, Crop, GripVertical, ImagePlus, Plus, Video as VideoIcon, X } from "lucide-react";
import { useRef, useState } from "react";
import { changeType } from "../../lib/question";
import { PARTIAL_RULES, QUESTION_TYPES, SINGLE, TYPE_LABEL, type Option, type Question, type Settings } from "../../lib/types";
import type { Issue } from "../../lib/validate";
import { Media, PinPicture } from "../Question";
import { Modal } from "../ui";
import Cropper from "./Cropper";
import MediaLibrary, { uploadMedia, type Kind } from "./MediaLibrary";
import RichArea from "./RichArea";

type Change = (next: Question) => void;

const Errors = ({ list, field }: { list: Issue[]; field: string }) => (
  <>{list.filter((i) => i.field === field).map((i) => <p key={i.message} className="text-sm font-semibold text-bad">{i.message}</p>)}</>
);

/** Upload-or-reuse, preview, crop and remove for one image or video. */
function MediaSlot({ label, kind, url, onChange }: { label: string; kind: Kind; url: string; onChange: (url: string, duration?: number | null) => void }) {
  const [open, setOpen] = useState(false);
  const [crop, setCrop] = useState(false);
  const uploaded = url.startsWith("/uploads/");
  return (
    <>
      <button type="button" className="btn" onClick={() => setOpen(true)}>{kind === "video" ? <VideoIcon size={16} aria-hidden /> : <ImagePlus size={16} aria-hidden />} {label}</button>
      {url && kind === "image" && uploaded && <button type="button" className="btn btn-icon" aria-label={`Crop: ${label}`} onClick={() => setCrop(true)}><Crop size={16} /></button>}
      {url && <button type="button" className="btn btn-icon" aria-label={`Remove: ${label}`} onClick={() => onChange("")}><X size={16} /></button>}
      {open && <Modal title={label} onClose={() => setOpen(false)}><MediaLibrary kind={kind} onPick={(a) => { onChange(a.url, a.duration); setOpen(false); }} /></Modal>}
      {crop && <Cropper url={url} name="image" onClose={() => setCrop(false)} onDone={(file) => { setCrop(false); void uploadMedia(file).then((a) => onChange(a.url)); }} />}
    </>
  );
}
export { MediaSlot };

function OptionRow({ q, o, i, errors, set, setPrompt, remove, move, id }: { q: Question; o: Option; i: number; errors: Issue[]; set: (p: Partial<Option>) => void; setPrompt: (v: string) => void; remove: () => void; move: (to: number) => void; id: string }) {
  const drag = useDragControls();
  const picture = (
    <div className="flex items-center gap-2">
      {/* eslint-disable-next-line @next/next/no-img-element */}
      {o.imageUrl && <img src={o.imageUrl} alt={`Picture for answer ${i + 1}`} className="size-16 rounded-xl object-cover" />}
      <MediaSlot label={`Answer ${i + 1} picture`} kind="image" url={o.imageUrl ?? ""} onChange={(imageUrl) => set({ imageUrl })} />
    </div>
  );
  const body = (
    <>
      <div className="flex items-center gap-2">
        {q.type === "order" && (
          <>
            <span className="cursor-grab touch-none p-1 text-muted" onPointerDown={(e) => drag.start(e)} aria-hidden><GripVertical size={18} /></span>
            <b className="w-5">{i + 1}</b>
          </>
        )}
        {(SINGLE.includes(q.type) || q.type === "multiselect") && (
          <input className="size-7 shrink-0 accent-rani" type={q.type === "multiselect" ? "checkbox" : "radio"} checked={o.correct} aria-label={`Answer ${i + 1} is correct`} onChange={(e) => set({ correct: e.target.checked })} />
        )}
        {q.type === "order" && q.prompts && <input className="input" dir="auto" aria-label={`Prompt ${i + 1}`} placeholder={`Prompt ${i + 1}`} maxLength={200} value={q.prompts[i] ?? ""} onChange={(e) => setPrompt(e.target.value)} />}
        <input className="input" dir="auto" aria-label={`Answer ${i + 1} text`} placeholder={q.type === "image" ? `Caption ${i + 1} (optional)` : `Answer ${i + 1}`} maxLength={300} value={o.text} onChange={(e) => set({ text: e.target.value })} />
        {q.type === "order" && (
          <>
            <button type="button" className="btn btn-icon shrink-0" aria-label={`Move answer ${i + 1} up`} disabled={i === 0} onClick={() => move(i - 1)}><ArrowUp size={16} /></button>
            <button type="button" className="btn btn-icon shrink-0" aria-label={`Move answer ${i + 1} down`} disabled={i === q.options.length - 1} onClick={() => move(i + 1)}><ArrowDown size={16} /></button>
          </>
        )}
        {q.type !== "truefalse" && <button type="button" className="btn btn-icon shrink-0" aria-label={`Remove answer ${i + 1}`} disabled={q.options.length <= (q.type === "type" ? 1 : 2)} onClick={remove}><X size={18} /></button>}
      </div>
      {!["type", "truefalse"].includes(q.type) && picture}
      <Errors list={errors} field={`answer:${i}`} />
    </>
  );
  return q.type === "order"
    ? <Reorder.Item value={id} dragListener={false} dragControls={drag} className="grid gap-1 rounded-2xl bg-card">{body}</Reorder.Item>
    : <li className="grid gap-1">{body}</li>;
}

/** Slider and pin questions have one right answer, kept in the first option. */
function TargetFields({ q, set }: { q: Question; set: (p: Partial<Question>) => void }) {
  const value = q.options[0]?.text ?? "";
  const answer = (text: string) => set({ options: [{ text, correct: true }] });
  if (q.type === "slider") {
    const num = (key: "min" | "max" | "margin", label: string) => (
      <label className="font-semibold">{label}<input type="number" step="any" className="input mt-1" value={q[key] ?? ""} onChange={(e) => set({ [key]: e.target.value === "" ? undefined : Number(e.target.value) })} /></label>
    );
    return (
      <div className="grid grid-cols-2 gap-3">
        {num("min", "Lowest")}{num("max", "Highest")}
        <label className="font-semibold">Correct number<input type="number" step="any" className="input mt-1" value={value} onChange={(e) => answer(e.target.value)} /></label>
        {num("margin", "Accept answers within ±")}
      </div>
    );
  }
  const [x, y, r] = value.split(",").map(Number);
  if (!q.imageUrl) return <p className="text-muted">Add a question image above, then click it to set the target.</p>;
  return (
    <div className="grid gap-2">
      <PinPicture src={q.imageUrl} aspect={q.aspect} pin={`${x},${y}`} target={value} onPick={(p) => answer(`${p},${r}`)} onSize={(aspect) => aspect !== q.aspect && set({ aspect })} />
      <label className="font-semibold">Target size<input type="range" className="w-full accent-rani" min={2} max={40} value={r} onChange={(e) => answer(`${x},${y},${e.target.value}`)} /></label>
    </div>
  );
}

/** The fields that define a question. Used by the studio and the question bank. */
export default function QuestionForm({ q, onChange, settings, errors }: { q: Question; onChange: Change; settings: Settings; errors: Issue[] }) {
  const set = (patch: Partial<Question>) => onChange({ ...q, ...patch });
  // stable keys so rows keep focus while being reordered
  const ids = useRef<string[]>([]);
  while (ids.current.length < q.options.length) ids.current.push(Math.random().toString(36).slice(2));
  ids.current.length = q.options.length;

  const setOption = (i: number, patch: Partial<Option>) =>
    set({ options: q.options.map((o, n) => (n === i ? { ...o, ...patch } : SINGLE.includes(q.type) && patch.correct ? { ...o, correct: false } : o)) });
  const move = (from: number, to: number) => {
    const options = [...q.options];
    options.splice(to, 0, ...options.splice(from, 1));
    ids.current.splice(to, 0, ...ids.current.splice(from, 1));
    set({ options });
  };
  // a prompt stays with its position, so only removing an answer removes one
  const reorder = (next: string[]) => {
    const options = next.map((id) => q.options[ids.current.indexOf(id)]);
    ids.current = next;
    set({ options });
  };
  const heading = { type: "Accepted answers", order: "Items in the correct order (players see them shuffled)", poll: "Poll choices", multiselect: "Tick every correct answer", image: "Add pictures and tick the correct one" }[q.type as string] ?? "Tick the correct answer";
  const rows = q.options.map((o, i) => (
    <OptionRow key={ids.current[i]} id={ids.current[i]} q={q} o={o} i={i} errors={errors} set={(p) => setOption(i, p)} setPrompt={(v) => set({ prompts: q.options.map((_, n) => (n === i ? v : q.prompts?.[n] ?? "")) })} move={(to) => move(i, to)}
      remove={() => { ids.current.splice(i, 1); set({ options: q.options.filter((_, n) => n !== i), prompts: q.prompts?.filter((_, n) => n !== i) }); }} />
  ));
  const clip = (key: "videoStart" | "videoEnd", label: string) => (
    <label>{label} <input type="number" min={0} className="input w-24!" value={q[key] ?? ""} onChange={(e) => set({ [key]: e.target.value === "" ? undefined : Math.max(0, Math.round(Number(e.target.value))) })} /></label>
  );

  return (
    <div className="grid content-start gap-4">
      <label className="flex flex-wrap items-center gap-2 font-semibold">Question type
        <select className="input w-auto!" aria-label="Question type" value={q.type} onChange={(e) => onChange(changeType(q, e.target.value as Question["type"]))}>
          {QUESTION_TYPES.map((v) => <option key={v} value={v}>{TYPE_LABEL[v]}</option>)}
        </select>
      </label>
      <div>
        <RichArea label="Question" value={q.text} onChange={(text) => set({ text })} maxLength={1000} className="text-xl font-bold" />
        <Errors list={errors} field="text" />
      </div>

      <div className="grid gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <MediaSlot label="Question image" kind="image" url={q.imageUrl} onChange={(imageUrl) => set({ imageUrl })} />
          <MediaSlot label="Upload video" kind="video" url={q.videoUrl.startsWith("/uploads/") ? q.videoUrl : ""} onChange={(videoUrl, duration) => set({ videoUrl, videoStart: undefined, videoEnd: duration ? Math.ceil(duration) : undefined })} />
        </div>
        <input className="input" aria-label="Video link" placeholder="…or paste a YouTube, Vimeo or https video link" value={q.videoUrl} onChange={(e) => set({ videoUrl: e.target.value.trim() })} />
        <Errors list={errors} field="media" />
        <Media image={q.type === "pin" ? "" : q.imageUrl} video={q.videoUrl} start={q.videoStart} end={q.videoEnd} className="max-h-48" />
        {q.videoUrl && (
          <fieldset className="flex flex-wrap items-center gap-3 rounded-2xl border border-line p-3">
            <legend className="px-1 font-semibold">Playback</legend>
            {clip("videoStart", "Start (s)")}{clip("videoEnd", "End (s)")}
            <label className="flex items-center gap-2"><input type="checkbox" className="size-5 accent-rani" checked={q.autoplay !== false} onChange={(e) => set({ autoplay: e.target.checked })} /> Play automatically</label>
            <label className="flex items-center gap-2"><input type="checkbox" className="size-5 accent-rani" checked={!!q.answerAfterVideo} onChange={(e) => set({ answerAfterVideo: e.target.checked })} /> Answer only after the clip</label>
          </fieldset>
        )}
      </div>

      {q.type === "slider" || q.type === "pin" ? (
        <fieldset className="grid gap-2">
          <legend className="mb-1 font-semibold">{q.type === "slider" ? "The slider" : "Where is the right spot?"}</legend>
          <TargetFields q={q} set={set} />
          <Errors list={errors} field="answers" />
        </fieldset>
      ) : (
      <fieldset className="grid gap-2">
        <legend className="mb-1 font-semibold">{heading}</legend>
        {q.type === "order" && <label className="flex min-h-9 items-center gap-2"><input type="checkbox" className="size-5 accent-rani" checked={!!q.prompts} onChange={(e) => set({ prompts: e.target.checked ? q.options.map(() => "") : undefined })} /> Matching pairs: each answer belongs to a prompt</label>}
        {q.type === "order" ? <Reorder.Group axis="y" values={ids.current} onReorder={reorder} className="grid gap-2">{rows}</Reorder.Group> : <ul className="grid gap-2">{rows}</ul>}
        <Errors list={errors} field="answers" />
        {q.type !== "truefalse" && q.options.length < 8 && <button type="button" className="btn w-fit" onClick={() => set({ options: [...q.options, { text: "", correct: q.type === "type" }], prompts: q.prompts && [...q.prompts, ""] })}><Plus size={16} /> Add answer</button>}
      </fieldset>
      )}

      {q.type === "multiselect" && (
        <label className="font-semibold">Partial credit
          <select className="input mt-1" aria-label="Partial credit" value={q.partial ?? "none"} onChange={(e) => set({ partial: e.target.value as Question["partial"] })}>
            {Object.entries(PARTIAL_RULES).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </label>
      )}
      {q.type === "type" && (
        <fieldset className="grid gap-2">
          <legend className="font-semibold">Marking</legend>
          <label className="flex items-center gap-2"><input type="checkbox" className="size-5 accent-rani" checked={!!q.caseSensitive} onChange={(e) => set({ caseSensitive: e.target.checked })} /> Capital letters must match</label>
          <label className="flex items-center gap-2"><input type="checkbox" className="size-5 accent-rani" checked={q.trimSpaces !== false} onChange={(e) => set({ trimSpaces: e.target.checked })} /> Ignore extra spaces</label>
          <label className="flex items-center gap-2"><input type="checkbox" className="size-5 accent-rani" checked={!!q.manualReview} onChange={(e) => set({ manualReview: e.target.checked })} /> Let the host accept other answers during the game</label>
        </fieldset>
      )}
      {q.type === "poll" && <label className="flex items-center gap-2"><input type="checkbox" className="size-5 accent-rani" checked={q.anonymous !== false} onChange={(e) => set({ anonymous: e.target.checked })} /> Anonymous voting (names are hidden from the host and report)</label>}

      <RichArea label="Explanation shown after answering (optional)" value={q.explanation} onChange={(explanation) => set({ explanation })} maxLength={2000} />
      {!settings.explanations && <p className="text-sm text-muted">Explanations are switched off in quiz settings.</p>}
    </div>
  );
}

/** Time, points, difficulty and answer order. Empty time or points means "use the quiz default". */
export function QuestionConfig({ q, onChange, settings, errors }: { q: Question; onChange: Change; settings: Settings; errors: Issue[] }) {
  const set = (patch: Partial<Question>) => onChange({ ...q, ...patch });
  const num = (v: string) => (v === "" ? null : Math.round(Number(v)) || 0);
  return (
    <div className="grid gap-3">
      <label className="font-semibold">Time limit (seconds)
        <input type="number" className="input mt-1" min={5} max={120} placeholder={`Quiz default: ${settings.defaultTime}`} value={q.timeLimit ?? ""} onChange={(e) => set({ timeLimit: num(e.target.value) })}
          onBlur={() => q.timeLimit !== null && set({ timeLimit: Math.min(120, Math.max(5, q.timeLimit)) })} />
      </label>
      <Errors list={errors} field="time" />
      {q.type !== "poll" && (
        <label className="font-semibold">Points
          <input type="number" className="input mt-1" min={0} max={2000} step={100} placeholder={`Quiz default: ${settings.defaultPoints}`} value={q.points ?? ""} onChange={(e) => { const v = num(e.target.value); set({ points: v === null ? null : Math.min(2000, Math.max(0, v)) }); }} />
        </label>
      )}
      <label className="font-semibold">Difficulty
        <select className="input mt-1" aria-label="Difficulty" value={q.difficulty} onChange={(e) => set({ difficulty: e.target.value as Question["difficulty"] })}><option value="easy">Easy</option><option value="medium">Medium</option><option value="hard">Hard</option></select>
      </label>
      {!["type", "truefalse", "order", "slider", "pin"].includes(q.type) && (
        <label className="font-semibold">Answer order
          <select className="input mt-1" aria-label="Answer order" value={q.shuffle == null ? "" : q.shuffle ? "yes" : "no"} onChange={(e) => set({ shuffle: e.target.value === "" ? null : e.target.value === "yes" })}>
            <option value="">Quiz default ({settings.randomizeAnswers ? "shuffled" : "as written"})</option><option value="yes">Shuffle</option><option value="no">As written</option>
          </select>
        </label>
      )}
    </div>
  );
}
