/**
 * `helperCalls`: the calls recorded by one helper library match a sequence, a count, or a
 * named predicate from lib/checker/predicates.
 */
import type { HelperCallsCheck } from "@/lib/content/schemas";
import type { HelperCall } from "@/lib/runner/types";
import { argsEqual, toSerialized } from "../equal";
import { describeCall, fail, joinFound, pass, runProblem } from "../feedback";
import { helperCallPredicates } from "../predicates";
import type { Checker, DomRunResult } from "../types";

/** Numbers recorded by helpers may carry float noise (e.g. 0.1 + 0.2). */
const ARG_TOLERANCE = 1e-9;
const SHOWN_CALLS = 8;

type Matcher = NonNullable<HelperCallsCheck["sequence"]>[number];

export function callMatches(call: HelperCall, matcher: Matcher): boolean {
  if (call.fn !== matcher.fn) return false;
  return (
    matcher.args === undefined || argsEqual(call.args, matcher.args, { tolerance: ARG_TOLERANCE })
  );
}

/** "3 calls: move(50), turn(90), move(50)" or "no calls to hoist/pen". */
export function describeCalls(calls: readonly HelperCall[], helper: string): string {
  if (calls.length === 0) return `no calls to ${helper}`;
  const shown = calls.slice(0, SHOWN_CALLS).map((c) => describeCall(c.fn, c.args));
  const more = calls.length > SHOWN_CALLS ? `, and ${calls.length - SHOWN_CALLS} more` : "";
  return `${calls.length} call${calls.length === 1 ? "" : "s"}: ${shown.join(", ")}${more}`;
}

/** How many leading matchers appear in order (with other calls allowed in between). */
export function inOrderMatched(calls: readonly HelperCall[], sequence: readonly Matcher[]): number {
  return inOrderProgress(calls, sequence).matched;
}

function inOrderProgress(calls: readonly HelperCall[], sequence: readonly Matcher[]) {
  let matched = 0;
  let after = 0; // index just past the last matched call
  calls.forEach((call, i) => {
    if (matched < sequence.length && callMatches(call, sequence[matched]!)) {
      matched += 1;
      after = i + 1;
    }
  });
  return { matched, after };
}

const matcherText = (m: Matcher) =>
  m.args === undefined ? `${m.fn}()` : describeCall(m.fn, m.args.map(toSerialized));

/**
 * Why an in-order sequence stops matching, in terms of the learner's own calls and without
 * naming the arguments the check wants next.
 */
export function explainInOrder(calls: readonly HelperCall[], sequence: readonly Matcher[]): string {
  const { matched, after } = inOrderProgress(calls, sequence);
  const next = sequence[matched]!;
  const same = calls.filter((c) => c.fn === next.fn);
  const listed = calls.length <= SHOWN_CALLS ? describeCalls(calls, "") : "";
  let why: string;
  if (same.length === 0) {
    why = `there is no call to ${next.fn}()`;
  } else if (matched > 0 && !calls.slice(after).some((c) => c.fn === next.fn)) {
    why = `${next.fn}() is not called after ${matcherText(sequence[matched - 1]!)}`;
  } else if (listed) {
    return listed; // every call is already shown, arguments included
  } else {
    const shown = same.slice(0, 3).map((c) => describeCall(c.fn, c.args));
    why =
      same.length === 1
        ? `the only ${next.fn}() call is ${shown[0]}`
        : `the ${next.fn}() calls are ${shown.join(", ")}${same.length > 3 ? ", …" : ""}`;
  }
  return joinFound(listed, why);
}

export const checkHelperCalls: Checker<HelperCallsCheck> = async (check, ctx) => {
  // Content tooling pass 4: with `events`, the calls are every call since the run started, as
  // the runtime reports them with the replay's snapshot (the run's own, then the events').
  let state: DomRunResult = ctx.result;
  let recorded = ctx.result.helperCalls;
  if (check.events?.length) {
    state = await ctx.runDomEvents(check.events, {
      ...(check.settle === false ? { settle: false } : {}),
    });
    if (!state.helperCallsAfterEvents) {
      return fail(
        check.message,
        joinFound("the page did not report its helper calls after the events", runProblem(state)),
      );
    }
    recorded = state.helperCallsAfterEvents;
  }
  const calls = recorded.filter((c) => c.helper === check.helper);
  const problem = runProblem(state);

  if (check.sequence) {
    const seq = check.sequence;
    let ok: boolean;
    switch (check.order) {
      case "exact":
        ok = calls.length === seq.length && seq.every((m, i) => callMatches(calls[i]!, m));
        break;
      case "prefix":
        ok = calls.length >= seq.length && seq.every((m, i) => callMatches(calls[i]!, m));
        break;
      case "inOrder":
        ok = inOrderMatched(calls, seq) === seq.length;
        break;
    }
    if (ok) return pass(`The ${check.helper} calls match.`);
    const found =
      check.order === "inOrder" && calls.length > 0
        ? explainInOrder(calls, seq)
        : describeCalls(calls, check.helper);
    return fail(check.message, joinFound(found, problem));
  }

  if (check.countOf) {
    const n = calls.filter((c) => c.fn === check.countOf).length;
    const ok =
      (check.exactly === undefined || n === check.exactly) &&
      (check.min === undefined || n >= check.min) &&
      (check.max === undefined || n <= check.max);
    if (ok) return pass(`${check.countOf}() was called ${n} time${n === 1 ? "" : "s"}.`);
    return fail(
      check.message,
      joinFound(`${n} call${n === 1 ? "" : "s"} to ${check.countOf}()`, problem),
    );
  }

  const name = check.predicate ?? "";
  const predicate = helperCallPredicates[name];
  if (!predicate) {
    return fail(check.message, `the check uses an unknown predicate "${name}"`);
  }
  const verdict = predicate(calls, check.args ?? []);
  if (verdict.pass) return pass(`The ${check.helper} drawing passes "${name}".`);
  return fail(
    check.message,
    joinFound(verdict.actual ?? describeCalls(calls, check.helper), problem),
  );
};
