"use client";
import { SKILLS } from "../../lib/hindi/quests";
import { useState } from "react";
import { api } from "../../lib/client";
import { ALL_WORDS, WORLDS, wordById, type World } from "../../lib/hindi/content";
import { PATH, shuffle } from "../../lib/hindi/lesson";
import { addDays, dayKey, EMPTY, learned, today, weak, type Progress } from "../../lib/hindi/progress";
import { STORIES } from "../../lib/hindi/stories";
import { canListen, hindiVoice } from "../../lib/hindi/speech";
import { DEFAULT_SETTINGS, type Quiz } from "../../lib/types";
import Gate from "./Gate";
import type { Update } from "./HindiApp";
import Worksheet from "./Worksheet";
import { KN, LESSONS_ONLY, ML, TA, TE, tr } from "../../lib/lang";

export default function Parent(props: { p: Progress; update: Update }) {
  return <Gate><Report {...props} /></Gate>;
}

/** A lesson's words as a live quiz, so a family can play it together with a PIN. */
export const familyQuiz = (w: World): Quiz => ({
  title: `${tr("Hindi", "Kannada", "Telugu", "Tamil", "Malayalam", "Bengali", "Marathi")}: ${w.name}`, category: tr("Hindi", "Kannada", "Telugu", "Tamil", "Malayalam", "Bengali", "Marathi"), tags: [tr("hindi", "kannada", "telugu", "tamil", "malayalam", "bengali", "marathi"), "kids"], description: `Picture questions from ${tr("Hindi", "Kannada", "Telugu", "Tamil", "Malayalam", "Bengali", "Marathi")} Mela`, status: "published", theme: "dark",
  settings: DEFAULT_SETTINGS, coverUrl: "", difficulty: "easy", visibility: "private",
  questions: w.words.map((word) => ({
    type: "multiple", text: `${word.pic} ${tr("इसे हिंदी में क्या कहते हैं?", "ಇದಕ್ಕೆ ಕನ್ನಡದಲ್ಲಿ ಏನು ಹೇಳುತ್ತಾರೆ?", "దీన్ని తెలుగులో ఏమంటారు?", "இதைத் தமிழில் என்ன சொல்வார்கள்?", "ഇതിന് മലയാളത്തിൽ എന്ത് പറയും?", "বাংলায় একে কী বলে?", "याला मराठीत काय म्हणतात?")}`, explanation: `${word.hi} (${word.rom}) = ${word.en}`, timeLimit: 30, points: 1000, imageUrl: "", videoUrl: "", difficulty: "easy",
    options: shuffle([word, ...shuffle(ALL_WORDS.filter((x) => w.words.includes(x) && x !== word)).slice(0, 3)]).map((x) => ({ text: x.hi, correct: x === word })),
  })),
});

