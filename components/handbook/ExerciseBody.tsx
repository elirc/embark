/**
 * An exercise page's body with its worksheet (server component): the Markdown segments render
 * as before, and the acceptance criteria, rubric and reflection questions found by
 * `splitWorksheet` (lib/handbook/worksheet.ts) render as interactive parts, their Markdown
 * (items, cells, questions) rendered here and passed to the client components.
 */
import "server-only";
import type { ReactNode } from "react";
import { renderHandbookMarkdown } from "@/lib/handbook/render";
import type { SplitWorksheet } from "@/lib/handbook/worksheet";
import {
  WorksheetChecklist,
  WorksheetNotes,
  WorksheetReflections,
  WorksheetRubric,
} from "./Worksheet";

export async function ExerciseBody({
  slug,
  file,
  worksheet,
}: {
  slug: string;
  file: string;
  worksheet: SplitWorksheet;
}) {
  const md = (markdown: string): Promise<ReactNode> | null =>
    markdown ? renderHandbookMarkdown(markdown, file) : null;
  const parts = await Promise.all(
    worksheet.segments.map(async (segment, i): Promise<ReactNode> => {
      if (segment.type === "markdown") {
        return <div key={i}>{await md(segment.markdown)}</div>;
      }
      const [before, after] = await Promise.all([md(segment.before), md(segment.after)]);
      if (segment.type === "checklist") {
        const items = await Promise.all(
          segment.items.map(async (item) => ({ key: item.key, content: await md(item.markdown) })),
        );
        return (
          <WorksheetChecklist
            key={i}
            slug={slug}
            heading={segment.heading}
            before={before}
            after={after}
            items={items}
          />
        );
      }
      if (segment.type === "rubric") {
        const rows = await Promise.all(
          segment.rows.map(async (row) => ({
            key: row.key,
            criterion: row.criterion,
            // Objects, not a bare array of elements: an element array in props needs keys.
            cells: await Promise.all(
              row.cells.map(async (cell) => ({
                score: cell.score,
                content: await md(cell.markdown),
              })),
            ),
          })),
        );
        return (
          <WorksheetRubric
            key={i}
            slug={slug}
            heading={segment.heading}
            before={before}
            after={after}
            levels={segment.levels}
            rows={rows}
          />
        );
      }
      const questions = await Promise.all(
        segment.questions.map(async (q) => ({ key: q.key, content: await md(q.markdown) })),
      );
      return (
        <WorksheetReflections
          key={i}
          slug={slug}
          heading={segment.heading}
          before={before}
          after={after}
          questions={questions}
        >
          <WorksheetNotes slug={slug} />
        </WorksheetReflections>
      );
    }),
  );
  const hasReflections = worksheet.segments.some((s) => s.type === "reflections");
  return (
    <>
      {parts}
      {hasReflections ? null : <WorksheetNotes slug={slug} />}
    </>
  );
}
