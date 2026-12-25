/**
 * A stand-in model for tests, speaking the three providers' wire formats.
 * It reads the <source> text in the prompt and writes questions from it, so grounding and the blind second check do real work.
 */
import { createServer } from "node:http";
import type { AddressInfo } from "node:net";

export type Stub = {
  url: string; calls: { provider: string; kind: string; system: string; user: string; images: number; headers: Record<string, unknown> }[];
  /** queued failures, used before normal replies: a status code, "garbage" or "slow" */
  fail: (number | "garbage" | "slow")[];
  /** wrong = the writer marks the wrong answer; fakeQuote = it cites text that isn't there */
  mode: { wrong: boolean; fakeQuote: boolean };
  close: () => void;
};

const sources = (user: string) => [...user.matchAll(/<source id="[^"]*" ref="([^"]*)">\n([\s\S]*?)\n<\/source>/g)].map((m) => ({ ref: m[1], text: m[2] }));
/** Sentences long enough to ask about. */
const sentences = (text: string) => text.split(/\n|(?<=[.।])\s+/).map((s) => s.trim()).filter((s) => s.split(" ").length >= 4 && !s.startsWith("["));
const last = (s: string) => s.replace(/[.।]+$/, "").split(" ").pop()!;
const stem = (s: string) => s.replace(/[.।]+$/, "").split(" ").slice(0, -1).join(" ");
let serial = 0;

function write(user: string, mode: Stub["mode"]) {
  const count = Number(/Write (\d+) quiz question/.exec(user)?.[1] ?? 1);
  const formats = (/Use only these formats: ([^.]+)\./.exec(user)?.[1] ?? "multiple").split(", ");
  const taken = new Set([...user.matchAll(/^- (.*)$/gm)].map((m) => m[1]));
  const pool = sources(user).flatMap((s) => sentences(s.text).map((t) => ({ ref: s.ref, t })));
  const fresh = pool.filter((x) => ![...taken].some((q) => q.includes(stem(x.t))));
  const questions = [];
  for (let i = 0; i < count; i++) {
    const format = formats[i % formats.length];
    const x = fresh[i] ?? pool[i % (pool.length || 1)];
    const topicQ = !x;
    const n = ++serial;
    const answer = x ? last(x.t) : `answer${n}`;
    const q: any = {
      format, text: x ? `Complete this from the lesson: ${stem(x.t)} ...` : `Topic question number ${n} about something ${"abcdefghij"[n % 10].repeat(6)}`,
      options: [], accepted: [], pairs: [], items: [], explanation: "Because the material says so.", difficulty: "intermediate", bloom: "understanding", style: format === "scenario" ? "scenario" : "standard",
      topic: "Lesson", ref: topicQ ? "" : x.ref, quote: topicQ ? "" : mode.fakeQuote ? "this sentence is nowhere in the material" : x.t, image: "",
    };
    if (format === "truefalse") { q.text = `True or false: ${x?.t ?? q.text}`; q.options = [{ text: "True", correct: !mode.wrong }, { text: "False", correct: mode.wrong }]; }
    else if (format === "fill") { q.text = `${x ? stem(x.t) : q.text} ____`; q.accepted = [answer]; }
    else if (format === "type") q.accepted = [answer];
    else if (format === "match") { q.text = `Match each item (set ${n})`; q.pairs = [1, 2, 3].map((k) => ({ prompt: `Key ${k}`, answer: `Value ${k} of ${n}` })); }
    else if (format === "order") { q.text = `Put these in order (set ${n})`; q.items = [1, 2, 3].map((k) => `Step ${k} of ${n}`); }
    else {
      const wrongs = [`Not ${answer} ${n}`, `Other ${n}`, `Never ${n}`];
      q.options = [answer, ...wrongs].map((t, k) => ({ text: t, correct: mode.wrong ? k === 1 : k === 0 || (format === "multiselect" && k === 1) }));
      if (format === "image") q.image = "i1";
    }
    questions.push(q);
  }
  return { questions };
}

/** Answers blind, from the source text alone. */
function check(user: string) {
  const list = JSON.parse(/\n\n(\[[\s\S]*\])\n\n/.exec(user + "\n\n")![1]);
  const all = sources(user).flatMap((s) => sentences(s.text));
  return {
    results: list.map((q: any) => {
      const sentence = all.find((t) => q.question.includes(stem(t)) || q.question.includes(t));
      let answer: string[] = [];
      let supported = !!sentence;
      if (q.format === "truefalse") answer = [q.options.find((o: any) => o.text === "True").id];
      else if (q.format === "type") answer = [sentence ? last(sentence) : /answer\d+/.exec(q.question)?.[0] ?? ""];
      else if (q.format === "order" || q.format === "match") { answer = q.options.map((o: any) => o.id).sort(); supported = true; }
      else answer = q.options.filter((o: any) => (sentence ? o.text === last(sentence) : /^answer\d+$/.test(o.text)) || (q.format === "multiselect" && /^Not /.test(o.text))).map((o: any) => o.id);
      return { key: q.key, answer, supported: !sources(user).length || supported, ambiguous: false, problems: [], confidence: 0.9 };
    }),
  };
}

function reply(kind: string, user: string, mode: Stub["mode"]) {
  if (kind === "outline") return { topics: sources(user).map((s) => ({ name: sentences(s.text)[0]?.slice(0, 30) ?? s.ref, subtopics: [], refs: [s.ref], points: sentences(s.text).slice(0, 3).map((text) => ({ kind: "fact", text })) })) };
  if (kind === "write") return write(user, mode);
  if (kind === "check") return check(user);
  if (kind === "translate") {
    const items = JSON.parse(/<source>\n([\s\S]*)\n<\/source>/.exec(user)![1]);
    const lang = /into (\S+?)\./.exec(user)?.[1] ?? /bilingual: (\S+) first, then (\S+)/.exec(user)?.[2] ?? "X";
    const t = (s: string) => `[${lang}] ${s}`;
    return { items: items.map((i: any) => ({ key: i.key, text: t(i.text), options: i.options.map(t), prompts: i.prompts.map(t), explanation: t(i.explanation) })) };
  }
  if (kind === "plan") {
    const list = JSON.parse(/Questions:\n([\s\S]*)$/.exec(user)![1]);
    const text = /Request: (.*)/.exec(user)![1];
    return {
      remove: /remove/i.test(text) ? [list.at(-1).key] : [], rewrite: /harder|rewrite/i.test(text) ? list.map((x: any) => x.key) : [], rewriteInstruction: "Make it harder",
      add: Number(/add (\d+)/i.exec(text)?.[1] ?? 0), addInstruction: "", addRefs: [], translateTo: /translate into (\w+)/i.exec(text)?.[1] ?? "", reply: "Done as asked.",
    };
  }
  if (kind === "analytics") {
    const data = JSON.parse(/Data:\n([\s\S]*?)\n\nQuestion:/.exec(user)![1]);
    const invented = /invent/i.test(user.split("Question:").pop()!) ? " The average was 97.3 percent." : "";
    return { answer: `Player 1 did best. Overall accuracy is ${data.overall.accuracyPercent} percent.${invented}`, figures: [`${data.overall.gradedAnswers} graded answers`], cautions: ["Small sample."] };
  }
  if (kind === "wrong") return { wrong: ["Fresh wrong one", "Fresh wrong two", "Fresh wrong three"] };
  return { title: "Stub quiz", questions: [{ text: "Is water wet?", options: ["True", "False"], correctIndex: 0, explanation: "" }] };
}

const kindOf = (props: Record<string, any>) =>
  "topics" in props ? "outline" : "results" in props ? "check" : "items" in props ? "translate" : "remove" in props ? "plan" : "wrong" in props ? "wrong"
    : "cautions" in props ? "analytics"
    : props.questions?.items?.properties?.format ? "write" : "legacy";

export async function aiStub(): Promise<Stub> {
  const stub = { calls: [], fail: [], mode: { wrong: false, fakeQuote: false } } as unknown as Stub;
  const server = createServer(async (req, res) => {
    let raw = "";
    for await (const c of req) raw += c;
    const body = JSON.parse(raw);
    const provider = req.url!.includes("/messages") ? "anthropic" : req.url!.includes("/chat/completions") ? "openai" : "gemini";
    const parts = provider === "anthropic" ? body.messages[0].content : provider === "openai" ? body.messages[1].content : body.contents[0].parts;
    const user: string = parts.map((p: any) => p.text ?? "").filter((t: string) => !/^Image .*:$/.test(t)).join("\n");
    const images = parts.filter((p: any) => p.type === "image" || p.type === "image_url" || p.inline_data).length;
    const system = provider === "anthropic" ? body.system : provider === "openai" ? body.messages[0].content : body.systemInstruction.parts[0].text;
    const schema = provider === "anthropic" ? body.tools[0].input_schema : JSON.parse(user.split("matching this JSON Schema:\n")[1].split("\n")[0]);
    const clean = user.split("\n\nReply with only a JSON object")[0];
    const kind = kindOf(schema.properties);
    stub.calls.push({ provider, kind, system, user: clean, images, headers: req.headers });
    const failure = stub.fail.shift();
    if (typeof failure === "number") return void res.writeHead(failure, { "retry-after": "0.01" }).end("{}");
    if (failure === "slow") await new Promise((r) => setTimeout(r, 1500));
    const data: unknown = failure === "garbage" ? { nonsense: true } : reply(kind, clean, stub.mode);
    const usage = { in: Math.ceil(user.length / 4), out: Math.ceil(JSON.stringify(data).length / 4) };
    res.setHeader("content-type", "application/json");
    res.end(JSON.stringify(provider === "anthropic" ? { content: [{ type: "tool_use", input: data }], usage: { input_tokens: usage.in, output_tokens: usage.out }, stop_reason: "tool_use" }
      : provider === "openai" ? { choices: [{ message: { content: "```json\n" + JSON.stringify(data) + "\n```" }, finish_reason: "stop" }], usage: { prompt_tokens: usage.in, completion_tokens: usage.out } }
      : { candidates: [{ content: { parts: [{ text: JSON.stringify(data) }] }, finishReason: "STOP" }], usageMetadata: { promptTokenCount: usage.in, candidatesTokenCount: usage.out } }));
  });
  await new Promise<void>((r) => server.listen(0, "127.0.0.1", r));
  stub.url = `http://127.0.0.1:${(server.address() as AddressInfo).port}`;
  stub.close = () => { server.closeAllConnections(); server.close(); };
  return stub;
}
