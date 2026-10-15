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
 * | ActivityDay     | activity_days   | per day and device, the larger counters; totals sum  |
 * | StorageSnapshot | (none yet)      | localStorage shim contents per project storageKey    |
 * | Reveal          | reveals         | union; also ORed into completions.solution_revealed  |
 * | ReviewCard      | review_cards    | the most recently answered copy (milestone 6)        |
 * | Achievement     | achievements    | union; earliest earnedAt                             |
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

/**
 * A saved file set deleted on some device (`code_deletions`). Sent with a full sync response so
 * other devices drop their copy if it is not newer than the deletion.
 */
export interface CodeDeletion {
  scope: SavedCodeScope;
  scopeId: string;
  /** When it was deleted (ms). */
  at: number;
}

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

/** One device's counters for a day (milestone 6). */
export interface ActivityCounts {
  minutes: number;
  xp: number;
  /** Completed tasks, exercises, quiz answers, challenges and review cards. */
  items: number;
}

export interface ActivityDay {
  /** Local calendar day, `YYYY-MM-DD`. */
  day: string;
  /** Totals over every device (minutes capped at a day's 1,440). */
  minutes: number;
  xp: number;
  /** Milestone 6: completions that count toward the streak (absent on milestone 4 rows). */
  items?: number;
  /**
   * Milestone 6: per-device counters keyed by the device's local user id. Totals are their
   * sum, so merging copies from two devices adds their work without counting a device twice.
   */
  sources?: Record<string, ActivityCounts>;
}

/** A "show solution" that happened before the item was completed (halves its XP later). */
export interface Reveal {
  itemType: ItemType;
  itemId: string;
  revealedAt: number;
}

/** A spaced-review card (SPEC 5.13): a quiz question or predict exercise from a lesson. */
export type ReviewKind = "quiz" | "predict";

export interface ReviewCard {
  /** Quiz `<track>/<lesson>/<questionId>`, predict `<track>/<lesson>/<exerciseId>`. */
  cardId: string;
  /** `<track>/<lesson>`. */
  lessonId: string;
  kind: ReviewKind;
  /** 1 to 5: due again after 1, 3, 7, 14 or 30 days. */
  box: number;
  /** Local day the card is due, `YYYY-MM-DD`. */
  dueOn: string;
  lastResult?: "correct" | "wrong";
  lastReviewedAt?: number;
}

export interface EarnedAchievement {
  achievementId: string;
  earnedAt: number;
}

/**
 * The rows that make up a learner's progress, on the device or on the server. Milestone 6
 * merges two of these row by row (lib/progress/merge.ts).
 */
export interface ProgressData {
  completions: Completion[];
  savedCode: SavedCode[];
  activity: ActivityDay[];
  reveals: Reveal[];
  reviewCards: ReviewCard[];
  achievements: EarnedAchievement[];
}

/** Everything in the guest store, for export and the milestone 6 merge. */
export interface GuestSnapshot extends ProgressData {
  localUserId: string;
  /** Device-only: localStorage shim contents per project (not synced). */
  storage: Record<string, Record<string, string>>;
}
