/** Analytics API. Signed-in users only; a host reads their own games, a player reads their own answers. */
import { z } from "zod";
import { askAssistant, estimate, SUGGESTIONS } from "../../../../lib/analytics/ask";
import { reportCsv, reportXlsx } from "../../../../lib/analytics/export";
import * as cls from "../../../../lib/analytics/groups";
import { THRESHOLDS } from "../../../../lib/analytics/insights";
import * as data from "../../../../lib/analytics/query";
import { buildReport, REPORTS, type ReportType } from "../../../../lib/analytics/report";
import { revisionQuiz } from "../../../../lib/analytics/revision";
import { userFromCookie } from "../../../../lib/auth";
import { q } from "../../../../lib/db";
import { AiError, setup } from "../../../../lib/gen/llm";
import { sameOrigin } from "../../../../lib/http";
import { log, newId } from "../../../../lib/log";
import { limited } from "../../../../lib/security";

const json = (value: unknown, status = 200) => Response.json(value, { status, headers: { "cache-control": "no-store" } });
const fail = (status: number, error: string) => json({ error }, status);
const uuid = (s?: string) => !!s && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);
const name = z.object({ name: z.string().trim().min(1, "Enter a name").max(60) });
const members = z.object({ members: z.array(z.object({ person: z.string().max(60).optional(), name: z.string().max(100) })).min(1).max(200) });
const assignment = z.object({ quizId: z.string().uuid(), due: z.string().regex(/^\d{4}-\d{2}-\d{2}$/).nullable().default(null) });
const question = z.object({ question: z.string().trim().min(3, "Type a question").max(500) });
const threshold = z.object({ gap: z.coerce.number().min(1).max(99).default(THRESHOLDS.gap), strong: z.coerce.number().min(1).max(100).default(THRESHOLDS.strong) });

async function route(req: Request, p: string[]): Promise<Response> {
  const method = req.method;
  if (method !== "GET") {
    if (!sameOrigin(req.headers.get("origin"), req.headers.get("host"))) return fail(403, "Cross-site request refused");
  }
  const user = await userFromCookie(req.headers.get("cookie"));
  if (!user) return fail(401, "Please sign in");
  const me = user.id;
  const search = Object.fromEntries([...new URL(req.url).searchParams].filter(([, v]) => v !== ""));
  const f = data.filterSchema.parse(search);
  const [area, id, sub] = p;
  if (limited(`analytics:${me}`, 600)) return fail(429, "Too many requests. Wait a minute.");

  if (method === "GET") {
    if (area === "me") return json({ ...(await cls.mine(me)), organisation: await cls.organisation(me) });
    if (area === "choices") return json({ ...(await data.choices(me)), tournaments: await q(`select id,name from tournaments where organizer_id=$1 order by created_at desc limit 50`, [me]) });
    if (area === "live" && uuid(id)) {
      const panel = await data.live(me, id);
      return panel ? json(panel) : fail(404, "Game not found");
    }
    if (area === "overview") {
      const [overview, games, bands] = [await data.overview(me, f), await data.sessions(me, f), await data.scoreBands(me, f)];
      return json({ overview, sessions: games, bands, quizzes: await data.quizzes(me, f) });
    }
    if (area === "questions") return json(await data.questions(me, f));
    if (area === "people" && !id) return json(await data.people(me, f, z.coerce.number().int().min(0).max(1000).catch(0).parse(search.page)));
    if (area === "people" && id) {
      const person = await data.person(me, decodeURIComponent(id), f);
      return person ? json(person) : fail(404, "No games for that player in this selection");
    }
    if (area === "topics") return json({ topics: await data.topics(me, f, threshold.parse(search)) });
    if (area === "classes" && !id) return json({ classes: await cls.list(me) });
    if (area === "classes" && uuid(id)) return json(await cls.detail(me, id, f));
    if (area === "ask") {
      const s = setup();
      return json({ ready: s.ready, problem: s.problem, suggestions: SUGGESTIONS, estimate: search.question ? await estimate(me, search.question.slice(0, 500), f) : null });
    }
    if (area === "report" && id && id in REPORTS) {
      if (sub && sub !== "csv" && sub !== "xlsx") return fail(404, "Not found");
      const report = await buildReport(me, id as ReportType, f);
      if (!sub) return json(report);
      const file = `quizmela-${id}-report.${sub}`;
      const headers = { "content-disposition": `attachment; filename="${file}"`, "cache-control": "no-store", "content-type": sub === "csv" ? "text/csv; charset=utf-8" : "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" };
      return new Response(sub === "csv" ? reportCsv(report) : (reportXlsx(report) as BodyInit), { headers });
    }
    return fail(404, "Not found");
  }

  if (area === "revision" && method === "POST") return json(await revisionQuiz(me, f));

  if (area === "ask" && method === "POST") {
    if (limited(`aiask:${me}`, 30, 3_600_000)) return fail(429, "Too many questions this hour. Try again later.");
    return json(await askAssistant(me, question.parse(await req.json()).question, f));
  }

  if (area === "classes") {
    if (!id && method === "POST") return json(await cls.create(me, name.parse(await req.json()).name));
    if (!uuid(id)) return fail(404, "Not found");
    if (!sub) {
      if (method === "PUT") { await cls.rename(me, id, name.parse(await req.json()).name); return json({ ok: true }); }
      if (method === "DELETE") { await cls.remove(me, id); return json({ ok: true }); }
    }
    if (sub === "members") {
      if (method === "POST") await cls.addMembers(me, id, members.parse(await req.json()).members);
      else if (method === "DELETE") await cls.removeMember(me, id, z.string().max(60).parse((await req.json()).person));
      else return fail(404, "Not found");
      return json({ ok: true });
    }
    if (sub === "quizzes") {
      if (method === "POST") { const a = assignment.parse(await req.json()); await cls.assign(me, id, a.quizId, a.due); }
      else if (method === "DELETE") await cls.unassign(me, id, z.string().uuid().parse((await req.json()).quizId));
      else return fail(404, "Not found");
      return json({ ok: true });
    }
  }
  return fail(404, "Not found");
}

async function handle(req: Request, ctx: { params: Promise<{ path?: string[] }> }) {
  try {
    return await route(req, (await ctx.params).path ?? []);
  } catch (e) {
    if (e instanceof z.ZodError) return fail(400, e.issues[0]?.message ?? "Invalid input");
    if (e instanceof cls.Refused) return fail(e.status, e.message);
    // a tournament lookup that isn't the caller's
    if (e instanceof Error && e.constructor.name === "Refused") return fail((e as Error & { status?: number }).status ?? 400, e.message);
    if (e instanceof RangeError) return fail(400, e.message);
    if (e instanceof AiError) return fail(502, e.message);
    if (e instanceof SyntaxError) return fail(400, "Invalid request");
    const ref = newId().slice(0, 8);
    log("error", { ref, path: new URL(req.url).pathname, message: (e as Error).message, stack: (e as Error).stack }, "error");
    return fail(500, `Something went wrong (reference ${ref})`);
  }
}
export { handle as GET, handle as POST, handle as PUT, handle as DELETE };
