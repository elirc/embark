import type { Metadata } from "next";
import { PracticeBank } from "@/components/practice/PracticeBank";
import { PRACTICE_COUNT, PRACTICE_FAMILIES } from "@/lib/practice/metadata";

export const metadata: Metadata = {
  title: "Practice bank | Hoist",
  description: `Build fluency with ${PRACTICE_COUNT.toLocaleString("en-US")} generated JavaScript practice variants across ${PRACTICE_FAMILIES.length} authored exercise families. Filter by skill, solve in your browser, and track progress.`,
};

export default function PracticePage() {
  return (
    <div className="mx-auto max-w-7xl space-y-8 px-4 py-8 sm:py-12">
      <header className="max-w-3xl space-y-4">
        <p className="font-mono text-sm font-medium tracking-wide text-accent-text">
          REPETITION WITH A PURPOSE
        </p>
        <h1 className="text-4xl font-bold tracking-tight sm:text-5xl">Practice bank</h1>
        <p className="text-lg text-muted">
          Turn a concept into a skill. Pick a problem family, write real JavaScript, and get
          feedback from examples and edge cases.
        </p>
        <p className="text-sm text-muted">
          <strong className="text-foreground">
            {PRACTICE_COUNT.toLocaleString("en-US")} generated practice variants
          </strong>{" "}
          from {PRACTICE_FAMILIES.length} authored families, with 60 parameterized problems each.
          These drills complement the lessons: every variant has its own requirements, examples,
          tests, saved code, and worked solutions.
        </p>
      </header>
      <PracticeBank />
    </div>
  );
}
