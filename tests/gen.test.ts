/** Phase 6: document reading, safe website fetching, the provider layer and the whole generate-review-save-play flow. */
import { harness } from "./harness";
import { readFileSync } from "node:fs";
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { z } from "zod";
import { aiStub, type Stub } from "./aistub";
import { duplicate, quoted } from "../lib/gen/checks";
import { decodeText, extract, kindOf, textSections } from "../lib/gen/extract";
import { ask, choice, setup, tokens } from "../lib/gen/llm";
import { chunk, plan } from "../lib/gen/pipeline";
import { disallowed, fetchPage, isPrivate, pageText } from "../lib/gen/web";

const fixture = (name: string) => new Uint8Array(readFileSync(`tests/fixtures/${name}`));
const read = (name: string, language: "English" | "Hindi" = "English") => extract(kindOf(name, fixture(name)), fixture(name), language);

let stub: Stub;
const KEYS = ["AI_PROVIDER", "AI_MODEL", "AI_CHECK_PROVIDER", "AI_CHECK_MODEL", "ANTHROPIC_API_KEY", "ANTHROPIC_BASE_URL", "OPENAI_API_KEY", "OPENAI_BASE_URL", "GEMINI_API_KEY", "GEMINI_BASE_URL", "AI_TIMEOUT_MS", "AI_DAILY_TOKENS"];
const useStub = () => {
  for (const k of KEYS) delete process.env[k];
  Object.assign(process.env, { ANTHROPIC_API_KEY: "secret-anthropic-key", ANTHROPIC_BASE_URL: stub.url, OPENAI_API_KEY: "secret-openai-key", OPENAI_BASE_URL: stub.url, GEMINI_API_KEY: "secret-gemini-key", GEMINI_BASE_URL: stub.url, AI_RETRY_MS: "5" });
};

beforeAll(async () => { stub = await aiStub(); useStub(); });
afterAll(() => { stub.close(); for (const k of KEYS) delete process.env[k]; });

