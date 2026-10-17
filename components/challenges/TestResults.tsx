"use client";

import { useId, useState } from "react";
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

/** What a failing case's details add beyond its row: what it printed and the error card. */
const hasMoreDetails = (c: ChallengeCaseResult) =>
  c.console.length > 0 || (!!c.error && c.error.kind !== "syntax");

/*
 * Layout (follow-up pass). A table while the results box is at least 32rem wide; narrower (a
 * phone, a narrow column) each test is a card: the result and the test's name on one line, then
 * Input, Expected and Actual as labelled lines, then the Details toggle. Values wrap anywhere
 * only when they must (`overflow-wrap: anywhere`, not `break-all`, so "Hello, World!" breaks at
 * its space; the test's name breaks between words only, so the table does not squeeze it), and
 * nothing has a minimum width, so the box never scrolls sideways at 360 px. The
 * explicit table roles keep the table's semantics where the cards change its `display`.
 */
const CARD = "@max-lg:block";
const VALUE =
  "px-3 py-2 align-top font-mono text-code [overflow-wrap:anywhere] @max-lg:col-span-2 @max-lg:flex @max-lg:gap-3 @max-lg:px-0 @max-lg:py-0.5";
const CARD_LABEL = "hidden w-[4.5rem] shrink-0 font-sans text-sm text-muted @max-lg:inline";

/**
 * Per-test results (SPEC 5.9: "Results list each test with input, expected and actual values").
 * The first failing test is expanded with its message, what it printed and, when it threw, the
 * plain-language error explanation; other failures expand on request. When the caller already
 * shows the first failure's message above the results (`messageShownAbove`: the submit verdict),
 * its details do not repeat it and open by themselves only when they have more to show.
 */
export function TestResults({
  cases,
  files,
  caption,
  messageShownAbove = false,
}: {
  cases: ChallengeCaseResult[];
  files: Files;
  caption: string;
  messageShownAbove?: boolean;
}) {
  const idPrefix = useId();
  const firstFail = cases.findIndex((c) => !c.pass);
  const [open, setOpen] = useState<Set<number>>(
    () =>
      new Set(
        firstFail >= 0 && (!messageShownAbove || hasMoreDetails(cases[firstFail]!))
          ? [firstFail]
          : [],
      ),
  );
  const toggle = (i: number) =>
    setOpen((s) => {
      const next = new Set(s);
      if (next.has(i)) next.delete(i);
      else next.add(i);
      return next;
    });

  return (
    <div
      className="@container overflow-x-auto rounded-card border border-border bg-surface"
      role="region"
      aria-label={caption}
      tabIndex={0}
    >
      <table
        role="table"
        className={`w-full border-collapse text-sm ${CARD}`}
        data-testid="test-table"
      >
        <caption className="sr-only">{caption}</caption>
        <thead role="rowgroup" className="@max-lg:sr-only">
          <tr role="row" className="border-b border-border text-left text-muted">
            <th role="columnheader" scope="col" className="px-3 py-2 font-medium">
              Result
            </th>
            <th role="columnheader" scope="col" className="px-3 py-2 font-medium">
              Test
            </th>
            <th role="columnheader" scope="col" className="px-3 py-2 font-medium">
              Input
            </th>
            <th role="columnheader" scope="col" className="px-3 py-2 font-medium">
              Expected
            </th>
            <th role="columnheader" scope="col" className="px-3 py-2 font-medium">
              Actual
            </th>
            <th role="columnheader" scope="col" className="w-px px-3 py-2 font-medium">
              <span className="sr-only">Details</span>
            </th>
          </tr>
        </thead>
        <tbody role="rowgroup" className={CARD}>
          {cases.map((c, i) => {
            const expanded = open.has(i);
            const detailsId = `${idPrefix}-details-${i}`;
            const repeat = messageShownAbove && i === firstFail;
            return [
              <tr
                key={`row-${i}`}
                role="row"
                className={`border-b border-border last:border-0 @max-lg:grid @max-lg:grid-cols-[auto_minmax(0,1fr)] @max-lg:gap-x-3 @max-lg:px-3 @max-lg:py-2 ${expanded ? "@max-lg:border-b-0" : ""}`}
                data-testid="test-row"
                data-pass={c.pass ? "true" : "false"}
              >
                <td role="cell" className="px-3 py-2 align-top @max-lg:p-0">
                  <span className="flex items-center gap-1.5">
                    {c.pass ? <PassMark /> : <FailMark />}
                    <span className={c.pass ? "text-success-text" : "text-foreground"}>
                      {c.pass ? "Pass" : "Fail"}
                    </span>
                  </span>
                </td>
                <td
                  role="cell"
                  className="px-3 py-2 align-top break-words @max-lg:p-0 @max-lg:pb-1 @max-lg:font-medium"
                >
                  {c.label}
                </td>
                <td role="cell" className={VALUE} data-testid="test-input">
                  <span aria-hidden className={CARD_LABEL}>
                    Input
                  </span>
                  <span className="min-w-0">{formatArgs(c)}</span>
                </td>
                <td role="cell" className={VALUE} data-testid="test-expected">
                  <span aria-hidden className={CARD_LABEL}>
                    Expected
                  </span>
                  <span className="min-w-0">{describeValue(c.expected)}</span>
                </td>
                <td role="cell" className={VALUE} data-testid="test-actual">
                  <span aria-hidden className={CARD_LABEL}>
                    Actual
                  </span>
                  <span className="min-w-0">{actualText(c)}</span>
                </td>
                <td
                  role="cell"
                  className="px-3 py-1.5 text-right align-top whitespace-nowrap @max-lg:col-span-2 @max-lg:p-0 @max-lg:pt-1 @max-lg:text-left"
                >
                  {!c.pass ? (
                    <Button
                      variant="ghost"
                      size="sm"
                      className="h-7 px-2 @max-lg:-ml-2"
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
                  role="row"
                  id={detailsId}
                  className="border-b border-border last:border-0 @max-lg:block"
                >
                  <td
                    role="cell"
                    colSpan={6}
                    className="min-w-0 space-y-2 bg-background px-3 py-3 @max-lg:block"
                    data-testid="test-details"
                  >
                    {repeat ? null : <p className="[overflow-wrap:anywhere]">{c.message}</p>}
                    {c.console.length > 0 ? (
                      <div>
                        <p className="text-xs text-muted">It printed:</p>
                        <pre className="font-mono text-code [overflow-wrap:anywhere] whitespace-pre-wrap">
                          {c.console.map(formatConsoleEntry).join("\n")}
                        </pre>
                      </div>
                    ) : null}
                    {c.error && c.error.kind !== "syntax" ? (
                      <ErrorCard error={c.error} files={files} />
                    ) : null}
                    {repeat && !hasMoreDetails(c) ? (
                      <p className="text-muted">It printed nothing and threw nothing.</p>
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
