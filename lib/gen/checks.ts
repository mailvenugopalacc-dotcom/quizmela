/** Checks that need no model: is the quoted evidence really there, is this a repeat, is the question well formed. */
import { issues } from "../validate";
import type { Question } from "../types";
import type { Item } from "./types";

export const flat = (s: string) => s.normalize("NFC").toLocaleLowerCase().replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();

/** The model must quote its evidence word for word. Punctuation, case and spacing are forgiven. */
export function quoted(quote: string, source: string): boolean {
  // pieces joined with "..." must each appear
  const parts = quote.split(/\.{3}|…/).map(flat).filter(Boolean);
  if (!parts.length || parts.join("").length < 8) return false;
  const hay = ` ${flat(source)} `;
  return parts.every((p) => hay.includes(p));
}

const grams = (s: string) => {
  const t = `  ${flat(s)}  `;
  const out = new Set<string>();
  for (let i = 0; i < t.length - 2; i++) out.add(t.slice(i, i + 3));
  return out;
};
export function similarity(a: string, b: string): number {
  const x = grams(a), y = grams(b);
  let same = 0;
  for (const g of x) if (y.has(g)) same++;
  return same / (x.size + y.size - same || 1);
}

const answerOf = (q: Question) => flat(q.options.filter((o) => q.type === "order" || o.correct).map((o) => o.text).join(" "));

/** Near-identical wording, or similar wording with the same answer. */
export function duplicate(a: Question, b: Question): boolean {
  const s = similarity(a.text, b.text);
  // "Which of these is true?" repeats its wording; the answers tell such questions apart
  const same = answerOf(a) === answerOf(b);
  return (s > 0.85 && (same || a.type !== "truefalse")) || (s > 0.6 && same && a.type !== "truefalse");
}

export function structural(q: Question): string[] {
  const out = issues(q).map((i) => i.message);
  const right = q.options.filter((o) => o.correct), wrong = q.options.filter((o) => !o.correct);
  if (q.type === "multiple" && right.length === 1 && wrong.length >= 2) {
    const longest = Math.max(...wrong.map((o) => o.text.length));
    if (right[0].text.length > 25 && right[0].text.length > longest * 1.8) out.push("The right answer is much longer than the others, which gives it away");
  }
  if (q.options.some((o) => /^(all|none) of (the )?(above|these)$/i.test(o.text.trim()))) out.push('"All/none of the above" answers are usually unclear');
  if (q.type !== "truefalse" && q.text.trim().length < 12) out.push("The question is very short");
  return out;
}

/** Flags that code can find. `sources` maps "sourceId|ref" to that section's text. */
export function inspect(item: Item, others: Item[], sources: Map<string, string>, existing: Question[] = []): string[] {
  const flags = structural(item.question);
  if (item.sourceId) {
    const text = sources.get(`${item.sourceId}|${item.ref}`);
    if (text === undefined) flags.push("Its page or section reference doesn't exist");
    else if (!quoted(item.quote, text)) flags.push("The quoted evidence isn't in that part of the source");
  } else flags.push("No source document: verify the facts yourself");
  if (others.some((o) => o.key !== item.key && o.status !== "rejected" && duplicate(o.question, item.question))) flags.push("Looks like a repeat of another question here");
  else if (existing.some((q) => duplicate(q, item.question))) flags.push("Looks like a repeat of a question in the source quiz");
  return flags;
}
