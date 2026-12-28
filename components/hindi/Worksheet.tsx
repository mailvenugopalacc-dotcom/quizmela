"use client";
import { useState } from "react";
import { WORLDS } from "../../lib/hindi/content";
import { grammarSheet, worksheet } from "../../lib/hindi/worksheet";
import { LANG } from "../../lib/lang";

const NameLine = () => <p className="flex justify-between gap-6 text-base"><span className="flex-1 border-b border-black">Name</span><span className="w-32 border-b border-black">Date</span></p>;

function GrammarPages({ sheet }: { sheet: ReturnType<typeof grammarSheet> }) {
  return (
    <article className="sheet grid gap-6 rounded-2xl bg-white p-4 text-black">
      <section className="grid gap-4" aria-label="Opposites">
        <NameLine />
        <h2 className="text-xl font-extrabold">विलोम: draw a line to the opposite</h2>
        {sheet.match.map(({ word, other }) => <div key={word} lang={LANG} className="row flex justify-between text-3xl"><span>{word} ●</span><span>● {other}</span></div>)}
      </section>
      <section className="page grid gap-4" aria-label="Change the word">
        <NameLine />
        <h2 className="text-xl font-extrabold">Write the she word, or the word for many</h2>
        {sheet.change.map(({ from, many }) => <div key={`${from}${many}`} className="row grid grid-cols-[1fr_1fr_1.5fr] items-end gap-3"><span lang={LANG} className="text-3xl">{from}</span><span className="text-sm">{many ? "many (बहुवचन)" : "she (स्त्रीलिंग)"}</span><span className="h-12 border-b border-black" /></div>)}
      </section>
      <section className="page grid gap-6" aria-label="Punctuation">
        <NameLine />
        <h2 className="text-xl font-extrabold">Write । ? ! or , in the boxes</h2>
        {sheet.punct.map((words) => <p key={words.join()} lang={LANG} className="row text-3xl leading-loose">{words.map((w) => <span key={w}>{w}<span className="mx-1 inline-block h-9 w-7 border border-black align-middle" /></span>)}</p>)}
      </section>
    </article>
  );
}

export default function Worksheet({ world, onBack }: { world: string; onBack: () => void }) {
  const [id, setId] = useState(world);
  const found = WORLDS.find((w) => w.id === id)!;
  const [sheet, setSheet] = useState(() => worksheet(found));
  const [grammar, setGrammar] = useState<ReturnType<typeof grammarSheet>>();
  return (
    <div className="grid gap-4">
      <div className="no-print card grid gap-2">
        <button className="btn justify-self-start" onClick={onBack}>⬅ Back</button>
        <label className="grid gap-1">World<select className="input" value={id} onChange={(e) => { setId(e.target.value); setSheet(worksheet(WORLDS.find((w) => w.id === e.target.value)!)); }}>{WORLDS.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select></label>
        <label className="flex min-h-11 items-center gap-2"><input type="checkbox" className="h-6 w-6" checked={!!grammar} onChange={(e) => setGrammar(e.target.checked ? grammarSheet() : undefined)} />Grammar practice sheet (ages 7 and up)</label>
        <button className="btn btn-main" onClick={() => window.print()}>🖨️ Print or save as PDF</button>
        {id === "colours" && <p className="text-sm text-muted">The pictures in this sheet are colours, so it needs a colour printer.</p>}
      </div>
      {grammar ? <GrammarPages sheet={grammar} /> : <article className="sheet grid gap-6 rounded-2xl bg-white p-4 text-black">
        <section className="grid gap-3" aria-label="Trace and write">
          <NameLine />
          <h2 className="text-xl font-extrabold">{found.hi} · Trace the word, then write it</h2>
          {sheet.trace.map((w) => (
            <div key={w.id} className="row grid grid-cols-[4rem_1fr_1fr] items-end gap-3">
              <span className="text-center text-2xl">{w.pic}<span className="block text-xs">{w.en}</span></span>
              <span lang={LANG} className="border-b border-dashed border-black text-center text-5xl text-[#b4b4b4]">{w.hi}</span>
              <span className="h-14 border-b border-black" />
            </div>
          ))}
        </section>
        <section className="page grid gap-3" aria-label="Match">
          <NameLine />
          <h2 className="text-xl font-extrabold">Draw a line from the picture to its word</h2>
          {sheet.match.map(({ picture, word }) => (
            <div key={picture.id} className="row flex items-center justify-between">
              <span className="text-4xl" role="img" aria-label={picture.en}>{picture.pic} ●</span>
              <span lang={LANG} className="text-3xl">● {word.hi}</span>
            </div>
          ))}
        </section>
        <section className="page grid gap-4" aria-label="Circle">
          <NameLine />
          <h2 className="text-xl font-extrabold">Circle the right word</h2>
          {sheet.circle.map(({ answer, choices }) => (
            <div key={answer.id} className="row grid grid-cols-[4rem_repeat(3,1fr)] items-center gap-2 text-center">
              <span className="text-4xl" role="img" aria-label={answer.en}>{answer.pic}</span>
              {choices.map((c) => <span key={c.id} lang={LANG} className="py-2 text-3xl">{c.hi}</span>)}
            </div>
          ))}
        </section>
      </article>}
    </div>
  );
}
