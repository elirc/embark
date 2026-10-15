/**
 * Size limits of the sync protocol (lib/progress/sync-schema.ts validates them on the server).
 * A separate module without zod, so the device store (lib/progress/local.ts, in every page's
 * first load) can keep oversized code out of sync without importing the schemas.
 */
export const MAX_FILES = 50;
export const MAX_FILE_CHARS = 200_000;
export const MAX_ID_CHARS = 300;
export const MAX_PATH_CHARS = 200;
export const MAX_NAME_CHARS = 200;

/**
 * Whether a saved file set fits what the server accepts. Code that does not stays on this
 * device only: it is never queued or sent in a sign-in snapshot, so it cannot make a sync batch
 * or the log-in merge fail (the server rejects the whole request).
 */
export function codeFitsSync(code: {
  scopeId: string;
  files: Record<string, string>;
  stepId?: string;
  name?: string;
}): boolean {
  const paths = Object.keys(code.files);
  return (
    code.scopeId.length > 0 &&
    code.scopeId.length <= MAX_ID_CHARS &&
    paths.length <= MAX_FILES &&
    paths.every(
      (p) => p.length > 0 && p.length <= MAX_PATH_CHARS && code.files[p]!.length <= MAX_FILE_CHARS,
    ) &&
    (code.stepId === undefined || code.stepId.length <= MAX_ID_CHARS) &&
    (code.name === undefined || code.name.length <= MAX_NAME_CHARS)
  );
}
