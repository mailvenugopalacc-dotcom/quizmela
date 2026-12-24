import { createHash, randomBytes, randomInt, scrypt, timingSafeEqual } from "node:crypto";
import { promisify } from "node:util";

const kdf = promisify(scrypt) as (p: string, s: string, n: number) => Promise<Buffer>;
export const newToken = () => randomBytes(32).toString("base64url");
export const sha = (s: string) => createHash("sha256").update(s).digest("hex");
export const newPin = () => String(randomInt(100000, 1000000));

export async function hashPassword(password: string) {
  const salt = randomBytes(16).toString("hex");
  return `${salt}:${(await kdf(password, salt, 64)).toString("hex")}`;
}
export async function checkPassword(password: string, stored: string) {
  const [salt, hash] = stored.split(":");
  return timingSafeEqual(await kdf(password, salt, 64), Buffer.from(hash, "hex"));
}

/** Fixed-window in-memory limiter (single server). */
const hits = new Map<string, { n: number; reset: number }>();
export function limited(key: string, max: number, windowMs = 60_000): boolean {
  const now = Date.now();
  if (hits.size > 10_000) for (const [k, v] of hits) if (v.reset < now) hits.delete(k);
  const h = hits.get(key);
  if (!h || h.reset < now) {
    hits.set(key, { n: 1, reset: now + windowMs });
    return false;
  }
  return ++h.n > max;
}
/** True if the key is already over the limit, without counting a hit. */
export const blocked = (key: string, max: number) => {
  const h = hits.get(key);
  return !!h && h.reset > Date.now() && h.n >= max;
};
