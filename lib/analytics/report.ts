/** One report shape for all six report types, so the screen, Excel and CSV can never disagree. */
import * as cup from "../tournaments";
import { detail } from "./groups";
import { overview, people, person, questions, scoreBands, sessions, topics, type Filters } from "./query";

export const REPORTS = { quiz: "Quiz summary", participant: "Participant", class: "Class performance", questions: "Question analysis", tournament: "Tournament", monthly: "Monthly performance" } as const;
export type ReportType = keyof typeof REPORTS;
type Cell = string | number | null;
export type Chart = { kind: "bar" | "line"; title: string; unit: string; max?: number; data: { label: string; value: number }[] };
export type Table = { title: string; columns: string[]; rows: Cell[][] };
export type Report = { title: string; period: string; summary: [string, Cell][]; charts: Chart[]; tables: Table[]; observations: string[]; recommendations: string[] };

const secs = (ms: number | null) => (ms === null ? null : Math.round(ms / 100) / 10);
export const date = (d: Date | string, tz = 0) => new Date(new Date(d).getTime() + tz * 60_000).toISOString().slice(0, 10);

export async function buildReport(hostId: string, type: ReportType, f: Filters): Promise<Report> {
  if (type === "participant" && !f.person) throw new RangeError("Choose a participant for this report");
  if (type === "class" && !f.group) throw new RangeError("Choose a class for this report");
  if (type === "tournament" && !f.tournament) throw new RangeError("Choose a tournament for this report");
  if (type === "quiz" && !f.quiz) throw new RangeError("Choose a quiz for this report");

  // fails for a tournament or class that isn't this host's, before any number is read
  const contest = type === "tournament" ? await cup.manage(f.tournament!, hostId) : null;
  const group = type === "class" ? await detail(hostId, f.group!, f) : null;

  const o = await overview(hostId, f);
  const games = await sessions(hostId, f);
  const tz = f.tz ?? 0;
  const period = f.from || f.to ? `${f.from ?? "the first game"} to ${f.to ?? "today"}` : games.length ? `${date(games[0].at, tz)} to ${date(games.at(-1)!.at, tz)}` : "No games in this selection";
  const r: Report = {
    title: `${REPORTS[type]} report`, period, charts: [], tables: [], observations: [], recommendations: [],
    summary: [["Games", o.games], ["Players (seats)", o.participants], ["Graded answers", o.attempts], ["Accuracy %", o.accuracy], ["Average answer time (s)", secs(o.ms)], ["Completion rate %", o.completionRate]],
  };
  // named reports keep their name even when there is nothing to report yet
  if (contest) r.title = `Tournament report: ${contest.name}`;
  if (group) r.title = `Class report: ${group.name}`;
  if (!o.games) {
    r.observations.push("No finished games match this selection, so there is nothing to report yet.");
    return r;
  }
  const trend: Chart = { kind: "line", title: "Accuracy by game", unit: "%", max: 100, data: games.filter((g) => g.accuracy !== null).map((g, i) => ({ label: `${i + 1}. ${date(g.at, tz)}`, value: g.accuracy! })) };
  const gameTable: Table = { title: "Games", columns: ["Date", "Title", "PIN", "Players", "Average score", "Accuracy %", "Unanswered", "Average time (s)"], rows: games.map((g) => [date(g.at, tz), g.title, g.pin, g.players, g.avgScore, g.accuracy, g.unanswered, secs(g.ms)]) };
  const topicRows = await topics(hostId, f);
  const topicTable: Table = { title: "Topics", columns: ["Topic", "Accuracy %", "Answers", "Different questions", "Games", "Verdict"], rows: topicRows.map((t) => [t.name, t.accuracy, t.attempts, t.questions, t.games, { gap: "Revise", practise: "Practise", strong: "Solid", unknown: "Not enough data" }[t.level]]) };
  r.recommendations = topicRows.filter((t) => t.level === "gap").map((t) => t.advice);
  if (!r.recommendations.length) r.recommendations = topicRows.filter((t) => t.level !== "unknown").map((t) => t.advice).slice(0, 5);

  const needQuestions = type === "quiz" || type === "questions" || type === "monthly" || type === "class";
  const qs = needQuestions ? await questions(hostId, f) : null;
  const text = (key: string | null) => qs?.all.find((x) => x.key === key);
  if (qs) {
    const hard = text(qs.hardest), easy = text(qs.easiest), wrong = text(qs.misunderstood);
    if (hard) r.observations.push(`Hardest question (${hard.accuracy}% right of ${hard.attempts}): ${hard.text}`);
    if (easy && easy !== hard) r.observations.push(`Easiest question (${easy.accuracy}% right of ${easy.attempts}): ${easy.text}`);
    if (wrong?.topWrong) r.observations.push(`Most common mistake: "${wrong.topWrong.text}" (${wrong.topWrong.count} of ${wrong.attempts}) for: ${wrong.text}`);
    if (!hard) r.observations.push("No question has 10 or more answers yet, so none is ranked for difficulty.");
  }
  if (games.length > 1 && trend.data.length > 1) {
    const change = Math.round((trend.data.at(-1)!.value - trend.data[0].value) * 10) / 10;
    r.observations.push(`Accuracy went from ${trend.data[0].value}% in the first game to ${trend.data.at(-1)!.value}% in the latest (${change > 0 ? "+" : ""}${change} points). Different quizzes may not be equally hard.`);
  }
  const questionTable = (): Table => ({
    title: "Questions", columns: ["Question", "Set as", "Played as", "Attempts", "Correct", "Incorrect", "Unanswered", "Accuracy %", "Average time (s)", "Median time (s)", "Common wrong answer", "Check"],
    rows: (qs?.all ?? []).map((x) => [x.text, x.difficulty, x.observed ?? "too few answers", x.attempts, x.correct, x.incorrect, x.unanswered, x.accuracy, secs(x.avgMs), secs(x.medianMs), x.topWrong?.text ?? "", x.flags.join(" ")]),
  });
  const accuracyByQuestion = (): Chart => ({ kind: "bar", title: "Accuracy by question (hardest first)", unit: "%", max: 100, data: (qs?.all ?? []).filter((x) => x.accuracy !== null).sort((a, b) => a.accuracy! - b.accuracy!).slice(0, 15).map((x) => ({ label: x.text, value: x.accuracy! })) });
  const bands = async (): Promise<Chart> => ({ kind: "bar", title: "Score distribution (players per score band)", unit: "", data: (await scoreBands(hostId, f)).map((b) => ({ label: `${b.from}–${b.to}`, value: b.players })) });
  const ranking = async (limit: number): Promise<Table> => ({ title: "Players", columns: ["Name", "Games", "Average score", "Best score", "Accuracy %", "Correct", "Incorrect", "Unanswered", "Average time (s)", "Best streak"], rows: (await people(hostId, f, 0, limit)).rows.map((p) => [p.name, p.games, p.avgScore, p.best, p.accuracy, p.correct, p.incorrect, p.unanswered, secs(p.ms), p.streak]) });

  if (type === "quiz") {
    r.title = `Quiz summary: ${games.at(-1)!.title}`;
    r.summary.push(["Average score", o.avgScore], ["Highest score", o.highScore], ["Lowest score", o.lowScore]);
    r.charts.push(trend, await bands(), accuracyByQuestion());
    r.tables.push(gameTable, questionTable(), await ranking(500));
  } else if (type === "questions") {
    r.charts.push(accuracyByQuestion());
    r.tables.push(questionTable(), { title: "Answer choices", columns: ["Question", "Answer", "Right answer", "Times picked"], rows: (qs?.all ?? []).flatMap((x) => x.options.map((c) => [x.text, c.text, c.correct ? "yes" : "no", c.count])) });
  } else if (type === "monthly") {
    r.charts.push(trend, await bands());
    r.tables.push(gameTable, topicTable, questionTable(), await ranking(100));
  } else if (type === "participant") {
    const p = await person(hostId, f.person!, f);
    if (!p) throw new RangeError("That participant has no games in this selection");
    r.title = `Participant report: ${p.name}`;
    r.summary = [["Games played", p.games], ["Games completed", p.completed], ["Average score", p.avgScore], ["Best score", p.best], ["Accuracy %", p.accuracy], ["Correct", p.correct], ["Incorrect", p.incorrect], ["Unanswered", p.unanswered], ["Average answer time (s)", secs(p.ms)], ["Highest streak", p.streak]];
    r.observations = [p.account ? "Matched by their player account." : "Matched by nickname: anyone who used this nickname is included."];
    if (p.improvement !== null) r.observations.push(`Accuracy in later games compared with earlier ones: ${p.improvement > 0 ? "+" : ""}${p.improvement} points.`);
    r.recommendations = p.topics.filter((t) => t.level === "gap" || t.level === "practise").map((t) => t.advice);
    r.charts.push({ kind: "line", title: "Accuracy by game", unit: "%", max: 100, data: p.timeline.filter((g) => g.accuracy !== null).map((g, i) => ({ label: `${i + 1}. ${date(g.at, tz)}`, value: g.accuracy! })) });
    r.tables.push({ title: "Games", columns: ["Date", "Title", "Score", "Correct", "Incorrect", "Unanswered", "Accuracy %"], rows: p.timeline.map((g) => [date(g.at, tz), g.title, g.score, g.correct, g.incorrect, g.unanswered, g.accuracy]) },
      { title: "Topics", columns: ["Topic", "Accuracy %", "Answers", "Verdict"], rows: p.topics.map((t) => [t.name, t.accuracy, t.attempts, t.advice]) });
  } else if (type === "class") {
    r.title = `Class report: ${group!.name}`;
    r.summary.push(["Members", group!.members.length], ["Members who played %", group!.participation], ["Assigned quizzes played %", group!.assignmentParticipation]);
    r.charts.push(trend, { kind: "bar", title: "Accuracy by topic", unit: "%", max: 100, data: topicRows.filter((t) => t.accuracy !== null).map((t) => ({ label: t.name, value: t.accuracy! })) });
    r.tables.push({ title: "Students", columns: ["Name", "Games", "Accuracy %", "Average score", "Change in accuracy (points)"], rows: group!.members.map((m) => [m.name, m.stats?.games ?? 0, m.stats?.accuracy ?? null, m.stats?.avgScore ?? null, m.stats?.improvement ?? null]) },
      { title: "Assigned quizzes", columns: ["Quiz", "Due", "Played by", "Not yet played"], rows: group!.assignments.map((a) => [a.title, a.due, a.played, a.missing.join(", ")]) }, topicTable);
  } else {
    const c = contest!;
    const name = (id: string | null | undefined) => c.entries.find((e: any) => e.id === id)?.name ?? "";
    r.title = `Tournament report: ${c.name}`;
    r.summary.push(["Format", c.format], ["Status", c.status], ["Champion", name(c.championId) || "not decided"]);
    r.tables.push({ title: "Standings", columns: ["Rank", "Entry", "Played", "Wins", "Draws", "Losses", "Points", "Score"], rows: c.standings.map((s: any) => [s.rank, name(s.entry), s.played, s.wins, s.draws, s.losses, s.points, s.scored]) },
      { title: "Matches", columns: ["Match", "Side A", "Side B", "Score A", "Score B", "Winner", "Status"], rows: c.matches.map((m: any) => [m.label, name(m.a), name(m.b), m.aScore, m.bScore, name(m.winner), m.status]) }, gameTable, topicTable);
    r.charts.push(trend);
  }
  if (type === "quiz" || type === "questions") r.tables.push(topicTable);
  r.charts = r.charts.filter((c) => c.data.length);
  return r;
}
