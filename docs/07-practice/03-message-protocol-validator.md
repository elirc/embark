# Exercise 3: A versioned message protocol

> **Level:** 1 Foundation
> **Time:** 3 to 5 hours
> **Draws on:** [API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md), [TypeScript at scale](../01-foundations/05-typescript-at-scale.md)
> **Summary:** Build a Zod-validated, versioned host-to-sandbox protocol with a handshake and stale-run rejection.

## Goal

Define the messages between a host page and a code sandbox as a Zod discriminated union with a protocol version, a run id and a handshake. Write a receiver that rejects anything malformed, from the wrong source or from a stale run, and prove each rule with a test.

## Background

Hoist runs learner code in a Web Worker (console mode) or an `<iframe sandbox="allow-scripts">` (DOM and canvas modes). The spec says the sandbox talks to the host only through `postMessage` with a typed, versioned protocol, and every message is validated. That is an API, even without a network: its two sides can be deployed at different times, and one side runs a stranger's code.

Three details make it harder than it looks:

- **Types are not validation.** A TypeScript type on `event.data` is a promise to the compiler. At runtime the data is `unknown`, and learner code can call `parent.postMessage` with anything. Derive the static type from a runtime schema with `z.infer` so the two cannot drift.
- **Origins do not help much.** A sandboxed iframe without `allow-same-origin` has an opaque origin, so its messages arrive with `event.origin` equal to the string `"null"`, as do messages from any other opaque-origin frame. Compare `event.source` with the frame's `contentWindow` and validate the payload instead.
- **Runs overlap.** In DOM mode the preview re-runs 400 ms after typing stops. A slow run can still post output after the next run starts. Without a run id on every message, old output lands in the new run's console.

## Constraints

- TypeScript in strict mode, Zod and Vitest in a scratch project. Pass plain objects shaped like `MessageEvent`; no browser needed.
- One schema per direction, each a discriminated union on `type`. Every message carries `v` (version) and `runId`.
- Message types are inferred from the schemas, never hand-written in parallel.
- The receiver returns a result with a loggable reason; it does not throw.
- Decide whether unknown extra fields are stripped, allowed or rejected, and write down why.

## Steps

1. **List the messages.** At minimum: host to sandbox `init` (offers versions), `run` (files and mode), `cancel`; sandbox to host `ready` (accepts a version), `console` (level and arguments), `error` (name, message, line), `done` (duration).

2. **Write the schemas.**

   *Illustrative sketch, not code from the repository.*

   ```ts
   import { z } from "zod";

   const Base = z.object({ v: z.literal(1), runId: z.string().min(1) });

   export const SandboxToHost = z.discriminatedUnion("type", [
     Base.extend({ type: z.literal("ready") }),
     Base.extend({
       type: z.literal("console"),
       level: z.enum(["log", "warn", "error", "table"]),
       args: z.array(z.unknown()).max(100),
     }),
     Base.extend({
       type: z.literal("error"),
       name: z.string(),
       message: z.string().max(2000),
       line: z.number().int().positive().optional(),
     }),
     Base.extend({ type: z.literal("done"), durationMs: z.number().nonnegative() }),
   ]);
   export type SandboxToHost = z.infer<typeof SandboxToHost>;
   ```

   The size limits matter: a console flood is one of the spec's acceptance tests, and the protocol is one place to bound it.

3. **Design the handshake.** The host sends `init` with its supported versions and a fresh run id; the sandbox replies `ready` with its chosen version; the host sends nothing else until then. Write down what happens if `ready` never arrives (timeout) or names a version the host did not offer (reject and tear down).

4. **Write the receiver.** Cheap, high-signal checks go first.

   *Illustrative sketch, not code from the repository.*

   ```ts
   type Rejection = "wrong-source" | "unsupported-version" | "invalid" | "stale-run";
   export type Received = { ok: true; message: SandboxToHost } | { ok: false; reason: Rejection };

   const VersionOnly = z.object({ v: z.number() });

   export function receive(
     event: { data: unknown; source: unknown },
     expected: { source: unknown; runId: string },
   ): Received {
     if (event.source !== expected.source) return { ok: false, reason: "wrong-source" };
     const version = VersionOnly.safeParse(event.data);
     if (version.success && version.data.v !== 1) return { ok: false, reason: "unsupported-version" };
     const parsed = SandboxToHost.safeParse(event.data);
     if (!parsed.success) return { ok: false, reason: "invalid" };
     if (parsed.data.runId !== expected.runId) return { ok: false, reason: "stale-run" };
     return { ok: true, message: parsed.data };
   }
   ```

5. **Write the tests.** One per rejection reason, one per valid type, and an exhaustive `switch` over `message.type` with a `never` check in the default branch, so adding a type without handling it fails to compile.

6. **Write the version note.** One paragraph: how to add a field (optional, same version), how to change a field's meaning (new version, both supported for a while), and when to drop version 1.

## Acceptance criteria

- [ ] Both directions are Zod discriminated unions on `type`, and every variant includes `v` and `runId`.
- [ ] All message types come from `z.infer`; there are no hand-written duplicates.
- [ ] A test shows a valid payload from the wrong `source` is rejected.
- [ ] A test shows a valid message with an old `runId` is rejected as stale.
- [ ] Tests show an unknown `type`, a missing field and an oversized field are each rejected as invalid.
- [ ] A test shows a `ready` naming an unoffered version is rejected.
- [ ] An unhandled new message type causes a type error in the host's `switch`.
- [ ] A written note explains the versioning and extra-field policy.

## Stretch goals

- Build a real host page with a sandboxed `srcdoc` iframe, and a Playwright test in which a second iframe posts a forged message that is ignored.
- Add a per-run sequence number so the host can detect dropped or reordered console messages.
- Feed random payloads from fast-check to `receive` and assert it never throws.

## Self-review rubric

| Criterion | 0 — not yet | 1 — working | 2 — senior |
|---|---|---|---|
| Schema design | Loose objects or `any` | Discriminated unions with version and run id | Bounded sizes, clear names, stated extra-field policy |
| Single source of truth | Types and schemas written separately | Types inferred | Exhaustiveness enforced so new types cannot be ignored |
| Trust model | Relies on `event.origin` | Checks source and validates payload | Explains why origin is `"null"` and what a source check does and does not prove |
| Run lifecycle | No run id | Stale runs rejected | Handshake, timeout and teardown specified and tested |
| Tests | Happy path only | Each rejection tested | Tests read as a specification a newcomer could learn the protocol from |
| Evolution | No plan | Version field present | Written plan for additive and breaking changes, with a retirement rule |

## Reflection questions

1. Why is giving `event.data` a TypeScript type not enough? What could go wrong that the compiler cannot see?
2. Which rejections would you log, count or ignore silently, and why?
3. If a service worker cached an old sandbox document and the host updated first, which messages could arrive in an old shape? How does your design cope?

Back to the [practice set](README.md) or the [Hoist engineering handbook](../README.md).
