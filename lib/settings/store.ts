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
 *
 * Milestone 12 (performance): this module has no zod, because every editor page reads settings
 * on load and zod is about 90 KiB gzipped. `parseSettings` validates by hand with exactly the
 * rules of `SettingsSchema` in lib/settings/schema.ts (which re-exports everything here for the
 * server and the sync schema); tests/unit/settings-schema.test.ts checks the two agree.
 */

export const SETTINGS_STORAGE_KEY = "hoist-settings";

export const EDITOR_FONT_SIZE_MIN = 12;
export const EDITOR_FONT_SIZE_MAX = 20;

export const THEMES = ["system", "light", "dark"] as const;
export const KEYMAPS = ["default", "vim"] as const;
export const REDUCED_MOTION = ["system", "on", "off"] as const;
export const TAB_WIDTHS = [2, 4] as const;
export const DAILY_GOALS = [10, 20, 40] as const;

export interface Settings {
  theme: (typeof THEMES)[number];
  editorFontSize: number;
  tabWidth: (typeof TAB_WIDTHS)[number];
  keymap: (typeof KEYMAPS)[number];
  reducedMotion: (typeof REDUCED_MOTION)[number];
  dailyGoalMinutes: (typeof DAILY_GOALS)[number];
}

export const DEFAULT_SETTINGS: Settings = Object.freeze({
  theme: "system",
  editorFontSize: 14,
  tabWidth: 2,
  keymap: "default",
  reducedMotion: "system",
  dailyGoalMinutes: 20,
}) as Settings;

function oneOf<T>(allowed: readonly T[], value: unknown, fallback: T): T {
  return allowed.includes(value as T) ? (value as T) : fallback;
}

function fontSize(value: unknown): number {
  return typeof value === "number" &&
    Number.isSafeInteger(value) &&
    value >= EDITOR_FONT_SIZE_MIN &&
    value <= EDITOR_FONT_SIZE_MAX
    ? value
    : DEFAULT_SETTINGS.editorFontSize;
}

/** Parse anything into complete settings; invalid or missing fields take their default. */
export function parseSettings(input: unknown): Settings {
  const source = (input && typeof input === "object" ? input : {}) as Record<string, unknown>;
  const merged: Record<string, unknown> = { ...DEFAULT_SETTINGS, ...source };
  return {
    theme: oneOf(THEMES, merged.theme, DEFAULT_SETTINGS.theme),
    editorFontSize: fontSize(merged.editorFontSize),
    tabWidth: oneOf(TAB_WIDTHS, merged.tabWidth, DEFAULT_SETTINGS.tabWidth),
    keymap: oneOf(KEYMAPS, merged.keymap, DEFAULT_SETTINGS.keymap),
    reducedMotion: oneOf(REDUCED_MOTION, merged.reducedMotion, DEFAULT_SETTINGS.reducedMotion),
    dailyGoalMinutes: oneOf(
      DAILY_GOALS,
      merged.dailyGoalMinutes,
      DEFAULT_SETTINGS.dailyGoalMinutes,
    ),
  };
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
