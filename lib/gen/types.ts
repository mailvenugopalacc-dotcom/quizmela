/** Shapes shared by the AI generator's server and screens. */
import { z } from "zod";
import type { Question } from "../types";

export const LANGUAGES = ["English", "Hindi", "Kannada", "Telugu", "Tamil", "Malayalam"] as const;
export const BLOOMS = { knowledge: "Knowledge", understanding: "Understanding", application: "Application", analysis: "Analysis", critical: "Critical thinking" } as const;
export type Bloom = keyof typeof BLOOMS;
export const FORMATS = {
  multiple: "Multiple choice", truefalse: "True / False", multiselect: "Multiple select", scenario: "Scenario", fill: "Fill in the blank",
  type: "Type the answer", match: "Matching", order: "Ordering", image: "Image-based",
} as const;
export type Format = keyof typeof FORMATS;
export const LEVELS = { beginner: "Beginner", intermediate: "Intermediate", advanced: "Advanced", mixed: "Mixed" } as const;
export const COUNTS = [5, 10, 15, 20, 30, 50];
export const MAX_COUNT = 60;

// "Other languages": any name the chosen model understands
const language = z.string().trim().min(2).max(40).regex(/^[\p{L}\p{M} ()-]+$/u, "Enter a language name");

export const settingsSchema = z.object({
  count: z.number().int().min(1).max(MAX_COUNT, `At most ${MAX_COUNT} questions at a time`).default(10),
  level: z.enum(Object.keys(LEVELS) as [keyof typeof LEVELS]).default("mixed"),
  blooms: z.array(z.enum(Object.keys(BLOOMS) as [Bloom])).default([]),
  formats: z.array(z.enum(Object.keys(FORMATS) as [Format])).min(1, "Pick at least one question format").default(["multiple", "truefalse"]),
  focus: z.enum(["important", "whole"]).default("whole"),
  /** "sourceId|ref" of the chosen sections; empty means all of them */
  sections: z.array(z.string().max(80)).max(2000).default([]),
  language: language.default("English"),
  secondLanguage: z.union([language, z.literal("")]).default(""),
  keepTerms: z.boolean().default(true),
  explanations: z.boolean().default(true),
  audience: z.string().max(100).default(""),
});
export type GenSettings = z.infer<typeof settingsSchema>;

export type Topic = { name: string; subtopics: string[]; refs: string[]; points: { kind: string; text: string }[] };

export type Check = { state: "passed" | "review" | "unchecked"; flags: string[]; confidence: number | null };
export type Item = {
  key: string; question: Question; status: "pending" | "approved" | "rejected";
  bloom: Bloom; style: "standard" | "scenario" | "application"; topic: string;
  sourceId: string; source: string; ref: string; quote: string;
  check: Check;
};

export type SourceView = {
  id: string; kind: string; name: string; size: number; status: "processing" | "ready" | "failed"; error: string; warnings: string[];
  chars: number; sections: { ref: string; title: string; chars: number; preview: string; images: string[] }[];
};
export type JobView = { id: string; kind: string; status: "queued" | "running" | "done" | "failed" | "cancelled"; progress: number; message: string; error: string };
export type ProjectView = {
  id: string; title: string; topic: string; sourceIds: string[]; settings: GenSettings; outline: Topic[]; items: Item[]; notes: string[];
  quizId: string | null; job: JobView | null; usage: { input: number; output: number; cost: number | null }; versions: { id: number; label: string; at: string }[];
};
export type Estimate = { calls: number; input: number; output: number; cost: number | null; provider: string; model: string };
