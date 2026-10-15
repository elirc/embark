"use client";

import { Dialog } from "@/components/ui/Dialog";
import { Kbd } from "@/components/ui/Kbd";

/** Every SPEC 8 shortcut, in the spec's order (tests/unit/a11y-shortcuts.test.ts checks). */
export const WORKSPACE_SHORTCUTS: [string[], string][] = [
  [["Ctrl", "Enter"], "Run (Cmd + Enter on a Mac)"],
  [["Ctrl", "Shift", "Enter"], "Check the current task"],
  [["Alt", "→"], "Next step"],
  [["Alt", "←"], "Previous step"],
  [["Ctrl", "/"], "Comment or uncomment the line"],
  [["Esc", "Tab"], "Leave the editor (press Escape, then Tab)"],
  [["Ctrl", "K"], "Search"],
  [["?"], "Show this list"],
];

/** The keyboard shortcut list (SPEC 8), opened with `?` outside text fields. */
export function ShortcutsDialog({
  open,
  onOpenChange,
}: {
  open: boolean;
  onOpenChange(open: boolean): void;
}) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange} title="Keyboard shortcuts">
      <table className="w-full text-sm">
        <caption className="sr-only">Keyboard shortcuts</caption>
        <thead className="sr-only">
          <tr>
            <th scope="col">Keys</th>
            <th scope="col">Action</th>
          </tr>
        </thead>
        <tbody>
          {WORKSPACE_SHORTCUTS.map(([keys, action]) => (
            <tr key={action} className="border-b border-border last:border-0">
              <td className="py-2 pr-4 whitespace-nowrap">
                {keys.map((k, i) => (
                  <span key={k}>
                    {/* Real spaces around the separator: a screen reader reads "Esc then Tab",
                        not "EscthenTab" (milestone 12). */}
                    {i > 0 ? (
                      <span className="px-1 text-muted"> {k === "Tab" ? "then" : "+"} </span>
                    ) : null}
                    <Kbd>{k}</Kbd>
                  </span>
                ))}
              </td>
              <td className="py-2">{action}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </Dialog>
  );
}

/** True when a key event comes from somewhere typing should win (editor, inputs). */
export function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target.closest(".cm-editor")) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

/** True when a key event comes from inside an open dialog (search, shortcuts, a confirmation). */
export function inDialog(target: EventTarget | null): boolean {
  return (
    target instanceof Element && target.closest('[role="dialog"], [role="alertdialog"]') !== null
  );
}
