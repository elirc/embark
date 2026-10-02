# API design and versioned protocols

> **Reading time:** 13 minutes
> **Prerequisites:** [Designing for change](01-designing-for-change.md), [Data modelling and schema design](02-data-modelling-and-schema-design.md)
> **Summary:** An API is a promise between two programs that ship and fail separately, so design it for retries, validation, clear errors and version skew from the first day.

## Two programs, one promise

An API is any boundary where two separately running programs agree on the shape and meaning of messages. Most people think of HTTP endpoints, but the same rules apply to a worker message, a browser extension port, or a queue between services. The two sides are deployed, cached, retried and broken independently. Your design has to survive all of that.

Hoist has two APIs worth studying. The first is an ordinary HTTP API between the browser and the Next.js server. The second is a `postMessage` protocol between the host page and the sandbox that runs learner code. They look different, but the same questions apply to both: How is each message identified? What happens if it arrives twice, late, or not at all? What if it is malformed or hostile? What happens when one side is newer than the other?

## Part one: the HTTP API

Section 7 of `SPEC.md` sketches the API:

| Method and path | Purpose |
|---|---|
| `POST /api/auth/signup`, `login`, `logout`, `reset-request`, `reset-confirm` | Account actions |
| `DELETE /api/account` | Delete the account with all data |
| `GET /api/progress` | Full progress snapshot |
| `POST /api/progress/sync` | Accept a batch of events, return merged state |
| `PUT /api/code/[scope]/[id]` and `GET` | Save and load files for one scope |
| `GET /api/certificates/[id]` | Public certificate data |

### Resource naming

Name resources with nouns, and let the HTTP method be the verb. `PUT /api/code/project/constellation-map` reads naturally: put this code at this address. The `scope` segment is a closed set (`project`, `exercise`, `challenge`, `snippet`), so validate it as an enum and return 404 for anything else.

The auth routes are actions, not resources, and that is fine. Forcing "log in" into a resource such as `POST /api/sessions` is possible, but it buys little for a small app. Be consistent within a group and do not agonize over purity.

### Idempotency and PUT

`PUT` means "replace the resource at this address with this body". Because it replaces rather than appends, sending the same `PUT` twice leaves the server in the same state as sending it once. That is idempotency, and it is why `PUT` suits autosave: if the network drops after the server wrote the files but before the browser saw the response, the browser can simply send it again.

`POST /api/progress/sync` is not idempotent by HTTP's definition, so you have to make it idempotent by design. Two tools do this. The first is the unique constraint on `completions` described in [Data modelling and schema design](02-data-modelling-and-schema-design.md), which turns every completion event into an upsert. The second is an idempotency key: the client gives each batch a random id, and the server records ids it has already applied, returning the same result if it sees one again.

Returning the merged state from `sync` is a good choice. The client does not need a second request to find out what the server now believes, and it can replace its local copy with the authoritative one.

### Validate every body with Zod

The spec says every body is validated with Zod. Do this at the very top of each handler, before any other logic, and share the schemas between client and server so both sides agree on shapes.

*Illustrative sketch, not code from the repository.*

```ts
import { z } from "zod";

export const SaveCodeBody = z.object({
  files: z.record(z.string().max(200), z.string().max(200_000)),
  stepId: z.string().max(100).optional(),
  updatedAt: z.number().int().nonnegative(),
});
export type SaveCodeBody = z.infer<typeof SaveCodeBody>;

export async function PUT(req: Request): Promise<Response> {
  const parsed = SaveCodeBody.safeParse(await req.json().catch(() => null));
  if (!parsed.success) {
    return Response.json(
      { error: { code: "invalid_body", message: "The request body is not valid.",
                 issues: parsed.error.issues } },
      { status: 400 },
    );
  }
  // ...authenticate, check Origin, save parsed.data
  return new Response(null, { status: 204 });
}
```

Notice the size limits. Validation is not only about types; it is also about refusing a 50 MB "file" before it reaches the database.

### A typed error shape

Every error response should have the same shape, so the client can handle errors in one place. A good shape is an object with a machine-readable `code`, a human-readable `message`, and optional details. Make `code` a discriminated union in TypeScript, so the client must handle each case explicitly.

*Illustrative sketch, not code from the repository.*

