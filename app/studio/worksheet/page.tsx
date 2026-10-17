import type { Metadata } from "next";
import Link from "next/link";
import { getStudioConcept } from "@/content/studio";
import { BackLink } from "@/components/studio/BackLink";
import { PrintSheetButton } from "@/components/studio/PrintSheetButton";
import { buttonClasses } from "@/components/ui/Button";
import { worksheetHref } from "@/lib/studio/workspace";

export const metadata: Metadata = {
  title: "Printable study sheet",
  description:
    "Personal JavaScript recall prompts and reference answers for study away from the screen.",
};
export default async function WorksheetPage({
  searchParams,
}: {
  searchParams: Promise<{ ids?: string; answers?: string }>;
}) {
  const params = await searchParams;
  const ids =
    typeof params.ids === "string" && params.ids.length <= 700
      ? [...new Set(params.ids.split(","))].slice(0, 6)
      : [];
  const concepts = ids.flatMap((id) => {
    const c = getStudioConcept(id);
    return c ? [c] : [];
  });
  const answers = params.answers === "1";
  const builder = "/studio?tab=workshop&tool=sheets";
  if (!concepts.length)
    // No sheet to print: say so and offer the one next step, instead of sheet instructions.
    return (
      <div className="mx-auto max-w-2xl px-4 py-16">
        <h1 className="text-3xl font-bold">Build a study sheet first</h1>
        <p className="mt-4 text-muted">
          Choose one to six concepts in the study sheet builder. It makes a question sheet to work
          through on paper and a separate reference sheet to check your answers.
        </p>
        <Link href={builder} className={buttonClasses("primary", "md", "mt-6")}>
          Open the study sheet builder
        </Link>
      </div>
    );
  return (
    <div className="mx-auto max-w-4xl space-y-6 px-4 py-10" data-print-root>
      <div data-print-hide className="flex flex-wrap items-center gap-4">
        <BackLink href={builder}>Study sheet builder</BackLink>
        <PrintSheetButton />
        <Link
          className="underline"
          href={worksheetHref(
            concepts.map((c) => c.id),
            !answers,
          )}
        >
          {answers ? "Open question sheet" : "Open reference sheet"}
        </Link>
      </div>
      <header>
        <p className="text-sm text-muted">Hoist · Independent practice</p>
        <h1 className="mt-2 text-3xl font-bold">
          {answers ? "Study reference sheet" : "Study question sheet"}
        </h1>
        <p className="mt-3">
          {answers
            ? "Compare your reasoning with these authored references."
            : "Write your explanation and predict each output before consulting the separate reference sheet."}
        </p>
      </header>

      {concepts.map((concept, index) => (
        <section key={concept.id} className="space-y-4 border-t border-border pt-6">
          <h2 className="text-xl font-bold">
            {index + 1}. {concept.title}
          </h2>
          <h3 className="font-medium">Recall</h3>
          <p>{concept.recall.prompt}</p>
          {answers ? (
            <p className="whitespace-pre-wrap">{concept.recall.answer}</p>
          ) : (
            // A plain div may not carry aria-label (axe aria-prohibited-attr): describe the
            // handwriting box in text instead.
            <div className="h-28 rounded-control border border-dashed border-control-border">
              <span className="sr-only">Space for your recall response</span>
            </div>
          )}
          <h3 className="font-medium">Predict the output</h3>
          <pre className="max-w-full overflow-x-auto whitespace-pre-wrap break-words rounded-control border border-border p-4 text-sm">
            <code>{concept.code}</code>
          </pre>
          {answers ? (
            <pre className="whitespace-pre-wrap rounded-control border border-border p-4">
              {concept.output}
            </pre>
          ) : (
            <div className="h-20 rounded-control border border-dashed border-control-border">
              <span className="sr-only">Space for your prediction</span>
            </div>
          )}
          <h3 className="font-medium">Apply it</h3>
          <p>{concept.build.brief}</p>
          {answers && (
            <ul className="list-disc space-y-1 pl-5">
              {concept.build.checklist.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
          )}
        </section>
      ))}
    </div>
  );
}