describe("reading documents", () => {
  it("keeps page numbers, column order, tables and pictures from a PDF", async () => {
    const out = await read("water.pdf");
    expect(out.sections.map((s) => s.ref)).toEqual(["p. 1", "p. 2", "p. 3"]);
    expect(out.sections[0].text).toContain("Evaporation is the process by which liquid water becomes vapour.");
    expect(out.sections[1].text).toMatch(/falls as rain, snow\s+sleet or hail from the clouds\s+when droplets[\s\S]*Infiltration is water soaking/);
    expect(out.sections[2].text).toContain("Oceans | 97 percent | liquid");
    expect(out.sections[0].images).toHaveLength(1);
    expect(out.pictures.size).toBe(1);
  }, 60_000);

  it("reads scanned pages by OCR, in English and Hindi, and says so", async () => {
    const en = await read("scanned.pdf");
    expect(en.sections[0].text).toContain("Plants release oxygen");
    expect(en.warnings.join()).toMatch(/1 scanned page was read by OCR/);
    expect((await read("scanned-hindi.pdf", "Hindi")).sections[0].text).toContain("भारत की राजधानी नई दिल्ली है");
  }, 60_000);

  it("keeps Word headings, lists and tables, and PowerPoint slide numbers and speaker notes", async () => {
    const doc = await read("solar.docx");
    expect(doc.sections.map((s) => s.title)).toEqual(["The Solar System", "Moons & rings"]);
    expect(doc.sections[0].text).toContain("- Jupiter is the largest planet.");
    expect(doc.sections[1].text).toContain("Mars | 2");
    expect(doc.sections[1].images).toHaveLength(1);
    const deck = await read("cells.pptx");
    expect(deck.sections.map((s) => s.ref)).toEqual(["slide 1", "slide 2", "slide 3"]);
    expect(deck.sections[0].text).toContain("[Speaker notes]\nRobert Hooke named the cell in 1665.");
    expect(deck.sections[1].images).toHaveLength(1);
  });

  it("refuses broken, disguised, empty and non-text files with a reason", async () => {
    await expect(read("broken.pdf")).rejects.toThrow("damaged");
    await expect(read("broken.docx")).rejects.toThrow("damaged");
    expect(() => kindOf("a.exe", fixture("water.pdf"))).toThrow("Upload a PDF");
    expect(() => kindOf("a.pdf", new TextEncoder().encode("hello"))).toThrow("isn't a real PDF");
    expect(() => kindOf("a.docx", fixture("water.pdf"))).toThrow("isn't a real DOCX");
    expect(() => kindOf("a.txt", new Uint8Array())).toThrow("empty");
    expect(() => decodeText(new Uint8Array([0x41, 0, 0x42]))).toThrow("text file");
    expect(() => decodeText(new Uint8Array([0xc3, 0x28]))).toThrow("UTF-8");
    expect(decodeText(new Uint8Array([0xff, 0xfe, 0x39, 0x09]))).toBe("ह");
  });

  it("splits long documents without losing anything", () => {
    const paragraphs = Array.from({ length: 300 }, (_, i) => `Fact number ${i} is that item ${i} exists and matters a great deal to the lesson.`);
    const text = [...paragraphs.slice(0, 150), "x ".repeat(6000), ...paragraphs.slice(150)].join("\n\n");
    const sections = textSections(text);
    for (const p of paragraphs) expect(sections.some((s) => s.text.includes(p))).toBe(true);
    const parts = sections.map((s) => ({ sourceId: "s", source: "n", ref: s.ref, title: s.title, text: s.text, images: [] }));
    const chunks = chunk(parts);
    expect(chunks.flat().map((p) => p.text).join("")).toBe(parts.map((p) => p.text).join(""));
    expect(Math.max(...chunks.map((c) => c.reduce((n, p) => n + p.text.length, 0)))).toBeLessThanOrEqual(12_000);
    const planned = plan(parts, 20);
    expect(planned.groups.reduce((n, g) => n + g.count, 0)).toBe(20);
    expect(planned.uncovered).toEqual([]);
    expect(new Set(planned.groups.flatMap((g) => g.parts.map((p) => p.ref))).size).toBe(parts.length);
    // one question can't cover everything: the parts left out are named, not silently skipped
    const huge = Array.from({ length: 30 }, (_, i) => ({ sourceId: "s", source: "n", ref: `p. ${i + 1}`, title: "", text: "y".repeat(11_000), images: [] }));
    const one = plan(huge, 2);
    expect(one.groups.reduce((n, g) => n + g.parts.length, 0) + one.uncovered.length).toBe(30);
    expect(one.uncovered.length).toBeGreaterThan(0);
  });

  it("counts Indic text as more tokens than Latin text", () => {
    expect(tokens("abcd".repeat(100))).toBe(100);
    expect(tokens("ह".repeat(300))).toBe(200);
  });

  it("matches quotes loosely on punctuation but never on words, and spots repeats", () => {
    expect(quoted("the cell IS the basic unit", "Cells. The cell is the basic unit, of life.")).toBe(true);
    expect(quoted("the cell is the largest unit", "The cell is the basic unit of life.")).toBe(false);
    expect(quoted("भारत की राजधानी", "भारत की राजधानी नई दिल्ली है।")).toBe(true);
    const q = (text: string, right: string) => ({ type: "multiple" as const, text, options: [{ text: right, correct: true }, { text: "z", correct: false }] }) as never;
    expect(duplicate(q("What is the capital of India?", "Delhi"), q("What is the capital city of India?", "Delhi"))).toBe(true);
    expect(duplicate(q("Which of these is true about rivers?", "Ganga flows east"), q("Which of these is true about rocks?", "Granite is igneous"))).toBe(false);
  });
});

