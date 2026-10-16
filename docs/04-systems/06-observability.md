# Observability for frontend engineers

> **Reading time:** 13 minutes
> **Prerequisites:** [Performance engineering](01-performance.md), [Error handling as design](../02-design/05-error-handling-as-design.md)
> **Summary:** How to see what your product is doing in real browsers, with signals chosen to answer real questions, while respecting the privacy promises of a local-first app.

Your code runs in thousands of browsers you will never see. Each has a different device, network, extension set and history. When something goes wrong there, you find out from a vague complaint or not at all. **Observability** is the ability to answer questions about what your system is doing from the outside, using the signals it emits, without shipping new code to ask each new question.

This chapter covers what signals to collect in a frontend-heavy product, how to tie them together, and how to stay proportionate. Hoist is a single Next.js server with a SQLite file. It does not need the observability stack of a large company. It does need enough to know whether learners can write, run and check code, and to spot content that is broken.

## The three signal types

**Logs** are records of individual events: "sync batch rejected, reason: validation, 3 events". They are good for answering "what happened in this specific case?".

**Metrics** are numbers aggregated over time: request count, error rate, the 75th percentile of time to editor interactive. They are cheap to store and good for answering "is it getting better or worse?" and "how much?".

**Traces** follow one operation across components: a click, the request it caused, the database query that request ran. Each step is a **span** with a start, an end and a parent. Traces answer "where did the time go for this request?".

For Hoist, you can get most of the value of traces with **correlation ids** (covered below) and structured logs, without running a full tracing system. If the app ever grows into several services, adopting a standard such as OpenTelemetry becomes worth it.

## Structured logs

A log line like `Sync failed for user 42 after 3 tries` is easy to read and hard to query. A structured log is a record with named fields:

```json
{"ts":"2026-10-01T09:14:03.120Z","level":"warn","event":"sync.batch_rejected","requestId":"r_7f3a","reason":"validation","eventCount":3,"durationMs":41}
```

Three rules make structured logs useful:

1. **Name events, not sentences.** Use a stable `event` field such as `sync.batch_rejected` or `auth.login_failed`. You can count, filter and alert on a name. You cannot reliably do that with free text that someone rewords next month.
2. **Put variable data in fields.** Durations, counts, reasons and ids go in their own fields, never inside the message.
3. **Keep a small, documented vocabulary.** A short list of event names in one module is easier to keep consistent than names invented at each call site.

## What to instrument in the frontend

Instrumentation should answer questions you actually have. For each signal below, the question it answers matters more than the signal itself.

### Web vitals and the editor-interactive mark

Is the product fast for real users? Collect Core Web Vitals (LCP, INP, CLS) from real sessions. Next.js offers a `useReportWebVitals` hook, and the open-source `web-vitals` library computes the same metrics locally in the browser. Add the custom `hoist:time-to-editor` measure from the [performance chapter](01-performance.md). Report the 75th percentile, not the average; averages hide the slow tail where the complaints come from.

### Runner timings

