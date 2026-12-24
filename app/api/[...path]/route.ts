import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { z } from "zod";
import { AiError, aiEnabled, aiRequest, generateQuiz } from "../../../lib/ai";
import { COOKIE, createSession, readCookie, sessionCookie, userFromCookie, type User } from "../../../lib/auth";
import { q, tx } from "../../../lib/db";
import { getBank, getQuiz, insertQuestion, saveQuiz, snapshot } from "../../../lib/quizzes";
import { buildReport, toCsv } from "../../../lib/reports";
import { SAMPLES } from "../../../lib/samples";
import { blocked, checkPassword, hashPassword, limited, newPin, newToken, sha } from "../../../lib/security";
import { questionSchema, quizProblems, quizSchema } from "../../../lib/validate";

const json = (data: unknown, status = 200, headers?: Record<string, string>) => Response.json(data, { status, headers });
const fail = (status: number, error: string) => json({ error }, status);
const uuid = (s?: string) => !!s && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

const credentials = z.object({ email: z.string().trim().toLowerCase().email().max(200), password: z.string().min(8, "Password needs at least 8 characters").max(200) });

const IMAGE_TYPES: [string, number[], number][] = [
  ["png", [0x89, 0x50, 0x4e, 0x47], 0], ["jpg", [0xff, 0xd8, 0xff], 0], ["gif", [0x47, 0x49, 0x46, 0x38], 0], ["webp", [0x57, 0x45, 0x42, 0x50], 8],
];

async function auth(req: Request, p: string[], ip: string) {
  const body = await req.json();
  if (p[1] === "logout") {
    const token = readCookie(req.headers.get("cookie"), COOKIE);
    if (token) await q(`delete from auth_sessions where token_hash=$1`, [sha(token)]);
    return json({ ok: true }, 200, { "set-cookie": sessionCookie("", 0) });
  }
  const { email, password } = credentials.parse(body);
  if (limited(`auth:${ip}:${email}`, 10)) return fail(429, "Too many attempts. Wait a minute.");
  if (p[1] === "register") {
    const name = z.string().trim().min(1, "Enter your name").max(80).parse(body.name);
    const [u] = await q(`insert into users(email,name,password_hash) values($1,$2,$3) on conflict(email) do nothing returning id`,
      [email, name, await hashPassword(password)]);
    if (!u) return fail(409, "That email already has an account");
    return json({ ok: true }, 200, { "set-cookie": await createSession(u.id) });
  }
  if (p[1] === "login") {
    const [u] = await q(`select id,password_hash from users where email=$1`, [email]);
    if (!u || !(await checkPassword(password, u.password_hash))) return fail(401, "Wrong email or password");
    return json({ ok: true }, 200, { "set-cookie": await createSession(u.id) });
  }
  return fail(404, "Not found");
}

async function createGame(user: User, quizId: string, allowLateJoin: boolean) {
  const quiz = await getQuiz(quizId, user.id);
  if (!quiz) return fail(404, "Quiz not found");
  const issues = quizProblems(quiz);
  if (issues.length) return fail(400, issues[0]);
  const snap = JSON.stringify(snapshot(quiz));
  for (let attempt = 0; attempt < 20; attempt++) {
    const [g] = await q(`insert into game_sessions(pin,host_id,quiz_id,snapshot,allow_late_join) values($1,$2,$3,$4,$5)
      on conflict (pin) where phase <> 'finished' do nothing returning id`, [newPin(), user.id, quiz.id, snap, allowLateJoin]);
    if (g) return json({ gameId: g.id });
  }
  return fail(503, "Could not allocate a PIN. Try again.");
}

async function upload(req: Request) {
  const file = (await req.formData()).get("file");
  if (!(file instanceof File)) return fail(400, "No file");
  if (file.size > 3 * 1024 * 1024) return fail(413, "Images must be 3 MB or smaller");
  const bytes = new Uint8Array(await file.arrayBuffer());
  const type = IMAGE_TYPES.find(([, sig, at]) => sig.every((b, i) => bytes[at + i] === b));
  if (!type) return fail(415, "Use a PNG, JPG, GIF or WebP image");
  const dir = process.env.UPLOAD_DIR ?? "./uploads";
  await mkdir(dir, { recursive: true });
  const name = `${newToken().slice(0, 24)}.${type[0]}`;
  await writeFile(path.join(dir, name), bytes);
  return json({ url: `/uploads/${name}` });
}

