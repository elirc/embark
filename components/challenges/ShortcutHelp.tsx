"use client";

import { Dialog } from "@/components/ui/Dialog";
import { Kbd } from "@/components/ui/Kbd";

export type ShortcutRow = [keys: string[], action: string];

/** Keyboard shortcut list for the challenge solver and the playground (opened with `?`). */
export function ShortcutHelp({
  open,
  onOpenChange,
  shortcuts,
}: {
  open: boolean;
  onOpenChange(open: boolean): void;
  shortcuts: ShortcutRow[];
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
          {shortcuts.map(([keys, action]) => (
            <tr key={action} className="border-b border-border last:border-0">
              {/* Keys may wrap between keys (a key name has no space), so on a phone the action
                  keeps the width it needs (review pass: it wrapped one word per line). */}
              <td className="py-2 pr-4">
                {keys.map((k, i) => (
                  <span key={`${k}-${i}`}>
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

export const COMMON_SHORTCUTS: ShortcutRow[] = [
  [["Ctrl", "/"], "Comment or uncomment the line"],
  [["Esc", "Tab"], "Leave the editor (press Escape, then Tab)"],
  [["Ctrl", "K"], "Search"],
  [["?"], "Show this list"],
];
