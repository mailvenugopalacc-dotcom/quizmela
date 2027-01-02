"use client";
// शब्द स्मृति, the first brain game: watch word lanterns float away, then find their jars. Rules are in lib/hindi/brain.
import { AnimatePresence, motion, MotionConfig } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { LEVELS, NEW_STAT, round, roundScore, settle, type BrainWord, type Round } from "../../lib/hindi/brain";
import { finish, type Progress } from "../../lib/hindi/progress";
import { hush, speak, speakAll } from "../../lib/hindi/speech";
import { TASKS } from "../../lib/hindi/tasks";
import { play, useMusic } from "../../lib/sound";
import Confetti from "../Confetti";
import Buddy from "./Buddy";
import type { Update } from "./HindiApp";
import HowTo, { Help, Name } from "./HowTo";
import { Builder } from "./parts";
import { Instruction } from "./shared";
import { LANG, tr } from "../../lib/lang";

const ID = "smriti", ROUNDS = 3;
const NIGHT = "linear-gradient(#1b1b4b, #33337a 65%, #1f5130 65%, #143a22)";

/** The night garden, with fireflies drifting over it. */
function Garden({ children, low = false }: { children: React.ReactNode; low?: boolean }) {
  return (
    <div className={`relative ${low ? "min-h-0" : "min-h-72"} overflow-hidden rounded-3xl p-3 text-white transition-[min-height] delay-1000 duration-500`} style={{ background: NIGHT }}>
      {Array.from({ length: 9 }, (_, i) => (
        <motion.span key={i} aria-hidden className="absolute size-1.5 rounded-full bg-yellow-200 shadow-[0_0_8px_3px_#fde68a]" style={{ left: `${(i * 37) % 95}%`, top: `${(i * 53) % 85}%` }}
          animate={{ opacity: [0.2, 1, 0.2], y: [0, -14, 0] }} transition={{ duration: 3 + (i % 3), repeat: Infinity, delay: i * 0.3 }} />
      ))}
      <div className="relative">{children}</div>
    </div>
  );
}