async function route(req: Request, p: string[]): Promise<Response> {
  const method = req.method;
  const ip = req.headers.get("x-client-ip") ?? "local";

  if (method !== "GET") {
    // CSRF: browsers send Origin on cross-site writes
    const origin = req.headers.get("origin");
    if (origin && new URL(origin).host !== req.headers.get("host")) return fail(403, "Cross-site request refused");
  }

  if (p[0] === "auth" && method === "POST") return auth(req, p, ip);

  // Public PIN check. Only misses count, so a class behind one IP is never blocked for joining.
  if (p[0] === "pin" && method === "GET") {
    const key = `pin:${ip}`;
    if (blocked(key, 30)) return fail(429, "Too many wrong PINs. Wait a minute.");
    const [g] = /^\d{6}$/.test(p[1] ?? "")
      ? await q(`select phase, allow_late_join from game_sessions where pin=$1 and phase<>'finished'`, [p[1]])
      : [];
    if (!g) {
      limited(key, 30);
      return fail(404, "No game with that PIN");
    }
    if (g.phase !== "lobby" && !g.allow_late_join) return fail(403, "That game has already started");
    return json({ ok: true });
  }

  const user = await userFromCookie(req.headers.get("cookie"));
  if (p[0] === "me") return user ? json(user) : fail(401, "Sign in");
  if (!user) return fail(401, "Sign in");
  const [area, id, sub] = p;

  if (area === "upload" && method === "POST") return upload(req);

  if (area === "quizzes") {
    if (!id && method === "GET")
      return json(await q(`select z.id,z.title,z.description,z.category,z.tags,z.status,z.updated_at,
          count(x.id)::int questions, coalesce((array_agg(x.image_url order by x.position) filter (where x.image_url<>''))[1],'') image, coalesce(sum(x.time_limit),0)::int seconds
        from quizzes z left join questions x on x.quiz_id=z.id where z.owner_id=$1 group by z.id order by z.updated_at desc`, [user.id]));
    if (!id && method === "POST") {
      const quiz = quizSchema.parse(await req.json());
      const issues = quiz.status === "published" ? quizProblems(quiz) : [];
      if (issues.length) return fail(400, issues[0]);
      return json({ id: await saveQuiz(user.id, null, quiz) });
    }
    if (!uuid(id)) return fail(404, "Not found");
    if (sub === "duplicate" && method === "POST") {
      const quiz = await getQuiz(id, user.id);
      if (!quiz) return fail(404, "Quiz not found");
      return json({ id: await saveQuiz(user.id, null, { ...quiz, title: `${quiz.title} (copy)`.slice(0, 150), status: "draft" }) });
    }
    if (method === "GET") {
      const quiz = await getQuiz(id, user.id);
      return quiz ? json(quiz) : fail(404, "Quiz not found");
    }
    if (method === "PUT") {
      const quiz = quizSchema.parse(await req.json());
      const issues = quiz.status === "published" ? quizProblems(quiz) : [];
      if (issues.length) return fail(400, issues[0]);
      const saved = await saveQuiz(user.id, id, quiz);
      return saved ? json({ id: saved }) : fail(404, "Quiz not found");
    }
    if (method === "DELETE") {
      await q(`delete from quizzes where id=$1 and owner_id=$2`, [id, user.id]);
      return json({ ok: true });
    }
  }

  if (area === "ai") {
    if (method === "GET") return json({ enabled: aiEnabled() });
    if (method === "POST") {
      if (!aiEnabled()) return fail(503, "AI generation isn't set up. Add ANTHROPIC_API_KEY on the server.");
      const input = aiRequest.parse(await req.json());
      if (limited(`ai:${user.id}`, 10, 3_600_000)) return fail(429, "AI limit reached. Try again in an hour.");
      try {
        return json({ id: await saveQuiz(user.id, null, await generateQuiz(input)) });
      } catch (e) {
        if (e instanceof AiError) return fail(502, e.message);
        throw e;
      }
    }
  }

  if (area === "samples") {
    if (method === "GET") return json(SAMPLES.map((s) => ({ title: s.title, category: s.category, questions: s.questions.length })));
    const sample = SAMPLES[Number(id)];
    return sample ? json({ id: await saveQuiz(user.id, null, sample) }) : fail(404, "Not found");
  }

  if (area === "bank") {
    if (method === "GET") return json(await getBank(user.id));
    if (method === "POST") {
      const question = questionSchema.parse(await req.json());
      if (!question.text.trim()) return fail(400, "Write the question first");
      await tx((c) => insertQuestion(c, user.id, null, 0, question));
      return json({ ok: true });
    }
    if (method === "DELETE" && uuid(id)) {
      await q(`delete from questions where id=$1 and owner_id=$2 and quiz_id is null`, [id, user.id]);
      return json({ ok: true });
    }
  }

  if (area === "games") {
    if (!id && method === "POST") {
      const body = z.object({ quizId: z.string().uuid(), allowLateJoin: z.boolean() }).parse(await req.json());
      return createGame(user, body.quizId, body.allowLateJoin);
    }
    if (!id && method === "GET")
      return json(await q(`select g.id, g.pin, g.phase, g.created_at, g.snapshot->>'title' title,
          (select count(*)::int from participants p where p.session_id=g.id and not p.kicked) players
        from game_sessions g where host_id=$1 order by created_at desc limit 50`, [user.id]));
    if (!uuid(id)) return fail(404, "Not found");
    if (sub === "report" || sub === "csv") {
      const report = await buildReport(id, user.id);
      if (!report) return fail(404, "Game not found");
      if (sub === "report") return json(report);
      return new Response(toCsv(report), {
        headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="report-${report.pin}.csv"` },
      });
    }
  }
  return fail(404, "Not found");
}

async function handle(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  try {
    return await route(req, (await ctx.params).path);
  } catch (e) {
    if (e instanceof z.ZodError) return fail(400, e.issues[0]?.message ?? "Invalid input");
    if (e instanceof SyntaxError) return fail(400, "Invalid request");
    console.error(e);
    return fail(500, "Something went wrong");
  }
}
export { handle as GET, handle as POST, handle as PUT, handle as DELETE };
