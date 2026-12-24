/** Match generation and progression for every format. Pure functions: no database, no clock. */
export type Format = "single" | "double" | "round_robin" | "league" | "team";
export const FORMATS: Record<Format, [string, string]> = {
  single: ["Single elimination", "Lose once and you're out"],
  double: ["Double elimination", "A second chance through the losers' bracket"],
  round_robin: ["Round robin", "Everyone plays everyone"],
  league: ["League", "Everyone plays several rounds and collects points"],
  team: ["Team championship", "Teams play several rounds and collect points"],
};
export const knockout = (f: Format) => f === "single" || f === "double";
/** In these formats a round is one game with everybody in it. */
export const fieldFormat = (f: Format) => f === "league" || f === "team";

export type Side = "a" | "b";
export type Result = { entry: string; score: number; correct: number; points: number };
export type Match = {
  key: string; bracket: "W" | "L" | "F" | "RR" | "R"; round: number; slot: number;
  a: string | null; b: string | null; aNone: boolean; bNone: boolean;
  next: [string, Side] | null; lose: [string, Side] | null;
  status: "pending" | "ready" | "live" | "done" | "bye" | "void";
  winner: string | null; aScore: number | null; bScore: number | null; results: Result[] | null;
};

const match = (bracket: Match["bracket"], round: number, slot: number, patch: Partial<Match> = {}): Match => ({
  key: `${bracket}${round}.${slot}`, bracket, round, slot, a: null, b: null, aNone: false, bNone: false,
  next: null, lose: null, status: "pending", winner: null, aScore: null, bScore: null, results: null, ...patch,
});
const side = (i: number): Side => (i % 2 ? "b" : "a");

/** Seed 1 meets the lowest seed, and seeds 1 and 2 can only meet in the final. */
export function seedOrder(size: number): number[] {
  let order = [1];
  while (order.length < size) order = order.flatMap((s) => [s, order.length * 2 + 1 - s]);
  return order;
}

function winnersBracket(ids: string[]) {
  const size = 2 ** Math.max(1, Math.ceil(Math.log2(ids.length)));
  const rounds = Math.log2(size);
  const order = seedOrder(size);
  const out: Match[] = [];
  for (let r = 1; r <= rounds; r++)
    for (let i = 0; i < size / 2 ** r; i++) {
      const m = match("W", r, i, { next: r < rounds ? [`W${r + 1}.${i >> 1}`, side(i)] : null });
      if (r === 1) {
        [m.a, m.b] = [ids[order[2 * i] - 1] ?? null, ids[order[2 * i + 1] - 1] ?? null];
        [m.aNone, m.bNone] = [!m.a, !m.b];
      }
      out.push(m);
    }
  return { out, size, rounds };
}

function doubleElimination(ids: string[]) {
  const { out, size, rounds } = winnersBracket(ids);
  const at = (key: string) => out.find((m) => m.key === key)!;
  const last = 2 * (rounds - 1);
  for (let r = 1; r <= last; r++) {
    const count = size / 2 ** (Math.ceil(r / 2) + 1);
    for (let i = 0; i < count; i++)
      out.push(match("L", r, i, { next: r === last ? ["F1.0", "b"] : r % 2 ? [`L${r + 1}.${i}`, "a"] : [`L${r + 1}.${i >> 1}`, side(i)] }));
  }
  for (let r = 1; r <= rounds; r++)
    for (let i = 0; i < size / 2 ** r; i++) {
      const m = at(`W${r}.${i}`);
      if (rounds === 1) m.lose = ["F1.0", "b"];
      else if (r === 1) m.lose = [`L1.${i >> 1}`, side(i)];
      // reversed, so the same two don't meet again straight away
      else m.lose = [`L${2 * (r - 1)}.${size / 2 ** r - 1 - i}`, "b"];
    }
  at(`W${rounds}.0`).next = ["F1.0", "a"];
  // F2 is only played if the losers' champion wins F1: everyone gets to lose twice
  out.push(match("F", 1, 0), match("F", 2, 0));
  return out;
}

/** The circle method: everyone meets everyone exactly once. */
function roundRobin(ids: string[]) {
  const ring: (string | null)[] = ids.length % 2 ? [...ids, null] : [...ids];
  const out: Match[] = [];
  for (let r = 1; r < ring.length; r++) {
    let slot = 0;
    for (let i = 0; i < ring.length / 2; i++) {
      const [a, b] = [ring[i], ring[ring.length - 1 - i]];
      if (a && b) out.push(match("RR", r, slot++, { a, b }));
    }
    ring.splice(1, 0, ring.pop()!);
  }
  return out;
}

