/**
 * Milestone 12 sync regression fix: the newest saved code for a workspace, for guests and
 * signed-in learners alike (SPEC 5.16 "logging in on a second browser shows the same progress
 * and code").
 *
 * - Guests (the device store has no owner): the device copy, exactly as before. No request.
 * - Signed-in devices: `GET /api/code/<scope>/<id>` runs alongside the (gated) device read and
 *   the two copies merge per file, the newer `fileUpdatedAt` winning (lib/progress/merge.ts).
 *   The merge is written back to the device store without announcing a change, so the sync
 *   queue never echoes the server's files back. Every workspace open, including client-side
 *   navigation long after the page's boot pull, therefore shows the account's latest code.
 *   Any failure (offline, 401, timeout, odd body) falls back to the device copy.
 *
 * This is a small API call; it does not need the sync engine (lib/progress/sync.ts), which the
 * header loads lazily.
 */
import { getOwner, loadCode, mergeCodeFromServer } from "./local";
import type { SavedCode, SavedCodeScope } from "./types";

/** Longest a workspace waits for the account's copy before showing the device's. */
export const SERVER_CODE_TIMEOUT_MS = 4000;

export interface LatestCodeOptions {
  /** Tests: swap `fetch`. */
  fetcher?: typeof fetch;
  timeoutMs?: number;
}

function isSavedCode(value: unknown, scope: SavedCodeScope, scopeId: string): value is SavedCode {
  if (!value || typeof value !== "object") return false;
  const v = value as Partial<SavedCode>;
  return (
    v.scope === scope &&
    v.scopeId === scopeId &&
    typeof v.updatedAt === "number" &&
    !!v.files &&
    typeof v.files === "object" &&
    Object.values(v.files).every((text) => typeof text === "string") &&
    (v.fileUpdatedAt === undefined || typeof v.fileUpdatedAt === "object")
  );
}

/** The account's copy, or undefined (none saved, not signed in, offline, too slow). */
export async function fetchServerCode(
  scope: SavedCodeScope,
  scopeId: string,
  options: LatestCodeOptions = {},
): Promise<SavedCode | undefined> {
  const fetcher = options.fetcher ?? (typeof fetch === "function" ? fetch : undefined);
  if (!fetcher) return undefined;
  const controller = typeof AbortController === "function" ? new AbortController() : undefined;
  const timer = setTimeout(() => controller?.abort(), options.timeoutMs ?? SERVER_CODE_TIMEOUT_MS);
  try {
    const response = await fetcher(
      `/api/code/${encodeURIComponent(scope)}/${encodeURIComponent(scopeId)}`,
      {
        method: "GET",
        credentials: "same-origin",
        cache: "no-store",
        headers: { accept: "application/json" },
        signal: controller?.signal,
      },
    );
    if (!response.ok) return undefined;
    const body: unknown = await response.json();
    if (!isSavedCode(body, scope, scopeId)) return undefined;
    return { ...body, fileUpdatedAt: body.fileUpdatedAt ?? {} };
  } catch {
    return undefined;
  } finally {
    clearTimeout(timer);
  }
}

/** The newest saved copy of a file set: see the module comment. */
export async function loadLatestCode(
  scope: SavedCodeScope,
  scopeId: string,
  options: LatestCodeOptions = {},
): Promise<SavedCode | undefined> {
  if (!(await getOwner())) return loadCode(scope, scopeId);
  const server = fetchServerCode(scope, scopeId, options);
  const local = await loadCode(scope, scopeId);
  const remote = await server;
  if (!remote) return local;
  // A device read after the boot's pull may already be identical; the merge is idempotent.
  return mergeCodeFromServer(remote);
}
