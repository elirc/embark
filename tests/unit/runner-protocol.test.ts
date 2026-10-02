// @vitest-environment node
import { describe, expect, it } from "vitest";
import {
  parseHostMessage,
  parseSandboxMessage,
  PROTOCOL_VERSION,
  type RunResult,
} from "@/lib/runner/types";

const result: RunResult = {
  id: "run-1",
  ok: true,
  console: [{ level: "log", args: [{ type: "string", value: "hi" }], file: "main.js", line: 1 }],
  errors: [],
  helperCalls: [{ helper: "hoist/pen", fn: "move", args: [{ type: "number", value: 50 }], at: 3 }],
  exports: {},
  globals: { total: { type: "number", value: 3 } },
  durationMs: 12,
};

describe("sandbox protocol", () => {
  it("accepts well-formed messages in both directions", () => {
    expect(
      parseHostMessage({
        v: PROTOCOL_VERSION,
        type: "run",
        request: {
          id: "run-1",
          mode: "console",
          files: { "main.js": "" },
          entry: "main.js",
          helpers: [],
        },
      }),
    ).not.toBeNull();
    expect(
      parseHostMessage({
        v: 1,
        type: "evalRequest",
        runId: "run-1",
        callId: "c1",
        request: { op: "call", fn: "add", args: [{ type: "number", value: 1 }] },
      }),
    ).not.toBeNull();
    expect(parseSandboxMessage({ v: 1, type: "done", runId: "run-1", result })).not.toBeNull();
    expect(
      parseSandboxMessage({
        v: 1,
        type: "callResult",
        runId: "run-1",
        callId: "c1",
        outcome: {
          ok: false,
          error: { kind: "runtime", name: "TypeError", message: "x is not a function" },
        },
      }),
    ).toMatchObject({ console: [], helperCalls: [] });
  });

  it("drops messages with the wrong version, unknown types or bad payloads", () => {
    expect(parseSandboxMessage({ v: 2, type: "ready", mode: "console" })).toBeNull();
    expect(parseSandboxMessage({ v: 1, type: "launch" })).toBeNull();
    expect(
      parseSandboxMessage({
        v: 1,
        type: "console",
        runId: "r",
        entry: { level: "shout", args: [] },
      }),
    ).toBeNull();
    expect(parseHostMessage({ v: 1, type: "done", runId: "r", result })).toBeNull();
    expect(parseHostMessage("ping")).toBeNull();
  });
});
