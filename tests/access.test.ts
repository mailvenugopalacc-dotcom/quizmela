/** A second host, and a stranger, try every route that takes someone else's id. */
import { readFileSync } from "node:fs";
import katex from "katex";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { harness, type Harness } from "./harness";

let h: Harness;
beforeAll(async () => { h = await harness(); });
afterAll(async () => { await h.close(); });

type Method = "GET" | "POST" | "PUT" | "DELETE";
async function other(route: "ai-gen" | "analytics", method: Method, path: string, cookie: string, body?: unknown) {
  const api = await import(`../app/api/${route}/[[...path]]/route`);
  const [p, query] = path.split("?");
  const req = new Request(`http://test/api/${route}/${p}${query ? `?${query}` : ""}`, { method, headers: { cookie, "content-type": "application/json" }, body: body ? JSON.stringify(body) : undefined });
  const res = await api[method](req, { params: Promise.resolve({ path: p.split("/") }) });
  return { status: res.status, text: await res.text() };
}

describe("one host cannot reach another's things", () => {
  it("refuses every id that isn't theirs, and strangers altogether", async () => {
    const owner = await h.account("Owner"), intruder = await h.account("Intruder");
    const quizId = await h.quiz(owner, 1, { title: "SECRET-QUIZ" });
    const gameId = (await h.call("POST", "games", { quizId }, owner)).data.gameId as string;
    const bankId = (await h.call("POST", "bank", h.question("SECRET-BANK"), owner)).data.id as string;
    const classId = JSON.parse((await other("analytics", "POST", "classes", owner, { name: "SECRET-CLASS" })).text).id as string;
    const cup = (await h.call("POST", "tournaments", { name: "SECRET-CUP", format: "single", quizId }, owner)).data;
    const sourceId = JSON.parse((await other("ai-gen", "POST", "sources", owner, { kind: "text", name: "SECRET-SOURCE", text: "Plants make food from light, water and air. ".repeat(3) })).text).id as string;
    const projectId = JSON.parse((await other("ai-gen", "POST", "projects", owner, { topic: "SECRET-TOPIC", sourceIds: [sourceId] })).text).id as string;
    for (const id of [quizId, gameId, bankId, classId, cup.id, sourceId, projectId]) expect(id).toBeTruthy();

    const main: [Method, string, unknown?][] = [
      ["GET", `quizzes/${quizId}`], ["PUT", `quizzes/${quizId}`, { title: "x", description: "", category: "", tags: [], status: "draft", theme: "dark", settings: {}, questions: [] }],
      ["DELETE", `quizzes/${quizId}`], ["GET", `quizzes/${quizId}/export`], ["POST", `quizzes/${quizId}/duplicate`, {}], ["GET", `quizzes/${quizId}/versions`],
      ["POST", `quizzes/${quizId}/versions`, { versionId: 1 }], ["POST", "games", { quizId }], ["GET", `games/${gameId}/report`], ["GET", `games/${gameId}/csv`],
      ["PUT", `bank/${bankId}`, h.question("stolen")], ["DELETE", `bank/${bankId}`], ["GET", `tournaments/${cup.id}`], ["POST", `tournaments/${cup.id}`, { action: "cancel" }],
    ];
    const ai: [Method, string, unknown?][] = [
      ["GET", `projects/${projectId}`], ["PUT", `projects/${projectId}`, {}], ["DELETE", `projects/${projectId}`], ["GET", `projects/${projectId}/estimate`],
      ["POST", `projects/${projectId}/generate`, {}], ["POST", `projects/${projectId}/save`, {}], ["DELETE", `sources/${sourceId}`], ["POST", "projects", { sourceIds: [sourceId] }],
    ];
    const reads: [Method, string, unknown?][] = [
      ["GET", `live/${gameId}`], ["GET", `classes/${classId}`], ["PUT", `classes/${classId}`, { name: "mine now" }], ["DELETE", `classes/${classId}`],
      ["POST", `classes/${classId}/members`, { members: [{ name: "x" }] }], ["POST", `classes/${classId}/quizzes`, { quizId }],
    ];
    const tries: [string, () => Promise<{ status: number; text: string }>][] = [];
    for (const who of [intruder, ""]) {
      for (const [m, p, b] of main) tries.push([`${who ? "other" : "anon"} ${m} ${p}`, async () => { const r = await h.call(m, p, b, who); return { status: r.status, text: JSON.stringify(r.data) }; }]);
      for (const [m, p, b] of ai) tries.push([`${who ? "other" : "anon"} ${m} ai-gen/${p}`, () => other("ai-gen", m, p, who, b)]);
      for (const [m, p, b] of reads) tries.push([`${who ? "other" : "anon"} ${m} analytics/${p}`, () => other("analytics", m, p, who, b)]);
    }
    for (const [label, run] of tries) {
      const r = await run();
      expect(r.text, label).not.toContain("SECRET");
      // deleting something that isn't yours may answer "ok": what matters is that it is still there, checked below
      if (!(label.startsWith("other DELETE"))) expect(r.status, `${label}: ${r.text}`).toBeGreaterThanOrEqual(400);
      expect(r.status, label).toBeLessThan(500);
    }
    // nothing changed
    expect((await h.q(`select title from quizzes where id=$1`, [quizId]))[0].title).toBe("SECRET-QUIZ");
    expect(await h.q(`select 1 from questions where id=$1`, [bankId])).toHaveLength(1);
    expect((await h.q(`select name from class_groups where id=$1`, [classId]))[0].name).toBe("SECRET-CLASS");
    expect(await h.q(`select 1 from class_members where group_id=$1`, [classId])).toHaveLength(0);
    expect((await h.q(`select status from tournaments where id=$1`, [cup.id]))[0].status).toBe("registration");
    expect(await h.q(`select 1 from ai_projects where id=$1`, [projectId])).toHaveLength(1);
    expect(await h.q(`select 1 from ai_sources where id=$1`, [sourceId])).toHaveLength(1);
    // and lists show only the caller's own
    for (const list of ["quizzes", "bank", "games", "tournaments", "media"]) expect(JSON.stringify((await h.call("GET", list, undefined, intruder)).data), list).not.toContain("SECRET");
    expect((await other("analytics", "GET", `overview?quiz=${quizId}`, intruder)).text).not.toContain("SECRET");
  });
});

