import type { Case, Challenge } from "@/lib/content/schemas";
import type { PracticeFamily } from "./metadata";

export interface PracticeChallenge extends Challenge {
  family: PracticeFamily;
  variant: number;
  hints: [string, string, string];
  wrongSolution: string;
}

export interface VariantSpec {
  parameter: string;
  statement: string;
  body: string;
  alternative: string;
  explanation: string;
  hint: string;
  tests: Case[];
  wrong: string;
}

/** The first two cases are examples; the remaining named cases are submitted edge checks. */
export function cases<T>(entries: Array<[string, T]>, expected: (input: T) => unknown): Case[] {
  return entries.map(([label, input]) => ({ label, args: [input], expected: expected(input) }));
}

export function numbers(length: number, start = 0) {
  return Array.from({ length }, (_, index) => start + index);
}
