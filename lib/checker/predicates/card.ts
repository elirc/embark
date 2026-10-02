/**
 * Predicates over hoist/card `render` calls (`helper: "hoist/card"`).
 *
 * - `cardShows [fields, { any }?]`: the LAST `render` call's object contains every field in
 *   `fields` with a deep-equal value (other fields are ignored). With `{ any: true }`, any
 *   `render` call may match. `{ title: "Red lentil soup", serves: 4 }` passes for
 *   `render({ title: "Red lentil soup", serves: 4, time: "40 min" })`.
 * - `cardFieldMatches [field, pattern, flags?]`: the last card's `field`, as the card shows it
 *   (arrays joined with ", ", true/false as yes/no), matches the regular expression `pattern`.
 * - `cardRendered [min?]`: `render` was called at least `min` times (default 1).
 *
 * The "Found" text describes the learner's card (its field values), never the expected values.
 */
import { textFor } from "@/lib/helpers/card";
import { deserialize } from "@/lib/runner/serialize";
import type { HelperCall, SerializedValue } from "@/lib/runner/types";
import { serializedEqual, toSerialized, typeLabel } from "../equal";
import { describeValue } from "../feedback";
import type { HelperCallPredicate } from "../types";

/** Numbers on cards may carry float noise (0.1 + 0.2), as helper arguments do. */
const TOLERANCE = 1e-9;

type CardObject = Extract<SerializedValue, { type: "object" }>;

const renders = (calls: readonly HelperCall[]) => calls.filter((c) => c.fn === "render");

const cardOf = (call: HelperCall): CardObject | undefined => {
  const data = call.args[0];
  return data?.type === "object" ? data : undefined;
};

const fieldOf = (card: CardObject, key: string) => card.entries.find((e) => e.key === key)?.value;

const plural = (n: number, word: string) => `${n} ${word}${n === 1 ? "" : "s"}`;

/** Why `card` does not show `fields`, in terms of the card's own values. */
function mismatch(card: CardObject, fields: Record<string, unknown>): string | undefined {
  for (const [key, want] of Object.entries(fields)) {
    const expected = toSerialized(want);
    const actual = fieldOf(card, key);
    if (!actual || actual.type === "undefined") {
      if (expected.type === "undefined") continue;
      return `has no \`${key}\` field`;
    }
    // Compare inside the whole card, so shared references resolve.
    const projected: CardObject = { ...card, entries: [{ key, value: actual }] };
    const wanted = toSerialized({ [key]: want });
    if (!serializedEqual(projected, wanted, { tolerance: TOLERANCE })) {
      const typeNote =
        actual.type !== expected.type
          ? ` (${typeLabel(actual)}, not ${typeLabel(expected)})`
          : actual.type === "string" &&
              expected.type === "string" &&
              actual.value.trim() === expected.value.trim()
            ? " (check the spaces at the start and end)"
            : "";
      return `\`${key}\` is ${describeValue(actual)}${typeNote}`;
    }
  }
  return undefined;
}

function badArgs(message: string) {
  return { pass: false, actual: `the check's args are not valid: ${message}` };
}

export const cardShows: HelperCallPredicate = (calls, args) => {
  const fields = args[0];
  if (typeof fields !== "object" || fields === null || Array.isArray(fields)) {
    return badArgs('cardShows needs an object of fields, as in [{ title: "Soup" }]');
  }
  const options = (args[1] ?? {}) as { any?: unknown };
  const cards = renders(calls);
  if (cards.length === 0) return { pass: false, actual: "no card was rendered" };
  const wanted = fields as Record<string, unknown>;

  if (options.any === true) {
    const reasons = cards.map((c) => {
      const card = cardOf(c);
      return card ? mismatch(card, wanted) : "is not an object";
    });
    if (reasons.some((r) => r === undefined)) return { pass: true };
    const lastReason = reasons.at(-1)!;
    return {
      pass: false,
      actual:
        cards.length === 1
          ? `the card ${lastReason}`
          : `none of the ${cards.length} cards matches; the last card ${lastReason}`,
    };
  }

  const card = cardOf(cards.at(-1)!);
  if (!card) return { pass: false, actual: "the last render call was not given an object" };
  const reason = mismatch(card, wanted);
  if (reason === undefined) return { pass: true };
  return { pass: false, actual: `${cards.length > 1 ? "the last card" : "the card"} ${reason}` };
};

export const cardFieldMatches: HelperCallPredicate = (calls, args) => {
  const [field, source, flags] = args;
  if (typeof field !== "string" || typeof source !== "string") {
    return badArgs('cardFieldMatches needs a field name and a pattern, as in ["title", "^[A-Z]"]');
  }
  let pattern: RegExp;
  try {
    pattern = new RegExp(source, typeof flags === "string" ? flags : "");
  } catch (error) {
    return badArgs(`the pattern is not a valid regular expression (${(error as Error).message})`);
  }
  const cards = renders(calls);
  if (cards.length === 0) return { pass: false, actual: "no card was rendered" };
  const card = cardOf(cards.at(-1)!);
  if (!card) return { pass: false, actual: "the last render call was not given an object" };
  const value = fieldOf(card, field);
  if (!value || value.type === "undefined") {
    return { pass: false, actual: `the card has no \`${field}\` field` };
  }
  const shown = textFor(deserialize(value));
  if (pattern.test(shown)) return { pass: true };
  return { pass: false, actual: `the card's \`${field}\` shows ${JSON.stringify(shown)}` };
};

export const cardRendered: HelperCallPredicate = (calls, args) => {
  const min = typeof args[0] === "number" ? args[0] : 1;
  const n = renders(calls).length;
  if (n >= min) return { pass: true };
  return {
    pass: false,
    actual:
      n === 0
        ? "no card was rendered"
        : `${plural(n, "card")} ${n === 1 ? "was" : "were"} rendered`,
  };
};
