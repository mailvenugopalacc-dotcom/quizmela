"use client";
import { useEffect, useRef, useState } from "react";
import { Modal } from "../ui";

const ASPECTS = { Original: 0, "16:9": 16 / 9, "4:3": 4 / 3, "1:1": 1 };
const WIDTH = 480;

/** Crop and reposition: pick a shape, zoom, then drag (or use the arrow keys). Saves a new copy. */
export default function Cropper({ url, name, onDone, onClose }: { url: string; name: string; onDone: (file: File) => void; onClose: () => void }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const [img, setImg] = useState<HTMLImageElement | null>(null);
  const [aspect, setAspect] = useState<keyof typeof ASPECTS>("16:9");
  const [zoom, setZoom] = useState(1);
  const [pos, setPos] = useState({ x: 0.5, y: 0.5 }); // centre of the crop, as a share of the picture
  const drag = useRef<{ x: number; y: number } | null>(null);

  useEffect(() => {
    const i = new Image();
    i.onload = () => setImg(i);
    i.src = url;
  }, [url]);

  const ratio = ASPECTS[aspect] || (img ? img.width / img.height : 16 / 9);
  const height = Math.round(WIDTH / ratio);
  /** The part of the source picture inside the frame. */
  const crop = () => {
    const w = Math.min(img!.width, img!.height * ratio) / zoom;
    const h = w / ratio;
    const x = Math.min(Math.max(pos.x * img!.width - w / 2, 0), img!.width - w);
    const y = Math.min(Math.max(pos.y * img!.height - h / 2, 0), img!.height - h);
    return { x, y, w, h };
  };
  useEffect(() => {
    if (!img || !canvas.current) return;
    const c = crop();
    const g = canvas.current.getContext("2d")!;
    g.clearRect(0, 0, WIDTH, height);
    g.drawImage(img, c.x, c.y, c.w, c.h, 0, 0, WIDTH, height);
  });
  const move = (dx: number, dy: number) => {
    const c = crop();
    const mid = { x: (c.x + c.w / 2) / img!.width, y: (c.y + c.h / 2) / img!.height };
    setPos({ x: mid.x - (dx * c.w) / img!.width, y: mid.y - (dy * c.h) / img!.height });
  };
  function done() {
    const c = crop();
    const out = document.createElement("canvas");
    out.width = Math.round(Math.min(1600, c.w));
    out.height = Math.round(out.width / ratio);
    out.getContext("2d")!.drawImage(img!, c.x, c.y, c.w, c.h, 0, 0, out.width, out.height);
    const png = /\.(png|webp|gif)$/i.test(url);
    out.toBlob((blob) => blob && onDone(new File([blob], `${name.replace(/\.\w+$/, "")} (${aspect}).${png ? "png" : "jpg"}`)), png ? "image/png" : "image/jpeg", 0.9);
  }
  return (
    <Modal title="Crop image" onClose={onClose}>
      <div className="grid gap-3">
        <canvas ref={canvas} width={WIDTH} height={height} tabIndex={0} role="img" aria-label="Crop area. Drag, or use the arrow keys, to reposition."
          className="mx-auto max-h-[45vh] max-w-full cursor-move touch-none rounded-2xl border-2 border-line"
          onPointerDown={(e) => { e.currentTarget.setPointerCapture(e.pointerId); drag.current = { x: e.clientX, y: e.clientY }; }}
          onPointerMove={(e) => {
            if (!drag.current) return;
            const box = e.currentTarget.getBoundingClientRect();
            move((e.clientX - drag.current.x) / box.width, (e.clientY - drag.current.y) / box.height);
            drag.current = { x: e.clientX, y: e.clientY };
          }}
          onPointerUp={() => (drag.current = null)}
          onKeyDown={(e) => {
            const step = { ArrowLeft: [0.05, 0], ArrowRight: [-0.05, 0], ArrowUp: [0, 0.05], ArrowDown: [0, -0.05] }[e.key];
            if (step) { e.preventDefault(); move(step[0], step[1]); }
          }} />
        <div role="group" aria-label="Aspect ratio" className="flex flex-wrap justify-center gap-2">
          {(Object.keys(ASPECTS) as (keyof typeof ASPECTS)[]).map((a) => <button key={a} className={`btn ${a === aspect ? "btn-main" : ""}`} aria-pressed={a === aspect} onClick={() => setAspect(a)}>{a}</button>)}
        </div>
        <label className="flex items-center gap-3">Zoom <input type="range" className="grow accent-rani" min={1} max={4} step={0.05} value={zoom} onChange={(e) => setZoom(Number(e.target.value))} /></label>
        {/\.gif$/i.test(url) && <p className="text-sm text-muted">Cropping an animated GIF keeps only one frame.</p>}
        <button className="btn btn-main btn-big" disabled={!img} onClick={done}>Save cropped copy</button>
      </div>
    </Modal>
  );
}
