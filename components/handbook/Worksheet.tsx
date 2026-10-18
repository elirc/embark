"use client";

/**
 * An exercise's worksheet (lib/handbook/worksheet.ts finds the parts; the page renders their
 * Markdown on the server and passes it in): acceptance criteria as checkboxes, the self-review
 * rubric as a 0 / 1 / 2 choice per row with a running total, reflection answers and notes, and
 * the summary at the top of the page. State lives in the browser-local handbook store; controls
 * are disabled until it is read after hydration.
 */
import { useId, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { handbookActions, useHandbookProgress } from "@/lib/handbook/progress";
import { worksheetTotals, type RubricScore } from "@/lib/handbook/progress-data";
import type { WorksheetKeys } from "@/lib/handbook/worksheet";
import { HandbookStorageNotice } from "./ReadingProgress";

function useSheet(slug: string) {
  const sheet = useHandbookProgress((s) => s.data.worksheets[slug]);
  const ready = useHandbookProgress((s) => s.ready);
  return { sheet: ready ? sheet : undefined, ready };
}

const plural = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

/** The worksheet's totals at the top of an exercise, linking to each part. */
export function WorksheetSummary({
  slug,
  keys,
  anchors,
}: {
  slug: string;
  keys: WorksheetKeys;
  anchors: { checklist?: string; rubric?: string; reflections?: string };
}) {
  const { sheet, ready } = useSheet(slug);
  const totals = worksheetTotals(sheet, { checks: keys.checks, rows: keys.rows });
  const answered = keys.questions.filter((k) => sheet?.reflections[k]?.trim()).length;
  const value = (text: string) => (ready ? text : "…");
  const rows: { label: string; value: string; href?: string; testId: string }[] = [];
  if (keys.checks.length) {
    rows.push({
      label: "Acceptance criteria",
      value: value(`${totals.checked} of ${totals.checkTotal} checked`),
      href: anchors.checklist,
      testId: "summary-checked",
    });
  }
  if (keys.rows.length) {
    rows.push({
      label: "Self-review score",
      value: value(`${totals.score} of ${totals.maxScore}`),
      href: anchors.rubric,
      testId: "summary-score",
    });
  }
  if (keys.questions.length) {
    rows.push({
      label: "Reflections",
      value: value(`${answered} of ${keys.questions.length} answered`),
      href: anchors.reflections,
      testId: "summary-reflections",
    });
  }
  return (
    <section
      aria-labelledby="worksheet-summary-heading"
      className="rounded-card border border-border bg-surface p-4 sm:p-5"
      data-testid="worksheet-summary"
    >
      <h2 id="worksheet-summary-heading" className="font-heading text-lg font-bold">
        Worksheet
      </h2>
      <dl className="mt-2 grid gap-x-6 gap-y-2 text-sm sm:grid-cols-3">
        {rows.map((row) => (
          <div key={row.label}>
            <dt className="text-muted">{row.label}</dt>
            <dd className="font-medium" data-testid={row.testId}>
              {row.href ? (
                <a href={`#${row.href}`} className="inline-flex min-h-6 items-center underline">
                  {row.value}
                </a>
              ) : (
                row.value
              )}
            </dd>
          </div>
        ))}
      </dl>
      <p className="mt-3 text-xs text-muted">
        Your answers are saved in this browser as you go, separate from your course progress.
      </p>
    </section>
  );
}

function SectionHeading({ id, children }: { id: string; children: ReactNode }) {
  return (
    <h2 id={id} className="mt-10 mb-3 scroll-mt-24 text-2xl font-bold">
      {children}
    </h2>
  );
}

/** Acceptance criteria: one real checkbox per item. */
export function WorksheetChecklist({
  slug,
  heading,
  before,
  after,
  items,
}: {
  slug: string;
  heading: { id: string; text: string };
  before?: ReactNode;
  after?: ReactNode;
  items: { key: string; content: ReactNode }[];
}) {
  const { sheet, ready } = useSheet(slug);
  const base = useId();
  const checked = items.filter((i) => sheet?.checks[i.key] === true).length;
  return (
    <section aria-labelledby={heading.id} data-testid="worksheet-checklist">
      <SectionHeading id={heading.id}>{heading.text}</SectionHeading>
      {before}
      <ul className="my-3 space-y-2" data-checklist="">
        {items.map((item) => {
          const id = `${base}-${item.key}`;
          return (
            <li key={item.key} className="flex items-start gap-3" data-task="">
              <input
                id={id}
                type="checkbox"
                className="mt-0.5 h-6 w-6 shrink-0 cursor-pointer accent-accent"
                checked={sheet?.checks[item.key] === true}
                disabled={!ready}
                onChange={(event) =>
                  handbookActions.setCheck(slug, item.key, event.currentTarget.checked)
                }
              />
              <label htmlFor={id} className="min-w-0 flex-1 cursor-pointer pt-0.5 [&_p]:my-0">
                {item.content}
              </label>
            </li>
          );
        })}
      </ul>
      <p className="text-sm text-muted" data-testid="checklist-count">
        {ready ? `${checked} of ${items.length} criteria met.` : null}
      </p>
      {after}
    </section>
  );
}

/** The self-review rubric: a 0 / 1 / 2 radio group per row and a running total. */
export function WorksheetRubric({
  slug,
  heading,
  before,
  after,
  levels,
  rows,
}: {
  slug: string;
  heading: { id: string; text: string };
  before?: ReactNode;
  after?: ReactNode;
  levels: { score: RubricScore; label: string; heading: string }[];
  rows: { key: string; criterion: string; cells: { score: RubricScore; content: ReactNode }[] }[];
}) {
  const { sheet, ready } = useSheet(slug);
  const base = useId();
  const totals = worksheetTotals(sheet, { checks: [], rows: rows.map((r) => r.key) });
  return (
    <section aria-labelledby={heading.id} data-testid="worksheet-rubric">
      <SectionHeading id={heading.id}>{heading.text}</SectionHeading>
      {before}
      <p className="my-3 text-sm text-muted">
        Score each row 0, 1 or 2. {levels.map((l) => `${l.score}: ${l.label}`).join(", ")}.
      </p>
      <div className="space-y-4">
        {rows.map((row) => {
          const current = sheet?.scores[row.key];
          return (
            <fieldset
              key={row.key}
              className="min-w-0 rounded-card border border-border bg-surface p-3 sm:p-4"
              data-testid="rubric-row"
            >
              <legend className="float-left mb-2 w-full font-semibold break-words">
                {row.criterion}
              </legend>
              <div className="clear-left grid gap-2 sm:grid-cols-3">
                {levels.map((level, i) => {
                  const id = `${base}-${row.key}-${level.score}`;
                  const selected = current === level.score;
                  return (
                    <div
                      key={level.score}
                      className={`rounded-control border p-2.5 ${selected ? "border-accent bg-background" : "border-border"}`}
                    >
                      <label
                        htmlFor={id}
                        className="flex min-h-6 cursor-pointer items-center gap-2 font-medium"
                      >
                        <input
                          id={id}
                          type="radio"
                          name={`${base}-${row.key}`}
                          value={level.score}
                          className="h-6 w-6 shrink-0 cursor-pointer accent-accent"
                          checked={selected}
                          disabled={!ready}
                          aria-describedby={`${id}-text`}
                          onChange={() => handbookActions.setScore(slug, row.key, level.score)}
                        />
                        {level.heading}
                      </label>
                      <div id={`${id}-text`} className="mt-1 text-sm text-muted [&_p]:my-0">
                        {row.cells[i]?.content}
                      </div>
                    </div>
                  );
                })}
              </div>
              {current !== undefined ? (
                <Button
                  variant="ghost"
                  size="sm"
                  className="mt-2"
                  onClick={(event) => {
                    // The button goes away with the score: keep focus in the row, on its first
                    // choice, rather than dropping it to the page.
                    event.currentTarget
                      .closest("fieldset")
                      ?.querySelector<HTMLInputElement>('input[type="radio"]')
                      ?.focus();
                    handbookActions.setScore(slug, row.key, null);
                  }}
                >
                  Clear score<span className="sr-only"> for {row.criterion}</span>
                </Button>
              ) : null}
            </fieldset>
          );
        })}
      </div>
      <p
        role="status"
        aria-live="polite"
        className="mt-4 rounded-card border border-border bg-surface p-3 font-medium"
        data-testid="rubric-total"
      >
        {ready
          ? `Self-review score: ${totals.score} of ${totals.maxScore} (${totals.scored} of ${plural(totals.rowTotal, "row")} scored)`
          : `Self-review score: ${plural(rows.length, "row")} to score`}
      </p>
      {after}
    </section>
  );
}

/** Reflection questions: an answer box each, saved as you type. */
export function WorksheetReflections({
  slug,
  heading,
  before,
  after,
  questions,
  children,
}: {
  slug: string;
  heading: { id: string; text: string };
  before?: ReactNode;
  after?: ReactNode;
  questions: { key: string; content: ReactNode }[];
  /** Shown after the answers, before the section’s closing text (the notes box). */
  children?: ReactNode;
}) {
  const { sheet, ready } = useSheet(slug);
  const base = useId();
  return (
    <section aria-labelledby={heading.id} data-testid="worksheet-reflections">
      <SectionHeading id={heading.id}>{heading.text}</SectionHeading>
      {before}
      <ol className="my-3 list-decimal space-y-5 pl-6">
        {questions.map((q) => {
          const id = `${base}-${q.key}`;
          return (
            <li key={q.key} className="pl-1">
              <div id={`${id}-question`} className="[&_p]:my-0">
                {q.content}
              </div>
              <textarea
                id={id}
                aria-labelledby={`${id}-question`}
                rows={4}
                maxLength={10_000}
                disabled={!ready}
                value={sheet?.reflections[q.key] ?? ""}
                onChange={(event) => handbookActions.setReflection(slug, q.key, event.target.value)}
                className="mt-2 w-full resize-y rounded-control border border-control-border bg-background p-3 text-sm leading-relaxed"
                data-testid="reflection-answer"
              />
            </li>
          );
        })}
      </ol>
      <p className="text-sm text-muted">Answers are saved in this browser as you type.</p>
      {children}
      {after}
    </section>
  );
}

/** Free notes for the exercise, after the worksheet. */
export function WorksheetNotes({ slug }: { slug: string }) {
  const { sheet, ready } = useSheet(slug);
  const id = useId();
  return (
    <div className="mt-8 space-y-2" data-testid="worksheet-notes">
      <label htmlFor={id} className="block font-semibold">
        Your notes on this exercise
      </label>
      <textarea
        id={id}
        rows={5}
        maxLength={20_000}
        disabled={!ready}
        value={sheet?.notes ?? ""}
        onChange={(event) => handbookActions.setNotes(slug, event.target.value)}
        className="w-full resize-y rounded-control border border-control-border bg-background p-3 text-sm leading-relaxed"
      />
      <HandbookStorageNotice />
    </div>
  );
}
