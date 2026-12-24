"use client";
import { useEffect } from "react";
// Synthesised effects, so there are no audio files to license.
let ctx: AudioContext | null = null;
const TUNES = {
  join: [660, 880], tick: [440], go: [523, 659, 784], right: [659, 784, 1047], wrong: [220, 165], win: [523, 659, 784, 1047, 784, 1047, 1319, 1047, 1319, 1568],
};
export function play(name: keyof typeof TUNES, muted = false) {
  if (muted || typeof window === "undefined") return;
  try {
    ctx ??= new AudioContext();
    void ctx.resume();
    TUNES[name].forEach((freq, i) => {
      const osc = ctx!.createOscillator();
      const gain = ctx!.createGain();
      const at = ctx!.currentTime + i * 0.11;
      osc.type = "triangle";
      osc.frequency.value = freq;
      gain.gain.setValueAtTime(0.12, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.18);
      osc.connect(gain).connect(ctx!.destination);
      osc.start(at);
      osc.stop(at + 0.2);
    });
  } catch {}
}

// a gentle pentatonic loop for the lobby and questions, also synthesised
const LOOP = [262, 330, 392, 440, 392, 330, 294, 392];
export function useMusic(on: boolean) {
  useEffect(() => {
    if (!on) return;
    let i = 0;
    const id = setInterval(() => {
      try {
        ctx ??= new AudioContext();
        void ctx.resume();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.frequency.value = LOOP[i++ % LOOP.length];
        gain.gain.setValueAtTime(0.04, ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.35);
        osc.connect(gain).connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.4);
      } catch {}
    }, 420);
    return () => clearInterval(id);
  }, [on]);
}
