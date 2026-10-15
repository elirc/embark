/**
 * `dom`: assertions on the page after the run (and after scripted `events`).
 *
 * The page HTML comes from the sandbox's snapshot and is parsed with the browser's own
 * `DOMParser` (the checker runs in the page; unit tests run under jsdom). Computed styles cannot
 * be read from a snapshot, so a `style` assertion asks the sandbox for them through the
 * `styles` field of the domEvents request; the runner answers with `getComputedStyle` values of
 * the first match (DECISIONS.md, milestones 2 and 3). When a reply carries no styles (a sandbox
 * without that support, such as the Node test sandbox) the checker falls back to the element's
 * inline `style` attribute, with named and hex colours normalised to `rgb(...)`.
 *
 * Content tooling pass 3: the snapshot reflects live form state (`value`, `checked`,
 * `selected`, `disabled`, `open`) as attributes, and a `prop` assertion asks the sandbox for
 * `element[name]` through the `props` field of the domEvents request (falling back to the
 * reflected attributes when a reply carries no properties).
 */
import type { DomCheck } from "@/lib/content/schemas";
import { quote } from "@/lib/runner/format";
import type { SerializedValue } from "@/lib/runner/types";
import { serializedEqual, toSerialized } from "../equal";
import { describeValue, fail, joinFound, pass, runProblem } from "../feedback";
import type { Checker, DomRunResult } from "../types";
import { typeHint } from "./value";

const collapse = (s: string) => s.replace(/\s+/g, " ").trim();

const NAMED_COLORS: Record<string, string> = {
  black: "rgb(0, 0, 0)",
  white: "rgb(255, 255, 255)",
  red: "rgb(255, 0, 0)",
  green: "rgb(0, 128, 0)",
  blue: "rgb(0, 0, 255)",
  yellow: "rgb(255, 255, 0)",
  orange: "rgb(255, 165, 0)",
  purple: "rgb(128, 0, 128)",
  pink: "rgb(255, 192, 203)",
  gray: "rgb(128, 128, 128)",
  grey: "rgb(128, 128, 128)",
  navy: "rgb(0, 0, 128)",
  teal: "rgb(0, 128, 128)",
  gold: "rgb(255, 215, 0)",
  silver: "rgb(192, 192, 192)",
  brown: "rgb(165, 42, 42)",
  lime: "rgb(0, 255, 0)",
  cyan: "rgb(0, 255, 255)",
  aqua: "rgb(0, 255, 255)",
  magenta: "rgb(255, 0, 255)",
  fuchsia: "rgb(255, 0, 255)",
  maroon: "rgb(128, 0, 0)",
  olive: "rgb(128, 128, 0)",
  crimson: "rgb(220, 20, 60)",
  coral: "rgb(255, 127, 80)",
  tomato: "rgb(255, 99, 71)",
  steelblue: "rgb(70, 130, 180)",
  goldenrod: "rgb(218, 165, 32)",
  transparent: "rgba(0, 0, 0, 0)",
};

/** Normalise a CSS value the way computed styles report colours: `#f00` -> `rgb(255, 0, 0)`. */
export function normalizeCssValue(value: string): string {
  const v = value.trim().toLowerCase();
  if (NAMED_COLORS[v]) return NAMED_COLORS[v]!;
  const hex = /^#([0-9a-f]{3,4}|[0-9a-f]{6}|[0-9a-f]{8})$/.exec(v);
  if (hex) {
    let h = hex[1]!;
    if (h.length <= 4) h = [...h].map((c) => c + c).join("");
    const [r, g, b] = [0, 2, 4].map((i) => parseInt(h.slice(i, i + 2), 16));
    if (h.length === 8) {
      const a = Math.round((parseInt(h.slice(6, 8), 16) / 255) * 1000) / 1000;
      return `rgba(${r}, ${g}, ${b}, ${a})`;
    }
    return `rgb(${r}, ${g}, ${b})`;
  }
  return v
    .replace(/\s*,\s*/g, ", ")
    .replace(/\(\s+/g, "(")
    .replace(/\s+\)/g, ")");
}

/** The value of `property` in an inline `style="a: b; c: d"` attribute. */
export function inlineStyle(styleAttr: string | null, property: string): string | undefined {
  if (!styleAttr) return undefined;
  for (const part of styleAttr.split(";")) {
    const i = part.indexOf(":");
    if (i < 0) continue;
    if (part.slice(0, i).trim().toLowerCase() === property.toLowerCase()) {
      return part
        .slice(i + 1)
        .replace(/!important/i, "")
        .trim();
    }
  }
  return undefined;
}

function parseHtml(html: string): Document {
  if (typeof DOMParser === "undefined") {
    throw new Error("dom checks need a DOMParser (run the checker in a browser or under jsdom)");
  }
  return new DOMParser().parseFromString(html, "text/html");
}

function describeElement(el: Element): string {
  const id = el.id ? `#${el.id}` : "";
  const cls = el.classList.length > 0 ? `.${[...el.classList].join(".")}` : "";
  return `<${el.tagName.toLowerCase()}${id}${cls}>`;
}

/**
 * Content tooling pass 3: a property as the snapshot shows it, for sandboxes that do not report
 * live properties (the snapshot reflects `value`, `checked`, `selected`, `disabled` and `open`).
 */
