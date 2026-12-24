/**
 * Reads one public web page without letting a host reach anything private (SSRF).
 * The address is checked at connection time, so a name can't resolve to a safe IP first and a private one second.
 */
import { lookup as dns } from "node:dns";
import http from "node:http";
import https from "node:https";
import { BlockList, isIP } from "node:net";
import { ExtractError } from "./extract";

const BLOCKED = new BlockList();
for (const [ip, bits] of [["0.0.0.0", 8], ["10.0.0.0", 8], ["100.64.0.0", 10], ["127.0.0.0", 8], ["169.254.0.0", 16], ["172.16.0.0", 12], ["192.0.0.0", 24], ["192.0.2.0", 24], ["192.88.99.0", 24], ["192.168.0.0", 16], ["198.18.0.0", 15], ["198.51.100.0", 24], ["203.0.113.0", 24], ["224.0.0.0", 4], ["240.0.0.0", 4]] as const)
  BLOCKED.addSubnet(ip, bits, "ipv4");
// only ordinary global IPv6 is allowed; the ranges inside it that tunnel to IPv4 are refused too
const GLOBAL6 = new BlockList();
GLOBAL6.addSubnet("2000::", 3, "ipv6");
for (const [ip, bits] of [["2001::", 32], ["2001:db8::", 32], ["2002::", 16]] as const) BLOCKED.addSubnet(ip, bits, "ipv6");

export function isPrivate(ip: string): boolean {
  const kind = isIP(ip);
  if (kind === 4) return BLOCKED.check(ip, "ipv4");
  if (kind === 6) return !GLOBAL6.check(ip, "ipv6") || BLOCKED.check(ip, "ipv6");
  return true;
}

export type Options = { blocked?: (ip: string) => boolean; ports?: (port: number) => boolean; maxBytes?: number; timeoutMs?: number };
const AGENT = "QuizMelaBot/1.0 (+quiz generation on a user's request)";

type Got = { status: number; type: string; location: string; body: Buffer };

function get(url: URL, o: Required<Options>): Promise<Got> {
  if (url.protocol !== "http:" && url.protocol !== "https:") throw new ExtractError("Use an http or https address");
  if (url.username || url.password) throw new ExtractError("Addresses with a user name or password aren't allowed");
  if (!o.ports(Number(url.port || (url.protocol === "https:" ? 443 : 80)))) throw new ExtractError("Only the standard web ports are allowed");
  const host = url.hostname.replace(/^\[|\]$/g, "");
  if (isIP(host) && o.blocked(host)) throw new ExtractError("That address is on a private network");
  return new Promise((resolve, reject) => {
    const req = (url.protocol === "https:" ? https : http).request(url, {
      headers: { "user-agent": AGENT, accept: "text/html,text/plain;q=0.9", "accept-encoding": "identity" },
      agent: false,
      signal: AbortSignal.timeout(o.timeoutMs),
      lookup: (name, opts, done) => dns(name, { all: true }, (err, found) => {
        if (err) return done(err, "", 4);
        if (found.some((a) => o.blocked(a.address))) return done(new ExtractError("That address is on a private network"), "", 4);
        if ((opts as { all?: boolean }).all) return (done as any)(null, found);
        done(null, found[0].address, found[0].family);
      }),
    }, (res) => {
      const chunks: Buffer[] = [];
      let size = 0;
      res.on("data", (c: Buffer) => {
        size += c.length;
        if (size > o.maxBytes) { req.destroy(); reject(new ExtractError("That page is too large (over 2 MB)")); }
        else chunks.push(c);
      });
      res.on("end", () => resolve({ status: res.statusCode ?? 0, type: String(res.headers["content-type"] ?? ""), location: String(res.headers.location ?? ""), body: Buffer.concat(chunks) }));
      res.on("error", reject);
    });
    req.on("error", (e) => reject(e instanceof ExtractError ? e : new ExtractError(e.name === "AbortError" || e.name === "TimeoutError" ? "The website took too long to answer" : "The website couldn't be reached")));
    req.end();
  });
}

