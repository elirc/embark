/**
 * Reactive view of the guest store (zustand) for the lesson player and workspace. Writes go
 * through `lib/progress/local.ts` (IndexedDB) and then update this in-memory copy, so the UI
 * re-renders only from persisted state.
 *
 * Milestone 6: the same hooks serve guests and signed-in learners. For a signed-in learner the
 * IndexedDB store is the account's cache: every write there is queued and synced by
 * `lib/progress/sync.ts` (it listens to `subscribeLocalChanges`), so nothing here changes for the
 * UI. When the sync engine replaces the cache (log-in merge, a pull from the server, log-out) it
 * calls `reload()` so open pages show the new state.
 */
import { create } from "zustand";
import {
  listCompletions,
  listReveals,
  markComplete,
  recordReveal,
  type MarkCompleteInput,
  type MarkCompleteResult,
} from "./local";
import type { Completion, ItemType } from "./types";

export const itemKey = (type: ItemType, id: string) => `${type}:${id}`;

export interface ProgressState {
  loaded: boolean;
  completions: Record<string, Completion>;
  reveals: Record<string, true>;
  /** XP awarded during this page view (for the quiet "+10 XP" notice). */
  sessionXp: number;
  load(): Promise<void>;
  complete(input: MarkCompleteInput): Promise<MarkCompleteResult>;
  reveal(type: ItemType, id: string): Promise<void>;
  /** Re-read everything from the store (after a log-in merge, a pull or a log-out). */
  reload(): Promise<void>;
}

let loading: Promise<void> | null = null;

export const useProgress = create<ProgressState>()((setState, getState) => ({
  loaded: false,
  completions: {},
  reveals: {},
  sessionXp: 0,
  load() {
    if (getState().loaded) return Promise.resolve();
    loading ??= (async () => {
      const [completions, reveals] = await Promise.all([listCompletions(), listReveals()]);
      setState({
        loaded: true,
        completions: Object.fromEntries(completions.map((c) => [itemKey(c.itemType, c.itemId), c])),
        reveals: Object.fromEntries(reveals.map((r) => [itemKey(r.itemType, r.itemId), true])),
      });
    })().finally(() => {
      loading = null;
    });
    return loading;
  },
  async complete(input) {
    const result = await markComplete({
      ...input,
      solutionRevealed:
        input.solutionRevealed || !!getState().reveals[itemKey(input.itemType, input.itemId)],
    });
    setState((s) => ({
      completions: { ...s.completions, [itemKey(input.itemType, input.itemId)]: result.completion },
      sessionXp: s.sessionXp + result.xpAwarded,
    }));
    return result;
  },
  async reveal(type, id) {
    await recordReveal(type, id);
    setState((s) => ({ reveals: { ...s.reveals, [itemKey(type, id)]: true } }));
  },
  async reload() {
    const [completions, reveals] = await Promise.all([listCompletions(), listReveals()]);
    setState({
      loaded: true,
      completions: Object.fromEntries(completions.map((c) => [itemKey(c.itemType, c.itemId), c])),
      reveals: Object.fromEntries(reveals.map((r) => [itemKey(r.itemType, r.itemId), true])),
    });
  },
}));

/** Total XP over every completion in the store. */
export const selectXpTotal = (s: ProgressState) =>
  Object.values(s.completions).reduce((sum, c) => sum + c.xp, 0);

/** Tests: empty the in-memory copy. */
export function resetProgressStoreForTests(): void {
  loading = null;
  useProgress.setState({ loaded: false, completions: {}, reveals: {}, sessionXp: 0 });
}