/** One round: look, let the lanterns go, then remember. */
function Turn({ r, kind, slow, first, opening, onDone }: { opening: boolean; r: Round; kind: (typeof LEVELS)[number]["kind"]; slow: boolean; first: boolean; onDone: (misses: number, seconds: number, missed: string[]) => void }) {
  const [recall, setRecall] = useState(false);
  const [found, setFound] = useState<string[]>([]);
  const [wrong, setWrong] = useState<BrainWord[]>([]);
  const [misses, setMisses] = useState(0);
  const [built, setBuilt] = useState(false);
  // the words still hidden when a wrong jar was tapped: they come back in later games
  const [unsure, setUnsure] = useState<string[]>([]);
  const since = useRef(0);
  const seconds = useRef(0);
  const s = r.sentence;
  const said = s ? s.tiles.join(" ") : r.show.map((w) => w.hi).join(", ");
  useEffect(() => { speakAll(opening ? [TASKS.smriti[0], said] : [said], slow); }, []);
  const over = built || (!s && found.length === r.show.length);
  const hide = () => { play("go"); since.current = Date.now(); setRecall(true); };
  const took = () => (seconds.current = (Date.now() - since.current) / 1000);
  const tap = (w: BrainWord) => {
    speak(w.hi, slow);
    if (r.show.some((x) => x.hi === w.hi)) {
      play("right");
      const next = [...found, w.hi];
      setFound(next);
      if (next.length === r.show.length) took();
    } else {
      play("wrong");
      setMisses(misses + 1);
      setWrong([...wrong, w]);
      setUnsure([...new Set([...unsure, ...r.show.map((x) => x.hi).filter((x) => !found.includes(x))])]);
    }
  };
  const last = wrong[wrong.length - 1];
  return (
    <div className="grid gap-3">
      {/* the empty garden shrinks while remembering, so every jar fits on a phone */}
      <Garden low={recall && !over}>
        <p className="text-center font-bold" role="status">{over && <span lang="en" data-en className="block text-base">Well done! All found.</span>}{over ? tr("शाबाश! सब मिल गए।", "ಭೇಷ್! ಎಲ್ಲಾ ಸಿಕ್ಕವು.", "శభాష్! అన్నీ దొరికాయి.", "சபாஷ்! எல்லாம் கிடைத்தன.", "കൊള്ളാം! എല്ലാം കിട്ടി.") : !recall ? `${tr("याद करो", "ನೆನಪಿಡು", "గుర్తుంచుకో", "நினைவில் வை", "ഓർത്തുവെക്കൂ")} · Remember these` : s ? `${tr("वाक्य फिर से बनाओ", "ವಾಕ್ಯ ಮತ್ತೆ ಮಾಡು", "వాక్యం మళ్ళీ చేయి", "வாக்கியத்தை மீண்டும் உருவாக்கு", "വാക്യം വീണ്ടും ഉണ്ടാക്കൂ")} · Build it again` : `${tr("जो देखे थे, उन्हें छुओ", "ನೋಡಿದವನ್ನು ಮುಟ್ಟು", "చూసిన వాటిని తాకు", "பார்த்தவற்றைத் தொடு", "കണ്ടവ തൊടൂ")} · ${found.length} / ${r.show.length}`}</p>
        <div className={`mt-3 flex flex-wrap content-center items-center justify-center gap-3 transition-[min-height] delay-1000 duration-500 ${recall && !over ? "min-h-0" : "min-h-56"}`}>
          <AnimatePresence>
            {(!recall || over) && (s ? [{ hi: said, en: s.en, pic: s.pic }] : r.show).map((w, i) => (
              <motion.button type="button" key={w.hi} data-lantern={w.hi} onClick={() => speak(w.hi, slow)} className="grid min-w-24 cursor-pointer justify-items-center rounded-[2rem] bg-amber-100 px-3 py-2 text-ink-night shadow-[0_0_24px_6px_#fbbf24aa]"
                initial={{ opacity: 0, y: 60 }} animate={{ opacity: 1, y: [0, -6, 0] }} exit={{ opacity: 0, y: -260, transition: { duration: 0.9, delay: i * 0.1 } }} transition={{ opacity: { delay: i * 0.35 }, y: { duration: 2.4, repeat: Infinity, delay: i * 0.2 } }}>
                {/* at the meaning level the picture is left for the jars */}
                {(kind !== "meaning" || over) && <span className="text-4xl" aria-hidden>{w.pic}</span>}
                <b lang={LANG} className="text-2xl">{w.hi}</b>
                {(over || kind === "meaning") && <span className="text-sm">{w.en}</span>}
              </motion.button>
            ))}
          </AnimatePresence>
        </div>
      </Garden>
      {!recall ? (
        <div className="grid gap-2">
          <button type="button" className="btn justify-self-center" onClick={() => speak(said, slow)}>🔊 {tr("फिर सुनो", "ಮತ್ತೆ ಕೇಳು", "మళ్ళీ విను", "மீண்டும் கேள்", "വീണ്ടും കേൾക്കൂ")} <span lang="en" data-en className="text-sm">· Listen again</span></button>
          <button type="button" className="btn btn-go btn-big relative" onClick={hide}>{tr("याद हो गया", "ನೆನಪಾಯಿತು", "గుర్తుండిపోయింది", "நினைவில் உள்ளது", "ഓർമ്മയായി")} <span lang="en" data-en className="text-sm">· I remember</span> ▶
            {first && <motion.span aria-hidden className="absolute right-6 top-8 text-4xl" animate={{ y: [8, -4, 8] }} transition={{ duration: 1, repeat: Infinity }}>👆</motion.span>}
          </button>
        </div>
      ) : over ? (
        <button type="button" className="btn btn-go btn-big" onClick={() => onDone(misses, seconds.current, unsure)}>{tr("आगे", "ಮುಂದೆ", "ముందుకు", "அடுத்து", "അടുത്തത്")} <span lang="en" data-en className="text-sm">· Next</span> ▶</button>
      ) : s ? (
        <div className="grid gap-2">
          <Builder answer={said} parts={s.tiles} extra={s.extra} gap=" " good={() => { play("right"); took(); setBuilt(true); }} bad={() => { play("wrong"); setMisses(misses + 1); }} />
          {misses > 0 && <p role="status" className="card text-center">{s.pic} {tr("सही वाक्य", "ಸರಿಯಾದ ವಾಕ್ಯ", "సరైన వాక్యం", "சரியான வாக்கியம்", "ശരിയായ വാക്യം")}: <b lang={LANG}>{said}</b><span className="block text-muted">{s.en}. {tr("अब इसे बनाओ।", "ಈಗ ಇದನ್ನು ಮಾಡು.", "ఇప్పుడు దీన్ని చేయి.", "இப்போது இதை உருவாக்கு.", "ഇനി ഇത് ഉണ്ടാക്കൂ.")} <span lang="en" data-en className="text-sm">· Now make it.</span></span></p>}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-3 gap-2 sm:grid-cols-4">
            {r.jars.map((w) => {
              const got = found.includes(w.hi), no = wrong.includes(w);
              return (
                <motion.button type="button" key={w.hi} data-jar={w.hi} disabled={got || no} onClick={() => tap(w)} initial={{ y: 40, opacity: 0 }} animate={no ? { x: [0, -8, 8, -8, 0], y: 0, opacity: 0.45 } : { y: 0, opacity: 1 }}
                  className={`grid min-h-20 cursor-pointer place-items-center rounded-b-3xl rounded-t-lg border-4 border-t-[10px] p-1 ${got ? "border-go! bg-amber-100" : "border-sky-300 bg-sky-50"} text-ink-night`}>
                  {(kind === "meaning" || got) && <motion.span className="text-3xl" aria-hidden initial={{ scale: 0 }} animate={{ scale: 1 }}>{w.pic}</motion.span>}
                  {(kind !== "meaning" || got || no) ? <b lang={LANG} className="text-2xl">{w.hi}</b> : <span className="sr-only">{w.hi}</span>}
                </motion.button>
              );
            })}
          </div>
          {last && <p role="status" className="card text-center">{last.pic} <b lang={LANG}>{last.hi}</b> ({last.en}) {tr("नहीं दिखा था।", "ತೋರಿಸಿರಲಿಲ್ಲ.", "చూపించలేదు.", "காட்டப்படவில்லை.", "കാണിച്ചിരുന്നില്ല.")}<span className="block text-muted">That one was not shown. Try another jar.</span></p>}
        </>
      )}
    </div>
  );
}

