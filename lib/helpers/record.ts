/**
 * The one recording point for every helper library (SPEC 4: "Each records its calls so the
 * checker can assert on them").
 *
 * `record("hoist/pen", "move", [50])` becomes a `helperCall` message and an entry in
 * `RunResult.helperCalls`. The sandbox runtime installs the sink; unit tests install their own.
 */

export type RecordSink = (helper: string, fn: string, args: unknown[]) => void;

let sink: RecordSink | null = null;

export function setRecordSink(next: RecordSink | null): void {
  sink = next;
}

export function record(helper: string, fn: string, args: unknown[]): void {
  sink?.(helper, fn, args);
}

/** A helper's own recorder: `const rec = recorder("hoist/pen"); rec("move", [50]);` */
export function recorder(helper: string): (fn: string, args: unknown[]) => void {
  return (fn, args) => record(helper, fn, args);
}
