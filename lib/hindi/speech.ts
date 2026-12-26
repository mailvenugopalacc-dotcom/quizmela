"use client";
// The phone's or computer's own Hindi voice and recogniser. Nothing to download and no cost.
const synth = () => (typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null);
export const hindiVoice = () => synth()?.getVoices().find((v) => v.lang.toLowerCase().startsWith("hi"));

export function speak(text: string, slow = false, lang: "hi-IN" | "en-IN" = "hi-IN", pitch = 1) {
  const s = synth();
  if (!s) return;
  s.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  if (lang === "hi-IN") u.voice = hindiVoice() ?? null;
  u.pitch = pitch;
  u.rate = slow ? 0.55 : 0.85;
  s.speak(u);
}

type Recogniser = { lang: string; maxAlternatives: number; start(): void; onresult: (e: any) => void; onerror: () => void; onend: () => void };
const recogniser = () => (typeof window === "undefined" ? undefined : ((window as any).SpeechRecognition ?? (window as any).webkitSpeechRecognition)) as (new () => Recogniser) | undefined;
export const canListen = () => !!recogniser();
/** Resolves true only on a clear match. A miss or an error is never treated as the child being wrong. */
export function listenFor(word: string): Promise<boolean> {
  return new Promise((done) => {
    try {
      const R = recogniser()!;
      const r = new R();
      r.lang = "hi-IN";
      r.maxAlternatives = 5;
      let heard = false;
      r.onresult = (e) => { heard = Array.from(e.results[0] as ArrayLike<{ transcript: string }>).some((a) => a.transcript.includes(word)); };
      r.onerror = () => done(false);
      r.onend = () => done(heard);
      r.start();
    } catch { done(false); }
  });
}