describe("website reading", () => {
  it("knows private and special addresses", () => {
    for (const ip of ["127.0.0.1", "10.1.2.3", "172.16.0.1", "192.168.1.1", "169.254.169.254", "100.64.0.1", "0.0.0.0", "224.0.0.1", "::1", "::", "fc00::1", "fe80::1", "::ffff:127.0.0.1", "::ffff:8.8.8.8", "64:ff9b::a00:1", "2002:a00:1::", "not-an-ip"]) expect(isPrivate(ip), ip).toBe(true);
    for (const ip of ["8.8.8.8", "93.184.216.34", "2606:4700:4700::1111"]) expect(isPrivate(ip), ip).toBe(false);
  });

  it("refuses private hosts, odd schemes and ports", async () => {
    for (const url of ["http://127.0.0.1/", "http://localhost/", "http://[::1]/", "http://2130706433/", "http://169.254.169.254/latest/meta-data", "http://192.168.0.1/"]) await expect(fetchPage(url), url).rejects.toThrow("private network");
    await expect(fetchPage("file:///etc/passwd")).rejects.toThrow("http or https");
    await expect(fetchPage("http://example.com:22/")).rejects.toThrow("ports");
    await expect(fetchPage("http://user:pw@example.com/")).rejects.toThrow("user name");
    await expect(fetchPage("nonsense")).rejects.toThrow("full address");
  });

  it("follows safe redirects only, obeys robots.txt and limits size; scripts are removed", async () => {
    const para = "Rivers carry water from the mountains to the sea, shaping the land as they flow. ".repeat(3);
    const site = createServer((req, res) => {
      const html = (body: string) => res.writeHead(200, { "content-type": "text/html; charset=utf-8" }).end(body);
      if (req.url === "/robots.txt") return res.writeHead(200).end("User-agent: *\nDisallow: /secret\n");
      if (req.url === "/go") return res.writeHead(302, { location: "/page" }).end();
      if (req.url === "/inside") return res.writeHead(302, { location: "http://10.0.0.1/admin" }).end();
      if (req.url === "/loop") return res.writeHead(302, { location: "/loop" }).end();
      if (req.url === "/big") return html("x".repeat(3 * 1024 * 1024));
      if (req.url === "/pdf") return res.writeHead(200, { "content-type": "application/pdf" }).end("%PDF");
      if (req.url === "/private") return res.writeHead(403).end();
      return html(`<html><head><title>Rivers &amp; seas</title><script>steal()</script></head><body><nav>Menu</nav><article><h1>Rivers</h1><p>${para}</p><script>alert(1)</script></article></body></html>`);
    });
    await new Promise<void>((r) => site.listen(0, "127.0.0.1", r));
    const port = (site.address() as AddressInfo).port;
    const at = (path: string) => `http://127.0.0.1:${port}${path}`;
    // only the test server's own address is let through
    const options = { blocked: (ip: string) => ip !== "127.0.0.1", ports: () => true };
    const page = await fetchPage(at("/go"), options);
    expect(page.title).toBe("Rivers & seas");
    expect(page.text).toContain("# Rivers");
    expect(page.text).not.toMatch(/alert|steal|Menu|</);
    await expect(fetchPage(at("/inside"), options)).rejects.toThrow("private network");
    await expect(fetchPage(at("/loop"), options)).rejects.toThrow("Too many redirects");
    await expect(fetchPage(at("/big"), options)).rejects.toThrow("too large");
    await expect(fetchPage(at("/pdf"), options)).rejects.toThrow("isn't a text web page");
    await expect(fetchPage(at("/private"), options)).rejects.toThrow("sign-in");
    await expect(fetchPage(at("/secret/x"), options)).rejects.toThrow("asks automated tools not to read");
    site.close();
  });

  it("reads robots.txt rules for its own name first, longest match winning", () => {
    expect(disallowed("User-agent: *\nDisallow: /", "/a")).toBe(true);
    expect(disallowed("User-agent: *\nDisallow: /\nAllow: /open", "/open/page")).toBe(false);
    expect(disallowed("User-agent: QuizMelaBot\nDisallow:\n\nUser-agent: *\nDisallow: /", "/a")).toBe(false);
    expect(disallowed("User-agent: *\nDisallow: /*.php$", "/x.php")).toBe(true);
    expect(pageText("<p>a</p><p>b &#x939; &bogus;</p>").text).toBe("a\n\nb ह &bogus;");
  });
});

