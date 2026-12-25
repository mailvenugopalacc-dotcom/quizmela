"use client";
import { motion } from "framer-motion";
import { BarChart3, Gamepad2, LayoutList, Presentation, ShieldCheck, Smartphone, Sparkles, Trophy, Users } from "lucide-react";
import Link from "next/link";
import { useEffect, useState } from "react";
import { AnswerBoard } from "../components/Question";
import { Avatar, FloatingShapes, Logo, Timer } from "../components/ui";

const DEMO = { type: "multiple" as const, text: "Which animal is India's national bird?", imageUrl: "", videoUrl: "", timeLimit: 8, points: 1000, difficulty: "easy" as const,
  options: [{ id: "a", text: "Parrot" }, { id: "b", text: "Peacock" }, { id: "c", text: "Swan" }, { id: "d", text: "Eagle" }] };

/** A self-playing illustration using the real game components. */
function Demo() {
  const [left, setLeft] = useState(8);
  useEffect(() => { const id = setInterval(() => setLeft((n) => (n <= -3 ? 8 : n - 1)), 1000); return () => clearInterval(id); }, []);
  const shown = left <= 0;
  return (
    <figure data-theme="dark" className="card stage grid gap-3" aria-label="Demonstration of a live question">
      <figcaption className="flex items-center justify-between text-sm font-semibold text-muted"><span className="chip">Demo</span><span className="flex gap-1">{[0, 2, 5, 11].map((a) => <Avatar key={a} id={a} size={28} />)}</span></figcaption>
      <div className="flex items-center gap-3"><Timer left={Math.max(0, left)} limit={8} className="size-16 text-2xl" /><p className="font-display text-2xl font-bold">{DEMO.text}</p></div>
      <div className="[&_div]:!text-lg"><AnswerBoard question={DEMO} reveal={shown ? { correct: ["b"], explanation: "" } : null} distribution={shown ? { a: 1, b: 3 } : null} /></div>
    </figure>
  );
}

const STEPS = [
  [LayoutList, "Build", "Write questions yourself, start from a sample, or let AI draft them."],
  [Presentation, "Host", "Put the game on a big screen. Players join with a six-digit PIN."],
  [Trophy, "Celebrate", "Live scores, a podium, and a report of what was hard."],
] as const;
const FEATURES = [
  [Gamepad2, "Six question types", "Quiz, true/false, multi-select, poll, typed answer and puzzle."],
  [Users, "Built for a full room", "Tested with 100 simulated players in one game."],
  [Smartphone, "No player accounts", "A PIN and a nickname is all anyone needs."],
  [ShieldCheck, "Fair scoring", "The server keeps the answers and the clock."],
  [BarChart3, "Useful reports", "Accuracy, response times and CSV export."],
  [Sparkles, "Hindi or English", "Player and projector screens switch with one tap."],
] as const;

// runs on load, so content is never left hidden waiting for a scroll
const fade = { initial: { y: 30 }, animate: { y: 0 } };

