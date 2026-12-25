/** The AI generator's API. Hosts only; everything is scoped to the signed-in owner. */
import { z } from "zod";
import { userFromCookie } from "../../../../lib/auth";
import { MAX_FILE, OCR_LANGUAGES } from "../../../../lib/gen/extract";
import * as gen from "../../../../lib/gen/store";
import { retryJob } from "../../../../lib/gen/jobs";
import { sameOrigin } from "../../../../lib/http";
import { log, newId } from "../../../../lib/log";
import { MediaError } from "../../../../lib/media";
import { limited } from "../../../../lib/security";
import { questionSchema } from "../../../../lib/validate";

const json = (data: unknown, status = 200) => Response.json(data, { status });
const fail = (status: number, error: string) => json({ error }, status);
const uuid = (s?: string) => !!s && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const HOUR = 3_600_000;

const textSource = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("text"), name: z.string().max(200).default(""), text: z.string() }),
  z.object({ kind: z.literal("url"), url: z.string().trim().max(2000) }),
  z.object({ kind: z.literal("quiz"), quizId: z.string().uuid() }),
]);

async function addSource(req: Request, owner: string) {
  if (limited(`aisrc:${owner}`, 60, HOUR)) return fail(429, "Too many uploads. Try again later.");
  if (req.headers.get("content-type")?.startsWith("multipart/")) {
    if (Number(req.headers.get("content-length")) > MAX_FILE + 1024 * 1024) return fail(413, "Files must be 25 MB or smaller");
    const form = await req.formData();
    const file = form.get("file");
    if (!(file instanceof File)) return fail(400, "Choose a file");
    const language = z.enum(Object.keys(OCR_LANGUAGES) as [keyof typeof OCR_LANGUAGES]).catch("English").parse(form.get("language"));
    return json(await gen.addFile(owner, file.name, new Uint8Array(await file.arrayBuffer()), language));
  }
  const body = textSource.parse(await req.json());
  if (body.kind === "text") return json(await gen.addText(owner, body.name, body.text));
  if (body.kind === "url") return json(await gen.addUrl(owner, body.url));
  return json(await gen.addQuiz(owner, body.quizId));
}

async function route(req: Request, p: string[]): Promise<Response> {
  const method = req.method;
  if (method !== "GET") {
    if (!sameOrigin(req.headers.get("origin"), req.headers.get("host"))) return fail(403, "Cross-site request refused");
  }
  const user = await userFromCookie(req.headers.get("cookie"));
  if (!user) return fail(401, "Please sign in");
  const [area, id, sub, key] = p;
  const me = user.id;

  if (area === "status" && method === "GET") return json(await gen.status(me));

  if (area === "sources") {
    if (!id && method === "GET") return json(await gen.listSources(me));
    if (!id && method === "POST") return addSource(req, me);
    if (uuid(id) && method === "DELETE") { await gen.deleteSource(me, id); return json({ ok: true }); }
  }

  if (area === "projects" && !id) {
    if (method === "GET") return json(await gen.listProjects(me));
    if (method === "POST") return json(await gen.createProject(me, gen.projectInput.parse(await req.json())));
  }

  if (area === "projects" && uuid(id)) {
    if (!sub) {
      if (method === "GET") return json(await gen.getProject(me, id));
      if (method === "PUT") { await gen.updateProject(me, id, await req.json()); return json({ ok: true }); }
      if (method === "DELETE") { await gen.deleteProject(me, id); return json({ ok: true }); }
    }
    if (sub === "estimate" && method === "GET") return json(await gen.estimateFor(me, id));
    if (sub === "items" && key && method === "PUT") return json(await gen.updateItem(me, id, key, gen.itemPatch.parse(await req.json())));
    if (method !== "POST") return fail(404, "Not found");
    if (sub === "items") return json(await gen.addItem(me, id, questionSchema.parse(await req.json())));
    if (sub === "bulk") return json(await gen.bulk(me, id, gen.bulkInput.parse(await req.json())));
    if (sub === "restore") { await gen.restore(me, id, z.object({ versionId: z.number().int() }).parse(await req.json()).versionId); return json({ ok: true }); }
    if (sub === "cancel") { await gen.cancelJob(me, id); return json({ ok: true }); }
    if (sub === "save") return json(await gen.saveAsQuiz(me, id, gen.saveInput.parse(await req.json())));
    if (sub === "analyse" || sub === "generate" || sub === "action" || sub === "retry") {
      if (limited(`aigen:${me}`, 60, HOUR)) return fail(429, "Too many AI requests this hour. Try again later.");
      if (sub === "analyse") return json({ jobId: await gen.startAnalyse(me, id) });
      if (sub === "generate") return json({ jobId: await gen.startGenerate(me, id) });
      if (sub === "retry") { await retryJob(me, id); return json({ ok: true }); }
      return json({ jobId: await gen.startAction(me, id, gen.actionInput.parse(await req.json())) });
    }
  }
  return fail(404, "Not found");
}

async function handle(req: Request, ctx: { params: Promise<{ path?: string[] }> }) {
  try {
    return await route(req, (await ctx.params).path ?? []);
  } catch (e) {
    if (e instanceof z.ZodError) return fail(400, e.issues[0]?.message ?? "Invalid input");
    if (e instanceof gen.Refused || e instanceof MediaError) return fail(e.status, e.message);
    if (e instanceof gen.ExtractError) return fail(400, e.message);
    if (e instanceof SyntaxError) return fail(400, "Invalid request");
    const ref = newId().slice(0, 8);
    log("error", { ref, path: new URL(req.url).pathname, message: (e as Error).message, stack: (e as Error).stack }, "error");
    return fail(500, `Something went wrong (reference ${ref})`);
  }
}
export { handle as GET, handle as POST, handle as PUT, handle as DELETE };
