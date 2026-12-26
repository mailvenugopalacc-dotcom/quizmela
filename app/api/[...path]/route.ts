import { z } from "zod";
import { deleteAccount, exportData, passwordMatches, requestReset, resetPassword, sendVerification, setPassword, signOutEverywhere, verifyEmail } from "../../../lib/account";
import { systemHealth } from "../../../lib/system";
import { mailReady } from "../../../lib/mail";
import { AiError, aiEnabled, aiRequest, generateQuiz } from "../../../lib/ai";
import { setup } from "../../../lib/gen/llm";
import { allow, Refused } from "../../../lib/gen/store";
import { AVATARS } from "../../../lib/avatars";
import { COOKIE, createSession, readCookie, sessionCookie, userFromCookie, type User } from "../../../lib/auth";
import { q, tx } from "../../../lib/db";
import { fromCsv, fromJson, toExport, toQuizCsv } from "../../../lib/importers";
import { friends, organizations, profile, updateProfile } from "../../../lib/progress";
import { filters, leaderboard } from "../../../lib/leaderboards";
import { openSession, presets } from "../../../lib/games";
import { sameOrigin } from "../../../lib/http";
import { log, newId, traced } from "../../../lib/log";
import { addMedia, deleteMedia, listMedia, MediaError, missingMedia } from "../../../lib/media";
import { getBank, getQuiz, insertQuestions, saveQuiz } from "../../../lib/quizzes";
import { buildReport, toCsv } from "../../../lib/reports";
import { SAMPLES } from "../../../lib/samples";
import { blocked, checkPassword, hashPassword, limited, newToken, sha } from "../../../lib/security";
import { rulesSchema, type Rules } from "../../../lib/rules";
import * as homework from "../../../lib/homework";
import * as cup from "../../../lib/tournaments";
import type { Quiz } from "../../../lib/types";
import { questionSchema, quizProblems, quizSchema } from "../../../lib/validate";

const json = (data: unknown, status = 200, headers?: Record<string, string>) => Response.json(data, { status, headers });
const fail = (status: number, error: string) => json({ error }, status);
const uuid = (s?: string) => !!s && /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(s);

const credentials = z.object({ email: z.string().trim().toLowerCase().email().max(200), password: z.string().min(8, "Password needs at least 8 characters").max(200) });

const FAILED_LOGINS = 50;
let decoy: string | undefined;

async function auth(req: Request, p: string[], ip: string) {
  const body = await req.json();
  if (p[1] === "logout") {
    const token = readCookie(req.headers.get("cookie"), COOKIE);
    if (token) await q(`delete from auth_sessions where token_hash=$1`, [sha(token)]);
    return json({ ok: true }, 200, { "set-cookie": sessionCookie("", 0) });
  }
  if (p[1] === "forgot") {
    const email = credentials.shape.email.parse(body.email);
    if (limited(`forgot:${ip}`, 10, 3_600_000) || limited(`forgot:${email}`, 3, 3_600_000)) return fail(429, "Too many requests. Try again later.");
    if (!mailReady()) return fail(503, "Email isn't set up on this server. Ask the administrator to reset your password.");
    void requestReset(email);
    return json({ ok: true });
  }
  if (p[1] === "reset" || p[1] === "verify") {
    if (limited(`token:${ip}`, 30)) return fail(429, "Too many attempts. Wait a minute.");
    const token = z.string().max(100).parse(body.token);
    const ok = p[1] === "reset" ? await resetPassword(token, credentials.shape.password.parse(body.password)) : await verifyEmail(token);
    return ok ? json({ ok: true }) : fail(400, "That link has expired or was already used. Ask for a new one.");
  }
  const { email, password } = credentials.parse(body);
  if (limited(`auth:${ip}:${email}`, 10) || blocked(`authfail:${ip}`, FAILED_LOGINS)) return fail(429, "Too many attempts. Wait a minute.");
  if (p[1] === "register") {
    const name = z.string().trim().min(1, "Enter your name").max(80).parse(body.name);
    if (limited(`register:${ip}`, Number(process.env.REGISTER_LIMIT) || 60, 3_600_000)) return fail(429, "Too many new accounts from this network. Try again later.");
    const [u] = await q(`insert into users(email,name,password_hash) values($1,$2,$3) on conflict(email) do nothing returning id`,
      [email, name, await hashPassword(password)]);
    if (!u) return fail(409, "That email already has an account");
    if (mailReady()) void sendVerification(u.id, email);
    return json({ ok: true }, 200, { "set-cookie": await createSession(u.id) });
  }
  if (p[1] === "login") {
    const [u] = await q(`select id,password_hash from users where email=$1`, [email]);
    // an unknown email costs the same time as a wrong password
    const right = await checkPassword(password, u?.password_hash ?? (decoy ??= await hashPassword(newToken())));
    if (!u || !right) {
      limited(`authfail:${ip}`, FAILED_LOGINS, 15 * 60_000); // only failures count, so a shared address isn't locked out by sign-ins
      return fail(401, "Wrong email or password");
    }
    return json({ ok: true }, 200, { "set-cookie": await createSession(u.id) });
  }
  return fail(404, "Not found");
}

