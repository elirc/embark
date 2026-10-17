"use client";

import type { TaskResult } from "@/lib/checker/types";
import { renderInline } from "@/lib/mdx/inline";

export type CheckStatus = "idle" | "checking" | "done";

export function PassMark({ className = "" }: { className?: string }) {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden
      className={`shrink-0 text-success ${className}`}
      fill="none"
      stroke="currentColor"
      strokeWidth="3"
      strokeLinecap="round"
      strokeLinejoin="round"
    >
      <path d="M5 12.5l4.5 4.5L19 7.5" />
    </svg>
  );
}

export function FailMark() {
  return (
    <svg
      width="18"
      height="18"
      viewBox="0 0 24 24"
      aria-hidden
      className="shrink-0 text-muted"
      fill="none"
      stroke="currentColor"
      strokeWidth="2.5"
      strokeLinecap="round"
    >
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8v5M12 16.5v.01" />
    </svg>
  );
}

/**
 * The verdict of a check (SPEC 5.7): quiet success, or the first failing check's message with
 * the others collapsed. Failure text is neutral, never red: red is for real errors only.
 */
export function CheckFeedback({
  status,
  result,
  passText = "Passed.",
  xpText,
}: {
  status: CheckStatus;
  result: TaskResult | null;
  passText?: string;
  /** e.g. "+10 XP" */
  xpText?: string;
}) {
  return (
    <div role="status" aria-live="polite" className="text-sm" data-testid="check-feedback">
      {status === "checking" ? (
        <p className="text-muted">Checking your code…</p>
      ) : status === "done" && result ? (
        result.pass ? (
          <p className="flex items-center gap-2 font-medium text-success-text" data-result="pass">
            <PassMark className="hoist-pass" />
            <span>{passText}</span>
            {xpText ? <span className="hoist-pass font-mono text-xs">{xpText}</span> : null}
          </p>
        ) : (
          <div data-result="fail">
            <p className="flex items-start gap-2">
              <FailMark />
              <span data-testid="first-failure">
                {renderInline(result.firstFailure?.message ?? "Not yet.")}
              </span>
            </p>
            {result.results.length > 1 ? (
              <details className="mt-2 pl-6">
                <summary className="min-h-6 w-fit cursor-pointer py-0.5 text-muted">
                  All checks ({result.results.filter((r) => r.pass).length} of{" "}
                  {result.results.length} passing)
                </summary>
                <CheckList result={result} />
              </details>
            ) : null}
          </div>
        )
      ) : null}
    </div>
  );
}

/** Every check with pass or fail (the workspace's Tests tab, SPEC 5.6). */
export function CheckList({ result }: { result: TaskResult }) {
  return (
    <ol className="mt-2 space-y-2" aria-label="Checks">
      {result.results.map((r) => (
        <li
          key={r.checkIndex}
          className="flex items-start gap-2"
          data-pass={r.pass ? "true" : "false"}
        >
          {r.pass ? <PassMark /> : <FailMark />}
          <span>
            <span className="sr-only">{r.pass ? "Passed: " : "Not yet: "}</span>
            {renderInline(r.message)}
          </span>
        </li>
      ))}
    </ol>
  );
}
