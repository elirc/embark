/** `custom`: dispatch to a named check registered in lib/checker/custom/index.ts. */
import type { CustomCheck } from "@/lib/content/schemas";
import { customChecks } from "../custom";
import { toSerialized } from "../equal";
import { fail, pass } from "../feedback";
import type { Checker } from "../types";

export const checkCustom: Checker<CustomCheck> = async (check, ctx) => {
  const fn = customChecks[check.name];
  if (!fn) return fail(check.message, `the check uses an unknown custom check "${check.name}"`);
  const verdict = await fn(check.args ?? [], ctx);
  const extra = {
    ...(verdict.expected !== undefined ? { expected: toSerialized(verdict.expected) } : {}),
    ...(verdict.actual !== undefined ? { actual: toSerialized(verdict.actual) } : {}),
  };
  if (verdict.pass) return pass(`Passes "${check.name}".`, extra);
  return fail(check.message, verdict.message, extra);
};