async function account(req: Request, user: User, action?: string) {
  if (req.method === "GET" && !action) {
    const [u] = await q(`select email,name,role,email_verified_at is not null as verified from users where id=$1`, [user.id]);
    return json({ ...u, mail: mailReady() });
  }
  if (req.method === "GET" && action === "export") {
    if (limited(`export:${user.id}`, 5, 3_600_000)) return fail(429, "Too many exports. Try again later.");
    return new Response(JSON.stringify(await exportData(user.id), null, 2), {
      headers: { "content-type": "application/json; charset=utf-8", "content-disposition": `attachment; filename="quizmela-data.json"` },
    });
  }
  if (action === "verify" && req.method === "POST") {
    if (!mailReady()) return fail(503, "Email isn't set up on this server");
    if (limited(`verify:${user.id}`, 3, 3_600_000)) return fail(429, "Too many emails. Try again later.");
    await sendVerification(user.id, user.email);
    return json({ ok: true });
  }
  if (action === "sessions" && req.method === "DELETE") {
    await signOutEverywhere(user.id);
    return json({ ok: true }, 200, { "set-cookie": sessionCookie("", 0) });
  }
  // the two changes below need the current password, so a borrowed browser isn't enough
  if ((action === "password" && req.method === "PUT") || (!action && req.method === "DELETE")) {
    if (limited(`account:${user.id}`, 10)) return fail(429, "Too many attempts. Wait a minute.");
    const body = await req.json();
    if (!(await passwordMatches(user.id, String(body.password ?? "")))) return fail(403, "That password isn't right");
    if (action === "password") {
      await setPassword(user.id, credentials.shape.password.parse(body.newPassword));
      return json({ ok: true }, 200, { "set-cookie": await createSession(user.id) });
    }
    const refused = await deleteAccount(user.id);
    return refused ? fail(409, refused) : json({ ok: true }, 200, { "set-cookie": sessionCookie("", 0) });
  }
  return fail(404, "Not found");
}

async function createGame(user: User, quizId: string, allowLateJoin?: boolean, rules?: Rules) {
  const quiz = await getQuiz(quizId, user.id);
  if (!quiz) return fail(404, "Quiz not found");
  const issue = quizProblems(quiz)[0] ?? (await missingMedia(quiz));
  if (issue) return fail(400, issue);
  const gameId = await openSession(user.id, quiz, { rules, allowLateJoin });
  return gameId ? json({ gameId }) : fail(503, "Could not allocate a PIN. Try again.");
}

async function upload(req: Request, ownerId: string) {
  const form = await req.formData();
  const file = form.get("file");
  if (!(file instanceof File)) return fail(400, "No file");
  const n = (k: string) => Number(form.get(k)) || undefined;
  return json(await addMedia(ownerId, file, { width: n("width"), height: n("height"), duration: n("duration") }));
}

/** A published quiz must be playable, with all its files present. */
async function blockers(quiz: Quiz) {
  if (quiz.status !== "published") return null;
  return quizProblems(quiz)[0] ?? (await missingMedia(quiz));
}

async function competitor(req: Request, p: string[], ip: string, who: cup.Who) {
  const [, code, action] = p;
  if (req.method === "GET" && !action) return json(await cup.view(code ?? "", who));
  if (req.method !== "POST") return fail(404, "Not found");
  if (limited(`cup:${ip}`, 60)) return fail(429, "Too many requests. Wait a minute.");
  const body = await req.json();
  if (action === "register") return json(await cup.register(code, who, body));
  if (action === "dispute") {
    await cup.dispute(code, who, z.string().uuid().parse(body.matchId), String(body.text ?? ""));
    return json({ ok: true });
  }
  if (action === "withdraw") {
    const view = await cup.view(code, who);
    if (!view.me) return fail(403, "You aren't registered");
    await cup.withdraw(view.id, view.me.entryId, who);
    return json({ ok: true });
  }
  return fail(404, "Not found");
}