```ts
type ApiError =
  | { code: "invalid_body"; message: string; issues: unknown[] }
  | { code: "unauthenticated"; message: string }
  | { code: "forbidden_origin"; message: string }
  | { code: "not_found"; message: string }
  | { code: "rate_limited"; message: string; retryAfterSeconds: number }
  | { code: "conflict"; message: string }
  | { code: "internal"; message: string };
```

Codes are for programs and never change meaning. Messages are for people and can be reworded freely. [Error handling as design](05-error-handling-as-design.md) goes deeper on what goes in each.

### Status codes

Pick a small, consistent set:

| Status | When |
|---|---|
| 200 / 204 | Success with or without a body |
| 400 | Body fails validation |
| 401 | Not logged in |
| 403 | Logged in but not allowed, or the Origin check failed on a mutation |
| 404 | Unknown scope, id or certificate |
| 409 | A conflict the client must resolve, if you add version checks to saves |
| 429 | Rate limit hit on auth routes; send `Retry-After` |
| 500 | A bug; log it with a request id, show a generic message |

Do not invent meanings. A client library, a proxy, or a teammate reading logs will all assume the standard meaning.

### Pagination, and when not to add it

None of these endpoints paginate, and that is correct for now. A progress snapshot is bounded by the size of the curriculum, which is a few hundred items. Adding cursors today would be the kind of speculative extension point that [Designing for change](01-designing-for-change.md) warns against. If saved snippets grow without limit, a list endpoint for them will need a cursor (an opaque token that marks where the next page starts). Add it then.

### The public endpoint

`GET /api/certificates/[id]` is the only route that needs no session. Return only what the printed certificate shows: display name, track, issue date and id. Never return the email or the internal user id. A public endpoint is a place where it is easy to leak one field too many, because the database row has more columns than the page needs. Map the row to an explicit response type rather than returning it whole.

## Part two: the host and sandbox protocol

The spec says the runner talks to the host only through `postMessage` with a typed, versioned message protocol, and that every message is validated. This protocol has stricter needs than the HTTP API, because the other side runs untrusted learner code.

### A discriminated union with a version

Each message carries a `v` (protocol version) and a `type`. A run id ties every message to the run that produced it.

*Illustrative sketch, not code from the repository.*

```ts
type Files = Record<string, string>;
type RunMode = "console" | "dom" | "canvas";
type ConsoleEntry = { level: "log" | "warn" | "error" | "table"; text: string };

type HostToSandbox =
  | { v: 1; type: "run"; runId: string; files: Files; mode: RunMode; seed?: number }
  | { v: 1; type: "stop"; runId: string };

type SandboxToHost =
  | { v: 1; type: "ready"; supported: number[] }
  | { v: 1; type: "console"; runId: string; entries: ConsoleEntry[]; dropped: number }
  | { v: 1; type: "error"; runId: string; name: string; message: string; line?: number }
  | { v: 1; type: "helperCalls"; runId: string; calls: { fn: string; args: unknown[] }[] }
  | { v: 1; type: "done"; runId: string; durationMs: number };
```

Define these as Zod schemas with `z.discriminatedUnion("type", [...])` and infer the types, exactly as the spec does for content.

### Run ids drop late messages

Live preview reruns 400 ms after the learner stops typing. A slow run might still be sending console lines when the next run starts. Without a run id, those late lines would appear in the new run's console, and worse, a late `helperCalls` message could feed the checker results from old code. The host keeps the current run id and drops any message whose `runId` does not match. This is a correlation id, and you will use the same idea for HTTP requests and logs (see [Observability for frontend engineers](../04-systems/06-observability.md)).

### Trust the window, not the origin string

The dom and canvas sandbox is an `<iframe sandbox="allow-scripts">` without `allow-same-origin`, so it has an opaque origin. Messages from it arrive with `event.origin` equal to the string `"null"`. Any other opaque-origin frame on the page would send the same string, so checking origin tells you nothing. Instead, check that `event.source` is the frame's `contentWindow`, then validate the payload.

*Illustrative sketch, not code from the repository.*

```ts
// SandboxMessage is the Zod schema for SandboxToHost; SandboxMsg = z.infer<typeof SandboxMessage>
function listen(frame: HTMLIFrameElement, getRunId: () => string, onMsg: (m: SandboxMsg) => void) {
  window.addEventListener("message", (event: MessageEvent) => {
    if (event.source !== frame.contentWindow) return;
    const parsed = SandboxMessage.safeParse(event.data);
    if (!parsed.success) {
      console.warn("sandbox message rejected", parsed.error.issues);
      return;
    }
    const msg = parsed.data;
    if (msg.type !== "ready" && msg.runId !== getRunId()) return; // stale run
    onMsg(msg);
  });
}
```

