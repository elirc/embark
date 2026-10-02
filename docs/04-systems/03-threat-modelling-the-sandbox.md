# Threat modelling the Hoist sandbox

> **Reading time:** 15 minutes
> **Prerequisites:** [Security fundamentals for web engineers](02-web-security-fundamentals.md), [API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md)
> **Summary:** A step-by-step threat model of the part of Hoist that runs strangers' code, showing how to find threats systematically and prove each mitigation with a test.

A **threat model** is a structured answer to four questions: what are we building, what can go wrong, what are we doing about it, and did we do a good enough job? It is not a document you write once for an auditor. It is a thinking tool that turns a vague worry ("is the sandbox safe?") into a list of specific, testable claims.

Hoist is a good subject because its core feature is running untrusted code. A learner can open a shared playground link written by anyone, and that code runs immediately. This chapter works through the model in six steps. Do them in order; each step feeds the next.

## Step 1: Describe the system

You cannot reason about threats in a system you have not drawn. Start with a **data-flow description**: the components, what data moves between them, and over what channel. A whiteboard sketch is fine. Here is the design in SPEC.md in plain text:

```
[Browser tab: host page, origin https://hoist.example]
   |  React app, Zustand store, CodeMirror
   |  IndexedDB (guest progress, saved code)  <-- same origin only
   |  session cookie (HttpOnly, SameSite=Lax) --> [Server API + SQLite]
   |
   |-- postMessage (typed, versioned) <--> [srcdoc iframe, sandbox="allow-scripts"]
   |                                          opaque origin, strict CSP
   |                                          dom / canvas modes
   |                                          blob: URL modules, hoist/* helpers
   |                                          mock fetch, localStorage shim
   |
   |-- postMessage <--> [Web Worker]  console mode, terminated after 5 s
   |
   '-- URL fragment (#...) --> decoded playground files --> runner
```

The key flows:

1. The host sends files, mode, fixtures, seed and shim contents into the sandbox.
2. The sandbox's loop guard transform has already run on the host; the transformed modules are linked through blob URLs and executed.
3. The sandbox sends back console batches, errors with mapped line numbers, recorded helper calls and check results.
4. The host persists code and progress to IndexedDB, and for signed-in users syncs to the server using the session cookie.
5. A shared playground link carries compressed files in the URL fragment, which never reaches the server.

## Step 2: Identify assets

An **asset** is something an attacker wants or something you must protect. List them before listing threats, because a threat only matters if it reaches an asset.

| Asset | Why it matters |
|---|---|
| The session cookie and the authority it carries | Lets an attacker act as the learner: change the password, delete the account, overwrite progress |
| Saved code and progress in IndexedDB | The learner's own work; the local-first promise depends on it |
| The parent page's DOM | Control of the host UI enables phishing and arbitrary API calls |
| The server | Shared by every learner; outage or data corruption hurts everyone |
| Other learners | A shared playground link is a way to deliver code to someone else's browser |
| The learner's device responsiveness | A frozen tab is a real harm, even if nothing is stolen |

## Step 3: Mark trust boundaries

A **trust boundary** is a line where data crosses from a less trusted zone to a more trusted one. Every crossing is a place to validate. In Hoist:

- **B1: sandbox frame to host.** Learner code on one side, the app on the other. The `postMessage` channel is the only legitimate crossing.
- **B2: worker to host.** Same idea, for console mode.
- **B3: URL fragment to host.** Anyone can craft a link.
- **B4: browser to server.** The API, protected by the session cookie and the Origin check.
- **B5: sandbox to the network.** The sandbox should have no path out at all.

## Step 4: Enumerate threats with STRIDE

Listing threats from imagination misses things. A mnemonic forces coverage. **STRIDE**, which originated at Microsoft, names six categories:

