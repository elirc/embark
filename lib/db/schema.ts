/**
 * Database tables (SPEC section 7, "Database tables"). SQLite through Drizzle ORM.
 *
 * Conventions
 * - Column names are snake_case in SQL and camelCase in TypeScript.
 * - Timestamps are integers in milliseconds since the epoch (`mode: "timestamp_ms"` -> Date).
 * - Calendar days (`due_on`, `day`) are "YYYY-MM-DD" strings in the learner's local time zone.
 * - JSON columns are TEXT parsed by Drizzle (`mode: "json"`) and typed with `$type`.
 * - Child rows cascade on user deletion, so "delete account with all data" is one DELETE.
 *
 * After changing this file run `npm run db:generate` to write a migration into ./drizzle.
 */
import { sql } from "drizzle-orm";
import {
  index,
  integer,
  primaryKey,
  sqliteTable,
  text,
  uniqueIndex,
} from "drizzle-orm/sqlite-core";
import type { Files } from "@/lib/content/schemas";

const createdAt = () =>
  integer("created_at", { mode: "timestamp_ms" })
    .notNull()
    .default(sql`(cast(unixepoch('subsec') * 1000 as integer))`);

/**
 * User preferences (SPEC 5.16, "Settings"): the client's `lib/settings/schema.ts` shape plus the
 * time of the last edit, which decides conflicts (milestone 6). Every field optional; the app
 * fills defaults with `parseSettings`.
 */
export interface UserSettings {
  theme?: "light" | "dark" | "system";
  editorFontSize?: number;
  tabWidth?: 2 | 4;
  keymap?: "default" | "vim";
  reducedMotion?: "system" | "on" | "off";
  dailyGoalMinutes?: 10 | 20 | 40;
  /** Milliseconds; the newer copy (device or account) wins as a whole. */
  updatedAt?: number;
}

export const users = sqliteTable("users", {
  /** Random UUID. */
  id: text("id").primaryKey(),
  /** Stored lower-cased. */
  email: text("email").notNull().unique(),
  /** argon2id encoded hash. */
  passwordHash: text("password_hash").notNull(),
  displayName: text("display_name").notNull(),
  plan: text("plan", { enum: ["free", "pro"] })
    .notNull()
    .default("free"),
  settings: text("settings", { mode: "json" }).$type<UserSettings>().notNull().default({}),
  createdAt: createdAt(),
});

export const sessions = sqliteTable(
  "sessions",
  {
    /** SHA-256 of the session token held in the httpOnly cookie (never the token itself). */
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    createdAt: createdAt(),
  },
  (t) => [index("sessions_user_idx").on(t.userId)],
);

export const passwordResets = sqliteTable(
  "password_resets",
  {
    /** SHA-256 of the single-use reset token. */
    tokenHash: text("token_hash").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    expiresAt: integer("expires_at", { mode: "timestamp_ms" }).notNull(),
    usedAt: integer("used_at", { mode: "timestamp_ms" }),
  },
  (t) => [index("password_resets_user_idx").on(t.userId)],
);

/** What a completion row refers to. Ids are content ids (e.g. lesson "track/lesson"). */
export const COMPLETION_ITEM_TYPES = [
  "lesson",
  "exercise",
  "quiz",
  "project",
  "step",
  "task",
  "challenge",
  // Milestone 6: the guest store's explain sections and spaced-review answers.
  "section",
  "review",
] as const;
export type CompletionItemType = (typeof COMPLETION_ITEM_TYPES)[number];

