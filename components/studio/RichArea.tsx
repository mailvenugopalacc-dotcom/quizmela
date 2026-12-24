"use client";
import { Bold, Italic, List, Omega, Sigma } from "lucide-react";
import { useRef } from "react";

const SYMBOLS = "½ ¼ ¾ × ÷ ± √ π ² ³ ° ≤ ≥ ≠ ≈ ∞ → ← ✓ ₹ € £ α β θ Δ । ॥".split(" ");

/** A text box with formatting buttons. The text stays plain Unicode with Markdown-style marks. */
export default function RichArea({ value, onChange, label, maxLength, rows = 2, className = "" }: { value: string; onChange: (v: string) => void; label: string; maxLength: number; rows?: number; className?: string }) {
  const ref = useRef<HTMLTextAreaElement>(null);
  function put(before: string, after = "") {
    const el = ref.current!;
    const { selectionStart: a, selectionEnd: b } = el;
    onChange((value.slice(0, a) + before + value.slice(a, b) + after + value.slice(b)).slice(0, maxLength));
    requestAnimationFrame(() => { el.focus(); el.setSelectionRange(a + before.length, b + before.length); });
  }
  const tool = "grid size-9 cursor-pointer place-content-center rounded-lg border border-line hover:border-rani";
  return (
    <div className="grid gap-1">
      <div role="toolbar" aria-label={`${label} formatting`} className="flex flex-wrap items-center gap-1">
        <button type="button" className={tool} aria-label="Bold" onClick={() => put("**", "**")}><Bold size={16} /></button>
        <button type="button" className={tool} aria-label="Italic" onClick={() => put("*", "*")}><Italic size={16} /></button>
        <button type="button" className={tool} aria-label="List" onClick={() => put(value && !value.endsWith("\n") ? "\n- " : "- ")}><List size={16} /></button>
        <button type="button" className={tool} aria-label="Maths (LaTeX between dollar signs)" onClick={() => put("$", "$")}><Sigma size={16} /></button>
        <details className="relative">
          <summary className={`${tool} list-none`} aria-label="Special characters"><Omega size={16} /></summary>
          <div className="card absolute z-20 mt-1 grid w-64 grid-cols-7 gap-1 p-2">
            {SYMBOLS.map((s) => <button key={s} type="button" className="size-8 cursor-pointer rounded-lg hover:bg-line" onClick={(e) => { put(s); e.currentTarget.closest("details")!.open = false; }}>{s}</button>)}
          </div>
        </details>
      </div>
      <textarea ref={ref} className={`input ${className}`} rows={rows} maxLength={maxLength} aria-label={label} placeholder={label} value={value} onChange={(e) => onChange(e.target.value)} dir="auto" />
    </div>
  );
}
