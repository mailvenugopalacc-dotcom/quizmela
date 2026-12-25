import { request } from "node:http";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { harness, type Harness } from "./harness";

let h: Harness;
beforeAll(async () => { h = await harness(); });
afterAll(async () => { await h.close(); });

const raw = (path: string, headers: Record<string, string | number> = {}, body?: Buffer, method = body ? "POST" : "GET") =>
  new Promise<{ status: number; headers: Record<string, any> }>((resolve, reject) => {
    const req = request(new URL(path, h.url), { method, headers, agent: false }, (res) => { res.resume(); resolve({ status: res.statusCode!, headers: res.headers }); });
    req.on("error", reject);
    req.setTimeout(3000, () => req.destroy(new Error("no reply")));
    req.end(body);
  });

describe("request guards", () => {
  it("refuses a large body before reading it", async () => {
    expect((await raw("/api/auth/login", { "content-type": "application/json" }, Buffer.alloc(2 * 1024 * 1024))).status).toBe(413);
    expect((await raw("/api/upload", { "content-length": 400 * 1024 * 1024 }, undefined, "POST")).status).toBe(413);
  });
  it("refuses a body of unknown length", async () => {
    expect((await raw("/api/auth/login", { "transfer-encoding": "chunked" }, Buffer.from("{}"))).status).toBe(411);
  });
  it("answers a junk Origin instead of hanging or failing", async () => {
    expect((await raw("/socket.io/?EIO=4&transport=polling", { origin: "null" })).status).toBe(403);
    expect((await h.call("POST", "auth/login", { email: "a@b.dev", password: "password123" })).status).toBe(401);
    const api = await import("../app/api/[...path]/route");
    const res = await api.POST(new Request("http://test/api/auth/login", { method: "POST", headers: { origin: "null" }, body: "{}" }), { params: Promise.resolve({ path: ["auth", "login"] }) });
    expect(res.status).toBe(403);
  });
  it("sends the security headers", async () => {
    const { headers } = await raw("/");
    expect(headers["content-security-policy"]).toContain("object-src 'none'");
    expect(headers["content-security-policy"]).toContain("frame-ancestors 'self'");
    expect(headers["x-request-id"]).toBeTruthy();
  });
  it("answers health checks", async () => {
    expect((await raw("/api/health")).status).toBe(200);
    expect((await raw("/api/ready")).status).toBe(200);
  });
});

describe("password guessing", () => {
  const login = async (email: string, ip: string, password = "wrong password") => {
    const api = await import("../app/api/[...path]/route");
    const res = await api.POST(new Request("http://test/api/auth/login", { method: "POST", headers: { "x-client-ip": ip, "content-type": "application/json" }, body: JSON.stringify({ email, password }) }), { params: Promise.resolve({ path: ["auth", "login"] }) });
    return res.status;
  };
  it("limits one address trying many accounts, without blocking correct sign-ins elsewhere", async () => {
    const statuses = [];
    for (let i = 0; i < 60; i++) statuses.push(await login(`spray${i}@x.dev`, "5.5.5.5"));
    expect(statuses[0]).toBe(401);
    expect(statuses.at(-1)).toBe(429);
    expect(await login("spray0@x.dev", "6.6.6.6")).toBe(401);
  });
});

describe("scoring survives a database outage", () => {
  it("saves every point when the connection drops as the question closes", async () => {
    const host = await h.account("Host");
    const quizId = await h.quiz(host, 2);
    const { data } = await h.call("POST", "games", { quizId }, host);
    const game = await h.host(host, data.gameId);
    const [a, b] = [await game.join("Asha"), await game.join("Ravi")];
    await game.command("start");
    await h.until(a, (v) => v.phase === "question");
    const right = (await h.q(`select snapshot from game_sessions where id=$1`, [data.gameId]))[0].snapshot.questions[0].correct[0];
    await h.send(a, "player:answer", { index: 0, answer: { optionIds: [right] } });
    const connect = h.pool.connect.bind(h.pool);
    let failures = 2;
    (h.pool as any).connect = (...args: any[]) => {
      // pool.query passes a callback and is left alone; transactions call connect() bare
      if (!args.length && failures-- > 0) return Promise.reject(Object.assign(new Error("Connection terminated unexpectedly"), { code: "57P01" }));
      return (connect as any)(...args);
    };
    try {
      await h.send(b, "player:answer", { index: 0, answer: { optionIds: [right] } });
      await h.until(a, (v) => v.phase === "reveal");
    } finally {
      (h.pool as any).connect = connect;
    }
    const rows = await h.q(`select p.score, a.points from participants p join participant_answers a on a.participant_id=p.id where p.session_id=$1`, [data.gameId]);
    expect(rows).toHaveLength(2);
    for (const r of rows) expect(r.score).toBeGreaterThan(0), expect(r.points).toBe(r.score);
    expect(failures).toBeLessThanOrEqual(0);
  });
});

describe("operator dashboard", () => {
  it("is visible to admins only", async () => {
    const cookie = await h.account("Ops");
    expect((await h.call("GET", "admin/system", undefined, cookie)).status).toBe(404);
    await h.q(`update users set role='admin' where id=(select user_id from auth_sessions order by expires_at desc limit 1)`);
    const r = await h.call("GET", "admin/system", undefined, cookie);
    expect(r.status).toBe(200);
    expect(r.data).toMatchObject({ database: { ok: true }, activeGames: expect.any(Number) });
  });
  it("sends an alert when errors pile up", async () => {
    const got: string[] = [];
    const { createServer } = await import("node:http");
    const hook = createServer((req, res) => { let b = ""; req.on("data", (d) => (b += d)).on("end", () => { got.push(b); res.end(); }); });
    await new Promise<void>((r) => hook.listen(0, r));
    process.env.ALERT_WEBHOOK_URL = `http://localhost:${(hook.address() as any).port}`;
    const { log } = await import("../lib/log");
    const { checkAlerts } = await import("../lib/system");
    for (let i = 0; i < 12; i++) log("error", {}, "error");
    expect(await checkAlerts()).toContain("errors");
    await checkAlerts(); // the same problem is not sent twice
    expect(got).toHaveLength(1);
    expect(got[0]).toContain("errors in the last minute");
    hook.close();
  });
});
