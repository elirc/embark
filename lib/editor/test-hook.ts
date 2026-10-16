/**
 * Whether an editor that asks for it (`testHook`) installs `window.__hoistEditor`, the end-to-end
 * tests' way to read and replace whole files.
 *
 * Development builds always do. A production build does only when it was built with
 * `NEXT_PUBLIC_HOIST_DEV_HARNESS=1` (inlined into the browser bundle at build time, the client
 * twin of the server's run-time `HOIST_DEV_HARNESS=1`), so the end-to-end suite can run against
 * `next build && next start`. A normal production build never ships the hook.
 */
export function editorTestHookEnabled(
  nodeEnv: string | undefined = process.env.NODE_ENV,
  harness: string | undefined = process.env.NEXT_PUBLIC_HOIST_DEV_HARNESS,
): boolean {
  return nodeEnv !== "production" || harness === "1";
}