/** `ids` are in seed order. */
export function generate(format: Format, ids: string[], rounds = 3): Match[] {
  const out = format === "single" ? winnersBracket(ids).out : format === "double" ? doubleElimination(ids)
    : format === "round_robin" ? roundRobin(ids) : Array.from({ length: rounds }, (_, i) => match("R", i + 1, 0));
  return settle(out);
}

const open = (m: Match) => m.status === "pending" || m.status === "ready";
function push(all: Match[], link: Match["next"], id: string | null) {
  if (!link) return;
  const m = all.find((x) => x.key === link[0])!;
  if (id) m[link[1]] = id;
  else m[link[1] === "a" ? "aNone" : "bNone"] = true;
}
function advance(all: Match[], m: Match) {
  const loser = m.winner === m.a ? m.b : m.a;
  push(all, m.next, m.winner);
  push(all, m.lose, m.winner ? loser : null);
  if (m.bracket === "F" && m.round === 1) {
    const reset = all.find((x) => x.key === "F2.0")!;
    if (m.status === "done" && m.winner === m.b) [reset.a, reset.b] = [m.a, m.b];
    else reset.aNone = reset.bNone = true;
  }
}

/** Gives byes and walkovers, and opens matches whose two sides are known. `gone` have withdrawn. */
export function settle(all: Match[], gone: Set<string> = new Set()): Match[] {
  for (let changed = true; changed;) {
    changed = false;
    for (const m of all) {
      if (!open(m)) continue;
      if (m.bracket === "R") {
        const before = all.find((x) => x.bracket === "R" && x.round === m.round - 1);
        const status = !before || before.status === "done" ? "ready" : "pending";
        if (m.status !== status) [m.status, changed] = [status, true];
        continue;
      }
      for (const s of ["a", "b"] as const) if (m[s] && gone.has(m[s]!)) {
        m[s] = null;
        m[s === "a" ? "aNone" : "bNone"] = true;
        changed = true;
      }
      if (!(m.a || m.aNone) || !(m.b || m.bNone)) continue;
      if (m.a && m.b) {
        if (m.status !== "ready") [m.status, changed] = ["ready", true];
        continue;
      }
      m.winner = m.a ?? m.b;
      m.status = m.winner ? "bye" : "void";
      advance(all, m);
      changed = true;
    }
  }
  return all;
}

/** Records a result and moves people on. `winner` null is a draw (only where draws are allowed). */
export function record(all: Match[], key: string, winner: string | null, scores: { a?: number; b?: number; results?: Result[] } = {}, gone: Set<string> = new Set()): Match[] {
  const m = all.find((x) => x.key === key);
  if (!m || (m.status !== "ready" && m.status !== "live")) throw new Error("That match isn't waiting for a result");
  if (winner && m.bracket !== "R" && winner !== m.a && winner !== m.b) throw new Error("The winner isn't in that match");
  if (!winner && (m.bracket === "W" || m.bracket === "L" || m.bracket === "F")) throw new Error("A knockout match needs a winner");
  Object.assign(m, { status: "done", winner, aScore: scores.a ?? null, bScore: scores.b ?? null, results: scores.results ?? null });
  advance(all, m);
  return settle(all, gone);
}

/** Matches that depend on this one's outcome (following byes), and have already been played or are being played. */
export function playedAfter(all: Match[], key: string): Match[] {
  const seen = new Set<string>(), out: Match[] = [];
  const walk = (k: string) => {
    const m = all.find((x) => x.key === k)!;
    for (const link of [m.next, m.lose, k === "F1.0" ? (["F2.0", "a"] as const) : null]) {
      if (!link || seen.has(link[0])) continue;
      seen.add(link[0]);
      const t = all.find((x) => x.key === link[0])!;
      if (t.status === "done" || t.status === "live") out.push(t);
      walk(t.key);
    }
  };
  const start = all.find((x) => x.key === key)!;
  if (start.bracket === "R") return all.filter((x) => x.bracket === "R" && x.round > start.round && x.status === "live");
  walk(key);
  return out;
}

export const complete = (all: Match[]) => all.length > 0 && all.every((m) => m.status === "done" || m.status === "bye" || m.status === "void");