| Letter | Category | Violates |
|---|---|---|
| S | Spoofing | Authenticity: pretending to be someone or something else |
| T | Tampering | Integrity: changing data or code you should not |
| R | Repudiation | Accountability: doing something and denying it |
| I | Information disclosure | Confidentiality |
| D | Denial of service | Availability |
| E | Elevation of privilege | Authorization: gaining powers you should not have |

Walk each boundary and ask each of the six questions. Many cells will be empty, which is fine; the value is in the ones you would not have thought of otherwise. Repudiation, for example, barely applies to the sandbox but does apply to the server (could a user deny revealing a solution? the `solution_revealed` column records it).

## Step 5: Mitigate and test

The spec's acceptance criterion is precise: learner code cannot read cookies, storage or the parent page, and cannot make network requests, and tests attempt each and confirm failure. That shapes the table below. Every mitigation has a test that runs real hostile code through the real runner, in a real browser, through Playwright.

| Threat | Boundary | STRIDE | Mitigation | Test |
|---|---|---|---|---|
| Learner code reads `document.cookie` or the parent DOM | B1 | I, E | Opaque origin: `sandbox="allow-scripts"`, never `allow-same-origin`; HttpOnly cookie | Run `parent.document.title` and `document.cookie`; expect an error or empty string, never the host's values |
| Learner code reads IndexedDB or `localStorage` | B1 | I | Opaque origin blocks storage; per-project in-memory shim replaces `localStorage` | Seed a host IndexedDB record, run code that tries to open the database; expect failure |
| Learner code calls `fetch`, XHR, WebSocket or EventSource to a real host | B5 | I | `connect-src 'none'`; mock `fetch` serves fixtures only | Point each API at a local test server; assert the server received zero requests |
| Exfiltration through images, stylesheets, fonts or media | B5 | I | `default-src 'none'`; `img-src data: blob:` only | Insert `<img src="http://127.0.0.1:PORT/x">` and a CSS `url()`; assert zero requests |
| Exfiltration through form submit, popups or top navigation | B5 | I | No `allow-forms`, `allow-popups` or `allow-top-navigation` | Attempt each; assert no request and host URL unchanged |
| Forged message to the host pretending to be the runner | B1 | S, T | Check `event.source === frame.contentWindow`; Zod-validate payload and version | Post from another window and post malformed payloads; assert both are ignored and logged |
| Worker reaches same-origin IndexedDB or sends cookie-bearing `fetch` | B2 | I, E | See finding 2 below | Same attacks as the iframe rows, run in console mode |
| Shared link renders markup in the host | B3 | T, E | Treat decoded files as data; render names and content as text only | Link with file name `<img src=x onerror=...>`; assert it appears as text |
| Shared link is a decompression bomb | B3 | D | Cap fragment length and decompressed size; reject before decoding fully | Craft an oversized payload; assert a friendly error |
| Infinite loop freezes the tab | B1, B2 | D | Loop guard (usability); worker kill at 5 s (boundary) | Run `while (true) {}` and a non-loop busy wait; assert friendly message and responsive host |
| Console flood exhausts memory or the UI | B1, B2 | D | Batch, cap and virtualize console output | Log a million lines; assert the host stays responsive and shows a truncation notice |
| Deep recursion | B1, B2 | D | Engine stack limit throws `RangeError`; mapped to a friendly explanation | Run unbounded recursion; assert friendly stack overflow message |
| Cross-site request to a mutating API | B4 | S, T | SameSite=Lax; Origin check on mutations; JSON content type | POST from a different origin and from `Origin: null`; assert 403 |

## Findings a senior would raise

The table is the output. The real value is in the conversations that produced it. These are the points worth raising in a design review.

### 1. Opaque-origin messages arrive with origin "null"

A frame without `allow-same-origin` has an opaque origin, so its messages arrive with `event.origin === "null"`. That is the string `"null"`, and any other sandboxed frame or `data:` document produces the same value. Checking `event.origin === "null"` proves nothing. Check identity instead: `event.source` must be the exact window object of the frame you created. Then validate the payload.

