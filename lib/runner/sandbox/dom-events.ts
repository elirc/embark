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

/** Elements whose live state (properties) can differ from their attributes. */
const LIVE_STATE_SELECTOR =
  "input, textarea, select, option, button, fieldset, optgroup, details, dialog";

/** Set or remove a boolean attribute so it matches `on`. */
function setBoolean(el: Element, name: string, on: boolean): void {
  if (on === el.hasAttribute(name)) return;
  if (on) el.setAttribute(name, "");
  else el.removeAttribute(name);
}

/**
 * Content tooling pass 3: copy the live state of form controls onto `clone` (a deep clone of
 * `live` with the same structure) as attributes, so the snapshot shows what the learner's code
 * set through properties: `value` (inputs, textareas and selects, only when it differs from the
 * attribute), `checked`, `selected`, `disabled` and `open`. The live page is never changed.
 */
export function reflectLiveState(live: Element, clone: Element): void {
  const from = live.querySelectorAll(LIVE_STATE_SELECTOR);
  const to = clone.querySelectorAll(LIVE_STATE_SELECTOR);
  if (from.length !== to.length) return;
  from.forEach((source, i) => {
    const target = to[i]!;
    const el = source as HTMLInputElement & {
      selected?: boolean;
      open?: boolean;
      disabled?: boolean;
    };
    try {
      const tag = source.tagName.toLowerCase();
      if (tag === "input") {
        const type = (el.type || "text").toLowerCase();
        if (type === "checkbox" || type === "radio") setBoolean(target, "checked", el.checked);
        else if (type !== "file" && el.value !== (source.getAttribute("value") ?? ""))
          target.setAttribute("value", el.value);
      } else if (tag === "textarea") {
        // A textarea's text is its default value: reflect only a value that differs from it.
        const value = String(el.value ?? "");
        if (value !== (source.textContent ?? "") || source.hasAttribute("value"))
          target.setAttribute("value", value);
      } else if (tag === "select") {
        // A select's value comes from its options; show it as an attribute when there is one.
        const value = String(el.value ?? "");
        if (value !== "" || source.hasAttribute("value")) target.setAttribute("value", value);
      } else if (tag === "option") {
        setBoolean(target, "selected", Boolean(el.selected));
      } else if (tag === "details" || tag === "dialog") {
        setBoolean(target, "open", Boolean(el.open));
      }
      if (typeof el.disabled === "boolean") setBoolean(target, "disabled", el.disabled);
    } catch {
      // A learner-defined getter that throws: keep the attributes as they are.
    }
  });
}

/** The page as the learner wrote it (runtime elements removed), with live form state reflected. */
export function snapshotHtml(document: Document): string {
  const clone = document.documentElement.cloneNode(true) as HTMLElement;
  reflectLiveState(document.documentElement, clone);
  clone.querySelectorAll("[data-hoist-runtime]").forEach((node) => node.remove());
  return clone.outerHTML;
}

/**
 * Content tooling pass 3: live property values of the first match of each selector, e.g.
 * `{ "#name": ["value"] }` -> `{ "#name": { value: "Ada" } }`. Selectors that match nothing (or
 * are invalid) are omitted; a property whose getter throws is left out.
 */
export function readProperties(
  doc: Document,
  request: Record<string, string[]>,
): Record<string, Record<string, unknown>> {
  const out: Record<string, Record<string, unknown>> = {};
  for (const [selector, names] of Object.entries(request)) {
    let element: Element | null;
    try {
      element = doc.querySelector(selector);
    } catch {
      element = null;
    }
    if (!element) continue;
    const values: Record<string, unknown> = {};
    for (const name of names) {
      try {
        values[name] = (element as unknown as Record<string, unknown>)[name];
      } catch {
        // skip
      }
    }
    out[selector] = values;
  }
  return out;
}
