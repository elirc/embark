/**
 * Named playground snippets (SPEC 5.12: "Signed-in users can save named snippets; guests keep
 * them on the device").
 *
 * Every snippet is saved in the guest store (IndexedDB, saved code scope "snippet", the row's
 * `name` is the snippet name), so the list works offline and the milestone 6 merge carries
 * snippets into an account like any other saved code. Signed-in users' snippets are also sent
 * to `PUT /api/code/snippet/<id>`; a 401 (not signed in) or a missing API simply leaves the
 * snippet on the device.
 *
 * The mode is not a saved-code column, so it rides along as a small reserved file,
 * `.playground.json` (`{ "mode": "canvas" }`), which the playground never shows as a tab.
 */
import { z } from "zod";
import { RunModeSchema, type Files, type RunMode } from "@/lib/content/schemas";
import { deleteCode, exportSnapshot, loadCode, saveCode } from "@/lib/progress/local";

export const SNIPPET_META_FILE = ".playground.json";

export interface Snippet {
  id: string;
  name: string;
  mode: RunMode;
  files: Files;
  updatedAt: number;
}

const MetaSchema = z.object({ mode: RunModeSchema });

export function packSnippetFiles(files: Files, mode: RunMode): Files {
  return { ...files, [SNIPPET_META_FILE]: JSON.stringify({ mode }) };
}

/** Split the reserved meta file off; a missing or broken one means console mode. */
export function unpackSnippetFiles(stored: Files): { files: Files; mode: RunMode } {
  const { [SNIPPET_META_FILE]: meta, ...files } = stored;
  let mode: RunMode = "console";
  if (meta) {
    try {
      const parsed = MetaSchema.safeParse(JSON.parse(meta));
      if (parsed.success) mode = parsed.data.mode;
    } catch {
      // keep console
    }
  }
  return { files, mode };
}

export function newSnippetId(): string {
  const random =
    typeof crypto !== "undefined" && "randomUUID" in crypto
      ? crypto.randomUUID().replace(/-/g, "").slice(0, 12)
      : Math.random().toString(36).slice(2, 14);
  return `snip-${random}`;
}

/** A name for the list: trimmed, at most 80 characters, never empty. */
export function cleanSnippetName(name: string): string {
  const trimmed = name.replace(/\s+/g, " ").trim().slice(0, 80);
  return trimmed || "Untitled snippet";
}

const apiUrl = (id: string) => `/api/code/snippet/${encodeURIComponent(id)}`;

/** Newest first. */
export async function listSnippets(): Promise<Snippet[]> {
  const snapshot = await exportSnapshot();
  return snapshot.savedCode
    .filter((row) => row.scope === "snippet")
    .map((row) => {
      const { files, mode } = unpackSnippetFiles(row.files);
      return {
        id: row.scopeId,
        name: row.name ?? "Untitled snippet",
        mode,
        files,
        updatedAt: row.updatedAt,
      };
    })
    .sort((a, b) => b.updatedAt - a.updatedAt);
}

export interface SaveSnippetResult {
  snippet: Snippet;
  /** True when the account copy was saved too (signed in and the API answered OK). */
  synced: boolean;
}

/** Save on this device (IndexedDB). Fast and offline-safe; the UI waits only for this. */
export async function saveSnippetLocally(input: {
  id?: string;
  name: string;
  mode: RunMode;
  files: Files;
}): Promise<Snippet> {
  const id = input.id ?? newSnippetId();
  const name = cleanSnippetName(input.name);
  const saved = await saveCode({
    scope: "snippet",
    scopeId: id,
    files: packSnippetFiles(input.files, input.mode),
    name,
  });
  return { id, name, mode: input.mode, files: input.files, updatedAt: saved.updatedAt };
}

export const SYNC_TIMEOUT_MS = 10_000;

/**
 * Send a snippet to the account. True when the server stored it; false for guests (401), when
 * the API is missing (404/405), offline, or after a 10-second timeout.
 */
export async function syncSnippet(
  snippet: Snippet,
  fetcher: typeof fetch = fetch,
): Promise<boolean> {
  const controller = typeof AbortController !== "undefined" ? new AbortController() : null;
  const timer = setTimeout(() => controller?.abort(), SYNC_TIMEOUT_MS);
  try {
    const response = await fetcher(apiUrl(snippet.id), {
      method: "PUT",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        files: packSnippetFiles(snippet.files, snippet.mode),
        name: snippet.name,
      }),
      signal: controller?.signal,
    });
    return response.ok;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

/** Both steps: the device copy, then the account copy. */
export async function saveSnippet(input: {
  id?: string;
  name: string;
  mode: RunMode;
  files: Files;
  fetcher?: typeof fetch;
}): Promise<SaveSnippetResult> {
  const snippet = await saveSnippetLocally(input);
  return { snippet, synced: await syncSnippet(snippet, input.fetcher) };
}

/** The device copy, or the account copy when this device does not have it. */
export async function openSnippet(
  id: string,
  fetcher: typeof fetch = fetch,
): Promise<Snippet | null> {
  const local = await loadCode("snippet", id);
  if (local) {
    const { files, mode } = unpackSnippetFiles(local.files);
    return { id, name: local.name ?? "Untitled snippet", mode, files, updatedAt: local.updatedAt };
  }
  try {
    const response = await fetcher(apiUrl(id));
    if (!response.ok) return null;
    const body = (await response.json()) as { files?: Files; name?: string; updatedAt?: number };
    if (!body.files) return null;
    const { files, mode } = unpackSnippetFiles(body.files);
    return {
      id,
      name: body.name ?? "Untitled snippet",
      mode,
      files,
      updatedAt: body.updatedAt ?? 0,
    };
  } catch {
    return null;
  }
}

/**
 * Remove the device copy (awaited), then ask the server to remove the account copy without
 * waiting: guests get a 401, and offline learners still see the snippet gone at once.
 * The returned `accountDelete` settles when the server answered (tests).
 */
export async function deleteSnippet(
  id: string,
  fetcher: typeof fetch = fetch,
): Promise<{ accountDelete: Promise<boolean> }> {
  await deleteCode("snippet", id);
  const accountDelete = (async () => {
    try {
      return (await fetcher(apiUrl(id), { method: "DELETE" })).ok;
    } catch {
      return false;
    }
  })();
  return { accountDelete };
}