/** The player's side of a homework link: no account needed, known by the token they were given. */
async function homeworkPlayer(req: Request, p: string[], ip: string) {
  const [, code = "", action] = p;
  const token = req.headers.get("x-entry");
  // generous, because a whole class can share one address
  if (limited(`hw:${ip}`, 900)) return fail(429, "Too many requests. Wait a minute.");
  if (req.method === "GET" && !action) return json(await homework.open(code, token));
  if (req.method !== "POST") return fail(404, "Not found");
  const body = await req.json();
  if (action === "start") {
    // same cleaning as a live game's nickname: no invisible or control characters
    const name = String(body.nickname ?? "").normalize("NFC").replace(/(?![\u200C\u200D])[\p{Cc}\p{Cf}]/gu, "").trim().replace(/\s+/g, " ");
    return json(await homework.start(code, z.string().min(1, "Enter your name").max(20).parse(name)));
  }
  if (action === "answer") return json(await homework.answer(code, token ?? "", z.number().int().min(0).parse(body.index), body.answer));
  return fail(404, "Not found");
}

const matchAction = z.discriminatedUnion("action", [
  z.object({ action: z.literal("start"), order: z.array(z.string().uuid()).max(64).optional() }),
  z.object({ action: z.literal("decide"), entryId: z.string().uuid(), approve: z.boolean() }),
  z.object({ action: z.literal("remove"), entryId: z.string().uuid() }),
  z.object({ action: z.literal("play"), matchId: z.string().uuid() }),
  z.object({ action: z.literal("schedule"), matchId: z.string().uuid(), at: z.coerce.date().nullable(), note: z.string().default("") }),
  z.object({ action: z.literal("result"), matchId: z.string().uuid() }).passthrough(),
  z.object({ action: z.literal("dismiss"), matchId: z.string().uuid() }),
  z.object({ action: z.literal("publish") }),
  z.object({ action: z.literal("cancel") }),
]);

async function organizer(req: Request, user: User, id?: string, sub?: string) {
  if (!id && req.method === "GET") return json(await cup.list(user.id));
  if (!id && req.method === "POST") return json(await cup.create(user.id, await req.json()));
  if (!uuid(id) || sub) return fail(404, "Not found");
  const tid = id!;
  if (req.method === "GET") return json(await cup.manage(tid, user.id));
  if (req.method !== "POST") return fail(404, "Not found");
  const body = matchAction.parse(await req.json());
  if (body.action === "start") await cup.start(tid, user.id, body.order);
  else if (body.action === "decide") await cup.decide(tid, user.id, body.entryId, body.approve);
  else if (body.action === "remove") await cup.withdraw(tid, body.entryId, { userId: user.id, organizer: true });
  else if (body.action === "play") return json({ gameId: await cup.play(tid, user.id, body.matchId) });
  else if (body.action === "schedule") await cup.schedule(tid, user.id, body.matchId, body.at, body.note);
  else if (body.action === "result") await cup.correct(tid, user.id, body.matchId, body as never);
  else if (body.action === "dismiss") await cup.dismiss(tid, user.id, body.matchId);
  else if (body.action === "publish") await cup.publish(tid, user.id);
  else await cup.cancel(tid, user.id);
  return json({ ok: true });
}

