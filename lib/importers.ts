import { z } from "zod";
import { DEFAULT_SETTINGS, QUESTION_TYPES, SINGLE, TYPED, type Question, type Quiz } from "./types";
import { questionSchema, quizSchema } from "./validate";

/*
 * Every import source produces a list of Questions, which is then validated and saved as a draft.
 * A later PDF or PowerPoint generator only needs to produce that same list.
 */
export const CSV_COLUMNS = ["type", "question", "option1", "option2", "option3", "option4", "option5", "option6", "option7", "option8", "correct", "time", "points", "explanation", "difficulty", "min", "max", "margin", "image", "video", "optionimages", "prompts", "aspect"] as const;

export const CSV_TEMPLATE = "\uFEFF" + [
  CSV_COLUMNS.join(","),
  "multiple,भारत की राजधानी क्या है?,मुंबई,नई दिल्ली,कोलकाता,जयपुर,,,,,2,20,1000,,easy",
  "truefalse,सूरज पूरब से निकलता है।,सही,गलत,,,,,,,1,,,,easy",
  "multiselect,Which are prime numbers?,2,4,5,9,,,,,1;3,30,,,medium",
  "type,Capital of Japan?,Tokyo,टोक्यो,,,,,,,,30,,,easy",
  "poll,Favourite subject?,Maths,Science,Art,,,,,,,,,,easy",
  "order,Smallest to largest,Ant,Cat,Horse,Elephant,,,,,,30,,,medium",
  "slider,How many days are in a week?,7,,,,,,,,,20,,,easy,0,20,0",
].join("\r\n") + "\r\n";

/** Spreadsheets run cells that start like this as formulas, so export quotes them and import unquotes. */
const formula = /^[=+\-@\t\r]/;
const guard = (s: string) => (formula.test(s) && !Number.isFinite(Number(s)) ? `'${s}` : s);
const unguard = (s: string) => (s.startsWith("'") && formula.test(s.slice(1)) ? s.slice(1) : s);

