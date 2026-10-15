/**
 * The sync protocol (SPEC 7 "API": `POST /api/progress/sync` accepts a batch of events and
 * returns the merged state). Shared by the client (lib/progress/sync.ts) and the route
 * handlers, which validate every body with these schemas.
 *
 * Every event is state-based and idempotent (a completion, a file set with per-file times, a
 * device's absolute counters for a day, a whole review card...), so the server applies a
 * replayed or reordered event without effect, and the event `id` only lets the client drop
 * what the server acknowledged.
 */
import { z } from "zod";
import { SettingsSchema } from "@/lib/settings/schema";
import { isDay } from "./days";
import { MAX_FILE_CHARS, MAX_FILES, MAX_ID_CHARS, MAX_NAME_CHARS, MAX_PATH_CHARS } from "./limits";

export { MAX_FILE_CHARS, MAX_FILES, MAX_ID_CHARS };
export const MAX_EVENTS_PER_BATCH = 500;

const Id = z.string().min(1).max(MAX_ID_CHARS);
const Ms = z.number().int().min(0).max(8.64e15);
const Count = z.number().int().min(0).max(1_000_000);
const Day = z.string().refine(isDay, "expected a day YYYY-MM-DD");

export const ITEM_TYPES = [
  "task",
  "exercise",
  "section",
  "quiz",
  "lesson",
  "project",
  "challenge",
  "review",
] as const;
export const ItemTypeSchema = z.enum(ITEM_TYPES);
export const SavedCodeScopeSchema = z.enum(["project", "exercise", "challenge", "snippet"]);

export const CompletionSchema = z.object({
  itemType: ItemTypeSchema,
  itemId: Id,
  xp: z.number().int().min(0).max(10_000),
  solutionRevealed: z.boolean(),
  completedAt: Ms,
});

export const RevealSchema = z.object({ itemType: ItemTypeSchema, itemId: Id, revealedAt: Ms });

const FilePath = z.string().min(1).max(MAX_PATH_CHARS);
export const FilesSchema = z
  .record(FilePath, z.string().max(MAX_FILE_CHARS))
  .refine((files) => Object.keys(files).length <= MAX_FILES, `at most ${MAX_FILES} files`);

export const SavedCodeSchema = z.object({
  scope: SavedCodeScopeSchema,
  scopeId: Id,
  files: FilesSchema,
  stepId: z.string().max(MAX_ID_CHARS).optional(),
  updatedAt: Ms,
  fileUpdatedAt: z.record(FilePath, Ms).default({}),
  name: z.string().max(MAX_NAME_CHARS).optional(),
});

export const ActivityCountsSchema = z.object({ minutes: Count, xp: Count, items: Count });

export const ActivityDaySchema = z.object({
  day: Day,
  minutes: Count,
  xp: Count,
  items: Count.optional(),
  sources: z.record(z.string().min(1).max(100), ActivityCountsSchema).optional(),
});

export const ReviewCardSchema = z.object({
  cardId: Id,
  lessonId: z.string().max(MAX_ID_CHARS),
  kind: z.enum(["quiz", "predict"]),
  box: z.number().int().min(1).max(5),
  dueOn: Day,
  lastResult: z.enum(["correct", "wrong"]).optional(),
  lastReviewedAt: Ms.optional(),
});

export const AchievementSchema = z.object({
  achievementId: z.string().min(1).max(100),
  earnedAt: Ms,
});

const MAX_ROWS = 20_000;
export const ProgressDataSchema = z.object({
  completions: z.array(CompletionSchema).max(MAX_ROWS).default([]),
  savedCode: z.array(SavedCodeSchema).max(2_000).default([]),
  activity: z.array(ActivityDaySchema).max(MAX_ROWS).default([]),
  reveals: z.array(RevealSchema).max(MAX_ROWS).default([]),
  reviewCards: z.array(ReviewCardSchema).max(MAX_ROWS).default([]),
  achievements: z.array(AchievementSchema).max(500).default([]),
});

/** A guest snapshot as sent on sign-up / log-in (device-only fields are ignored). */
export const SnapshotSchema = ProgressDataSchema.extend({
  localUserId: z.string().max(100).optional(),
});

/** Settings with the time of the last edit (the newer copy wins as a whole). */
export const SettingsPayloadSchema = z.object({
  values: SettingsSchema.partial(),
  updatedAt: Ms,
});
export type SettingsPayload = z.output<typeof SettingsPayloadSchema>;

const EventId = z.string().min(1).max(100);
export const SyncEventSchema = z.discriminatedUnion("type", [
  z.object({ id: EventId, type: z.literal("completion"), completion: CompletionSchema }),
  z.object({ id: EventId, type: z.literal("reveal"), reveal: RevealSchema }),
  z.object({ id: EventId, type: z.literal("code"), code: SavedCodeSchema }),
  z.object({
    id: EventId,
    type: z.literal("codeDelete"),
    scope: SavedCodeScopeSchema,
    scopeId: Id,
    at: Ms,
  }),
  z.object({
    id: EventId,
    type: z.literal("activity"),
    day: Day,
    source: z.string().min(1).max(100),
    counts: ActivityCountsSchema,
    at: Ms,
  }),
  z.object({ id: EventId, type: z.literal("review"), card: ReviewCardSchema }),
  z.object({ id: EventId, type: z.literal("achievement"), achievement: AchievementSchema }),
  z.object({ id: EventId, type: z.literal("settings"), settings: SettingsPayloadSchema }),
]);
export type SyncEvent = z.output<typeof SyncEventSchema>;
export type SyncEventInput = z.input<typeof SyncEventSchema>;

export const SyncRequestSchema = z.object({
  /** Guest progress to merge into the account (sign-up and log-in). */
  snapshot: SnapshotSchema.optional(),
  /** Changes made on a signed-in device, in the order they happened. */
  events: z.array(SyncEventSchema).max(MAX_EVENTS_PER_BATCH).default([]),
  /** The device's settings (log-in), merged by `updatedAt`. */
  settings: SettingsPayloadSchema.optional(),
  /** The learner's local day, for streak-based achievements. */
  today: Day.optional(),
  /** Return the whole merged state (default when a snapshot is sent). */
  full: z.boolean().optional(),
});
export type SyncRequest = z.output<typeof SyncRequestSchema>;

/** `PUT /api/code/[scope]/[id]` body. */
export const CodePutSchema = z.object({
  files: FilesSchema,
  fileUpdatedAt: z.record(FilePath, Ms).optional(),
  stepId: z.string().max(MAX_ID_CHARS).optional(),
  name: z.string().max(MAX_NAME_CHARS).optional(),
  updatedAt: Ms.optional(),
});