async function route(req: Request, p: string[]): Promise<Response> {
  const method = req.method;
  const ip = req.headers.get("x-client-ip") ?? "local";

  if (method !== "GET") {
    // CSRF: browsers send Origin on cross-site writes
    if (!sameOrigin(req.headers.get("origin"), req.headers.get("host"))) return fail(403, "Cross-site request refused");
  }

  if (p[0] === "auth" && method === "POST") return auth(req, p, ip);

  // Public PIN check. Only misses count, so a class behind one IP is never blocked for joining.
  if (p[0] === "pin" && method === "GET") {
    const key = `pin:${ip}`;
    if (blocked(key, 30)) return fail(429, "Too many wrong PINs. Wait a minute.");
    const [g] = /^\d{6}$/.test(p[1] ?? "")
      ? await q(`select phase, allow_late_join from game_sessions where pin=$1 and phase not in ('finished','cancelled')`, [p[1]])
      : [];
    if (!g) {
      limited(key, 30);
      return fail(404, "No game with that PIN");
    }
    if (g.phase !== "lobby" && !g.allow_late_join) return fail(403, "That game has already started");
    return json({ ok: true });
  }

  const user = await userFromCookie(req.headers.get("cookie"));

  // tournament pages are public: competitors are known by their entry key or their account
  if (p[0] === "t") return competitor(req, p, ip, { token: req.headers.get("x-entry"), userId: user?.id });

  if (p[0] === "hw") return homeworkPlayer(req, p, ip);

  if (p[0] === "me") return user ? json(user) : fail(401, "Sign in");
  if (!user) return fail(401, "Sign in");
  const [area, id, sub] = p;

  if (area === "account") return account(req, user, id);
  // operators only; hosts and players never see internals
  if (area === "admin") return user.role === "admin" && id === "system" && method === "GET" ? json(await systemHealth()) : fail(404, "Not found");
  if (area === "tournaments") return organizer(req, user, id, sub);

  if (area === "upload" && method === "POST") return upload(req, user.id);

  if (area === "media") {
    if (!id && method === "GET") return json(await listMedia(user.id));
    if (uuid(id) && method === "DELETE") {
      await deleteMedia(user.id, id);
      return json({ ok: true });
    }
  }

  // published public quizzes from every host; copying makes an independent private draft
  if (area === "public") {
    if (!id && method === "GET")
      return json(await q(`select z.id,z.title,z.category,z.difficulty,z.cover_url as image,u.name as author,count(x.id)::int questions
        from quizzes z join users u on u.id=z.owner_id left join questions x on x.quiz_id=z.id
        where z.visibility='public' and z.status='published' and z.owner_id<>$1 group by z.id,u.name order by z.updated_at desc limit 30`, [user.id]));
    if (uuid(id) && method === "POST") {
      const [row] = await q(`select owner_id from quizzes where id=$1 and visibility='public' and status='published'`, [id]);
      const quiz = row && (await getQuiz(id, row.owner_id));
      if (!quiz) return fail(404, "Quiz not found");
      return json({ id: await saveQuiz(user.id, null, { ...quiz, status: "draft", visibility: "private", questions: quiz.questions.map(({ ai: _theirSource, ...x }: Quiz["questions"][number]) => x) }, "Copied from the public library") });
    }
  }

  if (area === "quizzes") {
    if (!id && method === "GET")
      return json(await q(`select z.id,z.title,z.description,z.category,z.tags,z.status,z.visibility,z.updated_at,
          count(x.id)::int questions, coalesce(nullif(z.cover_url,''), (array_agg(x.image_url order by x.position) filter (where x.image_url<>''))[1], '') image
        from quizzes z left join questions x on x.quiz_id=z.id where z.owner_id=$1 group by z.id order by z.updated_at desc`, [user.id]));
    if (!id && method === "POST") {
      const quiz = quizSchema.parse(await req.json());
      const issue = await blockers(quiz);
      if (issue) return fail(400, issue);
      return json({ id: await saveQuiz(user.id, null, quiz, "Created") });
    }
    if (id === "import" && method === "POST") {
      const body = z.object({ kind: z.enum(["json", "csv"]), text: z.string().max(2_000_000, "That file is too large"), title: z.string().max(150).optional() }).parse(await req.json());
      if (body.kind === "json") {
        let data: unknown;
        try { data = JSON.parse(body.text.replace(/^\uFEFF/, "")); } catch { return json({ error: "The file isn't valid JSON", errors: ["The file isn't valid JSON"] }, 400); }
        const out = fromJson(data);
        if (!out.value) return json({ error: out.errors[0], errors: out.errors }, 400);
        return json({ id: await saveQuiz(user.id, null, out.value, "Imported") });
      }
      const out = fromCsv(body.text);
      if (!out.value) return json({ error: out.errors[0], errors: out.errors }, 400);
      return json({ questions: out.value });
    }
    if (!uuid(id)) return fail(404, "Not found");
    if (sub === "duplicate" && method === "POST") {
      const quiz = await getQuiz(id, user.id);
      if (!quiz) return fail(404, "Quiz not found");
      return json({ id: await saveQuiz(user.id, null, { ...quiz, title: `${quiz.title} (copy)`.slice(0, 150), status: "draft", visibility: "private" }, "Duplicated") });
    }
    if (sub === "export" && method === "GET") {
      const quiz = await getQuiz(id, user.id);
      if (!quiz) return fail(404, "Quiz not found");
      if (new URL(req.url).searchParams.get("format") === "csv")
        return new Response(toQuizCsv(quiz), {
          headers: { "content-type": "text/csv; charset=utf-8", "content-disposition": `attachment; filename="quiz-${id.slice(0, 8)}.csv"` },
        });
      return new Response(JSON.stringify(toExport(quiz), null, 2), {
        headers: { "content-type": "application/json; charset=utf-8", "content-disposition": `attachment; filename="quiz-${id.slice(0, 8)}.json"` },
      });
    }
    if (sub === "versions") {
      const [own] = await q(`select 1 from quizzes where id=$1 and owner_id=$2`, [id, user.id]);
      if (!own) return fail(404, "Quiz not found");
      if (method === "GET")
        return json(await q(`select id::int, label, at, data->>'title' title, jsonb_array_length(data->'questions') questions from quiz_versions where quiz_id=$1 order by id desc`, [id]));
      if (method === "POST") {
        const { versionId } = z.object({ versionId: z.number().int() }).parse(await req.json());
        const [v] = await q(`select data from quiz_versions where id=$1 and quiz_id=$2`, [versionId, id]);
        if (!v) return fail(404, "Version not found");
        // keep what is being replaced, then restore as a draft
        const current = await getQuiz(id, user.id);
        await saveQuiz(user.id, id, current!, "Before restore");
        await saveQuiz(user.id, id, quizSchema.parse({ ...v.data, status: "draft" }), "Restored");
        return json({ ok: true });
      }
    }
    if (method === "GET") {
      const quiz = await getQuiz(id, user.id);
      return quiz ? json(quiz) : fail(404, "Quiz not found");
    }
    if (method === "PUT") {
      const body = await req.json();
      const quiz = quizSchema.parse(body);
      const issue = await blockers(quiz);
      if (issue) return fail(400, issue);
      const label = body.manual ? (quiz.status === "published" ? "Published" : "Saved draft") : undefined;
      const saved = await saveQuiz(user.id, id, quiz, label);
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
      if (!aiEnabled()) return fail(503, setup().problem);
      const input = aiRequest.parse(await req.json());
      if (limited(`ai:${user.id}`, 10, 3_600_000)) return fail(429, "AI limit reached. Try again in an hour.");
      try {
        await allow(user.id, input.count * 700); // the same daily token budget as the AI generator
        const quiz = await generateQuiz(input, (u) => q(`insert into ai_usage(owner_id,operation,provider,model,input_tokens,output_tokens) values($1,'quick',$2,$3,$4,$5)`,
          [user.id, u.provider, u.model, u.input, u.output]));
        return json({ id: await saveQuiz(user.id, null, quiz, "AI draft") });
      } catch (e) {
        if (e instanceof AiError) return fail(502, e.message);
        if (e instanceof Refused) return fail(e.status, e.message);
        throw e;
      }
    }
  }

  if (area === "samples") {
    if (method === "GET") return json(SAMPLES.map((s) => ({ title: s.title, category: s.category, questions: s.questions.length })));
    const sample = SAMPLES[Number(id)];
    return sample ? json({ id: await saveQuiz(user.id, null, sample, "Created") }) : fail(404, "Not found");
  }

  if (area === "bank") {
    if (method === "GET") return json(await getBank(user.id));
    if (method === "POST" && !id) {
      const question = questionSchema.parse(await req.json());
      if (!question.text.trim()) return fail(400, "Write the question first");
      const [newId] = await tx((c) => insertQuestions(c, user.id, null, [question]));
      return json({ id: newId });
    }
    // the bank holds its own copies, so editing one never changes a quiz that used it
    if (method === "PUT" && uuid(id)) {
      const question = questionSchema.parse(await req.json());
      if (!question.text.trim()) return fail(400, "Write the question first");
      const newId = await tx(async (c) => {
        const gone = await c.query(`delete from questions where id=$1 and owner_id=$2 and quiz_id is null`, [id, user.id]);
        return gone.rowCount ? (await insertQuestions(c, user.id, null, [question]))[0] : null;
      });
      return newId ? json({ id: newId }) : fail(404, "Question not found");
    }
    if (method === "DELETE" && uuid(id)) {
      await q(`delete from questions where id=$1 and owner_id=$2 and quiz_id is null`, [id, user.id]);
      return json({ ok: true });
    }
  }

  if (area === "profile") {
    if (method === "GET") return json(await profile(user.id));
    if (method === "PUT") {
      const body = z.object({ nickname: z.string().trim().min(1).max(20).optional(), public: z.boolean().optional(), avatar: z.number().int().min(0).max(AVATARS.length - 1).optional(), frame: z.string().max(20).optional(), theme: z.string().max(20).optional() }).parse(await req.json());
      const refused = await updateProfile(user.id, body);
      return refused ? fail(403, refused) : json(await profile(user.id));
    }
  }

  if (area === "leaderboard" && method === "GET") return json(await leaderboard(user.id, Object.fromEntries(new URL(req.url).searchParams)));
  if (area === "leaderboard-filters" && method === "GET") return json(await filters(user.id));

  if (area === "friends" && (method === "POST" || method === "DELETE")) {
    if (limited(`friends:${user.id}`, 20)) return fail(429, "Too many attempts. Wait a minute.");
    const { code } = z.object({ code: z.string().trim().max(12) }).parse(await req.json());
    if (method === "DELETE") await friends.remove(user.id, code);
    else {
      const refused = await friends.add(user.id, code);
      if (refused) return fail(404, refused);
    }
    return json({ ok: true });
  }

  if (area === "organization") {
    if (method === "DELETE") {
      await organizations.leave(user.id);
      return json({ ok: true });
    }
    if (method === "POST") {
      if (limited(`org:${user.id}`, 10)) return fail(429, "Too many attempts. Wait a minute.");
      const body = z.object({ name: z.string().trim().min(2).max(80).optional(), code: z.string().trim().max(12).optional() }).parse(await req.json());
      if (body.code) {
        const refused = await organizations.join(user.id, body.code);
        return refused ? fail(404, refused) : json({ ok: true });
      }
      if (!body.name) return fail(400, "Give a name or a code");
      await organizations.create(user.id, body.name);
      return json({ ok: true });
    }
  }

  if (area === "homework") {
    if (!id && method === "GET") {
      const quizId = z.string().uuid().parse(new URL(req.url).searchParams.get("quiz"));
      return json(await homework.list(user.id, quizId));
    }
    if (!id && method === "POST") {
      const body = z.object({ quizId: z.string().uuid(), closesAt: z.coerce.date().nullable().default(null) }).parse(await req.json());
      return json(await homework.create(user.id, body.quizId, body.closesAt));
    }
    if (uuid(id) && method === "DELETE") {
      await homework.remove(user.id, id);
      return json({ ok: true });
    }
  }

  if (area === "presets") {
    if (!id && method === "GET") return json(await presets.list(user.id));
    if (!id && method === "POST") {
      const body = z.object({ name: z.string().trim().min(1, "Name the preset").max(40), rules: rulesSchema }).parse(await req.json());
      await presets.save(user.id, body.name, body.rules);
      return json({ ok: true });
    }
    if (uuid(id) && method === "DELETE") {
      await presets.remove(user.id, id);
      return json({ ok: true });
    }
  }

  if (area === "games") {
    if (!id && method === "POST") {
      const body = z.object({ quizId: z.string().uuid(), allowLateJoin: z.boolean().optional(), rules: rulesSchema.optional() }).parse(await req.json());
      return createGame(user, body.quizId, body.allowLateJoin, body.rules);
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

const handle = (req: Request, ctx: { params: Promise<{ path: string[] }> }) => traced(() => respond(req, ctx));
async function respond(req: Request, ctx: { params: Promise<{ path: string[] }> }) {
  try {
    return await route(req, (await ctx.params).path);
  } catch (e) {
    if (e instanceof z.ZodError) return fail(400, e.issues[0]?.message ?? "Invalid input");
    if (e instanceof MediaError || e instanceof cup.Refused || e instanceof homework.Refused) return fail(e.status, e.message);
    if (e instanceof SyntaxError) return fail(400, "Invalid request");
    const ref = newId().slice(0, 8);
    log("error", { ref, path: new URL(req.url).pathname, message: (e as Error).message, stack: (e as Error).stack }, "error");
    return fail(500, `Something went wrong (reference ${ref})`);
  }
}
export { handle as GET, handle as POST, handle as PUT, handle as DELETE };
