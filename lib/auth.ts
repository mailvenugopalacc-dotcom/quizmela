import { q } from "./db";
import { newToken, sha } from "./security";

export const COOKIE = "qm_session";
export type User = { id: string; email: string; name: string; role: "host" | "admin" };

export const readCookie = (header: string | null | undefined, name = COOKIE) =>
  header?.split(";").map((s) => s.trim()).find((s) => s.startsWith(name + "="))?.slice(name.length + 1);

export async function userFromCookie(header: string | null | undefined): Promise<User | null> {
  const token = readCookie(header);
  if (!token) return null;
  const [u] = await q<User>(`select u.id,u.email,u.name,u.role from auth_sessions s join users u on u.id=s.user_id
    where s.token_hash=$1 and s.expires_at>now()`, [sha(token)]);
  return u ?? null;
}

export function sessionCookie(token: string, maxAge: number) {
  return `${COOKIE}=${token}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${process.env.COOKIE_SECURE === "1" ? "; Secure" : ""}`;
}

export async function createSession(userId: string) {
  const token = newToken();
  const days = 14;
  await q(`insert into auth_sessions(token_hash,user_id,expires_at) values($1,$2,now()+interval '14 days')`, [sha(token), userId]);
  return sessionCookie(token, days * 86400);
}