For the other direction, the host cannot name an opaque origin as a `targetOrigin`, so it posts to `frame.contentWindow` with `"*"`. That is acceptable because the host addresses one specific window and never puts secrets in the payload. The sandbox, posting up to the parent, can and should pass the host's real origin as `targetOrigin`, so its messages go nowhere else if the frame is ever embedded somewhere unexpected.

One more subtlety. The `event.source` check proves a message came from the frame, not that it came from Hoist's runtime code inside the frame. Learner code runs in the same window and can call `parent.postMessage` itself. So treat every sandbox message as untrusted data: validate it, cap it, and never render it as HTML. A stronger design hands the runtime a private `MessagePort` (from a `MessageChannel`) during the handshake, before learner code runs, and the host then listens only on that port. That is a decision worth an entry in `DECISIONS.md`, and it is the kind of question [Threat modelling the Hoist sandbox](../04-systems/03-threat-modelling-the-sandbox.md) explores.

### Size limits and console floods

The acceptance criteria say a huge console flood must end with a friendly message and a responsive page. If the sandbox posts one message per `console.log`, a tight loop can post hundreds of thousands of messages and freeze the host's main thread. Design the protocol to prevent this:

1. Batch console entries in the sandbox and send them at most every few tens of milliseconds.
2. Cap total entries per run. Past the cap, stop sending entries and count them in `dropped`.
3. Truncate each entry's text to a maximum length.
4. On the host, show a clear line such as "Output limited: 4,812 more lines were not shown."

Caps belong in the protocol, not just in the UI, because the expensive part is the message traffic itself.

### Handshake and version negotiation

When the frame loads, the sandbox runtime posts `{ v: 1, type: "ready", supported: [1] }`. The host picks the highest version both sides support and only then sends `run`. If there is no common version, the host shows an error and reloads the frame rather than guessing.

Why version at all, when host and sandbox ship in the same build? Because "same build" is not guaranteed at runtime. A service worker may serve a cached sandbox document after a deploy. An open tab may keep running last week's host code. Versioning costs one field and one check, and it turns a confusing failure into a clear one.

### Compatibility rules

Write these down and enforce them in review:

- **Add, do not change.** New fields are optional. New message types are new names.
- **Never change meaning.** If `durationMs` means wall-clock time, it means that forever. If you need CPU time, add `cpuMs`.
- **Unknown types are ignored and logged.** Zod's discriminated union will reject an unknown `type`; treat that as "log and skip", not "crash".
- **Breaking changes bump `v`.** Support the old and new versions side by side for a while.
- **Deprecate deliberately.** Log every use of the old version, wait until those logs go quiet, then remove it.

The same rules work for the HTTP API, for events in the sync queue, and for the guest data stored in IndexedDB.

## Key takeaways

- Design every API for retries: make writes idempotent with `PUT`, upserts on natural keys, or idempotency keys.
- Validate every incoming message at the boundary with a shared Zod schema, including sizes, and return one typed error shape with stable codes.
- Correlate messages with a run or request id so late responses from an old run are dropped, not mixed in.
- For an opaque-origin iframe, check `event.source` against the frame's `contentWindow` and treat every payload as untrusted, because learner code shares that window.
- Version protocols from the start, add fields rather than changing them, ignore and log unknown types, and remove old versions only after usage stops.

## Try it

Write the Zod schemas for `HostToSandbox` and `SandboxToHost` above, then write unit tests that feed the host listener: a valid message from the frame, a valid message from a different window, a message with a stale run id, a message with an unknown `type`, a `console` message with 10,000 entries, and a message with `v: 2`. Decide and test what happens in each case. [Exercise 3: A versioned message protocol](../07-practice/03-message-protocol-validator.md) extends this into a full handshake.

## Senior signals

- They ask "what if this arrives twice, late, or from an older client?" in API reviews, and the design answers each case explicitly.
- They put limits (body size, entry count, string length) into schemas and protocols, not only into the UI that displays the data.
- They write down compatibility rules for every protocol they own and reject changes that alter the meaning of an existing field.

---

Next: [State management and local-first sync](04-state-management-and-local-first-sync.md)