describe("hostile input", () => {
  it("treats SQL in any field as text", async () => {
    const cookie = await h.account("Mallory");
    const nasty = "'; drop table users; --";
    await h.quiz(cookie, 1, { title: nasty, category: nasty });
    expect((await h.call("POST", "auth/login", { email: nasty, password: "password123" })).status).toBe(400);
    expect((await h.call("GET", `pin/${encodeURIComponent(nasty)}`)).status).toBe(404);
    for (const path of [`overview?category=${encodeURIComponent(nasty)}`, `overview?topic=${encodeURIComponent(nasty)}&tz=${encodeURIComponent(nasty)}`, `people/${encodeURIComponent(`n:${nasty}`)}`])
      expect((await other("analytics", "GET", path, cookie)).status, path).toBeLessThan(500);
    expect((await h.call("GET", `leaderboard?scope=${encodeURIComponent(nasty)}&period=${encodeURIComponent(nasty)}`, undefined, cookie)).status).toBeLessThan(500);
    expect((await h.q(`select count(*)::int n from users`))[0].n).toBeGreaterThan(0);
  });
  it("never lets maths in a question become a link or raw HTML", () => {
    for (const bad of ["\\href{javascript:alert(1)}{x}", "\\htmlData{onclick=alert(1)}{x}", "\\includegraphics{https://evil/x.png}", "<img src=x onerror=alert(1)>"]) {
      const out = katex.renderToString(bad, { throwOnError: false });
      expect(out).not.toMatch(/<a |href=|<img|data-onclick/);
    }
    expect(readFileSync("components/Rich.tsx", "utf8")).not.toMatch(/trust:\s*true/);
  });
});