Where does a run spend its time? Record three durations per run: **transform** (loop guard and any tracer instrumentation), **link** (rewriting imports to blob URLs) and **execute**. If runs feel slow, this tells you whether to optimize the AST work, the linker or nothing (the learner's own code is slow).

### Timeouts and loop-guard trips

How often do learners hit the safety limits? Count worker kills at 5 seconds and loop guard errors, tagged with the lesson or task. A task with a high rate of loop-guard trips is a task where learners commonly write infinite loops. That might be expected (a lesson about `while` loops), or it might mean the instructions are unclear.

### Error explanation coverage

Which plain-language explanation should you write next? The spec requires at least 25 explanations for common errors. When an error does not match any of them, the learner sees a generic fallback. Count how often that happens, grouped by error type and a normalized message pattern. The top of that list is your writing backlog. [Exercise 2](../07-practice/02-error-explanation-engine.md) builds the matching engine this metric measures.

Normalize carefully. `fooBar is not defined` contains an identifier the learner typed. Replace identifiers and literals with placeholders (`X is not defined`) on the device, before anything is sent.

### Check failure rates per task

Is the content working? For each task, track first-attempt pass rate, attempts until pass, how many learners reveal hints, and how many reveal the solution. This is a **content quality signal**. A task almost nobody passes on the first few tries is probably a content bug: an unclear instruction, an overly strict check, or a failure message that does not help. Treat it with the same urgency as a code bug. The content validator proves that the reference solution passes; only real usage tells you whether learners can get there.

### Sync health

Are learners' changes reaching the server? Track the offline queue's depth, the age of its oldest entry, replay failures by class (network, 4xx, 401) and the number of dead-lettered events. A growing count of old queued entries means sync is silently failing for someone. See [Offline and resilience](05-offline-and-resilience.md) for the queue design.

### Service worker version

Which version of the app are people actually running? Report the active service worker's version with every batch of telemetry. When a bug report comes in, this tells you whether the learner is on the release with the fix or still on a cached older one.

## Correlation ids

A **correlation id** is a value attached to every signal produced by one logical operation, so you can later find all of them together.

Hoist needs two:

- **Run id.** Generated by the host for each run and included in every message to and from the sandbox (the message protocol should require it). Runner timings, console batches, errors and check results all carry it. It also lets the host drop stale messages from a run that has been superseded by a newer preview.
- **Request id.** Generated by the server for each API request (or accepted from a client header, after validation) and returned in a response header and in typed JSON errors. Server logs carry it. When a learner reports "sync said there was a problem", the request id in the client log leads straight to the server's log entry.

*Illustrative sketch, not code from the repository.*

```ts
import { randomUUID } from "node:crypto";

type LogFields = Record<string, string | number | boolean>;

export function log(level: "info" | "warn" | "error", event: string, fields: LogFields): void {
  process.stdout.write(JSON.stringify({ ts: new Date().toISOString(), level, event, ...fields }) + "\n");
}

export async function withRequestLog(req: Request, handler: () => Promise<Response>): Promise<Response> {
  const requestId = randomUUID();
  const started = performance.now();
  const res = await handler();
  log("info", "http.request", {
    requestId,
    method: req.method,
    route: new URL(req.url).pathname,
    status: res.status,
    durationMs: Math.round(performance.now() - started),
  });
  res.headers.set("x-request-id", requestId);
  return res;
}
```

In real code, also log when the handler throws. And note that the logged route is the path pattern you care about; if paths contain ids, log the route template instead.

## Privacy is a design constraint

Hoist is local-first and makes no third-party calls at runtime. Fonts are self-hosted for exactly that reason. Observability must not quietly undo that promise. Concretely:

- **Never log learner code.** Not in errors, not in "helpful" debug payloads. Code can contain names, notes and anything else people type.
- **Never log emails, passwords, reset tokens or session ids.** Log a user id if you must link events, and consider whether you even need that.
- **Aggregate on the device where possible.** For check failure rates, send "task X: passed on attempt 3", not a record of every attempt.
- **Make product analytics opt-in.** Operational signals (request logs, error counts) are needed to run the service; behavioral analytics are not. Keep the line clear and let the settings page control the latter.
- **Keep data on your own server.** Send frontend telemetry to an endpoint in the same app, not to a third-party analytics service. If you add such an endpoint, it is new API surface: validate its body with Zod, rate-limit it, and record the decision in `DECISIONS.md`.
- **Match the privacy page.** The spec's privacy page must describe what the app actually stores. Any new signal is a change to that page. If the page and the code disagree, the code is wrong.

Send browser telemetry with `navigator.sendBeacon` when the page is being hidden (the `visibilitychange` event), so it survives tab closes without delaying navigation.

## Server-side signals

The server side of Hoist is small, so keep its observability small too:

- **Request logs** with request id, route, status and duration, as above.
- **Auth failure counts** per IP and per account. These feed the rate limiter and show credential-stuffing attempts. Log the fact of a failure, never the password tried.
- **Error tracking.** Uncaught exceptions with stack traces, grouped by type and location, with a count. You can store these in a separate SQLite file or a log file; you do not need a hosted service.
- **Resource checks.** Disk space (the SQLite file and its write-ahead log grow), backup success, and process restarts.

Writing telemetry into the same SQLite database as user data adds write contention to the hot path. A separate file, or plain log files aggregated daily, keeps them apart.

## SLOs in plain terms

A **service level indicator** (SLI) is a measurement of something users care about. A **service level objective** (SLO) is the target for it over a time window. For a small product, a handful is plenty. Examples of the kind of SLOs Hoist might choose (the numbers are illustrative choices, not recommendations):

| SLI | Example objective |
|---|---|
| Share of `POST /api/progress/sync` requests that succeed | 99.5% over 28 days |
| 75th percentile time to editor interactive, field data | Under 2 s over 28 days |
| Share of runs that complete or fail with a learner-facing message (not a host crash) | 99.9% over 28 days |

The point of an SLO is to decide in advance how much unreliability is acceptable, so you know when to stop shipping features and fix things, and when the system is fine and you should not be chasing noise.

## Dashboards versus alerts

A **dashboard** is for looking: during an investigation, in a weekly review, after a release. An **alert** interrupts a person. Alerts must be rare and actionable, or people learn to ignore them.

**Alert on symptoms, not causes.** "Sync success rate below objective for 30 minutes" is a symptom users feel. "CPU at 80%" is a cause that may or may not matter. Alert on the first; put the second on a dashboard to help diagnose it. A few cause-based alerts are justified when the consequence is severe and certain, such as disk nearly full on the machine holding the only database, or a failed backup.

For a single-server app, a sensible starting set is: sync and API error rate above objective, the site not responding to a health check, disk space low, and backups failing. [Incident response and postmortems](../05-delivery/05-incident-response-and-postmortems.md) covers what happens after an alert fires.

## Debugging production with source maps

Production JavaScript is minified. A stack trace pointing at `a.js:1:48213` tells you nothing. **Source maps** translate those positions back to your original files and lines.

You have a choice. Publishing source maps publicly (Next.js has an option for browser source maps in production) makes debugging in DevTools easy but exposes your source. Generating them at build time and keeping them private, then translating stack traces on the server when errors arrive, keeps the source private at the cost of a little tooling. For an open app the first is simple; for most products the second is the default.

Do not confuse this with the runner's own line mapping. Errors in learner code are mapped back to the learner's source by the runner, so the learner sees their own line number. Errors in Hoist's code use the build's source maps. Keep the two paths separate in your error reporting, and remember that learner errors are expected behavior, not product errors to alert on.

## Key takeaways

- Logs answer "what happened here", metrics answer "how much and which direction", traces answer "where did the time go"; for a small app, structured logs plus correlation ids cover most tracing needs.
- Instrument to answer questions: web vitals and editor-interactive for speed, runner timings, loop-guard trips, error explanation coverage, per-task check failure rates, sync health and service worker version.
- Content metrics are product health metrics: a task most learners fail is a bug, and the generic-fallback rate tells you which error explanation to write next.
- Privacy is a constraint, not an afterthought: no learner code, no emails, aggregate on the device, opt-in analytics, data on your own server, and keep the privacy page truthful.
- Set a few SLOs on what users feel, alert on symptoms rather than causes, and use dashboards for investigation.

## Try it

Pick one user-facing flow in an app you work on, such as saving a document or submitting a form. Write down three questions you would want answered if it started failing in production. For each, define one signal (a structured log event with named fields, or a metric) that answers it, and check that none of the fields contain personal data or user content. Then add a correlation id that links the client-side event to the server's request log, trigger a failure on purpose, and confirm you can follow it end to end. [Exercise 12](../07-practice/12-incident-drill-and-postmortem.md) uses signals like these during an incident drill.

## Senior signals

- When adding a feature, they write down the questions they will need to answer about it in production and add the matching signals in the same pull request.
- They review telemetry changes for privacy as carefully as for correctness, removing fields that contain user content and updating the privacy page when a new signal ships.
- They turn noisy or unactionable alerts into dashboard panels, and they can name, for each remaining alert, the user symptom it detects and the first action to take.

---

Next: [Databases for application engineers](07-databases-for-application-engineers.md)
