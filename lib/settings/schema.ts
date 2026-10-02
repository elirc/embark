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

export const SETTINGS_STORAGE_KEY = "hoist-settings";

export const EDITOR_FONT_SIZE_MIN = 12;
export const EDITOR_FONT_SIZE_MAX = 20;

export const SettingsSchema = z.object({
  theme: z.enum(["system", "light", "dark"]).catch("system"),
  editorFontSize: z.number().int().min(EDITOR_FONT_SIZE_MIN).max(EDITOR_FONT_SIZE_MAX).catch(14),
  tabWidth: z.union([z.literal(2), z.literal(4)]).catch(2),
  keymap: z.enum(["default", "vim"]).catch("default"),
  reducedMotion: z.enum(["system", "on", "off"]).catch("system"),
  dailyGoalMinutes: z.union([z.literal(10), z.literal(20), z.literal(40)]).catch(20),
});
export type Settings = z.output<typeof SettingsSchema>;

export const DEFAULT_SETTINGS: Settings = Object.freeze({
  theme: "system",
  editorFontSize: 14,
  tabWidth: 2,
  keymap: "default",
  reducedMotion: "system",
  dailyGoalMinutes: 20,
}) as Settings;

/** Parse anything into complete settings; invalid or missing fields take their default. */
export function parseSettings(input: unknown): Settings {
  const source = input && typeof input === "object" ? input : {};
  const parsed = SettingsSchema.safeParse({ ...DEFAULT_SETTINGS, ...source });
  return parsed.success ? parsed.data : { ...DEFAULT_SETTINGS };
}

const THEME_KEY = "hoist-theme";

/** Read stored settings (defaults on the server or when storage is unavailable). */
export function readSettings(): Settings {
  if (typeof window === "undefined") return { ...DEFAULT_SETTINGS };
  let raw: unknown = {};
  try {
    const text = window.localStorage.getItem(SETTINGS_STORAGE_KEY);
    if (text) raw = JSON.parse(text);
  } catch {
    raw = {};
  }
  const settings = parseSettings(raw);
  try {
    const theme = window.localStorage.getItem(THEME_KEY);
    settings.theme = theme === "light" || theme === "dark" ? theme : "system";
  } catch {
    // Keep the parsed value.
  }
  return settings;
}

type Listener = () => void;
const listeners = new Set<Listener>();
let snapshot: Settings | null = null;

/** Store a partial update and notify subscribers. Returns the complete new settings. */
export function writeSettings(patch: Partial<Settings>): Settings {
  const next = parseSettings({ ...readSettings(), ...patch });
  try {
    window.localStorage.setItem(SETTINGS_STORAGE_KEY, JSON.stringify(next));
    if (patch.theme !== undefined) {
      if (next.theme === "system") window.localStorage.removeItem(THEME_KEY);
      else window.localStorage.setItem(THEME_KEY, next.theme);
    }
  } catch {
    // Storage unavailable: the change still applies for this page view.
  }
  snapshot = next;
  for (const listener of listeners) listener();
  return next;
}

/** useSyncExternalStore plumbing (see `useSettings`). */
export function subscribeSettings(listener: Listener): () => void {
  listeners.add(listener);
  const onStorage = (event: StorageEvent) => {
    if (event.key === SETTINGS_STORAGE_KEY || event.key === THEME_KEY) {
      snapshot = readSettings();
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

export function getSettingsSnapshot(): Settings {
  if (!snapshot) snapshot = readSettings();
  return snapshot;
}

export function getServerSettingsSnapshot(): Settings {
  return DEFAULT_SETTINGS;
}

/** Test helper: forget the cached snapshot. */
export function resetSettingsCache(): void {
  snapshot = null;
}

/**
 * Whether motion should be reduced: the setting wins when it is "on" or "off"; "system" follows
 * `prefers-reduced-motion`.
 */
export function resolveReducedMotion(setting: Settings["reducedMotion"], systemPrefers: boolean) {
  if (setting === "on") return true;
  if (setting === "off") return false;
  return systemPrefers;
}
