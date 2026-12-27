"use client";
import { useState } from "react";

/** A sum a small child cannot do yet. Not security: it only stops a stray tap. */
export default function Gate({ children }: { children: React.ReactNode }) {
  const [sum] = useState(() => [6 + Math.floor(Math.random() * 4), 6 + Math.floor(Math.random() * 4)]);
  const [open, setOpen] = useState(false);
  const [answer, setAnswer] = useState("");
  if (open) return <>{children}</>;
  return (
    <form className="card grid gap-3 text-left" onSubmit={(e) => { e.preventDefault(); if (Number(answer) === sum[0] * sum[1]) setOpen(true); else setAnswer(""); }}>
      <h2 className="text-2xl font-extrabold">For grown-ups</h2>
      <label className="grid gap-2">What is {sum[0]} × {sum[1]}?<input className="input" inputMode="numeric" value={answer} onChange={(e) => setAnswer(e.target.value)} /></label>
      <button className="btn btn-main">Open</button>
    </form>
  );
}
