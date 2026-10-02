import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { TRACE_EXAMPLES, type TraceExampleId } from "@/lib/tracer/examples";
import { VisualizerHarness } from "./harness";

export const metadata: Metadata = {
  title: "Visualizer harness",
  description:
    "Development page that plays the prepared step-through examples for end-to-end tests.",
  robots: { index: false, follow: false },
};

/** Rendered per request so HOIST_DEV_HARNESS is read at run time. */
export const dynamic = "force-dynamic";

/**
 * Dev harness for the step-through visualizer (milestone 7): `?example=loop|closure|recursion|
 * shared-reference|event-loop` shows that prepared example in the visualizer, and
 * `window.__hoistTrace.record(files, mode)` returns a traced RunResult from the real sandbox.
 * Not available in production unless HOIST_DEV_HARNESS=1.
 */
export default async function Page({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  if (process.env.NODE_ENV === "production" && process.env.HOIST_DEV_HARNESS !== "1") notFound();
  const params = await searchParams;
  const requested = typeof params.example === "string" ? params.example : "loop";
  const example = (TRACE_EXAMPLES.find((e) => e.id === requested)?.id ?? "loop") as TraceExampleId;
  return (
    <div className="mx-auto max-w-7xl px-4 py-8">
      <h1 className="text-3xl font-bold">Visualizer harness</h1>
      <p className="mt-2 text-muted">
        Development tool: the prepared step-through examples, and <code>window.__hoistTrace</code>{" "}
        for end-to-end tests.
      </p>
      <nav aria-label="Examples" className="mt-4">
        <ul className="flex flex-wrap gap-2">
          {TRACE_EXAMPLES.map((e) => (
            <li key={e.id}>
              <Link
                href={`/dev/visualizer?example=${e.id}`}
                aria-current={e.id === example ? "page" : undefined}
                className="inline-flex h-9 items-center rounded-control border border-control-border px-3 text-sm aria-[current=page]:border-accent aria-[current=page]:font-semibold"
              >
                {e.title}
              </Link>
            </li>
          ))}
        </ul>
      </nav>
      <VisualizerHarness example={example} />
    </div>
  );
}
