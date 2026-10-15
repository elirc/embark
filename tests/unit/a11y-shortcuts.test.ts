/**
 * SPEC 8 "Keyboard shortcuts": the workspace's `?` dialog lists every shortcut in the table,
 * and the challenge solver and playground lists carry the ones that apply to a single editor
 * (no steps there). `isTypingTarget` keeps `?` from opening the list while typing.
 */
import { describe, expect, it } from "vitest";
import { COMMON_SHORTCUTS } from "@/components/challenges/ShortcutHelp";
import { isTypingTarget, WORKSPACE_SHORTCUTS } from "@/components/workspace/ShortcutsDialog";

/** SPEC 8, one row per table line: the keys as shown and a pattern for the action. */
const SPEC_8: { keys: string[]; action: RegExp }[] = [
  { keys: ["Ctrl", "Enter"], action: /^Run/ },
  { keys: ["Ctrl", "Shift", "Enter"], action: /^Check the current task/ },
  { keys: ["Ctrl", "K"], action: /^Search/ },
  { keys: ["Alt", "→"], action: /^Next step/ },
  { keys: ["Alt", "←"], action: /^Previous step/ },
  { keys: ["Ctrl", "/"], action: /comment/i },
  { keys: ["Esc", "Tab"], action: /^Leave the editor/ },
  { keys: ["?"], action: /^Show this list/ },
];

const keysOf = (rows: [string[], string][]) => rows.map(([keys]) => keys.join("+"));

describe("the workspace shortcut list", () => {
  it("lists every SPEC 8 shortcut with its keys", () => {
    for (const row of SPEC_8) {
      const match = WORKSPACE_SHORTCUTS.find(([keys]) => keys.join("+") === row.keys.join("+"));
      expect(match, `${row.keys.join(" + ")} is listed`).toBeDefined();
      expect(match![1]).toMatch(row.action);
    }
    expect(WORKSPACE_SHORTCUTS).toHaveLength(SPEC_8.length);
  });

  it("names the Mac modifier once and the Escape-then-Tab escape explicitly", () => {
    expect(WORKSPACE_SHORTCUTS[0]![1]).toContain("Cmd + Enter on a Mac");
    const escape = WORKSPACE_SHORTCUTS.find(([keys]) => keys[0] === "Esc")!;
    expect(escape[1]).toMatch(/press Escape, then Tab/);
  });
});

describe("the challenge and playground shortcut lists", () => {
  it("share the editor-wide shortcuts (comment, leave the editor, search, this list)", () => {
    expect(keysOf(COMMON_SHORTCUTS)).toEqual(["Ctrl+/", "Esc+Tab", "Ctrl+K", "?"]);
    for (const [keys, action] of COMMON_SHORTCUTS) {
      const spec = SPEC_8.find((r) => r.keys.join("+") === keys.join("+"))!;
      expect(action).toMatch(spec.action);
    }
  });
});

describe("isTypingTarget", () => {
  it("is true inside inputs, textareas, selects, contenteditable and the editor", () => {
    for (const tag of ["input", "textarea", "select"]) {
      expect(isTypingTarget(document.createElement(tag))).toBe(true);
    }
    const editor = document.createElement("div");
    editor.className = "cm-editor";
    const content = document.createElement("div");
    editor.appendChild(content);
    document.body.appendChild(editor);
    expect(isTypingTarget(content)).toBe(true);
    const editable = document.createElement("div");
    Object.defineProperty(editable, "isContentEditable", { value: true });
    expect(isTypingTarget(editable)).toBe(true);
    editor.remove();
  });

  it("is false for buttons, the body and non-elements", () => {
    expect(isTypingTarget(document.createElement("button"))).toBe(false);
    expect(isTypingTarget(document.body)).toBe(false);
    expect(isTypingTarget(null)).toBe(false);
    expect(isTypingTarget(new EventTarget())).toBe(false);
  });
});
