/**
 * AI tutor extension point (SPEC 3 "Out of scope", SPEC 5.8): the hint panel asks an
 * `AssistantProvider` for an extra hint. The default is a no-op and the panel renders nothing
 * for it, so the feature is switched off until a provider is registered with
 * `setAssistantProvider` (for example from a settings toggle in a later milestone).
 *
 * A provider receives only what the learner already sees: the task text, their files, the last
 * check message and the hints revealed so far. Learner code never leaves the browser unless a
 * provider chooses to send it, which is why none ships by default.
 */
import type { Files } from "@/lib/content/schemas";

export interface AssistantContext {
  /** "task" in a project, "exercise" in a lesson. */
  kind: "task" | "exercise";
  /** Qualified id: `<project>/<task>` or `<track>/<lesson>/<exercise>`. */
  itemId: string;
  /** The instruction text (task text or exercise prompt source). */
  instruction: string;
  files: Files;
  /** The first failing check's message from the last attempt, if any. */
  lastFailure?: string;
  hintsShown: string[];
}

export interface AssistantProvider {
  /** Stable id, e.g. "noop" or "local-model". */
  readonly id: string;
  /** A suggestion for the learner, or null when it has nothing to add. */
  suggestHint(ctx: AssistantContext): Promise<string | null>;
}

export const NoopAssistantProvider: AssistantProvider = {
  id: "noop",
  async suggestHint() {
    return null;
  },
};

let provider: AssistantProvider = NoopAssistantProvider;

/** The configured provider; the no-op unless one was registered. */
export function getAssistantProvider(): AssistantProvider {
  return provider;
}

/** Register a provider (pass `NoopAssistantProvider` to switch the feature off again). */
export function setAssistantProvider(next: AssistantProvider): void {
  provider = next;
}

export const isAssistantEnabled = () => getAssistantProvider().id !== NoopAssistantProvider.id;
