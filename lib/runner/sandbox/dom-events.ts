/**
 * Replay scripted user actions (`DomEvent`, lib/content/schemas.ts) in the sandbox page.
 *
 * - click: `element.click()` (a real activation: checkboxes toggle, submit buttons submit).
 * - dblclick: a bubbling MouseEvent.
 * - input / change: set `value` (or `checked` for checkboxes and radios: any value except
 *   "false" and "" checks it), then dispatch a bubbling event.
 * - submit: dispatch a cancelable SubmitEvent on the form (or the element's form). No real
 *   submission happens.
 * - keydown / keyup / keypress: a bubbling KeyboardEvent with `key`.
 * - focus / blur: `focus()`/`blur()`, falling back to dispatched focus events when the frame is
 *   hidden and cannot take real focus.
 * - wait: let `ms` pass on the run's clock.
 */
import type { DomEvent } from "../types";

export interface DomEventEnv {
  document: Document;
  advance(ms: number): Promise<void>;
  /** Let promise jobs and queued tasks run after each event. */
  flush(): Promise<void>;
}

export class MissingElementError extends Error {
  constructor(event: ReplayEvent) {
    super(
      `The check tried to ${event.type} "${event.selector ?? "body"}", but no element on the page matches that selector.`,
    );
    this.name = "Error";
  }
}

/** A DomEvent, plus "keypress" (accepted from the protocol even though content cannot author it). */
export interface ReplayEvent {
  type: DomEvent["type"] | "keypress";
  selector?: string;
  value?: string;
  key?: string;
  ms?: number;
}

export async function dispatchDomEvent(event: ReplayEvent, env: DomEventEnv): Promise<void> {
  const { document } = env;
  const view = document.defaultView ?? globalThis;
  if (event.type === "wait") {
    await env.advance(event.ms ?? 0);
    return;
  }
  const el = document.querySelector(event.selector || "body") as HTMLElement | null;
  if (!el) throw new MissingElementError(event);
  const W = view as unknown as typeof globalThis;

  switch (event.type) {
    case "click":
      el.click();
      break;
    case "dblclick":
      el.dispatchEvent(
        new W.MouseEvent("dblclick", { bubbles: true, cancelable: true, detail: 2 }),
      );
      break;
    case "input":
    case "change": {
      if (event.value !== undefined) {
        const input = el as HTMLInputElement;
        if (input.type === "checkbox" || input.type === "radio") {
          input.checked = event.value !== "false" && event.value !== "";
        } else if ("value" in input) {
          input.value = event.value;
        } else if (el.isContentEditable || el.hasAttribute("contenteditable")) {
          el.textContent = event.value;
        }
      }
      el.dispatchEvent(
        new W.Event(event.type, { bubbles: true, cancelable: event.type === "input" }),
      );
      break;
    }
    case "submit": {
      const form = (el.tagName === "FORM" ? el : el.closest("form")) as HTMLFormElement | null;
      const target = form ?? el;
      const init = { bubbles: true, cancelable: true };
      const submitEvent =
        typeof W.SubmitEvent === "function"
          ? new W.SubmitEvent("submit", init)
          : new W.Event("submit", init);
      target.dispatchEvent(submitEvent);
      break;
    }
    case "keydown":
    case "keyup":
    case "keypress":
      el.dispatchEvent(
        new W.KeyboardEvent(event.type, { key: event.key ?? "", bubbles: true, cancelable: true }),
      );
      break;
    case "focus":
      el.focus();
      if (document.activeElement !== el) {
        el.dispatchEvent(new W.FocusEvent("focus", { bubbles: false }));
        el.dispatchEvent(new W.FocusEvent("focusin", { bubbles: true }));
      }
      break;
    case "blur": {
      const wasActive = document.activeElement === el;
      el.blur();
      if (!wasActive) {
        el.dispatchEvent(new W.FocusEvent("blur", { bubbles: false }));
        el.dispatchEvent(new W.FocusEvent("focusout", { bubbles: true }));
      }
      break;
    }
    default:
      throw new Error(`Hoist cannot replay a "${event.type}" event.`);
  }
  await env.flush();
}

/** The page as the learner wrote it: runtime elements removed. */
export function snapshotHtml(document: Document): string {
  const clone = document.documentElement.cloneNode(true) as HTMLElement;
  clone.querySelectorAll("[data-hoist-runtime]").forEach((node) => node.remove());
  return clone.outerHTML;
}