export const PLACE_POINTS = [10, 8, 6, 5, 4, 3, 2];
export const placePoints = (place: number) => PLACE_POINTS[place - 1] ?? 1;

export type Standing = { entry: string; rank: number; played: number; wins: number; draws: number; losses: number; points: number; scored: number };

/** The table (leagues) or finishing order (knockouts). `ids` in seed order break the last ties. */
export function standings(format: Format, all: Match[], ids: string[]): Standing[] {
  const rows = new Map(ids.map((entry) => [entry, { entry, rank: 0, played: 0, wins: 0, draws: 0, losses: 0, points: 0, scored: 0, reach: 0 }]));
  for (const m of all) {
    if (m.status !== "done" && m.status !== "bye") continue;
    if (m.bracket === "R") {
      for (const r of m.results ?? []) {
        const x = rows.get(r.entry);
        if (!x) continue;
        x.played++; x.points += r.points; x.scored += r.score;
        if (r.points === PLACE_POINTS[0]) x.wins++;
      }
      continue;
    }
    for (const id of [m.a, m.b]) {
      const x = id ? rows.get(id) : undefined;
      if (!x) continue;
      const won = m.winner === id;
      if (m.status === "done") {
        x.played++;
        x.scored += (id === m.a ? m.aScore : m.bScore) ?? 0;
        if (m.winner === null) x.draws++; else if (won) x.wins++; else x.losses++;
      } else if (m.bracket === "RR") x.wins++; // walkover
      // how late someone went out decides their place in a knockout
      if (!won && m.status === "done" && knockout(format)) x.reach = Math.max(x.reach, m.bracket === "F" ? 1000 + m.round : m.bracket === "L" || format === "single" ? m.round : 0);
    }
  }
  const champ = knockout(format) ? champion(format, all, ids) : null;
  for (const x of rows.values()) {
    if (format === "round_robin") x.points = 3 * x.wins + x.draws;
    if (x.entry === champ) x.reach = 1e9;
  }
  const ahead = (p: (typeof rows extends Map<string, infer V> ? V : never), q: typeof p) =>
    knockout(format) ? q.reach - p.reach || q.wins - p.wins || q.scored - p.scored : q.points - p.points || q.wins - p.wins || q.scored - p.scored;
  const sorted = [...rows.values()].sort((p, q) => ahead(p, q) || ids.indexOf(p.entry) - ids.indexOf(q.entry));
  let rank = 0;
  return sorted.map(({ reach: _r, ...x }, i) => {
    if (i === 0 || ahead(sorted[i - 1], sorted[i])) rank = i + 1;
    return { ...x, rank };
  });
}

export function champion(format: Format, all: Match[], ids: string[]): string | null {
  if (!complete(all)) return null;
  if (format === "single") return all.reduce((a, b) => (b.round > a.round ? b : a)).winner;
  if (format === "double") {
    const [one, two] = ["F1.0", "F2.0"].map((k) => all.find((m) => m.key === k)!);
    return two.status === "done" || two.status === "bye" ? two.winner : one.winner;
  }
  return standings(format, all, ids)[0]?.entry ?? null;
}

/** "Final", "Semifinals", … for a winners' round counted from the end. */
export function roundName(bracket: Match["bracket"], round: number, last: number): string {
  if (bracket === "F") return round === 1 ? "Grand final" : "Grand final, decider";
  if (bracket === "L") return `Losers' round ${round}`;
  if (bracket === "RR" || bracket === "R") return `Round ${round}`;
  return ["Final", "Semifinals", "Quarterfinals"][last - round] ?? `Round of ${2 ** (last - round + 1)}`;
}

/**
 * Rebuilds a knockout from the results on record, so a corrected one flows through every later slot.
 * Only call this once the caller knows nothing that depends on the correction has been played.
 */
export function replay(format: Format, ids: string[], stored: Match[], gone: Set<string> = new Set()): Match[] {
  const all = generate(format, ids);
  for (let changed = true; changed;) {
    changed = false;
    for (const was of stored) {
      const m = all.find((x) => x.key === was.key)!;
      if (m.status !== "ready") continue;
      if (was.status === "done") record(all, m.key, was.winner, { a: was.aScore ?? undefined, b: was.bScore ?? undefined, results: was.results ?? undefined });
      else if (was.status === "bye" || was.status === "void") settle(all, new Set([m.a!, m.b!].filter((id) => id !== was.winner)));
      else continue;
      changed = true;
    }
  }
  return settle(all, gone);
}
