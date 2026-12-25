import { createServer, type Server } from "node:net";
import { existsSync } from "node:fs";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { harness, type Harness } from "./harness";

/** A stand-in mail server: accepts SMTP and keeps each message. */
const inbox: string[] = [];
let smtp: Server, h: Harness, uploads: string;
beforeAll(async () => {
  smtp = createServer((s) => {
    let data = false, mail = "";
    s.write("220 test\r\n");
    s.on("data", (chunk) => {
      const text = chunk.toString();
      if (data) {
        mail += text;
        if (mail.includes("\r\n.\r\n")) { inbox.push(mail); mail = ""; data = false; s.write("250 ok\r\n"); }
      } else if (/^DATA/i.test(text)) { data = true; s.write("354 go\r\n"); }
      else if (/^QUIT/i.test(text)) s.end("221 bye\r\n");
      else s.write("250 ok\r\n");
    });
  });
  await new Promise<void>((r) => smtp.listen(0, r));
  uploads = await mkdtemp(path.join(tmpdir(), "qm-up-"));
  Object.assign(process.env, { SMTP_URL: `smtp://localhost:${(smtp.address() as any).port}/?ignoreTLS=true`, MAIL_FROM: "quiz@test.dev", APP_URL: "https://quiz.example", UPLOAD_DIR: uploads });
  h = await harness();
});
afterAll(async () => { await h.close(); smtp.close(); await rm(uploads, { recursive: true, force: true }); });

async function mailTo(kind: "verify" | "reset", after = 0) {
  for (let i = 0; i < 300; i++) {
    // undo quoted-printable line wrapping before looking for the link
    const found = inbox.slice(after).map((m) => m.replace(/=\r\n/g, "").replace(/=3D/g, "=")).map((m) => m.match(new RegExp(`https://quiz\\.example/${kind}#([\\w-]+)`))?.[1]).find(Boolean);
    if (found) return found;
    await new Promise((r) => setTimeout(r, 10));
  }
  throw new Error(`no ${kind} mail`);
}
const signIn = async (email: string, password: string) => (await h.call("POST", "auth/login", { email, password })).status;
async function register(email: string) {
  const r = await h.call("POST", "auth/register", { email, password: "first password", name: "Meera" });
  expect(r.status).toBe(200);
  return r.headers.get("set-cookie")!.split(";")[0];
}

describe("email verification and password reset", () => {
  it("verifies an address with a single-use link", async () => {
    const cookie = await register("meera@test.dev");
    const token = await mailTo("verify");
    expect((await h.call("GET", "account", undefined, cookie)).data.verified).toBe(false);
    expect((await h.call("POST", "auth/verify", { token })).status).toBe(200);
    expect((await h.call("GET", "account", undefined, cookie)).data.verified).toBe(true);
    expect((await h.call("POST", "auth/verify", { token })).status).toBe(400);
  });
  it("resets a password once and signs out other devices", async () => {
    const cookie = await register("ravi@test.dev");
    const before = inbox.length;
    expect((await h.call("POST", "auth/forgot", { email: "ravi@test.dev" })).data).toEqual({ ok: true });
    expect((await h.call("POST", "auth/forgot", { email: "nobody@test.dev" })).data).toEqual({ ok: true });
    const token = await mailTo("reset", before);
    expect((await h.call("POST", "auth/reset", { token, password: "short" })).status).toBe(400);
    expect((await h.call("POST", "auth/reset", { token, password: "second password" })).status).toBe(200);
    expect((await h.call("POST", "auth/reset", { token, password: "third password" })).status).toBe(400);
    expect((await h.call("GET", "me", undefined, cookie)).status).toBe(401);
    expect(await signIn("ravi@test.dev", "first password")).toBe(401);
    expect(await signIn("ravi@test.dev", "second password")).toBe(200);
  });
});

describe("account management", () => {
  it("needs the current password to change it or delete the account", async () => {
    const cookie = await register("asha@test.dev");
    expect((await h.call("PUT", "account/password", { password: "wrong one!", newPassword: "brand new one" }, cookie)).status).toBe(403);
    expect((await h.call("DELETE", "account", { password: "wrong one!" }, cookie)).status).toBe(403);
    const changed = await h.call("PUT", "account/password", { password: "first password", newPassword: "brand new one" }, cookie);
    expect(changed.status).toBe(200);
    expect((await h.call("GET", "me", undefined, cookie)).status).toBe(401);
    expect((await h.call("GET", "me", undefined, changed.headers.get("set-cookie")!.split(";")[0])).status).toBe(200);
  });
  it("exports only the owner's data, then deletes it with its files", async () => {
    const mine = await register("kiran@test.dev"), other = await register("other@test.dev");
    const api = await import("../app/api/[...path]/route");
    const form = new FormData();
    form.set("file", new File([new Uint8Array([0x89, 0x50, 0x4e, 0x47, 1, 2, 3])], "p.png"));
    const up = await (await api.POST(new Request("http://test/api/upload", { method: "POST", headers: { cookie: mine }, body: form }), { params: Promise.resolve({ path: ["upload"] }) })).json();
    const file = path.join(uploads, up.url.slice("/uploads/".length));
    await h.quiz(mine, 2, { title: "Mine only" });
    await h.quiz(other, 2, { title: "Someone else's" });

    const data = (await h.call("GET", "account/export", undefined, mine)).data as any;
    expect(data.account.email).toBe("kiran@test.dev");
    expect(data.quizzes.map((z: any) => z.quiz.title)).toEqual(["Mine only"]);
    expect(JSON.stringify(data)).not.toMatch(/password|token|Someone else/);

    expect(existsSync(file)).toBe(true);
    expect((await h.call("DELETE", "account", { password: "first password" }, mine)).status).toBe(200);
    expect(existsSync(file)).toBe(false);
    expect((await h.call("GET", "me", undefined, mine)).status).toBe(401);
    expect(await h.q(`select 1 from quizzes where title='Mine only'`)).toHaveLength(0);
    expect(await h.q(`select 1 from quizzes where title='Someone else''s'`)).toHaveLength(1);
  });
  it("keeps the account while a hosted game is live", async () => {
    const host = await register("live@test.dev");
    await h.call("POST", "games", { quizId: await h.quiz(host, 1) }, host);
    expect((await h.call("DELETE", "account", { password: "first password" }, host)).status).toBe(409);
  });
});
