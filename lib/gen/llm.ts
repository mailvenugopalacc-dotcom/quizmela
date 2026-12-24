/**
 * One way to ask any model for JSON. Keys come from the server's environment and never leave it.
 * Every reply is checked against a zod schema; transport errors are retried, a malformed reply is asked for once more.
 */
import { z } from "zod";

export class AiError extends Error {}

export type Image = { label: string; mime: string; base64: string };
export type Usage = { provider: string; model: string; input: number; output: number };
export type Ask<T> = { system: string; user: string; schema: z.ZodType<T>; images?: Image[]; maxTokens?: number; role?: "writer" | "checker"; onUsage?: (u: Usage) => unknown };

type Provider = "anthropic" | "openai" | "gemini";
const KEY: Record<Provider, string> = { anthropic: "ANTHROPIC_API_KEY", openai: "OPENAI_API_KEY", gemini: "GEMINI_API_KEY" };
const DEFAULT_MODEL: Partial<Record<Provider, string>> = { anthropic: "claude-sonnet-5-6" };
const env = (k: string) => process.env[k] || undefined;

/** The writer is AI_PROVIDER/AI_MODEL. The checker can be a different one, for a more independent second opinion. */
export function choice(role: "writer" | "checker" = "writer") {
  const own = role === "checker" && !!env("AI_CHECK_PROVIDER");
  const name = (own ? env("AI_CHECK_PROVIDER") : env("AI_PROVIDER")) ?? "anthropic";
  if (!(name in KEY)) throw new AiError(`Unknown AI provider "${name}". Use anthropic, openai or gemini.`);
  const provider = name as Provider;
  const model = (role === "checker" ? env("AI_CHECK_MODEL") : undefined) ?? (own ? undefined : env("AI_MODEL")) ?? DEFAULT_MODEL[provider];
  return { provider, model: model ?? "", key: env(KEY[provider]) ?? "" };
}

export function setup(): { ready: boolean; provider: string; model: string; problem: string } {
  try {
    for (const role of ["writer", "checker"] as const) {
      const c = choice(role);
      if (!c.key) return { ready: false, provider: c.provider, model: c.model, problem: `AI generation isn't set up. Add ${KEY[c.provider]} on the server.` };
      if (!c.model) return { ready: false, provider: c.provider, model: "", problem: `Set AI_MODEL${role === "checker" ? " / AI_CHECK_MODEL" : ""} on the server for ${c.provider}.` };
    }
    const c = choice();
    return { ready: true, provider: c.provider, model: c.model, problem: "" };
  } catch (e) {
    return { ready: false, provider: "", model: "", problem: (e as Error).message };
  }
}

/** Rough size before anything is sent. Indic and CJK scripts use more tokens per character than Latin. */
export function tokens(text: string): number {
  const wide = text.match(/[^\u0000-\u024f]/g)?.length ?? 0;
  return Math.ceil((text.length - wide) / 4 + wide / 1.5);
}

/** Prices change often, so they are yours to set (per million tokens). Without them we show tokens only. */
export function cost(input: number, output: number): number | null {
  const i = Number(env("AI_PRICE_INPUT")), o = Number(env("AI_PRICE_OUTPUT"));
  return i >= 0 && o >= 0 && env("AI_PRICE_INPUT") && env("AI_PRICE_OUTPUT") ? (input * i + output * o) / 1e6 : null;
}

type Raw = { data: unknown; input: number; output: number; cut: boolean };

async function send(url: string, headers: Record<string, string>, body: unknown): Promise<any> {
  const tries = 3;
  for (let n = 1; ; n++) {
    let res: Response | null = null;
    try {
      res = await fetch(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(body), signal: AbortSignal.timeout(Number(env("AI_TIMEOUT_MS") ?? 180_000)) });
    } catch (e) {
      // a timed-out request may still have been billed, so it isn't sent again
      if ((e as Error).name === "TimeoutError") throw new AiError("The AI service took too long. Try fewer questions.");
    }
    if (res?.ok) return res.json().catch(() => { throw new AiError("The AI reply couldn't be read. Try again."); });
    if (res?.status === 401 || res?.status === 403) throw new AiError("The AI key was rejected");
    if (res && res.status < 500 && res.status !== 429 && res.status !== 408) throw new AiError(`The AI service refused the request (${res.status}). Check the model name.`);
    if (n >= tries) throw new AiError(res?.status === 429 ? "The AI service is rate limiting. Try again shortly." : "The AI service didn't respond. Try again.");
    const wait = Number(res?.headers.get("retry-after")) * 1000 || Number(env("AI_RETRY_MS") ?? 1500) * n;
    await new Promise((r) => setTimeout(r, Math.min(wait, 20_000)));
  }
}

