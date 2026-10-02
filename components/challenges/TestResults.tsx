"use client";

import { useState } from "react";
import { Button } from "@/components/ui/Button";
import { ErrorCard } from "@/components/workspace/ErrorCard";
import { PassMark } from "@/components/workspace/CheckFeedback";
import type { ChallengeCaseResult, ChallengeResult } from "@/lib/checker/challenge";
import { describeValue } from "@/lib/checker/feedback";
import type { Files } from "@/lib/content/schemas";
import { formatConsoleEntry } from "@/lib/runner/format";

export const formatArgs = (c: Pick<ChallengeCaseResult, "args">) =>
  c.args.map(describeValue).join(", ");

export function actualText(c: ChallengeCaseResult): string {
  if (c.actual) return describeValue(c.actual);
  if (c.error) return c.error.kind === "syntax" ? "not run" : `threw ${c.error.name}`;
  return "—";
}

function FailMark() {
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
 * Per-test results (SPEC 5.9: "Results list each test with input, expected and actual values").
 * The first failing test is expanded with its message, what it printed and, when it threw, the
 * plain-language error explanation; other failures expand on request.
 */
export function TestResults({
  cases,
  files,
  caption,
}: {
  cases: ChallengeCaseResult[];
  files: Files;
  caption: string;
}) {
  const firstFail = cases.findIndex((c) => !c.pass);
  const [open, setOpen] = useState<Set<number>>(() => new Set(firstFail >= 0 ? [firstFail] : []));
  const toggle = (i: number) =>
    setOpen((s) => {
      const next = new Set(s);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  return (
    <div
      className="overflow-x-auto rounded-card border border-border bg-surface"
      role="region"
      aria-label={caption}
      tabIndex={0}
    >
      <table className="w-full min-w-[34rem] border-collapse text-sm" data-testid="test-table">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr className="border-b border-border text-left text-muted">
            <th scope="col" className="px-3 py-2 font-medium">
              Result
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Test
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Input
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Expected
            </th>
            <th scope="col" className="px-3 py-2 font-medium">
              Actual
            </th>
          </tr>
        </thead>
        <tbody>
          {cases.map((c, i) => {
            const expanded = open.has(i);
            const detailsId = `test-details-${i}`;
            return [
              <tr
                key={`row-${i}`}
                className="border-b border-border align-top last:border-0"
                data-testid="test-row"
                data-pass={c.pass ? "true" : "false"}
              >
                <td className="px-3 py-2">
                  <span className="flex items-center gap-1.5">
                    {c.pass ? <PassMark /> : <FailMark />}
                    <span className={c.pass ? "text-success-text" : "text-foreground"}>
                      {c.pass ? "Pass" : "Fail"}
                    </span>
                  </span>
                </td>
                <td className="px-3 py-2">{c.label}</td>
                <td className="px-3 py-2 font-mono text-code break-all" data-testid="test-input">
                  {formatArgs(c)}
                </td>
                <td className="px-3 py-2 font-mono text-code break-all" data-testid="test-expected">
                  {describeValue(c.expected)}
                </td>
                <td className="px-3 py-2 font-mono text-code break-all" data-testid="test-actual">
                  {actualText(c)}
                  {!c.pass ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="ml-1 h-7 px-2 font-sans"
                      aria-expanded={expanded}
                      aria-controls={detailsId}
                      onClick={() => toggle(i)}
                    >
                      {expanded ? "Hide details" : "Details"}
                    </Button>
                  ) : null}
                </td>
              </tr>,
              !c.pass && expanded ? (
                <tr
                  key={`details-${i}`}
                  id={detailsId}
                  className="border-b border-border last:border-0"
                >
                  <td
                    colSpan={5}
                    className="space-y-2 bg-background px-3 py-3"
                    data-testid="test-details"
                  >
                    <p>{c.message}</p>
                    {c.console.length > 0 ? (
                      <div>
                        <p className="text-xs text-muted">It printed:</p>
                        <pre className="font-mono text-code whitespace-pre-wrap">
                          {c.console.map(formatConsoleEntry).join("\n")}
                        </pre>
                      </div>
                    ) : null}
                    {c.error && c.error.kind !== "syntax" ? (
                      <ErrorCard error={c.error} files={files} />
                    ) : null}
                  </td>
                </tr>
              ) : null,
            ];
          })}
        </tbody>
      </table>
    </div>
  );
}

/** Pass/fail counts for a set of cases. */
export function countPasses(cases: readonly ChallengeCaseResult[]) {
  return { passed: cases.filter((c) => c.pass).length, total: cases.length };
}

export type { ChallengeResult };
