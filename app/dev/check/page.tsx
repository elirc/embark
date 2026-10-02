import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { CheckHarness } from "./harness";

export const metadata: Metadata = {
  title: "Check harness",
  description: "Development page that runs content checks in the real sandbox for the validator.",
  robots: { index: false, follow: false },
};

/** Rendered per request so HOIST_DEV_HARNESS is read at run time. */
export const dynamic = "force-dynamic";

/**
 * Dev harness for the content validator and the check e2e tests (milestone 3). It exposes the
 * real runner and the checker as `window.__hoistCheck`; `lib/content/playwright-host.ts` drives
 * it from headless Chromium. Not available in production unless HOIST_DEV_HARNESS=1.
 */
export default function Page() {
  if (process.env.NODE_ENV === "production" && process.env.HOIST_DEV_HARNESS !== "1") notFound();
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-3xl font-bold">Check harness</h1>
      <p className="mt-2 text-muted">
        Development tool: the content validator runs exercises, project tasks, challenges and
        examples here through <code>window.__hoistCheck</code>.
      </p>
      <CheckHarness />
    </div>
  );
}
