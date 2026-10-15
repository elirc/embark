/**
 * `storage` (content tooling pass 3): a `localStorage` key after the run, or after scripted
 * `events` (dom mode, the same replay path as `dom` checks: each check starts from a clean run).
 *
 * The stored text is read from `RunResult.storage` (the shim's contents when the run settled) or,
 * after events, from the storage the runner reports with the replay's snapshot. With `json: true`
 * the text is parsed with `JSON.parse` before `equals` / `contains` compare it.
 *
 * The "Found" clause describes what is stored, never the expected value.
 */
import type { StorageCheck } from "@/lib/content/schemas";
import { quote, truncateText } from "@/lib/runner/format";
import type { SerializedValue } from "@/lib/runner/types";
import { serializedEqual, toSerialized } from "../equal";
import { describeValue, fail, joinFound, MAX_VALUE_LENGTH, pass, runProblem } from "../feedback";
import type { Checker } from "../types";

const describeText = (text: string) => quote(truncateText(text, MAX_VALUE_LENGTH));

/** Does `actual` match `wanted`, where objects match on the keys `wanted` gives? */
function matchesPartially(actual: unknown, wanted: unknown): boolean {
  if (
    typeof wanted === "object" &&
    wanted !== null &&
    !Array.isArray(wanted) &&
    typeof actual === "object" &&
    actual !== null &&
    !Array.isArray(actual)
  ) {
    return Object.entries(wanted as Record<string, unknown>).every(([key, value]) =>
      Object.prototype.hasOwnProperty.call(actual, key)
        ? matchesPartially((actual as Record<string, unknown>)[key], value)
        : value === undefined,
    );
  }
  return serializedEqual(toSerialized(actual), toSerialized(wanted), { tolerance: 1e-9 });
}

/** Whether parsed JSON "contains" `wanted` (see the schema), as a verdict. */
function jsonContains(parsed: unknown, wanted: unknown): boolean {
  if (Array.isArray(parsed)) return parsed.some((item) => matchesPartially(item, wanted));
  if (typeof parsed === "object" && parsed !== null) return matchesPartially(parsed, wanted);
  if (typeof parsed === "string" && typeof wanted === "string") return parsed.includes(wanted);
  return false;
}

export const checkStorage: Checker<StorageCheck> = async (check, ctx) => {
  const state = check.events?.length
    ? await ctx.runDomEvents(check.events, {
        // Content tooling pass 4: `settle: false` reads the storage right after the events.
        ...(check.settle === false ? { settle: false } : {}),
      })
    : ctx.result;
  const problem = runProblem(state);
  const storage = state.storage;
  if (!storage) {
    return fail(
      check.message,
      joinFound(
        check.events?.length
          ? "the page did not report its localStorage after the events"
          : "the run did not report its localStorage",
        problem,
      ),
    );
  }
  const key = check.key;
  const present = Object.prototype.hasOwnProperty.call(storage, key);
  const keys = Object.keys(storage);
  const missing = () =>
    keys.length === 0
      ? "localStorage is empty"
      : `localStorage has no ${quote(key)} key (it has ${keys
          .slice(0, 5)
          .map((k) => quote(k))
          .join(", ")}${keys.length > 5 ? ", …" : ""})`;

  const wantsAbsent = check.exists === false;
  if (wantsAbsent) {
    if (!present) return pass(`localStorage has no ${quote(key)} key.`);
    return fail(
      check.message,
      joinFound(`localStorage[${quote(key)}] holds ${describeText(storage[key]!)}`, problem),
    );
  }
  if (!present) return fail(check.message, joinFound(missing(), problem));
  const text = storage[key]!;
  const holds = `localStorage[${quote(key)}] holds ${describeText(text)}`;
  const actualText: SerializedValue = { type: "string", value: text };

  if (check.equals === undefined && check.contains === undefined) {
    return pass(`localStorage has a ${quote(key)} key.`, { actual: actualText });
  }

  if (!check.json) {
    if (check.equals !== undefined) {
      if (text === check.equals)
        return pass(`localStorage[${quote(key)}] holds the expected text.`);
      return fail(check.message, joinFound(holds, problem), {
        expected: toSerialized(check.equals),
        actual: actualText,
      });
    }
    if (text.includes(String(check.contains))) {
      return pass(`localStorage[${quote(key)}] contains the expected text.`);
    }
    return fail(check.message, joinFound(holds, problem));
  }

  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    return fail(check.message, joinFound(`${holds}, which is not valid JSON`, problem));
  }
  const actual = toSerialized(parsed);
  const found = `localStorage[${quote(key)}] parses to ${describeValue(actual)}`;
  if (check.equals !== undefined) {
    const expected = toSerialized(check.equals);
    if (serializedEqual(actual, expected, { tolerance: 1e-9 })) {
      return pass(`localStorage[${quote(key)}] holds the expected data.`, { expected, actual });
    }
    return fail(check.message, joinFound(found, problem), { expected, actual });
  }
  if (jsonContains(parsed, check.contains)) {
    return pass(`localStorage[${quote(key)}] contains the expected data.`, { actual });
  }
  return fail(check.message, joinFound(found, problem), { actual });
};
