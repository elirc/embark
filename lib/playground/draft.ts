/**
 * The playground's working copy on this device (localStorage, try/catch everywhere): reopening
 * /playground without a link brings back what was there. Shared links and snippets are loaded
 * on purpose and replace it.
 */
import { z } from "zod";
import { FilesSchema, RunModeSchema, type Files, type RunMode } from "@/lib/content/schemas";

export const DRAFT_KEY = "hoist-playground-draft";

const DraftSchema = z.object({
  mode: RunModeSchema,
  files: FilesSchema,
  snippetId: z.string().optional(),
  snippetName: z.string().optional(),
});
export type PlaygroundDraft = z.output<typeof DraftSchema>;

export function loadDraft(): PlaygroundDraft | null {
  try {
    const raw = localStorage.getItem(DRAFT_KEY);
    if (!raw) return null;
    const parsed = DraftSchema.safeParse(JSON.parse(raw));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

export function saveDraft(draft: {
  mode: RunMode;
  files: Files;
  snippetId?: string;
  snippetName?: string;
}) {
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
  } catch {
    // Storage full or blocked: the draft is simply not kept.
  }
}
