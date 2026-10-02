import type { Metadata } from "next";
import { notFound } from "next/navigation";
import { SandboxHarness } from "./harness";

export const metadata: Metadata = {
  title: "Sandbox harness",
  description: "Development page that exposes the code runner so end-to-end tests can drive it.",
  robots: { index: false, follow: false },
};

/** Rendered per request so HOIST_DEV_HARNESS is read at run time. */
export const dynamic = "force-dynamic";

/**
 * Dev harness for the runner's end-to-end tests (milestone 2). It sets
 * `window.__hoist = { createSandbox, ... }` so Playwright can run code in the real sandbox with
 * `page.evaluate`. Not available in production unless HOIST_DEV_HARNESS=1.
 */
export default function Page() {
  if (process.env.NODE_ENV === "production" && process.env.HOIST_DEV_HARNESS !== "1") notFound();
  return (
    <div className="mx-auto max-w-3xl px-4 py-8">
      <h1 className="text-3xl font-bold">Sandbox harness</h1>
      <p className="mt-2 text-muted">
        Development tool: end-to-end tests drive the code runner here through{" "}
        <code>window.__hoist</code>.
      </p>
      <SandboxHarness />
    </div>
  );
}