/** True when robots.txt asks automated readers to stay away from this path. */
export function disallowed(robots: string, path: string): boolean {
  let mine = false, sawRule = false, ours: [boolean, string][] = [], any: [boolean, string][] = [], target: "ours" | "any" | null = null;
  for (const line of robots.split(/\r?\n/)) {
    const m = /^\s*(user-agent|allow|disallow)\s*:\s*([^#]*)/i.exec(line);
    if (!m) continue;
    const key = m[1].toLowerCase(), value = m[2].trim();
    if (key === "user-agent") {
      if (sawRule) { target = null; sawRule = false; }
      if (value === "*") target ??= "any";
      else if ("quizmelabot".includes(value.toLowerCase()) && value) { target = "ours"; mine = true; }
    } else {
      sawRule = true;
      if (value && target) (target === "ours" ? ours : any).push([key === "allow", value]);
    }
  }
  const matches = (mine ? ours : any).filter(([, rule]) => new RegExp("^" + rule.replace(/[.+?^{}()|[\]\\]/g, "\\$&").replace(/\*/g, ".*").replace(/\$$/, "$")).test(path));
  matches.sort((a, b) => b[1].length - a[1].length || Number(b[0]) - Number(a[0]));
  return matches.length > 0 && !matches[0][0];
}

const ENTITIES: Record<string, string> = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'", nbsp: " ", ndash: "–", mdash: "—", hellip: "…", rsquo: "’", lsquo: "‘", ldquo: "“", rdquo: "”" };
/** Text only. Scripts are never run, only removed. */
export function pageText(html: string): { title: string; text: string } {
  const decode = (s: string) => s.replace(/&(#x?[0-9a-f]+|\w+);/gi, (m, e) => {
    if (e[0] !== "#") return ENTITIES[e.toLowerCase()] ?? m;
    const n = e[1].toLowerCase() === "x" ? parseInt(e.slice(2), 16) : Number(e.slice(1));
    return n > 0 && n <= 0x10ffff ? String.fromCodePoint(n) : "";
  });
  const title = decode(/<title[^>]*>([\s\S]*?)<\/title>/i.exec(html)?.[1] ?? "").trim();
  let body = html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|noscript|template|svg|iframe|form|nav|header|footer|aside)\b[\s\S]*?<\/\1\s*>/gi, " ");
  body = /<(article|main)\b[^>]*>([\s\S]*)<\/\1>/i.exec(body)?.[2] ?? body;
  body = body.replace(/<h([1-6])\b[^>]*>/gi, "\n\n# ").replace(/<li\b[^>]*>/gi, "\n- ").replace(/<\/(td|th)>/gi, " | ")
    .replace(/<\/?(p|div|br|tr|ul|ol|table|section|h[1-6])\b[^>]*>/gi, "\n\n").replace(/<[^>]*>/g, "");
  return { title, text: decode(body).replace(/[ \t]+/g, " ").replace(/ *\n */g, "\n").replace(/\n{3,}/g, "\n\n").trim() };
}

export async function fetchPage(address: string, options: Options = {}): Promise<{ url: string; title: string; text: string }> {
  const o: Required<Options> = { blocked: isPrivate, ports: (p) => p === 80 || p === 443, maxBytes: 2 * 1024 * 1024, timeoutMs: 15_000, ...options };
  let url: URL;
  try { url = new URL(address); } catch { throw new ExtractError("Enter a full address, such as https://example.org/page"); }
  for (let hop = 0; hop <= 5; hop++) {
    const robots = await get(new URL("/robots.txt", url), o).catch((e) => { if (/private network|ports|user name|http or https/.test(e.message)) throw e; return null; });
    if (robots?.status === 200 && disallowed(robots.body.toString("utf8"), url.pathname + url.search)) throw new ExtractError("That site asks automated tools not to read this page. Paste the text yourself if you're allowed to use it.");
    const res = await get(url, o);
    if (res.status >= 300 && res.status < 400 && res.location) { url = new URL(res.location, url); continue; }
    if (res.status === 401 || res.status === 403) throw new ExtractError("That page needs a sign-in or blocks automated readers");
    if (res.status !== 200) throw new ExtractError(`The website answered with error ${res.status}`);
    if (!/^text\/(html|plain)|application\/xhtml/i.test(res.type)) throw new ExtractError("That address isn't a text web page. Download the file and upload it instead.");
    const charset = /charset=["']?([\w-]+)/i.exec(res.type)?.[1] ?? /<meta[^>]+charset=["']?([\w-]+)/i.exec(res.body.subarray(0, 2000).toString("latin1"))?.[1] ?? "utf-8";
    let html: string;
    try { html = new TextDecoder(charset).decode(res.body); } catch { html = res.body.toString("utf8"); }
    const page = /^text\/plain/i.test(res.type) ? { title: "", text: html.trim() } : pageText(html);
    if (page.text.length < 100) throw new ExtractError("No readable text was found. Pages that build themselves with JavaScript can't be read; paste the text instead.");
    return { url: url.href, title: page.title || url.hostname, text: page.text };
  }
  throw new ExtractError("Too many redirects");
}
