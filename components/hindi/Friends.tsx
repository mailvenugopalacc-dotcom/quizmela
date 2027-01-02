"use client";
// The puppy, the parrot and letter-by-letter spelling.
import { motion } from "framer-motion";
import { useEffect, useRef, useState } from "react";
import { ACTS, type Parrot, type Pet, type Spell } from "../../lib/hindi/adventure";
import { shuffle } from "../../lib/hindi/lesson";
import { speak } from "../../lib/hindi/speech";
import { play } from "../../lib/sound";
import { Drag, type Round } from "./parts";
import { tr } from "../../lib/lang";
import { Meaning } from "./shared";

const MOVES: Record<string, { y?: number[]; rotate?: number[]; scale?: number[] }> = {
  milk: { scale: [1, 1.2, 1] }, food: { scale: [1, 1.2, 1] }, ball: { y: [0, -30, 0] }, bath: { rotate: [0, -12, 12, -12, 0] },
  sleep: { rotate: [0, 80] }, sit: { y: [0, 16] }, jump: { y: [0, -60, 0] }, dance: { rotate: [0, -20, 20, -20, 0], y: [0, -16, 0, -16, 0] },
};

export function PetGame({ data, good, bad }: Round<Pet>) {
  const [did, setDid] = useState({ act: "", n: 0 });
  const give = (act: string) => {
    setDid({ act, n: did.n + 1 });
    if (act === data.act) good(data.why);
    else bad("The puppy tilts its head. Listen again.");
  };
  return (
    <div className="grid gap-3 text-center">
      <button type="button" className="btn whitespace-normal text-2xl" onClick={() => speak(data.say, true)}>{data.say} 🔊</button>
      <Meaning of={data.say} />
      <div data-drop="pet" role="img" aria-label="Your puppy" className="grid min-h-40 place-items-center rounded-3xl bg-marigold/15">
        <motion.span key={did.n} className="text-8xl" animate={MOVES[did.act] ?? {}} transition={{ duration: 0.8 }}>🐶</motion.span>
        <span className="min-h-10 text-4xl">{ACTS.find((a) => a[0] === did.act)?.[1]}{did.act === "sleep" && "💤"}</span>
      </div>
      <div className="grid grid-cols-4 gap-2">{ACTS.map(([id, pic, word]) => <Drag key={id} label={word} on={false} pick={() => { speak(word); give(id); }} drop={(to) => to === "pet" && give(id)}><span className="block text-3xl">{pic}</span><span className="text-sm">{word}</span></Drag>)}</div>
    </div>
  );
}

export function SpellGame({ data, good, bad }: Round<Spell>) {
  const [tiles] = useState(() => shuffle([...data.letters, ...data.extra]));
  const [n, setN] = useState(0);
  const [slip, setSlip] = useState(0);
  const word = data.letters.join("");
  const tap = (letter: string) => {
    if (letter !== data.letters[n]) { setSlip((x) => x + 1); return bad("Not that one yet."); }
    play("tick");
    setN(n + 1);
    if (n + 1 === data.letters.length) { speak(word); good(`${word}: ${data.en}`); }
  };
  return (
    <div className="grid justify-items-center gap-4 text-center">
      <button type="button" className="btn text-6xl" aria-label={`Hear the word for ${data.en}`} onClick={() => speak(word, true)}>{data.pic} 🔊</button>
      <p role="img" className="min-h-10 text-3xl" aria-label={`${n} of ${data.letters.length} letters`}>{"⭐".repeat(n)}</p>
      <div className="flex gap-2">{data.letters.map((l, i) => <span key={`${l}${i}`} className="grid h-16 min-w-16 place-items-center rounded-2xl border-2 border-dashed border-line text-4xl">{i < n && <motion.span initial={{ scale: 0, rotate: -90 }} animate={{ scale: 1, rotate: 0 }}>{l}</motion.span>}</span>)}</div>
      <motion.div key={slip} className="flex flex-wrap justify-center gap-2" animate={slip ? { x: [0, -10, 10, -6, 0] } : {}}>{tiles.map((l) => <button type="button" key={l} data-letter={l} disabled={n === data.letters.length} className="btn text-3xl" onClick={() => tap(l)}>{l}</button>)}</motion.div>
    </div>
  );
}

// the app's own headers may switch the microphone off, in which case recording is not offered
const micAllowed = () => typeof MediaRecorder !== "undefined" && !!navigator.mediaDevices && ((document as { featurePolicy?: { allowsFeature(f: string): boolean } }).featurePolicy?.allowsFeature("microphone") ?? true);

export function ParrotGame({ data, good }: Round<Parrot>) {
  const [mic, setMic] = useState(micAllowed);
  const [recording, setRecording] = useState(false);
  const [heard, setHeard] = useState(false);
  const rec = useRef<MediaRecorder | null>(null);
  const stop = () => { if (rec.current?.state === "recording") rec.current.stop(); };
  // leaving the screen must not leave the microphone on
  useEffect(() => () => { if (rec.current) { rec.current.onstop = null; for (const t of rec.current.stream.getTracks()) t.stop(); } }, []);
  const record = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const chunks: Blob[] = [];
      const r = new MediaRecorder(stream);
      r.ondataavailable = (e) => chunks.push(e.data);
      r.onstop = () => {
        for (const t of stream.getTracks()) t.stop();
        setRecording(false); setHeard(true);
        // played back fast and high, then thrown away: nothing is saved or sent
        const url = URL.createObjectURL(new Blob(chunks, { type: r.mimeType }));
        const audio = new Audio(url);
        audio.preservesPitch = false;
        audio.playbackRate = 1.5;
        audio.onended = () => URL.revokeObjectURL(url);
        audio.play().catch(() => URL.revokeObjectURL(url));
      };
      rec.current = r;
      r.start();
      setRecording(true);
      setTimeout(stop, 5000);
    } catch { setMic(false); }
  };
  return (
    <div className="grid justify-items-center gap-3 text-center">
      <motion.p className="text-8xl" aria-hidden animate={heard ? { rotate: [0, -15, 15, -15, 0] } : {}}>🦜</motion.p>
      <button type="button" className="btn whitespace-normal text-3xl" onClick={() => speak(data.say, true)}>{data.pic} {data.say} 🔊</button>
      <p className="text-muted">{data.en}</p>
      {mic ? <button type="button" className="btn btn-main" onClick={recording ? stop : record}>{recording ? tr("⏹️ रोको (Stop)", "⏹️ ನಿಲ್ಲಿಸು (Stop)", "⏹️ ఆపు (Stop)", "⏹️ நிறுத்து (Stop)", "⏹️ നിർത്തൂ (Stop)") : tr("🎤 बोलो (Record)", "🎤 ಹೇಳು (Record)", "🎤 చెప్పు (Record)", "🎤 சொல் (Record)", "🎤 പറയൂ (Record)")}</button>
        : <p>The microphone is off here. Say it aloud to the parrot.</p>}
      {(heard || !mic) && <button type="button" className="btn btn-go" onClick={() => good(`${data.say}: ${data.en}`)}>{tr("✓ मैंने बोला", "✓ ನಾನು ಹೇಳಿದೆ", "✓ నేను చెప్పాను", "✓ நான் சொன்னேன்", "✓ ഞാൻ പറഞ്ഞു")} (I said it)</button>}
    </div>
  );
}
