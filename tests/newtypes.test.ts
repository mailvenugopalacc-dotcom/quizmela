import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { harness, type Harness } from "./harness";

const { cleanAnswer, isCorrect } = await import("../lib/scoring");
const { snapQuestion } = await import("../lib/snapshot");
const { fromCsv, toQuizCsv } = await import("../lib/importers");
const { DEFAULT_SETTINGS } = await import("../lib/types");

let h: Harness;
beforeAll(async () => { h = await harness(); });
afterAll(async () => { await h.close(); });

const base = { imageUrl: "", videoUrl: "", timeLimit: 30, points: 1000, explanation: "", difficulty: "medium" as const };
const slider = { ...base, type: "slider" as const, text: "Days in a week?", min: 0, max: 20, margin: 1, options: [{ text: "7", correct: true }] };
const pin = { ...base, type: "pin" as const, text: "Tap the sun", imageUrl: "https://example.org/a.png", aspect: 0.5, options: [{ text: "50,50,10", correct: true }] };

describe("slider and pin", () => {
  it("marks within the margin and inside a true circle, and hides the answer", () => {
    const s = snapQuestion(slider, DEFAULT_SETTINGS);
    expect(s.correct).toEqual(["7"]);
    expect(s.options).toEqual([]);
    expect([6, 7, 8, 9].map((n) => isCorrect(s, { text: String(n) }))).toEqual([true, true, true, false]);
    expect(["-1", "21", "seven", ""].map((text) => cleanAnswer(s, { text }))).toEqual([null, null, null, null]);
    const p = snapQuestion(pin, DEFAULT_SETTINGS);
    expect(isCorrect(p, { text: "59,50" })).toBe(true);
    expect(isCorrect(p, { text: "61,50" })).toBe(false);
    // the picture is half as tall as wide, so 18% down is 9% of the width
    expect(isCorrect(p, { text: "50,68" })).toBe(true);
    expect(isCorrect(p, { text: "50,72" })).toBe(false);
    expect(cleanAnswer(p, { text: "101,5" })).toBeNull();
  });

  it("plays in a live game without sending the answer early", async () => {
    const host = await h.account("Host");
    const quizId = await h.quiz(host, 1, { questions: [slider, pin] });
    const gameId = (await h.call("POST", "games", { quizId }, host)).data.gameId as string;
    const game = await h.host(host, gameId);
    const player = await game.join("Asha");
    await game.command("start");
    for (const [text, right] of [["8", true], ["90,90", false]] as const) {
      await h.until(player, (v) => v.phase === "question" && !v.answered);
      expect(player.state.reveal).toBeNull();
      expect(player.state.question.correct).toBeUndefined();
      expect((await h.send(player, "player:answer", { index: player.state.index, answer: { text } })).error).toBeUndefined();
      await h.until(player, (v) => v.phase === "reveal");
      expect(player.state.result.correct).toBe(right);
      await game.command("next");
      await h.until(player, (v) => v.phase !== "reveal");
      if (player.state.phase === "leaderboard") await game.command("next");
    }
  });
});

describe("CSV export", () => {
  it("loads back what it saved", () => {
    const list = [
      slider, pin,
      { ...base, type: "multiple" as const, text: '=1+1 is "what", नमस्ते?', options: [{ text: "-2", correct: false }, { text: "@two", correct: true }] },
      { ...base, type: "image" as const, text: "Which?", options: [{ text: "", imageUrl: "/uploads/a.png", correct: true }, { text: "b", imageUrl: "/uploads/b.png", correct: false }] },
      { ...base, type: "order" as const, text: "Match", prompts: ["one", "two"], options: [{ text: "एक", correct: false }, { text: "दो", correct: false }] },
    ];
    const csv = toQuizCsv({ questions: list });
    expect(csv).toContain("'=1+1");
    const back = fromCsv(csv);
    expect(back.errors).toEqual([]);
    for (const [i, q] of back.value!.entries()) expect(q).toMatchObject({ type: list[i].type, text: list[i].text });
    expect(back.value![0]).toMatchObject({ min: 0, max: 20, margin: 1, options: [{ text: "7" }] });
    expect(back.value![1]).toMatchObject({ imageUrl: pin.imageUrl, aspect: 0.5 });
    expect(back.value![2].options).toEqual([{ text: "-2", correct: false }, { text: "@two", correct: true }]);
    expect(back.value![3].options[0]).toMatchObject({ imageUrl: "/uploads/a.png", correct: true });
    expect(back.value![4].prompts).toEqual(["one", "two"]);
  });
});

describe("homework", () => {
  it("is played alone, marked on the server, and only its owner sees results", async () => {
    const host = await h.account("Teacher"), other = await h.account("Other");
    const quizId = await h.quiz(host, 2, { title: "Solo" });
    expect((await h.call("POST", "homework", { quizId }, other)).status).toBe(404);
    expect((await h.call("POST", "homework", { quizId, closesAt: "2000-01-01T00:00:00Z" }, host)).status).toBe(400);
    const { code } = (await h.call("POST", "homework", { quizId }, host)).data;

    const open = (await h.call("GET", `hw/${code}`)).data;
    expect(open).toMatchObject({ title: "Solo", total: 2, question: null });
    const api = await import("../app/api/[...path]/route");
    const send = async (path: string, body: unknown, token = "") => {
      const res = await api.POST(new Request(`http://test/api/hw/${code}/${path}`, { method: "POST", headers: { "content-type": "application/json", "x-entry": token }, body: JSON.stringify(body) }), { params: Promise.resolve({ path: ["hw", code, path] }) });
      return { status: res.status, data: await res.json() };
    };
    const started = (await send("start", { nickname: "Ravi" })).data;
    expect(started.question.correct).toBeUndefined();
    expect(started.question.explanation).toBeUndefined();
    const right = started.question.options.find((o: { text: string }) => o.text === "a").id;
    const answer = { index: 0, answer: { optionIds: [right] } };
    expect((await send("answer", answer, "wrong-token")).status).toBe(403);
    const [one, two] = await Promise.all([send("answer", answer, started.token), send("answer", answer, started.token)]);
    expect([one.status, two.status].sort()).toEqual([200, 409]);
    const second = (one.status === 200 ? one : two).data.next.question;
    const last = await send("answer", { index: 1, answer: { optionIds: [second.options.find((o: { text: string }) => o.text !== "a").id] } }, started.token);
    expect(last.data.next.attempt).toMatchObject({ done: true, score: 1000, correct: 1 });

    const results = (await h.call("GET", `homework?quiz=${quizId}`, undefined, host)).data;
    expect(results[0].attempts).toMatchObject([{ nickname: "Ravi", score: 1000, finished: true }]);
    expect((await h.call("GET", `homework?quiz=${quizId}`, undefined, other)).data).toEqual([]);
    await h.call("DELETE", `homework/${results[0].id}`, undefined, other);
    expect((await h.call("GET", `hw/${code}`)).status).toBe(200);
    await h.call("DELETE", `homework/${results[0].id}`, undefined, host);
    expect((await h.call("GET", `hw/${code}`)).status).toBe(404);
  });
});