function propertyFromSnapshot(el: Element, name: string): SerializedValue | undefined {
  switch (name) {
    case "value":
      return { type: "string", value: el.getAttribute("value") ?? "" };
    case "checked":
    case "selected":
    case "disabled":
    case "open":
    case "hidden":
      return { type: "boolean", value: el.hasAttribute(name) };
    case "id":
    case "className":
      return { type: "string", value: el.getAttribute(name === "id" ? "id" : "class") ?? "" };
    default:
      return undefined;
  }
}

export const checkDom: Checker<DomCheck> = async (check, ctx) => {
  const wantsStyle = check.style !== undefined;
  const wantsProp = check.prop !== undefined;
  let state: DomRunResult = ctx.result;
  if (check.events?.length || wantsStyle || wantsProp) {
    state = await ctx.runDomEvents(check.events ?? [], {
      ...(wantsStyle ? { styles: { [check.selector]: [check.style!.property] } } : {}),
      ...(wantsProp ? { props: { [check.selector]: [check.prop!.name] } } : {}),
      // Content tooling pass 4: `settle: false` snapshots right after the events.
      ...(check.settle === false ? { settle: false } : {}),
    });
  }
  const problem = runProblem(state);
  const html = state.dom?.html;
  if (html === undefined) {
    return fail(check.message, joinFound("there is no page to inspect", problem));
  }

  let matches: Element[];
  try {
    matches = [...parseHtml(html).querySelectorAll(check.selector)];
  } catch (error) {
    return fail(
      check.message,
      `the check's selector ${quote(check.selector)} could not be used (${(error as Error).message})`,
    );
  }
  const count = matches.length;
  const matchText = `${count} element${count === 1 ? "" : "s"} matching \`${check.selector}\``;

  if (!check.exists) {
    if (count === 0) return pass(`Nothing matches \`${check.selector}\`.`);
    return fail(check.message, joinFound(matchText, problem));
  }
  if (check.count !== undefined && count !== check.count) {
    return fail(check.message, joinFound(matchText, problem));
  }
  const el = matches[0];
  if (!el) {
    if (check.count === 0) return pass(`Nothing matches \`${check.selector}\`.`);
    return fail(
      check.message,
      joinFound(`nothing on the page matches \`${check.selector}\``, problem),
    );
  }

  if (check.text !== undefined) {
    const text = collapse(el.textContent ?? "");
    const want = collapse(check.text);
    let ok: boolean;
    switch (check.textMatch) {
      case "equals":
        ok = text === want;
        break;
      case "contains":
        ok = text.includes(want);
        break;
      case "matches":
        try {
          ok = new RegExp(check.text).test(text);
        } catch {
          return fail(check.message, "the check's text pattern is not a valid regular expression");
        }
        break;
    }
    if (!ok) {
      const shown =
        text === ""
          ? `${describeElement(el)} has no text`
          : `${describeElement(el)} says ${quote(text)}`;
      return fail(check.message, joinFound(shown, problem));
    }
  }

  if (check.attribute) {
    const { name, value } = check.attribute;
    const actual = el.getAttribute(name);
    if (actual === null) {
      return fail(
        check.message,
        joinFound(`${describeElement(el)} has no ${name} attribute`, problem),
      );
    }
    if (value !== undefined && actual !== value) {
      return fail(
        check.message,
        joinFound(`${describeElement(el)} has ${name}=${quote(actual)}`, problem),
      );
    }
  }

  if (check.class !== undefined && !el.classList.contains(check.class)) {
    const classes = [...el.classList];
    return fail(
      check.message,
      joinFound(
        classes.length === 0
          ? `${describeElement(el)} has no classes`
          : `${describeElement(el)} has class=${quote(classes.join(" "))}`,
        problem,
      ),
    );
  }

  if (check.style) {
    const { property, value } = check.style;
    const computed = state.styles?.[check.selector]?.[property];
    const actual = computed ?? inlineStyle(el.getAttribute("style"), property);
    if (actual === undefined || normalizeCssValue(actual) !== normalizeCssValue(value)) {
      return fail(
        check.message,
        joinFound(
          actual === undefined
            ? `${describeElement(el)} has no ${property} set`
            : `${describeElement(el)} has ${property}: ${actual}`,
          problem,
        ),
      );
    }
  }

  if (check.prop) {
    const { name, equals } = check.prop;
    const expected = toSerialized(equals);
    const reported = state.props?.[check.selector];
    const actual =
      reported && Object.prototype.hasOwnProperty.call(reported, name)
        ? reported[name]!
        : propertyFromSnapshot(el, name);
    if (actual === undefined) {
      return fail(
        check.message,
        joinFound(`the page could not report the \`${name}\` property of ${describeElement(el)}`),
      );
    }
    if (!serializedEqual(actual, expected, { tolerance: 1e-9 })) {
      return fail(
        check.message,
        joinFound(
          `${describeElement(el)} has ${name} ${describeValue(actual)}${typeHint(actual, expected)}`,
          problem,
        ),
        { expected, actual },
      );
    }
  }

  return pass(`The page matches \`${check.selector}\`.`);
};