function Report({ p, update }: { p: Progress; update: Update }) {
  const [world, setWorld] = useState(WORLDS[0].id);
  const [note, setNote] = useState("");
  const [sheet, setSheet] = useState(false);
  if (sheet) return <Worksheet world={world} onBack={() => setSheet(false)} />;
  const days = Object.values(p.days);
  const total = (k: "seconds" | "listen" | "spoken") => days.reduce((n, d) => n + d[k], 0);
  const week = Array.from({ length: 7 }, (_, i) => { const key = addDays(dayKey(), i - 6); return { key, d: today(p, key) }; });
  const top = Math.max(1, ...week.map((x) => x.d.xp));
  const facts: [string, string | number][] = [
    ["Lessons completed", `${PATH.filter((id) => p.nodes[id]).length} of ${PATH.length}`], ["Words learned", learned(p).length], ["Right after listening", total("listen")],
    ["Words said aloud", total("spoken")], ...(KN || TE || TA || ML || LESSONS_ONLY ? [] : [["Village missions", `${Object.keys(p.nodes).filter((n) => n.startsWith("village:")).length} of 3`] as [string, string]]), ["Time spent", `${Math.round(total("seconds") / 60)} min`],
  ];
  async function host() {
    setNote("Making the quiz…");
    try {
      await api("quizzes", "POST", familyQuiz(WORLDS.find((w) => w.id === world)!));
      setNote("ready");
    } catch (e) {
      setNote((e as Error).message);
    }
  }
  return (
    <div className="grid gap-4 select-text">
      {!KN && !TE && !TA && !ML && !LESSONS_ONLY && !hindiVoice() && <p role="status" className="card border-warn! p-3 text-base">This device has no Hindi voice. Recorded lines still play; a line without a recording is silent. To add one, open the text-to-speech or spoken-content settings, add Hindi, then reopen this page.</p>}
      <section className="card grid gap-2"><h2 className="text-2xl font-extrabold">Progress on this device</h2>
        {facts.map(([k, v]) => <p key={k} className="flex justify-between"><span>{k}</span><b>{v}</b></p>)}
      </section>
      <section className="card grid gap-2"><h2 className="text-xl font-extrabold">Last 7 days</h2>
        <div className="flex h-32 items-end gap-2">{week.map(({ key, d }) => <div key={key} className="grid flex-1 content-end text-center text-xs"><span>{d.xp || ""}</span><div className="rounded-t-lg bg-rani" style={{ height: `${(d.xp / top) * 80}px` }} title={`${d.xp} XP, ${Math.round(d.seconds / 60)} min`} /><span>{key.slice(8)}</span></div>)}</div>
        <p className="text-sm text-muted">XP each day</p>
      </section>
      {Object.keys(p.skills).length > 0 && (
        <section className="card grid gap-2"><h2 className="text-xl font-extrabold">Adventure games: right first time</h2>
          {Object.entries(p.skills).map(([k, v]) => <p key={k} data-skill={k} className="flex justify-between gap-2"><span>{SKILLS[k] ?? k}</span><b>{v.right} of {v.total}</b></p>)}
        </section>
      )}
      {STORIES.filter((s) => p.stories[s.id]).map((s) => {
        const mine = p.stories[s.id], asked = Object.entries(mine.words);
        const list = (ok: boolean) => asked.filter(([, v]) => v === ok).map(([w]) => `${w} (${s.words[w]})`).join(", ") || "none";
        return (
          <section key={s.id} className="card grid gap-2"><h2 className="text-xl font-extrabold">Story: {s.title}</h2>
            <p>{mine.done ? `Finished on ${mine.done}.` : "Not finished yet."}</p>
            <p><b>Right first time:</b> {list(true)}</p>
            <p><b>To practise:</b> {list(false)}</p>
          </section>
        );
      })}
      <section className="card grid gap-2"><h2 className="text-xl font-extrabold">Needs revision</h2>
        <p>{weak(p).length ? weak(p).map((id) => `${wordById(id).hi} (${wordById(id).en})`).join(", ") : "Nothing yet."}</p>
      </section>
      <section className="card grid gap-2"><h2 className="text-xl font-extrabold">Achievements</h2>
        {Object.keys(p.earned).length ? Object.entries(p.earned).map(([name, day]) => <p key={name} className="flex justify-between"><span>{name}</span><b>{day}</b></p>) : <p>None yet.</p>}
      </section>
      <section className="card grid gap-2"><h2 className="text-xl font-extrabold">Average time per game</h2>
        {Object.entries(p.times).map(([kind, t]) => <p key={kind} className="flex justify-between capitalize"><span>{kind}</span><b>{Math.round(t.seconds / t.n)} s</b></p>)}
      </section>
      <section className="card grid gap-2"><h2 className="text-xl font-extrabold">Play together (live, with a PIN)</h2>
        {(window as any).HindiAndroid ? <p className="text-muted">Making a family quiz needs the website version. Players can still join one with a PIN from the Game Show.</p> : <>
        <p className="text-muted">Makes a quiz from one world in your QuizMela host account. Host it, and family join on their own phones.</p>
        <select className="input" aria-label="World" value={world} onChange={(e) => { setWorld(e.target.value); setNote(""); }}>{WORLDS.map((w) => <option key={w.id} value={w.id}>{w.name}</option>)}</select>
        <button className="btn btn-main" onClick={host}>Make family quiz</button>
        {note === "ready" ? <p role="status">Done. <a className="text-link underline" href="/host">Open your dashboard</a> and press Host.</p> : note && <p role="status">{note} <a className="text-link underline" href="/host">Sign in as host</a></p>}
        </>}
      </section>
      {/* the Android app cannot print */}
      {!KN && !TE && !TA && !ML && !LESSONS_ONLY && !(window as any).HindiAndroid && <section className="card grid gap-2"><h2 className="text-xl font-extrabold">Printable worksheets</h2>
        <p className="text-muted">Trace, match and circle on paper, for any world.</p>
        <button className="btn" onClick={() => setSheet(true)}>Open worksheets</button>
      </section>}
      <section className="card grid gap-3"><h2 className="text-xl font-extrabold">Settings</h2>
        <label className="flex gap-3"><input type="checkbox" checked={p.english} onChange={(e) => update((x) => ({ ...x, english: e.target.checked }))} />Show English meanings</label>
        <label className="flex gap-3"><input type="checkbox" checked={p.mic} disabled={!canListen()} onChange={(e) => update((x) => ({ ...x, mic: e.target.checked }))} />Use the microphone in speaking practice</label>
        <p className="text-sm text-muted">{canListen() ? "Off by default. When on, your browser may send the child's voice to its maker's servers to recognise it. It is often wrong with young voices, so it only ever cheers." : "This browser cannot recognise speech. Speaking practice still works without it."}</p>
        <label className="grid gap-1">Daily time limit<select className="input" value={p.limit} onChange={(e) => update((x) => ({ ...x, limit: Number(e.target.value) }))}><option value={0}>No limit</option>{[10, 15, 20, 30, 45].map((m) => <option key={m} value={m}>{m} minutes</option>)}</select></label>
        <button className="btn" onClick={() => { if (confirm("Erase all of this child's progress?")) update(() => ({ ...EMPTY })); }}>Start over</button>
      </section>
    </div>
  );
}