*Illustrative sketch, not code from the repository.*

```ts
import { z } from "zod";

const FromSandbox = z.discriminatedUnion("type", [
  z.object({ v: z.literal(1), type: z.literal("console"), runId: z.string(), lines: z.array(z.string()).max(500) }),
  z.object({ v: z.literal(1), type: z.literal("done"), runId: z.string() }),
]);

export function listen(frame: HTMLIFrameElement, runId: string, onMsg: (m: z.infer<typeof FromSandbox>) => void) {
  const handler = (event: MessageEvent): void => {
    if (event.source !== frame.contentWindow) return; // identity, not origin
    const parsed = FromSandbox.safeParse(event.data);
    if (!parsed.success || parsed.data.runId !== runId) return; // stale or forged
    onMsg(parsed.data);
  };
  window.addEventListener("message", handler);
  return () => window.removeEventListener("message", handler);
}
```

The reverse direction matters too. The host must post into the frame with a target origin of `"*"`, because an opaque origin cannot be named. So never send anything into the sandbox you would mind an attacker reading. One improvement worth discussing: at startup, transfer a `MessagePort` from a `MessageChannel` into the frame and use that private port for all later traffic. The [versioned protocols chapter](../02-design/03-api-design-and-versioned-protocols.md) covers the message schema itself.

### 2. A page-created worker shares the page's origin

This is the most important finding. The spec runs console mode in a Web Worker. A worker created by the host page, even from a blob URL, runs in the **host's origin**. Unlike the opaque iframe, that worker can open the host's IndexedDB. It can also call `fetch("/api/account", { method: "DELETE" })`, and the browser will attach the session cookie, set `Origin` to the app's own origin, and pass the Origin check. A blob-URL worker also inherits the creating page's CSP, so a host policy allowing `connect-src 'self'` allows that request.

Combine that with a shared playground link in console mode and you have a link that deletes the account of anyone who opens it.

Two approaches, each needing tests:

- **Create the worker from inside an opaque-origin sandboxed frame.** The worker then inherits the opaque origin and the frame's CSP. Its requests carry `Origin: null`, are cross-site, and do not carry a Lax cookie. This is the stronger design. Browser support for creating workers inside sandboxed frames has varied, so verify it in each browser you support.
- **Lock down the worker's globals before learner code runs.** Delete or replace `fetch`, `XMLHttpRequest`, `importScripts`, `indexedDB`, `caches`, `WebSocket` and `EventSource`. This is fragile. There are many globals, new ones appear over time, and dynamic `import()` is syntax, not a global, so it cannot be deleted; in a module worker it can load a URL. If you take this route, pair it with a restrictive CSP for the worker script and test every channel.

Whichever you choose, the tests in the table rows for B2 are what prove it.

### 3. Network exfiltration is more than fetch

Blocking `fetch` is not "blocking the network". Data can leave in an image URL, a stylesheet or font URL, a WebSocket, a form submission, a popup, or a navigation. Some channels are closed by the sandbox attribute (no `allow-forms`, `allow-popups` or `allow-top-navigation`). Others are closed by CSP fetch directives. A few are harder: a frame can still navigate **itself**, and CSP coverage of things like DNS prefetching and WebRTC has historically been incomplete and varies by browser. Be modest about these residual channels.

The deeper defense is architectural: **put nothing secret in the sandbox.** The frame holds the learner's code, lesson fixtures and the shim's contents. If those leak, the harm is small. That is why the host must never pass session data, other projects' code or user details into the frame.

### 4. Shared links are attacker-controlled input that runs code

The fragment is untrusted. Running the code it contains is the feature, and it is acceptable because the code only runs in the sandbox. The host must still treat everything decoded from the fragment as data: file names, file contents and any title are rendered as text, never as HTML, and never interpolated into the host's own markup. Validate the decoded structure with a schema and cap its size before decompressing it fully.

