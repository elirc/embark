"use client";

/**
 * "/" focuses the handbook search field (the handbook's sidebar box, or the field on
 * /handbook/search). It never fires while someone types (inputs, text areas, the code editor),
 * inside a dialog (the global Ctrl/Cmd+K palette has its own field), or with a modifier held
 * (Ctrl/Cmd+/ toggles a comment in the editor).
 */
import { useEffect, type RefObject } from "react";

function isTypingTarget(target: EventTarget | null): boolean {
  if (!(target instanceof HTMLElement)) return false;
  if (target.isContentEditable || target.closest(".cm-editor")) return true;
  const tag = target.tagName;
  return tag === "INPUT" || tag === "TEXTAREA" || tag === "SELECT";
}

const inDialog = (target: EventTarget | null) =>
  target instanceof Element && target.closest('[role="dialog"], [role="alertdialog"]') !== null;

/**
 * Focus (and select) `ref`'s input on "/". When the input is not rendered visibly (the collapsed
 * mobile sidebar), `onHidden` runs instead.
 */
export function useSlashToFocus(
  ref: RefObject<HTMLInputElement | null>,
  onHidden?: () => void,
): void {
  useEffect(() => {
    const onKey = (event: KeyboardEvent) => {
      if (event.key !== "/" || event.ctrlKey || event.metaKey || event.altKey) return;
      if (event.defaultPrevented || event.isComposing) return;
      if (isTypingTarget(event.target) || inDialog(event.target)) return;
      const input = ref.current;
      if (!input) return;
      event.preventDefault();
      if (input.getClientRects().length === 0) {
        onHidden?.();
        return;
      }
      input.focus();
      input.select();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [ref, onHidden]);
}