export default function Brain({ p, update }: { p: Progress; update: Update }) {
  const stat = p.brain[ID] ?? NEW_STAT;
  const [turn, setTurn] = useState<{ r: Round; level: number; n: number } | null>(null);
  const [end, setEnd] = useState<{ score: number; stars: number; from: number; words: BrainWord[] } | null>(null);
  const [slow, setSlow] = useState(false);
  const [music, setMusic] = useState(false);
  const tally = useRef({ score: 0, misses: 0, from: 0, stat: NEW_STAT, words: [] as BrainWord[] });
  useMusic(music);
  useEffect(() => hush, []);

  const start = () => {
    tally.current = { score: 0, misses: 0, from: stat.level, stat, words: [] };
    setEnd(null); play("go");
    setTurn({ r: round(stat.level, stat.again), level: stat.level, n: 0 });
  };
  const done = (misses: number, seconds: number, missed: string[]) => {
    const t = tally.current, r = turn!.r;
    t.stat = settle(t.stat, { misses, seconds, shown: r.show.map((w) => w.hi), missed });
    t.score += roundScore(r.sentence ? r.sentence.tiles.length : r.show.length, misses, seconds);
    t.misses += misses;
    t.words.push(...r.show);
    const next = t.stat;
    if (turn!.n + 1 < ROUNDS) {
      update((x) => ({ ...x, brain: { ...x.brain, [ID]: next } }));
      return setTurn({ r: round(next.level, next.again), level: next.level, n: turn!.n + 1 });
    }
    const { stars } = finish(p, `brain:${ID}`, t.misses);
    update((x) => ({ ...finish(x, `brain:${ID}`, t.misses).progress, brain: { ...x.brain, [ID]: { ...next, best: Math.max(next.best, t.score), plays: next.plays + 1 } } }));
    play("win"); setTurn(null);
    setEnd({ score: t.score, stars, from: t.from, words: [...new Map(t.words.map((w) => [w.hi, w])).values()] });
  };

  const bar = (
    <div className="flex items-center justify-between gap-2">
      {turn ? <button type="button" className="btn btn-icon" aria-label="Leave game" onClick={() => setTurn(null)}>✕</button> : <h1 className="text-2xl font-extrabold"><Name en="🧠 Word Memory" name={tr("शब्द स्मृति", "ಪದ ನೆನಪು", "పదాల జ్ఞాపకం", "சொல் நினைவு", "വാക്കോർമ്മ")} /></h1>}
      {turn && <b>Level {turn.level + 1} · {turn.n + 1}/{ROUNDS}</b>}
      <span className="flex gap-1">
        <button type="button" className={`btn btn-icon ${slow ? "border-rani!" : ""}`} aria-pressed={slow} aria-label="Slow voice" onClick={() => setSlow(!slow)}>🐢</button>
        <button type="button" className={`btn btn-icon ${music ? "border-rani!" : ""}`} aria-pressed={music} aria-label="Music" onClick={() => setMusic(!music)}>🎵</button>
      </span>
    </div>
  );
  return (
    <MotionConfig reducedMotion="user">
      <div className="grid gap-3">
        {bar}
        {turn ? <><Instruction task="smriti" english={p.english} /><Help id="smriti" /><Turn key={`${turn.n}-${turn.level}`} opening={!turn.n} r={turn.r} kind={LEVELS[turn.level].kind} slow={slow} first={!stat.plays && !turn.n} onDone={done} /></>
          : end ? (
            <div className="grid justify-items-center gap-3 text-center">
              <Confetti />
              <p className="flex text-5xl" role="img" aria-label={`${end.stars} stars`}>{Array.from({ length: end.stars }, (_, i) => <motion.span key={i} initial={{ y: -80, opacity: 0 }} animate={{ y: 0, opacity: 1 }} transition={{ delay: 0.3 + i * 0.35, type: "spring" }}>⭐</motion.span>)}</p>
              <p className="text-3xl font-extrabold">Score {end.score}<span className="block text-lg text-muted">Best {stat.best}</span></p>
              {stat.level !== end.from && <motion.p role="status" initial={{ rotateX: 90 }} animate={{ rotateX: 0 }} transition={{ delay: 1.2 }} className="card border-go! text-xl font-bold"><span lang="en" data-en className="block text-base">{stat.level > end.from ? "New level!" : "Practise the easier level"}</span>{stat.level > end.from ? tr("🎉 नया स्तर! ", "🎉 ಹೊಸ ಹಂತ! ", "🎉 కొత్త స్థాయి! ", "🎉 புதிய நிலை! ", "🎉 പുതിയ നില! ") : tr("आसान स्तर पर अभ्यास · ", "ಸುಲಭ ಹಂತದಲ್ಲಿ ಅಭ್ಯಾಸ · ", "సులభ స్థాయిలో సాధన · ", "எளிய நிலையில் பயிற்சி · ", "എളുപ്പമുള്ള നിലയിൽ പരിശീലനം · ")}Level {stat.level + 1}: {LEVELS[stat.level].name}</motion.p>}
              {end.words.length > 0 && <div className="flex flex-wrap justify-center gap-2">{end.words.map((w) => <button type="button" key={w.hi} className="btn whitespace-normal" onClick={() => speak(w.hi, slow)}><span aria-hidden>{w.pic}</span> {w.hi} · {w.en}</button>)}</div>}
              <button type="button" className="btn btn-go btn-big z-10" onClick={start}>▶ {tr("फिर खेलो", "ಮತ್ತೆ ಆಡು", "మళ్ళీ ఆడు", "மீண்டும் விளையாடு", "വീണ്ടും കളിക്കൂ")} (Play again)</button>
            </div>
          ) : (
            <><Garden>
              <div className="grid min-h-64 content-center justify-items-center gap-3 text-center">
                <Buddy who="mor" size={120} mood="cheer" />
                <p className="text-xl font-bold">Level {stat.level + 1}: {LEVELS[stat.level].name}</p>
                <div className="flex gap-1" role="img" aria-label={`Level ${stat.level + 1} of ${LEVELS.length}`}>{LEVELS.map((l, i) => <span key={l.name} className={`h-3 w-7 rounded-full ${i <= stat.level ? "bg-marigold" : "bg-white/30"}`} />)}</div>
                {stat.best > 0 && <p>Best {stat.best}</p>}
                <button type="button" className="btn btn-go btn-big" onClick={start}>▶ {tr("खेलो", "ಆಡು", "ఆడు", "விளையாடு", "കളിക്കൂ")} (Play)</button>
              </div>
            </Garden>
            <HowTo id="smriti" /></>
          )}
      </div>
    </MotionConfig>
  );
}