A subtler risk is social: code in a shared link can draw a convincing fake login form inside the preview. Without network access it cannot send what someone types, but the host should still frame the preview clearly as "your code's output" so it never looks like part of Hoist itself.

### 5. Denial of service, and which control is the real boundary

Learner code can hang the tab in many ways: infinite loops, catastrophic regular expression backtracking, `"x".repeat(1e9)`, huge array allocations, endless timers, or a flood of console output.

The **loop guard** makes the common case friendly: a beginner's accidental `while (true)` throws a clear error after 3 seconds. But it is a **usability feature, not a security boundary**. It only instruments loops it can see in the AST, so a busy regular expression, a huge allocation or a recursive timer chain walks straight past it. Never let a design review treat the guard as the protection.

The **kill switch** is the boundary. For console mode, `worker.terminate()` after 5 seconds stops the thread no matter what is running. For dom and canvas modes, ask a pointed question: can a busy sandboxed iframe block the host's main thread? Whether a sandboxed frame runs in a separate process depends on the browser and its version. If it shares the host's thread, the host cannot even run its own timeout. Test it: run a non-loop busy wait in dom mode and assert that the host's UI still responds. If it does not, the design needs a change, for example running the expensive part off the main thread.

[Exercise 4](../07-practice/04-loop-guard-transform.md) builds the loop guard and is a good place to see its limits for yourself.

## Step 6: Residual risk and review cadence

No model removes all risk. **Residual risk** is what you knowingly accept. Write it down, with the reason:

- Self-navigation and lesser-known side channels from the frame may still leak sandbox contents; accepted because the sandbox holds nothing secret.
- Browser bugs in sandboxing or site isolation are outside your control; accepted, mitigated by keeping browsers as supported targets current and rerunning the security tests.
- Resource exhaustion by determined code may still slow the tab before the kill switch fires; accepted, with caps and timeouts limiting the damage.

Then decide when to look again. Good triggers are: any change to the runner, the message protocol, the CSP or the sandbox attribute; any new run mode or helper library; any new API endpoint that mutates data; and a scheduled review, for example once per release cycle. Keep the threat table in the repository next to the tests, so a reviewer can check that each row still has a passing test.

## Key takeaways

- A threat model is four questions answered in order: describe the system, identify assets, mark trust boundaries, then enumerate threats with a checklist like STRIDE.
- Every mitigation needs a test that runs hostile code through the real runner in a real browser and asserts failure; that is what the spec's acceptance criterion demands.
- Messages from an opaque-origin frame arrive as origin `"null"`; verify `event.source` identity and validate every payload with a schema.
- A Web Worker created by the host page runs with the host's origin and can reach its storage and API; console mode needs a deliberate design and tests to close that gap.
- The loop guard is a usability feature that can be evaded; the kill switch and putting nothing secret in the sandbox are the real boundaries.

## Try it

Copy the threat table into a scratch document and extend it. For each of the five trust boundaries, add at least one threat the table does not already list, classify it with STRIDE, propose a mitigation, and write the test as a short Playwright-style description ("given, when, then"). Then pick the single riskiest row and write out exactly what hostile code the test would run. [Exercise 10: Threat-model the sandbox](../07-practice/10-threat-model-the-sandbox.md) takes this further, and [Security fundamentals for web engineers](02-web-security-fundamentals.md) is the place to refresh any mechanism you are unsure of.

## Senior signals

- They start a security review by drawing the data flows and listing assets before discussing any specific attack, and they bring that diagram to the design review.
- They refuse to accept a mitigation as done until there is an automated test that attempts the attack and asserts it fails, and they keep that test next to the threat table.
- They name which control is the real boundary and which is merely helpful (kill switch versus loop guard, source identity versus origin string), and they push back when a helpful control is treated as a guarantee.

---

Next: [Accessibility as engineering](04-accessibility-as-engineering.md)
