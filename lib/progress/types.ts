/**
 * Guest progress shapes (SPEC 7 "Database tables", SPEC 5.16 "merge guest progress").
 *
 * The guest store in IndexedDB keeps the same rows as the server tables, minus `user_id`
 * (every row belongs to the device's local user id), so milestone 6 can merge them into an
 * account row by row:
 *
 * | Guest record    | Server table    | Merge rule (SPEC 5.16)                               |
 * | --------------- | --------------- | ---------------------------------------------------- |
 * | Completion      | completions     | union; highest xp per (itemType, itemId)             |
 * | SavedCode       | saved_code      | per file, the newer of `fileUpdatedAt[file]` wins    |
 * | ActivityDay     | activity_days   | per day, the larger minutes and xp                   |
 * | StorageSnapshot | (none yet)      | localStorage shim contents per project storageKey    |
 * | Reveal          | completions.solution_revealed, for items not yet completed     |
 *
 * Timestamps are integer milliseconds; days are local `YYYY-MM-DD` strings.
 */

/** What a completion is for. Ids are qualified so they are unique site-wide. */
export type ItemType =
  /** A project task: `<project>/<task>`. */
  | "task"
  /** A lesson exercise: `<track>/<lesson>/<exercise>`. */
  | "exercise"
  /** A lesson explain section the learner read: `<track>/<lesson>#<section index>` (0 XP). */
  | "section"
  /** A quiz question answered: `<track>/<lesson>/<question>`. */
  | "quiz"
  /** A whole lesson: `<track>/<lesson>`. */
  | "lesson"
  /** A whole project: `<project>`. */
  | "project"
  /** A challenge: `<challenge id>` (milestone 8). */
  | "challenge"
  /** A spaced-review card (milestone 8). */
  | "review";

export interface Completion {
  itemType: ItemType;
  itemId: string;
  xp: number;
  solutionRevealed: boolean;
  completedAt: number;
}

export type SavedCodeScope = "project" | "exercise" | "challenge" | "snippet";

export interface SavedCode {
  scope: SavedCodeScope;
  scopeId: string;
  files: Record<string, string>;
  /** Project scope: the step the learner was on. */
  stepId?: string;
  /** Newest change to any file. */
  updatedAt: number;
  /** Per-file change times, so a merge can keep the newest copy of each file. */
  fileUpdatedAt: Record<string, number>;
  /** Snippets (milestone 8): a learner-chosen name. */
  name?: string;
}

export interface ActivityDay {
  /** Local calendar day, `YYYY-MM-DD`. */
  day: string;
  minutes: number;
  xp: number;
}

/** A "show solution" that happened before the item was completed (halves its XP later). */
export interface Reveal {
  itemType: ItemType;
  itemId: string;
  revealedAt: number;
}

/** Everything in the guest store, for export and the milestone 6 merge. */
export interface GuestSnapshot {
  localUserId: string;
  completions: Completion[];
  savedCode: SavedCode[];
  activity: ActivityDay[];
  reveals: Reveal[];
  storage: Record<string, Record<string, string>>;
}