/** One row per question, in the columns `fromCsv` reads. Marking options such as partial credit are only in the JSON export. */
export function toQuizCsv({ questions }: Pick<Quiz, "questions">) {
  const rows = questions.map((x) => {
    const cells: Record<string, unknown> = {
      type: x.type, question: x.text, time: x.timeLimit, points: x.points, explanation: x.explanation, difficulty: x.difficulty,
      min: x.min, max: x.max, margin: x.margin, image: x.imageUrl, video: x.videoUrl, aspect: x.aspect,
      correct: TYPED.includes(x.type) || x.type === "order" || x.type === "poll" ? "" : x.options.flatMap((o, i) => (o.correct ? [i + 1] : [])).join(";"),
      optionimages: x.options.some((o) => o.imageUrl) ? x.options.map((o) => o.imageUrl ?? "").join("|") : "",
      prompts: x.prompts?.join("|"),
    };
    x.options.forEach((o, i) => { cells[`option${i + 1}`] = o.text; });
    return CSV_COLUMNS.map((c) => { const s = guard(String(cells[c] ?? "")); return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(",");
  });
  return "\uFEFF" + [CSV_COLUMNS.join(","), ...rows].join("\r\n") + "\r\n";
}

/** RFC 4180: quoted fields may hold commas, quotes ("") and line breaks. */
export function parseCsv(text: string): string[][] {
  const rows: string[][] = [];
  let row: string[] = [], cell = "", quoted = false;
  const src = text.replace(/^\uFEFF/, "");
  for (let i = 0; i < src.length; i++) {
    const c = src[i];
    if (quoted) {
      if (c === '"' && src[i + 1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && !cell) quoted = true;
    else if (c === ",") { row.push(cell); cell = ""; }
    else if (c === "\n" || c === "\r") {
      if (c === "\r" && src[i + 1] === "\n") i++;
      row.push(cell); rows.push(row); row = []; cell = "";
    } else cell += c;
  }
  if (cell || row.length) rows.push([...row, cell]);
  return rows.filter((r) => r.some((v) => v.trim()));
}

export type Imported<T> = { value: T; errors: [] } | { value: null; errors: string[] };

export function fromCsv(text: string): Imported<Question[]> {
  const fail = (errors: string[]) => ({ value: null, errors: errors.slice(0, 20) });
  if (text.includes("\uFFFD")) return fail(["The file isn't UTF-8, so Hindi and other scripts would be garbled. Save it as “CSV UTF-8”."]);
  const [head, ...rows] = parseCsv(text);
  if (!head) return fail(["The file is empty"]);
  const names = head.map((h) => h.trim().toLowerCase());
  const missing = ["type", "question", "option1", "correct"].filter((c) => !names.includes(c));
  if (missing.length) return fail([`Missing column${missing.length > 1 ? "s" : ""}: ${missing.join(", ")}. Start from the template.`]);
  if (!rows.length) return fail(["No questions below the header row"]);
  if (rows.length > 100) return fail([`${rows.length} rows: a quiz holds at most 100 questions`]);

  const errors: string[] = [];
  const questions = rows.map((r, n) => {
    const get = (c: string) => unguard((r[names.indexOf(c)] ?? "").trim());
    const bad = (m: string) => errors.push(`Row ${n + 2}: ${m}`);
    const type = (get("type") || "multiple").toLowerCase() as Question["type"];
    if (!QUESTION_TYPES.includes(type)) bad(`type “${get("type")}” isn't a question type. Use ${QUESTION_TYPES.join(", ")}.`);
    if (!get("question")) bad("question is empty");
    const pictures = get("optionimages").split("|");
    // a picture answer may have no caption
    const answers = [1, 2, 3, 4, 5, 6, 7, 8].map((i) => ({ text: get(`option${i}`), imageUrl: pictures[i - 1] ?? "" })).filter((o) => o.text || o.imageUrl);
    const options = answers.map((o) => o.text);
    const correct = get("correct").split(/[;|]/).map((s) => s.trim()).filter(Boolean).map(Number);
    if (correct.some((c) => !Number.isInteger(c) || c < 1 || c > options.length)) bad(`correct “${get("correct")}” must be option numbers, like 2 or 1;3`);
    if (TYPED.includes(type)) { if (!options.length) bad(type === "type" ? "add at least one accepted answer in option1" : "put the answer in option1"); }
    else if (options.length < 2) bad("needs at least two options");
    if (SINGLE.includes(type) && correct.length !== 1) bad("needs exactly one number in correct");
    if (type === "multiselect" && !correct.length) bad("needs the correct option numbers");
    const real = (c: string) => {
      if (!get(c)) return undefined;
      const v = Number(get(c));
      if (!Number.isFinite(v)) bad(`${c} must be a number`);
      return v;
    };
    const num = (c: string, min: number, max: number) => {
      if (!get(c)) return null;
      const v = Number(get(c));
      if (!Number.isInteger(v) || v < min || v > max) bad(`${c} must be a whole number from ${min} to ${max}`);
      return v;
    };
    const difficulty = (get("difficulty") || "medium").toLowerCase();
    if (!["easy", "medium", "hard"].includes(difficulty)) bad("difficulty must be easy, medium or hard");
    const extras = { min: real("min"), max: real("max"), margin: real("margin"), aspect: real("aspect"), prompts: get("prompts") ? get("prompts").split("|") : undefined };
    return {
      ...Object.fromEntries(Object.entries(extras).filter(([, v]) => v !== undefined)),
      type, text: get("question"), imageUrl: get("image"), videoUrl: get("video"), timeLimit: num("time", 5, 120), points: num("points", 0, 2000),
      explanation: get("explanation"), difficulty: difficulty as Question["difficulty"],
      options: answers.map(({ text, imageUrl }, i) => ({ text, ...(imageUrl ? { imageUrl } : {}), correct: TYPED.includes(type) || correct.includes(i + 1) })),
    };
  });
  if (errors.length) return fail(errors);
  const checked = z.array(questionSchema).safeParse(questions);
  return checked.success ? { value: checked.data, errors: [] } : fail(checked.error.issues.map((i) => `Row ${Number(i.path[0]) + 2}: ${i.message}`));
}

export const EXPORT_FORMAT = "quizmela-quiz";

export function toExport({ id: _id, updatedAt: _u, questions, ...quiz }: Quiz) {
  return { format: EXPORT_FORMAT, version: 1, quiz: { ...quiz, questions: questions.map(({ id: _q, options, ...x }) => ({ ...x, options: options.map(({ id: _o, ...o }) => o) })) } };
}

/** Imported quizzes always arrive as private drafts, so they are checked before anyone plays them. */
export function fromJson(data: unknown): Imported<Quiz> {
  const d = data as { format?: string; quiz?: unknown };
  if (d?.format !== EXPORT_FORMAT || !d.quiz) return { value: null, errors: ["This isn't a QuizMela quiz file"] };
  const parsed = quizSchema.safeParse({ description: "", category: "", tags: [], theme: "dark", settings: DEFAULT_SETTINGS, ...(d.quiz as object), status: "draft", visibility: "private" });
  if (parsed.success) return { value: parsed.data, errors: [] };
  return {
    value: null,
    errors: parsed.error.issues.slice(0, 20).map((i) => {
      const [first, n, ...rest] = i.path;
      return first === "questions" && typeof n === "number" ? `Question ${n + 1}, ${rest.join(" ")}: ${i.message}` : `${i.path.join(" ")}: ${i.message}`;
    }),
  };
}
