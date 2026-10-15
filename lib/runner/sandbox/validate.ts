/**
 * Structural validation of host -> sandbox messages inside the sandbox.
 *
 * The host validates everything it receives with the Zod schemas in `types.ts`. The sandbox
 * bundle stays dependency-free (Zod would add weight and probe `new Function`, which the frame's
 * CSP forbids), so it checks the shape by hand and drops anything malformed. Messages arrive on
 * a private MessagePort that only the host holds, so this is a robustness check, not the
 * security boundary.
 */
import { PROTOCOL_VERSION } from "../constants";
import type { HostMessage } from "../types";

const isObj = (x: unknown): x is Record<string, unknown> =>
  typeof x === "object" && x !== null && !Array.isArray(x);
const isStr = (x: unknown): x is string => typeof x === "string";

function validRequest(r: unknown): boolean {
  if (!isObj(r)) return false;
  if (!isStr(r.id) || r.id.length === 0) return false;
  if (r.mode !== "console" && r.mode !== "dom" && r.mode !== "canvas") return false;
  if (!isObj(r.files) || !Object.values(r.files).every(isStr)) return false;
  if (!isStr(r.entry) || !Array.isArray(r.helpers)) return false;
  if (r.fixtures !== undefined && !Array.isArray(r.fixtures)) return false;
  if (r.storage !== undefined && (!isObj(r.storage) || !Object.values(r.storage).every(isStr)))
    return false;
  return true;
}

function validProgram(p: unknown): boolean {
  if (p === undefined) return true;
  if (!isObj(p)) return false;
  if (!Array.isArray(p.modules) || !Array.isArray(p.entries) || !Array.isArray(p.errors))
    return false;
  if (!Array.isArray(p.warnings)) return false;
  return p.modules.every(
    (m) =>
      isObj(m) &&
      isStr(m.id) &&
      isStr(m.file) &&
      isStr(m.code) &&
      Array.isArray(m.links) &&
      Array.isArray(m.edits),
  );
}

/** Optional selector -> names map (`domEvents.styles`, `domEvents.props`). */
function validSelectorLists(x: unknown): boolean {
  return (
    x === undefined ||
    (isObj(x) && Object.values(x).every((names) => Array.isArray(names) && names.every(isStr)))
  );
}

/** Optional module path (`call.file`, `read.file`, content tooling pass 4). */
const validFile = (x: unknown) => x === undefined || (isStr(x) && x.length > 0);

function validOperation(op: unknown): boolean {
  if (!isObj(op)) return false;
  switch (op.op) {
    case "call":
      return isStr(op.fn) && op.fn.length > 0 && Array.isArray(op.args) && validFile(op.file);
    case "read":
      return isStr(op.name) && op.name.length > 0 && validFile(op.file);
    case "domEvents":
      return (
        Array.isArray(op.events) &&
        op.events.every((e) => isObj(e) && isStr(e.type)) &&
        validSelectorLists(op.styles) &&
        validSelectorLists(op.props) &&
        (op.settle === undefined || typeof op.settle === "boolean")
      );
    default:
      return false;
  }
}

/** Returns the message when it is a well-formed host message, otherwise null. */
export function validateHostMessage(data: unknown): HostMessage | null {
  if (!isObj(data) || data.v !== PROTOCOL_VERSION || !isStr(data.type)) return null;
  switch (data.type) {
    case "ping":
      return isStr(data.nonce) ? (data as unknown as HostMessage) : null;
    case "run":
      return validRequest(data.request) && validProgram(data.program)
        ? (data as unknown as HostMessage)
        : null;
    case "evalRequest":
      return isStr(data.runId) && isStr(data.callId) && validOperation(data.request)
        ? (data as unknown as HostMessage)
        : null;
    case "replay":
      return isStr(data.runId) ? (data as unknown as HostMessage) : null;
    default:
      return null;
  }
}