describe("providers", () => {
  const schema = z.object({ questions: z.array(z.object({ text: z.string() })) });
  const go = () => ask({ system: "s", user: "u", schema: z.object({ topics: z.array(z.string()) }) });
  const legacy = () => ask({ system: "sys", user: "Topic: water", schema });

  it("speaks to Anthropic, OpenAI-compatible and Gemini, sending keys only in headers", async () => {
    for (const [provider, header] of [["anthropic", "x-api-key"], ["openai", "authorization"], ["gemini", "x-goog-api-key"]] as const) {
      useStub();
      process.env.AI_PROVIDER = provider;
      if (provider !== "anthropic") process.env.AI_MODEL = "some-model";
      stub.calls.length = 0;
      const usage: unknown[] = [];
      const out = await ask({ system: "sys", user: "Topic: water", schema, onUsage: (u) => usage.push(u), images: [{ label: "i1", mime: "image/png", base64: "aGk=" }] });
      expect(out.questions[0].text).toBe("Is water wet?");
      expect(usage[0]).toMatchObject({ provider });
      expect(stub.calls[0]).toMatchObject({ provider, images: 1 });
      expect(String(stub.calls[0].headers[header])).toContain(`secret-${provider}-key`);
      expect(stub.calls[0].user + stub.calls[0].system).not.toContain("secret-");
    }
    useStub();
  });

  it("retries busy services, asks once more for a malformed reply, and gives up plainly", async () => {
    useStub();
    stub.calls.length = 0;
    stub.fail.push(429, 500);
    expect((await legacy()).questions).toHaveLength(1);
    expect(stub.calls).toHaveLength(3);
    stub.calls.length = 0;
    stub.fail.push("garbage");
    expect((await legacy()).questions).toHaveLength(1);
    expect(stub.calls[1].user).toContain("did not match the required structure");
    stub.fail.push("garbage", "garbage");
    await expect(legacy()).rejects.toThrow("couldn't be read");
    stub.fail.push(401);
    stub.calls.length = 0;
    await expect(go()).rejects.toThrow("key was rejected");
    expect(stub.calls).toHaveLength(1);
    stub.fail.push(503, 503, 503);
    await expect(go()).rejects.toThrow("didn't respond");
    process.env.AI_TIMEOUT_MS = "200";
    stub.fail.push("slow");
    await expect(go()).rejects.toThrow("too long");
    useStub();
  });

  it("explains a missing key or model, and can use a different checker", () => {
    useStub();
    expect(setup().ready).toBe(true);
    delete process.env.ANTHROPIC_API_KEY;
    expect(setup().problem).toContain("ANTHROPIC_API_KEY");
    useStub();
    process.env.AI_PROVIDER = "openai";
    expect(setup().problem).toContain("AI_MODEL");
    process.env.AI_PROVIDER = "nope";
    expect(setup().problem).toContain("Unknown AI provider");
    useStub();
    Object.assign(process.env, { AI_CHECK_PROVIDER: "gemini", AI_CHECK_MODEL: "g-1" });
    expect(choice("checker")).toMatchObject({ provider: "gemini", model: "g-1" });
    expect(choice("writer")).toMatchObject({ provider: "anthropic" });
    useStub();
  });
});

