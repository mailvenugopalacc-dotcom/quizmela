"use client";
// Recorded clips where we have them (public/<language>/voice, how-to lines in public/hindi/help), else the device's own voice. Also the device's recogniser.
import clips from "./voice.json";
import help from "./howto.json";
import south from "./voice-south.json";
import { MR } from "../lang";
import { isKannada } from "./words";

const isTelugu = (text: string) => /[\u0c00-\u0c7f]/.test(text);

const isTamil = (text: string) => /[\u0b80-\u0bff]/.test(text);
const isMalayalam = (text: string) => /[\u0d00-\u0d7f]/.test(text);

const isBengali = (text: string) => /[\u0980-\u09ff]/.test(text);
// Marathi shares Hindi's script, so the page says which it is. The danda is shared with Bengali.
const isMarathi = (text: string) => MR && /[\u0900-\u0963\u0966-\u097f]/.test(text);

const synth = () => (typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null);
type Lang = "hi-IN" | "en-IN" | "kn-IN" | "te-IN" | "ta-IN" | "ml-IN" | "bn-IN" | "mr-IN";
const voice = (code: string) => synth()?.getVoices().find((v) => v.lang.toLowerCase().startsWith(code));
export const hindiVoice = () => voice("hi");

/** The clips that read `text`: its own recording, or one for every word. Empty when we cannot say all of it. */
export function clipsFor(text: string): string[] {
  // Kannada, Telugu, Tamil and Malayalam are recorded as whole lines only
  const own = (south as Record<string, string>)[text];
  if (own) return [own];
  // the Hindi recordings must not read Marathi words
  if (isMarathi(text)) return [];
  // the danda is punctuation everywhere else, but on its own it is the mark being taught
  const key = text.trim() === "।" ? "।" : text.normalize("NFC").replaceAll("+", " प्लस ").replaceAll("=", " बराबर ").replace(/[^\u0900-\u0963\u0966-\u097F]+/g, " ").trim();
  if (!key) return [];
  const ids = (key in clips ? [key] : key.split(" ")).map((k) => (clips as Record<string, number>)[k]);
  return ids.some((i) => i === undefined) ? [] : ids.map((i) => `/hindi/voice/${i}.mp3`);
}

/** The recording of a game's how-to line (public/hindi/help), if `text` is one. */
export function helpClip(text: string): string[] {
  const id = Object.entries(help).find(([, line]) => line === text)?.[0];
  return id ? [`/hindi/help/${id}.mp3`] : [];
}

// one player for the whole page: phones let an element that has played after a tap play again later
let player: HTMLAudioElement | null = null;
let turn = 0;

/** True while a line is being read, so a character can move its mouth. */
export const speaking = () => !!(player && !player.paused && !player.ended) || !!synth()?.speaking;

/** Stops whatever is being read. */
export function hush() {
  turn++;
  player?.pause();
  synth()?.cancel();
}

/** `then` runs when the line has finished, unless something else was said meanwhile. */
export function speak(text: string, slow = false, lang: Lang = "hi-IN", pitch = 1, then?: () => void) {
  hush();
  if (isKannada(text)) lang = "kn-IN";
  if (isTelugu(text)) lang = "te-IN";
  if (isTamil(text)) lang = "ta-IN";
  if (isMalayalam(text)) lang = "ml-IN";
  if (isBengali(text)) lang = "bn-IN";
  if (isMarathi(text)) lang = "mr-IN";
  const urls = typeof Audio === "undefined" ? [] : lang === "en-IN" ? helpClip(text) : clipsFor(text);
  if (!urls.length) return say(text, slow, lang, pitch, then);
  const mine = turn;
  const audio = (player ??= new Audio());
  const next = (n: number) => {
    if (mine !== turn) return;
    if (n >= urls.length) return then?.();
    audio.src = urls[n];
    audio.playbackRate = slow ? 0.7 : 1;
    audio.onended = () => next(n + 1);
    // a clip that cannot load or start falls back to the device voice
    audio.play().catch(() => { if (mine === turn) say(text, slow, lang, pitch, then); });
  };
  next(0);
}

/** Reads one line after another: an instruction, then the word. A line nothing here can read is left out. */
export function speakAll(lines: string[], slow = false) {
  const [first, ...rest] = lines.filter((l) => clipsFor(l).length || voice(isKannada(l) ? "kn" : isTelugu(l) ? "te" : isTamil(l) ? "ta" : isMalayalam(l) ? "ml" : isBengali(l) ? "bn" : isMarathi(l) ? "mr" : "hi"));
  if (!first) return lines.length ? speak(lines[lines.length - 1], slow) : undefined;
  speak(first, slow, "hi-IN", 1, rest.length ? () => speakAll(rest, slow) : undefined);
}

function say(text: string, slow: boolean, lang: Lang, pitch: number, then?: () => void) {
  const s = synth();
  if (!s) return then?.();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = lang;
  if (lang !== "en-IN") u.voice = voice(lang.slice(0, 2)) ?? null;
  u.pitch = pitch;
  u.rate = slow ? 0.55 : 0.85;
  if (then) {
    const mine = turn;
    // a device with no Hindi voice reports an error instead of ending: carry on either way
    u.onend = u.onerror = () => { if (mine === turn) then(); };
  }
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
      r.lang = isKannada(word) ? "kn-IN" : isTelugu(word) ? "te-IN" : isTamil(word) ? "ta-IN" : isMalayalam(word) ? "ml-IN" : isBengali(word) ? "bn-IN" : isMarathi(word) ? "mr-IN" : "hi-IN";
      r.maxAlternatives = 5;
      let heard = false;
      r.onresult = (e) => { heard = Array.from(e.results[0] as ArrayLike<{ transcript: string }>).some((a) => a.transcript.includes(word)); };
      r.onerror = () => done(false);
      r.onend = () => done(heard);
      r.start();
    } catch { done(false); }
  });
}
