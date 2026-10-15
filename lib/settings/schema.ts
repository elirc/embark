/**
 * Learner settings (SPEC 5.16 "Settings"): the shape milestone 6 manages on `/settings` and syncs
 * to `users.settings`. Milestone 4 reads them in the editor and workspace.
 *
 * Guests keep them in `localStorage["hoist-settings"]` as JSON. Every storage access is wrapped
 * in try/catch (private windows and blocked site data throw), and anything unreadable falls back
 * to the defaults field by field, so one bad value never resets the rest.
 *
 * Theme note: the theme menu (milestone 1) stores its choice in `localStorage["hoist-theme"]` and
 * the no-flash head script reads that key. `theme` here mirrors it so the account can carry it;
 * `readSettings` reports the theme key's value and `writeSettings` writes it through.
 */
import { z } from "zod";
import {
  DAILY_GOALS,
  EDITOR_FONT_SIZE_MAX,
  EDITOR_FONT_SIZE_MIN,
  KEYMAPS,
  REDUCED_MOTION,
  THEMES,
  type Settings,
} from "./store";

// The zod-free runtime (parse, read, write, subscribe) lives in lib/settings/store.ts so client
// pages do not load zod (milestone 12, performance); everything is re-exported from here.
export * from "./store";

/**
 * The settings as a zod schema, for the server (`users.settings`) and the sync protocol
 * (lib/progress/sync-schema.ts). `parseSettings` in store.ts applies the same rules by hand.
 */
export const SettingsSchema = z.object({
  theme: z.enum(THEMES).catch("system"),
  editorFontSize: z.number().int().min(EDITOR_FONT_SIZE_MIN).max(EDITOR_FONT_SIZE_MAX).catch(14),
  tabWidth: z.union([z.literal(2), z.literal(4)]).catch(2),
  keymap: z.enum(KEYMAPS).catch("default"),
  reducedMotion: z.enum(REDUCED_MOTION).catch("system"),
  dailyGoalMinutes: z
    .union([z.literal(DAILY_GOALS[0]), z.literal(DAILY_GOALS[1]), z.literal(DAILY_GOALS[2])])
    .catch(20),
});

// The hand-written Settings type and the schema's output must stay the same shape.
type SchemaSettings = z.output<typeof SettingsSchema>;
const _sameShape: [Settings, SchemaSettings] extends [SchemaSettings, Settings] ? true : never =
  true;
void _sameShape;
