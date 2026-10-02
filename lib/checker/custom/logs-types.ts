/**
 * Custom check `logsTypes`: the console received at least one value of each listed type, as
 * values rather than text (so `console.log(5)` counts as a number but `console.log("5")` does
 * not). Built for "Values and types" style tasks.
 *
 * args: `[types]`, e.g. `[["number", "string", "boolean"]]`. Type names are the serialized
 * value types: string, number, boolean, undefined, null, bigint, symbol, array, object, map,
 * set, function, date.
 */
import type { CustomCheckFn } from "../types";

export const logsTypes: CustomCheckFn = async (args, ctx) => {
  const wanted = Array.isArray(args[0]) ? args[0].map(String) : [];
  const seen = new Set(ctx.result.console.flatMap((e) => e.args.map((a) => a.type)));
  const missing = wanted.filter((t) => !seen.has(t as never));
  if (missing.length === 0) return { pass: true };
  const shown = [...seen].sort().join(", ");
  return {
    pass: false,
    message: seen.size === 0 ? "nothing was printed" : `the console received ${shown} values`,
  };
};