/** Some models wrap JSON in prose or a code fence. */
export function readJson(text: string): unknown {
  const a = text.indexOf("{"), b = text.lastIndexOf("}");
  if (a < 0 || b < a) return undefined;
  try { return JSON.parse(text.slice(a, b + 1)); } catch { return undefined; }
}

async function call(c: ReturnType<typeof choice>, ask: Ask<unknown>, schema: object, note: string): Promise<Raw> {
  const images = ask.images ?? [];
  const max = ask.maxTokens ?? 8000;
  const user = ask.user + note;
  if (c.provider === "anthropic") {
    const content = [...images.flatMap((i) => [{ type: "text", text: `Image ${i.label}:` }, { type: "image", source: { type: "base64", media_type: i.mime, data: i.base64 } }]), { type: "text", text: user }];
    const body = await send(`${env("ANTHROPIC_BASE_URL") ?? "https://api.anthropic.com"}/v1/messages`, { "x-api-key": c.key, "anthropic-version": "2023-06-01" },
      { model: c.model, max_tokens: max, system: ask.system, tools: [{ name: "save_result", description: "Return the result.", input_schema: schema }], tool_choice: { type: "tool", name: "save_result" }, messages: [{ role: "user", content }] });
    return { data: body.content?.find((x: any) => x.type === "tool_use")?.input, input: body.usage?.input_tokens ?? 0, output: body.usage?.output_tokens ?? 0, cut: body.stop_reason === "max_tokens" };
  }
  const shape = `\n\nReply with only a JSON object matching this JSON Schema:\n${JSON.stringify(schema)}`;
  if (c.provider === "openai") {
    const content = [{ type: "text", text: user + shape }, ...images.flatMap((i) => [{ type: "text", text: `Image ${i.label}:` }, { type: "image_url", image_url: { url: `data:${i.mime};base64,${i.base64}` } }])];
    const body = await send(`${env("OPENAI_BASE_URL") ?? "https://api.openai.com/v1"}/chat/completions`, { authorization: `Bearer ${c.key}` },
      { model: c.model, max_completion_tokens: max, response_format: { type: "json_object" }, messages: [{ role: "system", content: ask.system }, { role: "user", content }] });
    const first = body.choices?.[0];
    return { data: readJson(first?.message?.content ?? ""), input: body.usage?.prompt_tokens ?? 0, output: body.usage?.completion_tokens ?? 0, cut: first?.finish_reason === "length" };
  }
  const parts = [{ text: user + shape }, ...images.flatMap((i) => [{ text: `Image ${i.label}:` }, { inline_data: { mime_type: i.mime, data: i.base64 } }])];
  const body = await send(`${env("GEMINI_BASE_URL") ?? "https://generativelanguage.googleapis.com/v1beta"}/models/${encodeURIComponent(c.model)}:generateContent`, { "x-goog-api-key": c.key },
    { systemInstruction: { parts: [{ text: ask.system }] }, contents: [{ role: "user", parts }], generationConfig: { responseMimeType: "application/json", maxOutputTokens: max } });
  const first = body.candidates?.[0];
  return { data: readJson((first?.content?.parts ?? []).map((p: any) => p.text ?? "").join("")), input: body.usageMetadata?.promptTokenCount ?? 0, output: body.usageMetadata?.candidatesTokenCount ?? 0, cut: first?.finishReason === "MAX_TOKENS" };
}

export async function ask<T>(a: Ask<T>): Promise<T> {
  const c = choice(a.role);
  if (!c.key) throw new AiError(setup().problem);
  const schema = z.toJSONSchema(a.schema, { io: "input" }) as Record<string, unknown>;
  delete schema.$schema;
  let note = "";
  for (let n = 1; n <= 2; n++) {
    const raw = await call(c, a, schema, note);
    await a.onUsage?.({ provider: c.provider, model: c.model, input: raw.input, output: raw.output });
    if (raw.cut) throw new AiError("The AI reply was cut off. Ask for fewer questions at once.");
    const parsed = a.schema.safeParse(raw.data);
    if (parsed.success) return parsed.data;
    note = `\n\nYour last reply did not match the required structure (${parsed.error.issues.slice(0, 3).map((i) => `${i.path.join(".")}: ${i.message}`).join("; ")}). Return the full corrected result.`;
  }
  throw new AiError("The AI reply couldn't be read. Try again.");
}