export const completions = sqliteTable(
  "completions",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    itemType: text("item_type", { enum: COMPLETION_ITEM_TYPES }).notNull(),
    itemId: text("item_id").notNull(),
    xp: integer("xp").notNull().default(0),
    solutionRevealed: integer("solution_revealed", { mode: "boolean" }).notNull().default(false),
    completedAt: integer("completed_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.itemType, t.itemId] })],
);

export const SAVED_CODE_SCOPES = ["project", "exercise", "challenge", "snippet"] as const;
export type SavedCodeScope = (typeof SAVED_CODE_SCOPES)[number];

export const savedCode = sqliteTable(
  "saved_code",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    scope: text("scope", { enum: SAVED_CODE_SCOPES }).notNull(),
    /** Project slug, exercise id, challenge id or snippet id. */
    scopeId: text("scope_id").notNull(),
    files: text("files", { mode: "json" }).$type<Files>().notNull(),
    /** Per-file change times (milestone 6), so merges keep the newest copy of each file. */
    fileUpdatedAt: text("file_updated_at", { mode: "json" })
      .$type<Record<string, number>>()
      .notNull()
      .default({}),
    /** Current step, for projects. */
    stepId: text("step_id"),
    /** Snippet name (playground). Not in the SPEC table; see DECISIONS.md. */
    name: text("name"),
    updatedAt: integer("updated_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.scope, t.scopeId] })],
);

/**
 * Deleted saved code (review follow-up, agent A): one tombstone per deleted file set, so a
 * device that still holds the row drops it at its next sign-in merge instead of bringing it
 * back. A save after `deletedAt` removes the tombstone; tombstones older than about 90 days are
 * pruned (lib/progress/server.ts).
 */
export const codeDeletions = sqliteTable(
  "code_deletions",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    scope: text("scope", { enum: SAVED_CODE_SCOPES }).notNull(),
    scopeId: text("scope_id").notNull(),
    deletedAt: integer("deleted_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.scope, t.scopeId] })],
);

export const reviewCards = sqliteTable(
  "review_cards",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    /** Quiz question or predict exercise id, qualified by lesson. */
    cardId: text("card_id").notNull(),
    /** 1 to 5 (1, 3, 7, 14, 30 days). */
    box: integer("box").notNull().default(1),
    dueOn: text("due_on").notNull(),
    lastResult: text("last_result", { enum: ["correct", "wrong"] }),
    /** `<track>/<lesson>` the card came from (milestone 6). */
    lessonId: text("lesson_id").notNull().default(""),
    kind: text("kind", { enum: ["quiz", "predict"] })
      .notNull()
      .default("quiz"),
    lastReviewedAt: integer("last_reviewed_at", { mode: "timestamp_ms" }),
  },
  (t) => [
    primaryKey({ columns: [t.userId, t.cardId] }),
    index("review_cards_due_idx").on(t.userId, t.dueOn),
  ],
);

export const activityDays = sqliteTable(
  "activity_days",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    day: text("day").notNull(),
    minutes: integer("minutes").notNull().default(0),
    xp: integer("xp").notNull().default(0),
    /** Completed tasks, exercises, quiz answers and review cards (a streak day needs one). */
    items: integer("items").notNull().default(0),
    /**
     * Per-device counters (milestone 6): `{ [deviceId]: { minutes, xp, items } }`. The totals are
     * their sum, so merging two copies takes the larger counter per device and never double
     * counts (lib/progress/merge.ts).
     */
    sources: text("sources", { mode: "json" })
      .$type<Record<string, { minutes: number; xp: number; items: number }>>()
      .notNull()
      .default({}),
  },
  (t) => [primaryKey({ columns: [t.userId, t.day] })],
);

/**
 * "Show solution" before completion (milestone 6): the guest store's `reveal:` rows. A reveal
 * halves the item's XP when it is completed later, possibly on another device.
 */
export const reveals = sqliteTable(
  "reveals",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    itemType: text("item_type", { enum: COMPLETION_ITEM_TYPES }).notNull(),
    itemId: text("item_id").notNull(),
    revealedAt: integer("revealed_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.itemType, t.itemId] })],
);

export const achievements = sqliteTable(
  "achievements",
  {
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    achievementId: text("achievement_id").notNull(),
    earnedAt: integer("earned_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [primaryKey({ columns: [t.userId, t.achievementId] })],
);

export const certificates = sqliteTable(
  "certificates",
  {
    /** Public, unguessable id shown on the certificate and used in /certificates/[id]. */
    id: text("id").primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    track: text("track").notNull(),
    issuedAt: integer("issued_at", { mode: "timestamp_ms" }).notNull(),
  },
  (t) => [uniqueIndex("certificates_user_track_idx").on(t.userId, t.track)],
);

export type User = typeof users.$inferSelect;
export type NewUser = typeof users.$inferInsert;
export type Session = typeof sessions.$inferSelect;
export type PasswordReset = typeof passwordResets.$inferSelect;
export type Completion = typeof completions.$inferSelect;
export type SavedCode = typeof savedCode.$inferSelect;
export type ReviewCard = typeof reviewCards.$inferSelect;
export type ActivityDay = typeof activityDays.$inferSelect;
export type Achievement = typeof achievements.$inferSelect;
export type RevealRow = typeof reveals.$inferSelect;
export type Certificate = typeof certificates.$inferSelect;