export default function Home() {
  return (
    <div data-theme="light" className="screen">
      <nav aria-label="Main" className="mx-auto flex max-w-6xl flex-wrap items-center gap-3 p-4">
        <Logo />
        <a href="#how" className="ml-auto hidden font-semibold sm:inline">How it works</a>
        <a href="#pricing" className="hidden font-semibold sm:inline">Pricing</a>
        <Link href="/host" className="btn ml-auto sm:ml-0">Host sign in</Link>
      </nav>
      <main>
        <header data-theme="dark" className="stage relative overflow-hidden bg-bg text-ink">
          <FloatingShapes />
          <div className="relative mx-auto grid max-w-6xl items-center gap-10 px-4 py-14 lg:grid-cols-2">
            <div className="grid gap-5">
              <h1 className="text-5xl font-extrabold sm:text-6xl">Turn any lesson into a <span className="text-accent">mela</span>.</h1>
              <p className="max-w-md text-xl text-muted">Live quiz games for classrooms, training rooms and family nights. One screen, everyone's phones, real-time scores.</p>
              <div className="flex flex-wrap gap-3">
                <Link className="btn btn-go btn-big" href="/join"><Gamepad2 /> Join a game</Link>
                <Link className="btn btn-main btn-big" href="/host"><Presentation /> Create a quiz</Link>
                <Link className="btn btn-big" href="/hindi">🦚 Learn Hindi (kids)</Link>
              </div>
            </div>
            <Demo />
          </div>
        </header>

        <section id="how" className="mx-auto max-w-6xl px-4 py-14">
          <h2 className="mb-6 text-center text-4xl font-extrabold">How it works</h2>
          <ol className="grid gap-4 md:grid-cols-3">
            {STEPS.map(([Icon, title, text], i) => (
              <motion.li key={title} {...fade} transition={{ delay: i * 0.1 }} className="card">
                <span className="mb-3 grid size-12 place-content-center rounded-2xl bg-rani text-white"><Icon aria-hidden /></span>
                <h3 className="text-2xl font-bold">{i + 1}. {title}</h3><p className="text-muted">{text}</p>
              </motion.li>
            ))}
          </ol>
        </section>

        <section className="mx-auto max-w-6xl px-4 pb-14">
          <h2 className="mb-6 text-center text-4xl font-extrabold">Made for the room</h2>
          <ul className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {FEATURES.map(([Icon, title, text]) => <motion.li key={title} {...fade} className="card flex gap-3"><Icon aria-hidden className="shrink-0 text-link" /><div><h3 className="text-xl font-bold">{title}</h3><p className="text-muted">{text}</p></div></motion.li>)}
          </ul>
        </section>

        <section className="bg-ink-night px-4 py-14 text-white">
          <div className="mx-auto grid max-w-4xl justify-items-center gap-4 text-center">
            <Sparkles aria-hidden className="size-10 text-marigold" />
            <h2 className="text-4xl font-extrabold">AI quiz drafts</h2>
            <p className="max-w-xl text-lg">Give a topic and get a draft in English or Hindi. You check every answer before anyone plays. It needs an AI key set up on the server.</p>
            <Link className="btn btn-go btn-big" href="/host">Try it from your dashboard</Link>
          </div>
        </section>

        <section className="mx-auto max-w-6xl px-4 py-14">
          <h2 className="text-center text-4xl font-extrabold">What hosts might say</h2>
          <p className="mb-6 text-center font-semibold text-muted">Sample content for layout. These are not real customers or reviews.</p>
          <div className="grid gap-4 md:grid-cols-3">
            {[["Sample teacher", "“Revision felt like a game show.”"], ["Sample trainer", "“The report showed which topic to repeat.”"], ["Sample family host", "“Everyone joined from their own phone.”"]].map(([who, quote], i) => (
              <figure key={who} className="card"><blockquote className="text-lg">{quote}</blockquote><figcaption className="mt-3 flex items-center gap-2 font-semibold text-muted"><Avatar id={i * 4 + 1} size={32} />{who} · sample</figcaption></figure>
            ))}
          </div>
        </section>

        <section id="pricing" className="mx-auto max-w-6xl px-4 pb-14">
          <h2 className="text-center text-4xl font-extrabold">Pricing</h2>
          <p className="mb-6 text-center font-semibold text-muted">Example plans only. There is no billing and nothing is charged.</p>
          <div className="grid gap-4 md:grid-cols-3">
            {[["Classroom", "Free", ["All question types", "Reports and CSV", "Sample library"]], ["Trainer", "Example", ["Everything in Classroom", "Team workspaces (planned)", "Your own branding (planned)"]], ["School", "Example", ["Everything in Trainer", "Shared question bank (planned)", "Single sign-on (planned)"]]].map(([name, price, list], i) => (
              <div key={name as string} className={`card flex flex-col gap-3 ${i === 0 ? "border-2 border-rani" : ""}`}>
                <h3 className="text-2xl font-bold">{name as string}</h3><p className="font-display text-4xl font-extrabold">{price as string}</p>
                <ul className="grow text-muted">{(list as string[]).map((x) => <li key={x}>✓ {x}</li>)}</ul>
                {i === 0 ? <Link href="/host" className="btn btn-main">Start free</Link> : <p className="chip justify-center">Not available yet</p>}
              </div>
            ))}
          </div>
        </section>
      </main>
      <footer className="border-t border-line px-4 py-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3"><Logo size="text-lg" /><nav aria-label="Footer" className="flex flex-wrap gap-4 font-semibold"><Link href="/join">Join a game</Link><Link href="/host">Host a quiz</Link><a href="#how">How it works</a><Link href="/support">Help</Link><Link href="/legal/privacy">Privacy</Link><Link href="/legal/terms">Terms</Link></nav><p className="text-muted">QuizMela · preview</p></div>
      </footer>
    </div>
  );
}
