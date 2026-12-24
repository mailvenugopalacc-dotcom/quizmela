import { describe, expect, it } from "vitest";
import { snapshot } from "../lib/quizzes";
import { SAMPLES } from "../lib/samples";
import { cleanAnswer, isCorrect, rank, score } from "../lib/scoring";
import { newPin } from "../lib/security";
import { quizProblems } from "../lib/validate";

const settings = { speedBonus: true, streakBonus: true };
const base = { points: 1000, timeLimit: 20, correct: true, streak: 1, settings };

describe("scoring", () => {
  it("rewards speed: full points instantly, half at the deadline", () => {
    expect(score({ ...base, responseMs: 0 })).toBe(1000);
    expect(score({ ...base, responseMs: 10_000 })).toBe(750);
    expect(score({ ...base, responseMs: 20_000 })).toBe(500);
  });
  it("adds a capped streak bonus", () => {
    expect(score({ ...base, responseMs: 0, streak: 3 })).toBe(1200);
    expect(score({ ...base, responseMs: 0, streak: 50 })).toBe(1500);
  });
  it("can be configured off, and wrong answers score nothing", () => {
    expect(score({ ...base, responseMs: 19_000, streak: 4, settings: { speedBonus: false, streakBonus: false } })).toBe(1000);
    expect(score({ ...base, responseMs: 0, correct: false })).toBe(0);
  });
  it("shares ranks on ties", () => {
    expect(rank([{ nickname: "b", score: 5 }, { nickname: "a", score: 5 }, { nickname: "c", score: 1 }]).map((p) => p.rank)).toEqual([1, 1, 3]);
  });
});

describe("answers and snapshots", () => {
  const snap = snapshot(SAMPLES[0]);
  const [multiple, , multi, typed, order, poll] = snap.questions;
  it("grades every question type", () => {
    expect(isCorrect(multiple, { optionIds: multiple.correct })).toBe(true);
    expect(isCorrect(multi, { optionIds: multi.correct.slice(0, 1) })).toBe(false);
    expect(isCorrect(multi, { optionIds: [...multi.correct].reverse() })).toBe(true);
    expect(isCorrect(typed, { text: "  tOKYO " })).toBe(true);
    expect(isCorrect(order, { optionIds: order.correct })).toBe(true);
    expect(isCorrect(order, { optionIds: order.options.map((o) => o.id) })).toBe(false); // shown shuffled
    expect(isCorrect(poll, { optionIds: [poll.options[0].id] })).toBeNull();
  });
  it("rejects malformed answers", () => {
    expect(cleanAnswer(multiple, { optionIds: ["nope"] })).toBeNull();
    expect(cleanAnswer(multiple, { optionIds: multiple.options.slice(0, 2).map((o) => o.id) })).toBeNull();
    expect(cleanAnswer(order, { optionIds: order.correct.slice(1) })).toBeNull();
    expect(cleanAnswer(typed, { text: "   " })).toBeNull();
  });
  it("ships playable samples and six-digit PINs", () => {
    for (const s of SAMPLES) expect(quizProblems(s)).toEqual([]);
    for (let i = 0; i < 200; i++) expect(newPin()).toMatch(/^[1-9]\d{5}$/);
  });
});