describe("generating, reviewing, saving and playing", () => {
  let h: Awaited<ReturnType<typeof harness>>;
  let cookie = "", other = "";
  let api: typeof import("../app/api/ai-gen/[[...path]]/route");
  let jobs: typeof import("../lib/gen/jobs");

  beforeAll(async () => {
    h = await harness();
    api = await import("../app/api/ai-gen/[[...path]]/route");
    jobs = await import("../lib/gen/jobs");
    cookie = await h.account("Teacher");
    other = await h.account("Someone else");
  });

  async function call(method: "GET" | "POST" | "PUT" | "DELETE", path: string, body?: unknown, who = cookie) {
    const form = body instanceof FormData;
    const req = new Request(`http://test/api/ai-gen/${path}`, { method, headers: { cookie: who, ...(form || body === undefined ? {} : { "content-type": "application/json" }) }, body: body === undefined ? undefined : form ? body : JSON.stringify(body) });
    const res = await api[method](req, { params: Promise.resolve({ path: path.split("?")[0].split("/") }) });
    return { status: res.status, data: await res.json() };
  }
  const ok = async (method: "GET" | "POST" | "PUT" | "DELETE", path: string, body?: unknown) => {
    const r = await call(method, path, body);
    expect(r.status, `${method} ${path}: ${JSON.stringify(r.data)}`).toBe(200);
    return r.data;
  };
  const work = async (deps = {}) => { while (await jobs.runNextJob(deps)); };
  const upload = async (name: string) => {
    const form = new FormData();
    form.set("file", new File([fixture(name)], name));
    return (await ok("POST", "sources", form)).id as string;
  };
  const project = async (body: object) => (await ok("POST", "projects", body)).id as string;
  const get = (id: string) => ok("GET", `projects/${id}`);
  const generate = async (id: string) => { await ok("POST", `projects/${id}/generate`, {}); await work(); const p = await get(id); expect(p.job.error).toBe(""); return p; };

  let sourceIds: string[] = [];
  let main = "";

  it("needs a signed-in host and refuses cross-site writes", async () => {
    expect((await call("GET", "status", undefined, "")).status).toBe(401);
    const req = new Request("http://test/api/ai-gen/projects", { method: "POST", headers: { cookie, origin: "https://evil.example", host: "test" }, body: "{}" });
    expect((await api.POST(req, { params: Promise.resolve({ path: ["projects"] }) })).status).toBe(403);
    const status = (await ok("GET", "status")) as Record<string, unknown>;
    expect(status).toMatchObject({ ready: true, provider: "anthropic" });
    expect(JSON.stringify(status)).not.toContain("secret-");
  });

  it("reads uploaded files in the background and keeps their pictures", async () => {
    sourceIds = [await upload("water.pdf"), await upload("solar.docx"), await upload("cells.pptx")];
    const bad = await upload("broken.pdf");
    await work();
    const list = await ok("GET", "sources");
    expect(list.filter((s: any) => s.status === "ready")).toHaveLength(3);
    expect(list.find((s: any) => s.id === bad)).toMatchObject({ status: "failed", error: expect.stringContaining("damaged") });
    const water = list.find((s: any) => s.id === sourceIds[0]);
    expect(water.sections[0].images[0]).toMatch(/^\/uploads\/[\w-]+\.png$/);
    expect((await h.q(`select count(*)::int n from media_assets`))[0].n).toBe(3);
    expect((await h.q(`select count(*)::int n from ai_sources where file <> ''`))[0].n).toBe(0);
    expect((await call("POST", "sources", (() => { const f = new FormData(); f.set("file", new File(["MZ"], "virus.exe")); return f; })())).status).toBe(400);
    expect((await call("GET", "sources", undefined, other)).data).toEqual([]);
    expect((await call("DELETE", `sources/${sourceIds[0]}`, undefined, other)).status).toBe(404);
  }, 60_000);

  it("outlines the material before writing anything", async () => {
    main = await project({ sourceIds, settings: { count: 9, formats: ["multiple", "truefalse", "fill"] } });
    const estimate = await ok("GET", `projects/${main}/estimate`);
    expect(estimate.input).toBeGreaterThan(500);
    expect(estimate.cost).toBeNull();
    stub.calls.length = 0;
    await ok("POST", `projects/${main}/analyse`, {});
    await work();
    const p = await get(main);
    expect(p.outline.length).toBeGreaterThan(3);
    expect(p.items).toEqual([]);
    expect(stub.calls.map((c) => c.kind)).toEqual(["outline"]);
    expect(p.usage.input).toBeGreaterThan(0);
  });

  it("writes grounded questions with references and checks each one a second time", async () => {
    stub.calls.length = 0;
    const p = await generate(main);
    expect(p.items).toHaveLength(9);
    expect(stub.calls.map((c) => c.kind)).toContain("check");
    for (const item of p.items) {
      expect(item.status).toBe("pending");
      expect(item.ref).toMatch(/^(p\.|section|slide) \d/);
      expect(item.source).toMatch(/water|solar|cells/);
      expect(item.check, `${item.question.text}: ${item.check.flags}`).toMatchObject({ state: "passed", confidence: 0.9 });
    }
    expect(new Set(p.items.map((i: any) => i.question.type))).toEqual(new Set(["multiple", "truefalse", "type"]));
    // the checker never sees which answer is marked right
    expect(stub.calls.find((c) => c.kind === "check")!.user).not.toContain('"correct"');
    // the right answer isn't always first
    expect(p.items.filter((i: any) => i.question.type === "multiple").some((i: any) => !i.question.options[0].correct)).toBe(true);
  });

  it("flags a wrong answer key and evidence that isn't in the source", async () => {
    const id = await project({ sourceIds: [sourceIds[1]], settings: { count: 2, formats: ["multiple"] } });
    Object.assign(stub.mode, { wrong: true, fakeQuote: true });
    const p = await generate(id);
    Object.assign(stub.mode, { wrong: false, fakeQuote: false });
    for (const item of p.items) {
      expect(item.check.state).toBe("review");
      expect(item.check.flags.join(" | ")).toContain("The second check chose a different answer");
      expect(item.check.flags.join(" | ")).toContain("The quoted evidence isn't in that part of the source");
    }
  });

  it("supports matching, ordering, scenario and picture questions", async () => {
    const id = await project({ sourceIds: [sourceIds[0]], settings: { count: 4, formats: ["match", "order", "scenario", "image"] } });
    stub.calls.length = 0;
    const p = await generate(id);
    const match = p.items.find((i: any) => i.question.prompts);
    expect(match.question).toMatchObject({ type: "order", prompts: ["Key 1", "Key 2", "Key 3"] });
    expect(p.items.some((i: any) => i.question.imageUrl.startsWith("/uploads/"))).toBe(true);
    expect(p.items.some((i: any) => i.style === "scenario")).toBe(true);
    expect(stub.calls.find((c) => c.kind === "write")!.images).toBe(1);
  });

  it("writes from a topic alone, and says the facts are unverified", async () => {
    const id = await project({ topic: "Volcanoes", settings: { count: 2, formats: ["multiple"] } });
    const p = await generate(id);
    expect(p.items).toHaveLength(2);
    expect(p.items[0].check.flags).toContain("No source document: verify the facts yourself");
    expect(p.items[0].check.state).toBe("review");
    expect((await call("POST", `projects/${id}/analyse`, {})).status).toBe(400);
  });

  it("keeps unreviewed questions out of the quiz", async () => {
    expect((await call("POST", `projects/${main}/save`, { publish: true })).data.error).toBe("Approve at least one question first");
    const p = await get(main);
    const [a, b, c] = p.items;
    await ok("PUT", `projects/${main}/items/${a.key}`, { status: "approved" });
    await ok("PUT", `projects/${main}/items/${c.key}`, { status: "rejected" });
    const edited = await ok("PUT", `projects/${main}/items/${b.key}`, { question: { ...b.question, text: "My own wording of this question?" } });
    expect(edited.check).toEqual({ state: "unchecked", flags: ["Edited by you since it was checked"], confidence: null });
    const saved = await ok("POST", `projects/${main}/save`, {});
    expect(saved).toMatchObject({ questions: 1, leftOut: 8 });
    const quiz = (await h.call("GET", `quizzes/${saved.id}`, undefined, cookie)).data;
    expect(quiz.status).toBe("draft");
    expect(quiz.questions[0].ai).toMatchObject({ source: a.source, ref: a.ref, check: "passed" });
    expect((await call("GET", `projects/${main}`, undefined, other)).status).toBe(404);
    expect((await call("POST", `projects/${main}/save`, {}, other)).status).toBe(404);
  });

  it("bulk approves, adds a question by hand, publishes and is playable; sources never reach players", async () => {
    let p = await get(main);
    await ok("POST", `projects/${main}/bulk`, { keys: p.items.filter((i: any) => i.status === "pending").map((i: any) => i.key), action: "approve" });
    const manual = await ok("POST", `projects/${main}/items`, h.question("A question I wrote", { options: [{ text: "yes", correct: true }, { text: "no", correct: false }] }));
    await ok("PUT", `projects/${main}/items/${manual.key}`, { status: "approved" });
    const saved = await ok("POST", `projects/${main}/save`, { publish: true });
    expect(saved.questions).toBe(9);

    const game = await h.call("POST", "games", { quizId: saved.id }, cookie);
    expect(game.status, JSON.stringify(game.data)).toBe(200);
    const host = await h.host(cookie, game.data.gameId);
    const players = [await host.join("Asha"), await host.join("Ravi")];
    await host.command("start");
    await host.ask(players, [true, false]);
    await h.until(host.socket, (v) => v.phase === "reveal");
    expect(players[0].state.score).toBeGreaterThan(0);
    expect(players[1].state.score).toBe(0);
    for (const s of [...players, host.socket]) expect(JSON.stringify(s.state)).not.toMatch(/"quote"|"ai":/);
    const [g] = await h.q(`select snapshot from game_sessions where id=$1`, [game.data.gameId]);
    expect(JSON.stringify(g.snapshot)).not.toContain('"quote"');

    // copying a public quiz must not carry the author's source excerpts with it
    await h.q(`update quizzes set visibility='public' where id=$1`, [saved.id]);
    const copy = await h.call("POST", `public/${saved.id}/copy`, {}, other);
    expect(JSON.stringify((await h.call("GET", `quizzes/${copy.data.id}`, undefined, other)).data)).not.toContain('"quote"');
  }, 60_000);

  it("doesn't overwrite a quiz that was edited in the studio after saving", async () => {
    const first = (await get(main)).quizId;
    await h.q(`update quizzes set updated_at = now() + interval '1 minute' where id=$1`, [first]);
    const again = await ok("POST", `projects/${main}/save`, {});
    expect(again.keptEarlier).toBe(true);
    expect(again.id).not.toBe(first);
  });

  it("translates, keeping the answer key, and asks for review again", async () => {
    const before = (await get(main)).items;
    await ok("POST", `projects/${main}/action`, { action: "translate", language: "Kannada", secondLanguage: "", keys: [before[0].key] });
    await work();
    const p = await get(main);
    expect(p.items[0].question.text).toBe(`[Kannada] ${before[0].question.text}`);
    expect(p.items[0].question.options.map((o: any) => o.correct).slice(0, before[0].question.options.length)).toEqual(before[0].question.options.map((o: any) => o.correct));
    expect(p.items[0].status).toBe("pending");
    expect(p.items[0].check.flags[0]).toContain("Translated");
    expect(p.items[1]).toEqual(before[1]);
  });

  it("refines on request without touching approved questions, and keeps versions", async () => {
    let p = await get(main);
    const approved = p.items.filter((i: any) => i.status === "approved");
    await ok("PUT", `projects/${main}/items/${p.items[0].key}`, { status: "approved" });
    await ok("PUT", `projects/${main}/items/${p.items[1].key}`, { status: "pending" });
    const before = (await get(main)).items;
    await ok("POST", `projects/${main}/action`, { action: "refine", instruction: "Make the questions harder and add 2 more" });
    await work();
    p = await get(main);
    expect(p.job.error).toBe("");
    for (const was of before.filter((i: any) => i.status === "approved")) expect(p.items.find((i: any) => i.key === was.key)).toEqual(was);
    expect(p.items.find((i: any) => i.key === before[1].key).question.text).not.toBe(before[1].question.text);
    expect(p.items.length).toBe(before.length + 2);
    expect(p.notes.join(" ")).toContain(`${approved.length} approved`);
    const version = p.versions.find((v: any) => v.label.startsWith("Before: Make the questions harder"));
    await ok("POST", `projects/${main}/restore`, { versionId: version.id });
    expect((await get(main)).items).toEqual(before);
  });

  it("regenerates one question or only its wrong answers", async () => {
    let p = await get(main);
    const item = p.items.find((i: any) => i.question.type === "multiple" && i.sourceId);
    await ok("POST", `projects/${main}/action`, { action: "distractors", key: item.key });
    await work();
    let next = (await get(main)).items.find((i: any) => i.key === item.key);
    expect(next.question.text).toBe(item.question.text);
    expect(next.question.options.filter((o: any) => o.correct)).toEqual(item.question.options.filter((o: any) => o.correct));
    expect(next.question.options.map((o: any) => o.text)).toContain("Fresh wrong one");
    await ok("POST", `projects/${main}/action`, { action: "regenerate", key: item.key });
    await work();
    next = (await get(main)).items.find((i: any) => i.key === item.key);
    expect(next.question.text).not.toBe(item.question.text);
    expect(next.status).toBe("pending");
  });

  it("locks edits while a job runs, and can cancel it", async () => {
    const id = await project({ topic: "Rocks", settings: { count: 1 } });
    await ok("POST", `projects/${id}/generate`, {});
    expect((await call("POST", `projects/${id}/generate`, {})).status).toBe(409);
    expect((await call("POST", `projects/${id}/items`, h.question("x"))).status).toBe(409);
    await ok("POST", `projects/${id}/cancel`, {});
    stub.calls.length = 0;
    await work();
    expect(stub.calls).toHaveLength(0);
    expect((await get(id)).job.status).toBe("cancelled");
  });

  it("resumes a failed job without paying again for finished steps", async () => {
    const id = await project({ topic: "Stars", settings: { count: 25, formats: ["multiple"] } });
    await ok("POST", `projects/${id}/generate`, {});
    // the first batch of ten is written, then the service goes down
    stub.calls.length = 0;
    const first = jobs.runNextJob();
    while (!stub.calls.length) await new Promise((r) => setTimeout(r, 1));
    stub.fail.push(503, 503, 503);
    await first;
    let p = await get(id);
    expect(p.job).toMatchObject({ status: "failed", error: expect.stringContaining("didn't respond") });
    expect(p.items).toEqual([]);
    stub.calls.length = 0;
    await ok("POST", `projects/${id}/retry`, {});
    await work();
    p = await get(id);
    expect(p.items).toHaveLength(25);
    expect(stub.calls.filter((c) => c.kind === "write")).toHaveLength(2);
  });

  it("keeps the questions when only the second check fails", async () => {
    const id = await project({ topic: "Trees", settings: { count: 2, formats: ["multiple"] } });
    await ok("POST", `projects/${id}/generate`, {});
    stub.calls.length = 0;
    const run = jobs.runNextJob();
    while (!stub.calls.length) await new Promise((r) => setTimeout(r, 1));
    stub.fail.push(401);
    await run;
    const p = await get(id);
    expect(p.items).toHaveLength(2);
    expect(p.items[0].check).toMatchObject({ state: "unchecked", flags: expect.arrayContaining(["The second check didn't run"]) });
  });

  it("reads websites and existing quizzes as material", async () => {
    const site = createServer((req, res) => req.url === "/robots.txt" ? res.writeHead(404).end() : res.writeHead(200, { "content-type": "text/html" }).end(`<title>Frogs</title><p>${"Frogs lay their eggs in water where tadpoles hatch. ".repeat(4)}</p>`));
    await new Promise<void>((r) => site.listen(0, "127.0.0.1", r));
    const url = (await ok("POST", "sources", { kind: "url", url: `http://127.0.0.1:${(site.address() as AddressInfo).port}/frogs` })).id;
    await work({ web: { blocked: () => false, ports: () => true } });
    expect((await ok("GET", "sources")).find((s: any) => s.id === url)).toMatchObject({ status: "ready", name: "Frogs" });
    const blockedUrl = (await ok("POST", "sources", { kind: "url", url: "http://127.0.0.1/secret" })).id;
    await work();
    expect((await ok("GET", "sources")).find((s: any) => s.id === blockedUrl)).toMatchObject({ status: "failed", error: "That address is on a private network" });
    site.close();

    const quizId = await h.quiz(cookie, 3);
    const fromQuiz = (await ok("POST", "sources", { kind: "quiz", quizId })).id;
    expect((await ok("GET", "sources")).find((s: any) => s.id === fromQuiz).sections).toHaveLength(3);
    expect((await call("POST", "sources", { kind: "quiz", quizId }, other)).status).toBe(404);
    expect((await call("POST", "projects", { sourceIds: [fromQuiz] }, other)).status).toBe(409);
    expect((await ok("POST", "sources", { kind: "text", text: "The mitochondria release energy from glucose in every living cell." })).id).toBeTruthy();
  });

  it("stops at the daily token limit before calling the model", async () => {
    process.env.AI_DAILY_TOKENS = "10";
    const id = await project({ topic: "Clouds" });
    stub.calls.length = 0;
    expect((await call("POST", `projects/${id}/generate`, {})).data.error).toContain("today's AI limit");
    expect(stub.calls).toHaveLength(0);
    delete process.env.AI_DAILY_TOKENS;
  });
});
