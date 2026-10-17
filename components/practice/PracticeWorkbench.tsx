"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { ChallengeSolver } from "@/components/challenges/ChallengeSolver";
import { Button, buttonClasses } from "@/components/ui/Button";
import { HighlightedCode } from "@/lib/mdx/highlight-client";
import type { PracticeChallenge } from "@/lib/practice/types";
import { itemKey, useProgress } from "@/lib/progress/store";

/**
 * Variant navigation arrives as props: importing lib/practice/selection here would ship the
 * metadata for every practice family in this page's first-load JavaScript.
 */
export function PracticeWorkbench({
  challengeJson,
  variantCount,
  nextId: next,
  previousId: previous,
}: {
  challengeJson: string;
  variantCount: number;
  nextId: string;
  previousId: string;
}) {
  // A JSON string retains own keys such as "__proto__" across the server/client boundary.
  const challenge = useMemo(() => JSON.parse(challengeJson) as PracticeChallenge, [challengeJson]);
  const [hints, setHints] = useState(0);
  const [studying, setStudying] = useState(false);
  const [revealError, setRevealError] = useState("");
  const reveal = useProgress((state) => state.reveal);
  const previouslyRevealed = useProgress(
    (state) => !!state.reveals[itemKey("challenge", challenge.id)],
  );

  async function study() {
    try {
      await reveal("challenge", challenge.id);
      setStudying(true);
      setRevealError("");
    } catch {
      setRevealError("Could not save your study progress. Please try again.");
    }
  }

  return (
    <>
      <div className="mx-auto max-w-7xl px-4 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-card border border-border bg-surface p-4">
          <div>
            <Link
              href={`/practice?family=${challenge.family.id}`}
              className="font-medium underline underline-offset-2"
            >
              Practice bank · {challenge.family.title}
            </Link>
            <p className="mt-1 text-xs text-muted">
              Generated practice variant {challenge.variant} of {variantCount}. Your code and
              completion save separately for every variant.
            </p>
          </div>
          <nav aria-label="Practice variants" className="flex flex-wrap gap-2">
            <Link href={`/practice/${previous}`} className={buttonClasses("ghost", "sm")}>
              Previous variant
            </Link>
            <Link
              href={`/practice/${next}`}
              className={buttonClasses("secondary", "sm")}
              data-testid="next-practice-variant"
            >
              Next variant →
            </Link>
          </nav>
        </div>
      </div>
      <ChallengeSolver
        key={challenge.id}
        challenge={challenge}
        track={{ title: "Practice bank", href: "/practice" }}
        statement={
          <div className="space-y-5">
            <p className="leading-relaxed">{challenge.statement}</p>
            <p className="text-sm text-muted">
              Implement <code className="font-mono">solve</code> and return the result. Run tests
              checks the examples; Submit also checks edge cases.
            </p>
            <div className="rounded-card border border-border bg-surface p-4">
              <h3 className="font-bold">Need a nudge?</h3>
              <p className="mt-1 text-sm text-muted">
                Reveal a hint at a time, or study a worked solution below the editor.
              </p>
              {hints > 0 ? (
                <ol className="mt-3 list-decimal space-y-2 pl-5 text-sm">
                  {challenge.hints.slice(0, hints).map((hint) => (
                    <li key={hint}>{hint}</li>
                  ))}
                </ol>
              ) : null}
              <Button
                className="mt-3"
                variant="secondary"
                size="sm"
                disabled={hints === challenge.hints.length}
                onClick={() => setHints((count) => count + 1)}
              >
                {hints === challenge.hints.length
                  ? "All hints revealed"
                  : `Reveal hint ${hints + 1}`}
              </Button>
            </div>
          </div>
        }
        explanation={<p>{challenge.explanation}</p>}
      />
      <section className="mx-auto max-w-7xl px-4 pb-10" aria-labelledby="study-practice-heading">
        <div className="space-y-4 rounded-card border border-border bg-surface p-5">
          <h2 id="study-practice-heading" className="text-xl font-bold">
            Study the approach
          </h2>
          <p className="max-w-prose text-sm text-muted">
            Use a worked example when you get stuck. Reading the solution records a reveal; you
            still need to submit passing code to mark this variant solved.
          </p>
          {studying || previouslyRevealed ? (
            <div className="space-y-4" data-testid="practice-study-solution">
              <HighlightedCode code={challenge.solution} label="Worked practice solution" />
              <p className="max-w-prose">{challenge.explanation}</p>
              <p className="text-sm text-muted">
                Try explaining the key decision aloud, then solve the next variant without looking.
              </p>
            </div>
          ) : (
            <Button variant="secondary" onClick={() => void study()}>
              Reveal worked solution
            </Button>
          )}
          {revealError ? <p role="alert">{revealError}</p> : null}
          {/* A block of its own: beside the inline Reveal button it read as one fused control. */}
          <p>
            <Link
              href={`/practice/${next}`}
              className="inline-flex min-h-6 items-center text-sm font-medium underline underline-offset-2"
            >
              Apply it to the next variant →
            </Link>
          </p>
        </div>
      </section>
    </>
  );
}
