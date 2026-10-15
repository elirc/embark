import { beforeEach, describe, expect, it } from "vitest";
import {
  DEFAULT_SETTINGS,
  getSettingsSnapshot,
  parseSettings,
  readSettings,
  resetSettingsCache,
  resolveReducedMotion,
  SETTINGS_STORAGE_KEY,
  subscribeSettings,
  writeSettings,
} from "@/lib/settings/schema";

describe("settings schema", () => {
  beforeEach(() => {
    localStorage.clear();
    resetSettingsCache();
  });

  it("has the documented defaults", () => {
    expect(DEFAULT_SETTINGS).toEqual({
      theme: "system",
      editorFontSize: 14,
      tabWidth: 2,
      keymap: "default",
      reducedMotion: "system",
      dailyGoalMinutes: 20,
    });
    expect(parseSettings(undefined)).toEqual(DEFAULT_SETTINGS);
    expect(parseSettings("junk")).toEqual(DEFAULT_SETTINGS);
  });

  it("keeps valid fields and replaces only the invalid ones", () => {
    const parsed = parseSettings({
      editorFontSize: 18,
      tabWidth: 3,
      keymap: "vim",
      reducedMotion: "on",
      dailyGoalMinutes: 15,
      theme: "dark",
      extra: true,
    });
    expect(parsed).toEqual({
      theme: "dark",
      editorFontSize: 18,
      tabWidth: 2,
      keymap: "vim",
      reducedMotion: "on",
      dailyGoalMinutes: 20,
    });
    expect(parseSettings({ editorFontSize: 11 }).editorFontSize).toBe(14);
    expect(parseSettings({ editorFontSize: 21 }).editorFontSize).toBe(14);
    expect(parseSettings({ editorFontSize: 12.5 }).editorFontSize).toBe(14);
    expect(parseSettings({ dailyGoalMinutes: 40 }).dailyGoalMinutes).toBe(40);
  });

  it("reads and writes localStorage, mirroring the theme key", () => {
    expect(readSettings()).toEqual(DEFAULT_SETTINGS);
    let notified = 0;
    const unsubscribe = subscribeSettings(() => (notified += 1));
    const next = writeSettings({ keymap: "vim", theme: "light" });
    expect(next.keymap).toBe("vim");
    expect(notified).toBe(1);
    expect(JSON.parse(localStorage.getItem(SETTINGS_STORAGE_KEY)!).keymap).toBe("vim");
    expect(localStorage.getItem("hoist-theme")).toBe("light");
    expect(getSettingsSnapshot().keymap).toBe("vim");
    writeSettings({ theme: "system" });
    expect(localStorage.getItem("hoist-theme")).toBeNull();
    unsubscribe();
  });

  it("survives unreadable storage", () => {
    localStorage.setItem(SETTINGS_STORAGE_KEY, "{not json");
    expect(readSettings()).toEqual(DEFAULT_SETTINGS);
  });

  it("resolves reduced motion from the setting and the system preference", () => {
    expect(resolveReducedMotion("on", false)).toBe(true);
    expect(resolveReducedMotion("off", true)).toBe(false);
    expect(resolveReducedMotion("system", true)).toBe(true);
    expect(resolveReducedMotion("system", false)).toBe(false);
  });
});

describe("parseSettings (hand-written, zod-free) agrees with SettingsSchema", () => {
  // Milestone 12 (performance): lib/settings/store.ts validates without zod; the zod schema stays
  // the reference for the server and sync. Both must give the same result for any input.
  const values: unknown[] = [
    undefined,
    null,
    "",
    "2",
    0,
    2,
    4,
    10,
    12,
    14,
    14.5,
    20,
    21,
    40,
    -1,
    Number.NaN,
    Number.POSITIVE_INFINITY,
    2 ** 53,
    true,
    [],
    {},
    "system",
    "light",
    "dark",
    "vim",
    "default",
    "on",
    "off",
    "LIGHT",
  ];
  const fields = [
    "theme",
    "editorFontSize",
    "tabWidth",
    "keymap",
    "reducedMotion",
    "dailyGoalMinutes",
  ] as const;

  it("field by field, for valid and invalid values", async () => {
    const { SettingsSchema } = await import("@/lib/settings/schema");
    const viaZod = (input: unknown) => {
      const source = input && typeof input === "object" ? input : {};
      const parsed = SettingsSchema.safeParse({ ...DEFAULT_SETTINGS, ...source });
      return parsed.success ? parsed.data : { ...DEFAULT_SETTINGS };
    };
    for (const field of fields) {
      for (const value of values) {
        const input = { [field]: value, extra: "dropped" };
        expect(parseSettings(input), `${field} = ${String(value)}`).toEqual(viaZod(input));
      }
    }
    for (const input of [undefined, null, "junk", 3, [1, 2], { theme: "dark", tabWidth: 4 }]) {
      expect(parseSettings(input)).toEqual(viaZod(input));
    }
  });
});
