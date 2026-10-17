# Time, dates and time zones

> **Reading time:** 21 minutes
> **Prerequisites:** [Mental models of the JavaScript runtime](04-the-javascript-runtime.md), [Data modelling and schema design](../02-design/02-data-modelling-and-schema-design.md), [Text, Unicode and encodings](08-text-unicode-and-encodings.md)
> **Summary:** Instants, local dates, durations and clocks are different things, and keeping them apart keeps streaks, schedules and timeouts correct across time zones, daylight saving and wrong device clocks.

A learner in New York finishes an exercise at 11:30 pm on a Friday. The dashboard says they have not practised today, and their seven-day streak is gone. Nothing crashed. A function took the moment they finished, looked at the date in UTC, saw Saturday, and filed the work there.

Most time bugs look like this. The arithmetic is right; the code is wrong about what kind of value it holds. JavaScript's `Date` wraps one number of milliseconds, and that number cannot stand for every idea of time. This chapter separates four kinds of time value, shows the two clocks a machine has, and walks through how Hoist keeps a learner's day, streak and review schedule correct across zones, daylight saving and wrong device clocks.

The short storage rule is in [Timestamps and time zones: store what you mean](../02-design/02-data-modelling-and-schema-design.md#timestamps-and-time-zones-store-what-you-mean); this chapter goes underneath it. Clocks on different machines and ordering events across them belong to [Consistency and coordination](../08-system-design/06-consistency-and-coordination.md#clocks). Here we stay on one machine and on calendar time.

## Four kinds of time value

Here are the four ideas, with a definition for each.

- An **instant** is one point on the global timeline. It is the same moment for everyone on Earth, whatever their clocks show. "The learner pressed Submit" is an instant.
- A **civil date** is a day on a calendar, with no time of day and no zone. "16 October 2026" is a civil date. It names a different 24-hour stretch in Tokyo than in Lisbon, and the date itself does not say which.
- A **local date-time in a named zone** is a calendar date and a clock time, read in a specific place: "9:00 am on 2 November 2026 in New York". You need all three parts to find the instant it refers to.
- A **duration** is an amount of time. There are two sorts. An exact duration is a fixed number of milliseconds, like "the run took 340 ms". A calendar duration is counted in calendar units, like "3 days" or "1 month", and its length in milliseconds depends on where you start.

| Kind | What it means | How to hold it in JavaScript | Hoist example | Bug when you confuse it |
|---|---|---|---|---|
| Instant | A point on the global timeline | A number of milliseconds since 1 January 1970 UTC (`Date.now()`), a `Date`, or an ISO 8601 string ending in `Z` | `lastReviewedAt` on a review card, a certificate's `issuedAt` | Treated as a civil date: taking the UTC day of 23:30 in New York puts the work on tomorrow |
| Civil date | A calendar day, no zone | A `YYYY-MM-DD` string | An activity day, a review card's `dueOn` | Treated as an instant: `new Date("2026-10-16")` is midnight UTC, which a New York browser prints as 15 October |
| Local date-time in a zone | A date and time as read in a named place | No built-in type before Temporal; keep the fields plus a zone name such as `"Europe/London"`, and use `Intl` to convert | Not stored by Hoist today; a "remind me at 9 am" setting would be one | Treated as an instant computed once: after a daylight-saving change the reminder fires at 8 or 10 |
| Duration | An amount of time | Exact: a number of milliseconds. Calendar: a count of days or months | `durationMs` of a sandbox run (exact); `BOX_INTERVALS` of 1, 3, 7, 14 and 30 days (calendar) | Treating "1 day" as 86,400,000 ms: on a 25-hour day, "tomorrow" lands on the same date |

The fix for every row is the same: decide which kind a value is when you create it, and give it a representation that cannot be mistaken for another kind. Hoist's database schema does this in its header comment in `lib/db/schema.ts`. Timestamps are integers in milliseconds since the epoch. Calendar days (`due_on`, `day`) are `YYYY-MM-DD` strings in the learner's local time zone. Two kinds, two shapes, and the column type tells you which one you are reading.

A string for a civil date can feel crude, but a `YYYY-MM-DD` string has no zone to drift, compares correctly with `<` because every part is fixed width, and means the same thing on the client, the server and in a SQL index.

## Wall clock and monotonic clock

A computer has two clocks, and each answers a different question.

The **wall clock** answers "what time is it now?" In JavaScript you read it with `Date.now()` or `new Date()`. Its value is an instant you can store and compare with other machines. But it can jump, forwards or backwards in one step, when the operating system corrects it from a time server or the user changes it by hand.

The **monotonic clock** answers "how much time has passed since some earlier point?" In browsers and Node you read it with `performance.now()`, which counts milliseconds from when the page or process started. It never goes backwards. Its value means nothing outside the current page or process, so you cannot store it or send it anywhere.

| Question | Use | Why not the other one |
|---|---|---|
| When did the learner finish this lesson? | Wall clock (`Date.now()`) | A monotonic reading means nothing once the page closes |
| How long did this run take? | Monotonic (`performance.now()`) | A wall-clock correction during the run can make the answer wrong, even negative |
| Has my 3-second limit passed? | Monotonic | A wall-clock jump forward ends the wait at once; a jump back stretches it |
| Which calendar day is it for the learner? | Wall clock, read in the local zone | The monotonic clock has no idea what day it is |

Here is the bug the third row prevents. *Illustrative sketch, not code from the repository.*

```ts
const deadline = Date.now() + 3_000;
while (Date.now() < deadline) {
  await waitABit();
}
```

If the operating system moves the clock back one hour during the loop, the loop runs for an hour and three seconds. If it moves the clock forward, the loop stops early. Neither happens with `performance.now()`.

Hoist uses the monotonic clock wherever it measures. In `lib/runner/host.ts`, `createHostSandbox` picks its clock like this:

```ts
const now =
  deps.now ?? (() => (typeof performance !== "undefined" ? performance.now() : Date.now()));
```

A run's `durationMs` is then `Math.max(0, now() - state.started)`. The floor of zero means even the `Date.now()` fallback cannot report a negative duration. The sandbox does the same: `captureRealTimers` in `lib/runner/sandbox/clock.ts` binds `now` to `performance.now` when it exists, and the real clock's settle loop measures its 3-second cap (`SETTLE_CAP_MS` in `lib/runner/constants.ts`) against that.

Two details are worth knowing. Browsers make `performance.now()` slightly coarse on purpose, to blunt timing attacks, so its resolution varies. And `setTimeout` means "at least this long": background tabs throttle timers and a sleeping device runs none, as [Mental models of the JavaScript runtime](04-the-javascript-runtime.md) explains.

## Time zones and daylight saving

An **offset** is a fixed difference from UTC, such as `-04:00` or `+05:30`. A **time zone** is something else: a named set of rules that says which offset applies at each instant, and how that has changed over the years. `America/New_York` is a zone. On 16 October 2026 its offset is `-04:00`; on 16 December 2026 it is `-05:00`. An offset is a fact about one instant. A zone is a rulebook.

The rulebooks live in the **IANA time zone database** ("tzdata"), a public record of every zone's history. Governments change their rules, sometimes at short notice, so it is updated several times a year, and your browser, operating system and Node build each carry a copy. Zone names look like `Europe/London`. Abbreviations such as "IST" are not zone names: several countries share some of them, and they carry no daylight-saving rules.

**Daylight saving time** (DST) is the practice of moving clocks forward in spring and back in autumn. It creates days that are not 24 hours long. In New York in 2026:

- On 8 March, clocks jump from 2:00 am to 3:00 am. That day has 23 hours, and local times from 2:00 to 2:59 never happen.
- On 1 November, clocks fall back from 2:00 am to 1:00 am. That day has 25 hours, and local times from 1:00 to 1:59 happen twice.

Now look at what "add a day" does when you think of it as 86,400,000 milliseconds. I ran this in Node 24 with the process zone set to `America/New_York`:

```ts
const start = new Date(2026, 10, 1);              // midnight, 1 November, local time
new Date(start.getTime() + 86_400_000).toString();
// "Sun Nov 01 2026 23:00:00 GMT-0500 (Eastern Standard Time)"
```

"Tomorrow" is still 1 November, because that day is 25 hours long. In March the same code skips to 1:00 am on 9 March. Code that loops over days by adding 86,400,000 ms will repeat one date in autumn, or land an hour off in spring and stay there, which breaks any code that expects each value to be midnight.

JavaScript must also decide what to do with local times that do not exist or happen twice. `new Date(2026, 2, 8, 2, 30)` in New York gives 3:30 am daylight time: the missing time is pushed forward. `new Date(2026, 10, 1, 1, 30)` gives 1:30 am daylight time, the first of the two. The language chose that default; a scheduler may need another.

Not every zone moves in whole hours, and not every shift is one hour:

| Zone | Offset | What is unusual |
|---|---|---|
| `Asia/Kolkata` | `+05:30` all year | A half-hour offset for a whole country |
| `Asia/Kathmandu` | `+05:45` all year | A 45-minute offset |
| `Australia/Lord_Howe` | `+10:30` in winter, `+11:00` in summer | DST moves the clock by 30 minutes, not 60 |
| `Pacific/Kiritimati` | `+14:00` all year | The furthest ahead of UTC; it shows the same clock time as Hawaii (`-10:00`) but on the next date |
| `Pacific/Apia` | Moved from `-10:00` to `+14:00` in December 2011 | Samoa moved across the date line in December 2011; 30 December 2011 never happened there |

Any code that assumes offsets are whole hours, that DST is always one hour, or that every date occurs everywhere, will break somewhere on this list. "Falsehoods programmers believe about time" by Noah Sussman collects many more such assumptions.

## The learner's day in Hoist

The spec says a day counts toward the streak when the learner completes something "in their local time zone" (SPEC 5.15). So the activity day is a civil date, and the question is where to turn an instant into that civil date.

Hoist does it on the learner's device, at the moment the activity happens. `localDay` in `lib/progress/local.ts` builds the string from the date's local fields:

```ts
export function localDay(date: Date = new Date()): string {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, "0");
  const d = String(date.getDate()).padStart(2, "0");
  return `${y}-${m}-${d}`;
}
```

`getFullYear`, `getMonth` and `getDate` read the date in the device's zone. Their UTC cousins (`getUTCDate` and friends) would give the bug at the top of this chapter. And `toISOString().slice(0, 10)`, a common shortcut, is the UTC version too, so it is also wrong here. `recordActivity` in the same file calls `localDay()` when no day is passed, so the day is fixed once, on the device, and never recomputed.

The server cannot do this. It does not know the learner's zone, and a zone guessed from an IP address is wrong for anyone on a VPN or a train. That is also why `useLocalToday` in `lib/challenges/today.ts` returns `null` during server rendering: its comment says the server cannot know the learner's time zone, so the page shows the real local date only after it reaches the browser.

### Arithmetic on civil dates

Once the day is a string, Hoist needs to add days, count gaps and list ranges. `lib/progress/days.ts` does that, and its header comment states the whole design:

> A day string is already local, so the arithmetic itself runs in UTC, where every day has 24 hours and daylight-saving changes cannot shift a date.

The trick is that UTC has no daylight saving. If you treat `2026-11-01` as midnight UTC, add 86,400,000 ms and read the UTC date back, you always get `2026-11-02`. The arithmetic borrows UTC as a neutral calendar, not as a place:

```ts
export function addDays(day: string, n: number): string {
  return utcDay(toUtcMs(day) + n * DAY_MS);
}

export function daysBetween(a: string, b: string): number {
  return Math.round((toUtcMs(b) - toUtcMs(a)) / DAY_MS);
}
```

`toUtcMs` parses the three parts and calls `Date.UTC`; `utcDay` takes `toISOString().slice(0, 10)`. Here the UTC shortcut is correct, because the instant was built in UTC from a civil date. In `localDay` it would be wrong. The difference is not the code; it is which kind of value goes in.

The tests in `tests/unit/streaks-freezes.test.ts` pin this down with dates around the 2026 European and US clock changes, month ends and a leap day.

### Streaks need no state of their own

`lib/progress/streaks.ts` computes the streak from the set of counted days and today's date, and nothing else. Its header comment puts it this way: "The streak is derived from the activity days alone, so there is no streak state to sync: every device and the server compute the same answer from the same days."

That choice matters for time. A stored counter such as `currentStreak: 12` must be updated at some moment, by some clock, in some zone, and two devices in two zones would disagree. A derived value has no moment of update. `computeStreak(countedDays, today)` walks the days before `today` with `addDays`, counts each active day, spends a freeze on a gap when it can, and resets otherwise. Today never breaks the streak, and days after `today` are ignored, which also protects against a device whose clock runs ahead.

### A learner who travels

Take a learner with a five-day streak and no freezes (a freeze is earned every 7 counted days, so they have not reached one yet).

**Flying west, Tokyo to San Francisco.** They practise in Tokyo just after midnight on 11 October, waiting for a late-night flight, so that row's day is `2026-10-11`. Tokyo is 16 hours ahead of San Francisco in October, so after a nine-hour flight they land on the evening of 10 October, local time. They practise again, and the device adds to the `2026-10-10` row, a day that already counted. With today as `2026-10-10`, the `2026-10-11` row is ignored for now as a future day. Next morning it starts to count, and the streak is intact, with no special code.

**Flying east, Los Angeles to Sydney.** They practise in Los Angeles on the evening of 10 October and land in Sydney on the morning of 12 October. For this learner, 11 October never happened on any clock they looked at. `computeStreak` sees a gap at `2026-10-11`, has no freeze to spend, and resets. When they practise in Sydney, the streak is 1.

Is that a bug? It is the honest result of counting days in the learner's local time zone: they had no local 11 October. Freezes soften it for anyone with a week of practice behind them. If a product team wants a grace rule for travel, write it as an explicit rule in `streaks.ts` with its own test, not by bending the day calculation.

## Device clocks lie

The client decides the learner's day, so the client's clock matters, and device clocks are often wrong: set by hand, or reset by a flat battery. The server must decide how far to believe what it receives. [Hoist's clock rules](../08-system-design/06-consistency-and-coordination.md#hoists-clock-rules) states the rules; this section traces two cases through the code.

Two checks run on every activity event in `eventsToProgress` in `lib/progress/server.ts`.

1. **Clamp a time that is too far ahead.** `FUTURE_SLACK_MS` is `10 * 60_000`, ten minutes. For the check that follows, an event time later than the server's time plus ten minutes is replaced by the server's time plus ten minutes: `Math.min(event.at, now + FUTURE_SLACK_MS)`.
2. **Check the day against that clamped instant.** `isPlausibleLocalDay(day, at)` in `lib/progress/days.ts` accepts the day only if it is within one day of the UTC day of `at`. Its comment gives the reason: every zone lies between UTC-12 and UTC+14, so the local day of any instant is the UTC day before it, the same day, or the day after.

**Case 1: a clock one hour fast.** A learner in New York practises at 11:30 pm on 16 October 2026. That instant is 03:30 UTC on 17 October. Their device clock is an hour fast, so it believes it is 12:30 am on the 17th, and records the day `2026-10-17` with an `at` of 04:30 UTC. The server's clock says 03:30 UTC. The clamp moves `at` to 03:40 UTC on the 17th, whose UTC day is `2026-10-17`, and the day passes the plausibility check. The activity lands on the 17th instead of the 16th. That is wrong by one day in the learner's favour, and it affects only their own streak.

**Case 2: a clock three days fast.** The same learner's device thinks it is 19 October. The event arrives with day `2026-10-19`. The clamp brings `at` back to ten minutes after the server's time, on 17 October UTC. The plausible days are now the 16th, 17th and 18th, so the server does not add the 19th to the account. The device still has its own row, but the account never shows a day that cannot have happened yet. For snapshots, `trustedSnapshot` applies the same idea: it drops activity days later than tomorrow in UTC.

Why clamp, and not drop the event outright when its time is in the future? The comment above the check answers it:

> A device clock running fast is clamped to the server's, not ignored: the event is acknowledged either way, so dropping it would lose the learner's minutes and streak day for good.

The device deletes events from its queue once the server acknowledges the batch. If the server silently threw away a future-dated event, the work would vanish from both places. Clamping keeps the event and bounds the damage. The same clamp guards saved-code times sent to `PUT /api/code` (`putCode`) and deletion times in `applySync`, so a fast clock cannot make those look newest for days. Code inside a sync batch keeps the device's times. Ten minutes covers ordinary drift and gives a lying clock no real advantage.

Hoist trusts the client's day within physical limits because only the client knows the learner's zone, and a lie can only flatter the liar's own streak. If the day decided a payment or a shared prize, the server would need to own it.

## Formatting and parsing

### Formatting with Intl

`Intl.DateTimeFormat` turns an instant into text for a given language and zone. The zone is an option, and leaving it out means "the zone of whatever machine runs this code". On a server, that is the server's zone, which has nothing to do with the reader.

Hoist prints certificate dates with `formatIssueDate` in `components/certificates/format.ts`:

```ts
export function formatIssueDate(issuedAt: number): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "UTC",
  }).format(new Date(issuedAt));
}
```

Its comment says "UTC, so it never shifts". A certificate is a shared document: the page text, its social preview description in `app/certificates/[id]/page.tsx`, and a printout should all say the same date to every viewer, on the server and in any browser. Pinning the zone does that, at a small cost: a certificate issued at 23:30 UTC on 2 October reads "2 October 2026" everywhere, though in Auckland it was already 3 October. For a learner's own dashboard you would format in their zone instead. Choose the zone on purpose, and write the reason next to the code.

### ISO 8601 and the parsing trap

**ISO 8601** is the international standard for writing dates and times as text, such as `2026-10-16`, `2026-10-16T09:00:00Z` or `2026-10-16T09:00:00+05:30`. Its forms sort correctly as strings when they share a format and offset, and every major language can read them. Use them in APIs, logs and files.

JavaScript's `Date` parser has one trap with these strings. A date-only form is read as UTC. A date-time form with no offset is read as local time. In Node with the zone set to `America/New_York`:

```ts
new Date("2026-10-16").toString();
// "Thu Oct 15 2026 20:00:00 GMT-0400 (Eastern Daylight Time)"

new Date("2026-10-16T00:00").toString();
// "Fri Oct 16 2026 00:00:00 GMT-0400 (Eastern Daylight Time)"
```

Six more characters moved the result by four hours and changed the date. The rule comes from the ECMAScript specification. Two habits avoid it. Never parse a civil date with `new Date(string)` and then read local fields; split the string and use the numbers, as `toUtcMs` does. And always include `Z` or an explicit offset when you parse a date-time. Other formats, such as `"10/16/2026"`, are parsed however each engine chooses, so avoid them.

### Checking that a date is real

`Date` is also lenient about out-of-range parts. In Node, `new Date("2026-02-30T00:00:00Z")` does not fail; it gives 2 March. So "it parsed" does not mean "it was a real date". `dailyPracticeId` in `lib/practice/selection.ts` checks by round trip:

```ts
const parsed = new Date(`${day}T00:00:00Z`);
if (
  !/^\d{4}-\d{2}-\d{2}$/.test(day) ||
  !Number.isFinite(parsed.getTime()) ||
  parsed.toISOString().slice(0, 10) !== day
) {
  throw new RangeError("day must be a valid YYYY-MM-DD calendar date");
}
```

It checks the shape, checks that the result is a number at all, then turns the date back into text and demands the same string. `2026-02-30` comes back as `2026-03-02` and fails. Note the explicit `Z`: it makes the parse UTC on every machine, which is what the round trip needs. `isDay` in `lib/progress/days.ts` uses the same idea with `Date.UTC` and a comparison of year, month and day. The pattern applies to any lenient parser: parse, format, compare.

## Time in tests and in the sandbox

### Inject the clock

Code that calls `Date.now()` deep inside is hard to test, because the answer depends on when the test runs. Code that takes the time as a parameter is easy. [Writing testable code](../03-quality/03-writing-testable-code.md#inject-what-is-nondeterministic-slow-or-external) covers the general pattern; Hoist's time code follows it closely:

| Function | File | How time enters |
|---|---|---|
| `computeStreak(countedDays, today)` | `lib/progress/streaks.ts` | `today` is a parameter |
| `scheduleAnswer(card, correct, today, at = Date.now())` | `lib/progress/review.ts` | Day and instant are parameters, with a default |
| `isPlausibleLocalDay(day, at)` | `lib/progress/days.ts` | The instant is a parameter |
| `applySync(db, userId, request, ctx)` | `lib/progress/server.ts` | `ctx.now`, falling back to `Date.now()` |
| `createHostSandbox(mode, deps)` | `lib/runner/host.ts` | `deps.now`, falling back to `performance.now()` |

Because the streak code takes `today` as a string, almost every streak test simply passes `"2026-03-10"` and checks the result. The one test in `tests/unit/streaks-freezes.test.ts` that sets a fake system time with `vi.setSystemTime` does so to show that the wall clock does not matter: the same local days give the same streak.

The zone is a hidden input too. Node reads the `TZ` environment variable, so run each date-heavy test file in at least one zone west of UTC and one far east of it; a suite run only in the developer's zone misses most of the bugs in this chapter. On Windows, set it in PowerShell (`$env:TZ = "America/New_York"`) and check it took effect with `node -e "console.log(Intl.DateTimeFormat().resolvedOptions().timeZone)"`, since some shells do not pass `TZ` through to Node.

### The sandbox's fake clock

Checks on learner code must give the same answer every time, and a learner's `setTimeout(showResult, 5000)` cannot make every check wait five seconds. So `lib/runner/sandbox/clock.ts` has two clocks behind one `Clock` interface.

The **fake clock** replaces `setTimeout`, `setInterval`, `requestAnimationFrame`, `Date` (both `Date.now()` and `new Date()` with no arguments) and `performance.now`. Time starts at `FAKE_CLOCK_EPOCH`, defined in `lib/runner/constants.ts` as `Date.UTC(2025, 0, 6, 9, 0, 0)`: 09:00 UTC on Monday 6 January 2025. Time does not flow; it jumps. While one-shot timers are pending, the clock fires the earliest, moves to its due time, and lets promise chains run between firings. A five-second timeout completes at once, at a fake time five seconds later. `FAKE_CLOCK_MAX_FIRINGS` (10,000) stops a runaway chain.

The fake `performance.now` returns fake milliseconds elapsed from zero, so durations are repeatable. The fake `Date` is the real one with only "now" replaced, so every other method behaves normally. Note what it fixes: the instant, not the zone. Nothing I found in `lib/runner` pins the sandbox's zone, so learner code that prints `new Date().toString()` would still differ between learners in different zones. Content that needs repeatable output should format in UTC, as the certificate does.

The **real clock** wraps the real timers only to report errors and to tell when a run has settled, measured on the monotonic clock.

### Why visible previews run on the real clock

`DECISIONS.md` has an entry titled "Visible previews run on the real clock". Its rule lives in `forPreview` in `lib/checker/request.ts`: a dom or canvas request with `fakeClock: true` is turned into `fakeClock: false` for anything the learner watches, while checks and the validator keep the fake clock.

The reason is in the fake clock's own design. Its module comment says intervals and animation frames alone do not advance the clock. That is right for a check, which wants to finish. It is wrong for a live preview: a quiz timer built on `setInterval` would sit frozen on its first value. The entry records the proof, an end-to-end test (`tests/e2e/preview-clock.spec.ts`) that watches the flashcard quiz's `#timer` count down by itself.

Console runs are the deliberate exception and keep the fake clock. Console output appears only after the run ends and must equal what the checks saw. A predict-the-output exercise's answer is the fake-clock output, and a 5-second `setTimeout` on the real clock would be cut off by the 3-second settle cap. Nothing in a console run is live, so nothing can freeze. The choice is made per kind of run by asking "is someone watching this happen?"

## Scheduling

Review cards in `lib/progress/review.ts` are scheduled in civil dates. `BOX_INTERVALS` is `[1, 3, 7, 14, 30]`, counted in days. A correct answer moves a card up one box and sets `dueOn` to `addDays(today, intervalForBox(box))`. `selectDue` picks cards whose `dueOn <= today`, comparing the strings directly, which works because the format is fixed width.

A learner reviews on 16 October in London, then flies to New York. A card due in three days is due on `2026-10-19`, and becomes due when *their* local day reaches the 19th, wherever they are. Had Hoist stored the instant "2026-10-19T00:00:00+01:00", the card would come due at 7 pm on 18 October in New York. The learner asked for "in three days", and a civil date stores exactly that.

That is the general rule for scheduling: **store the intent, and compute instants from it when you need them.** Hoist sends no reminders today (`components/studio/StudyWorkshop.tsx` says it creates none). Suppose it added "remind me daily at 9 am", stored the next fire time as an instant, and added 24 hours after each reminder. For a learner in London:

| Reminder for | Stored instant | Local time it fires |
|---|---|---|
| Saturday 24 October 2026 | 08:00 UTC | 9:00 am, British Summer Time (`+01:00`) |
| Sunday 25 October, after clocks go back at 2 am | 08:00 UTC (previous + 24 h) | 8:00 am, Greenwich Mean Time (`+00:00`) |
| Every day after that | 08:00 UTC | 8:00 am, until the spring change |

Store `{ time: "09:00", zone: "Europe/London" }` instead and compute each next instant from the rule. The intent survives every clock change, and new IANA rules take effect without rewriting stored rows. For larger systems that fire many such jobs, [Workflow and job orchestration](../08-system-design/19-workflow-and-job-orchestration.md) covers the scheduler side.

## A note on Temporal

TC39, the committee that maintains JavaScript, has worked for years on a replacement for `Date` called **Temporal**. Its main idea is this chapter's: one type for each kind of time value. `Temporal.Instant` is an instant, `Temporal.PlainDate` a civil date, `Temporal.ZonedDateTime` a date-time in a named zone, and `Temporal.Duration` a duration with both exact and calendar parts.

What I could verify in October 2026, from the proposal's own repository and TC39's list of finished proposals: Temporal has reached Stage 4, the final stage, with an expected publication year of 2027 in the language standard. The proposal's README lists it as shipped in Firefox 139, Chrome 144 and Node 26; it lists no shipping release for Safari. Hoist requires Node 24 (`.nvmrc` and `engines` in `package.json`), and in Node 24 `typeof Temporal` is `"undefined"`. So Hoist cannot rely on it without a polyfill. Code written with the four-kinds habits will move to it easily. Check the status yourself before you depend on it, because it changes from release to release.

## Key takeaways

- An instant, a civil date, a local date-time in a named zone and a duration are four different things; decide which one a value is when you create it, and give each a shape that cannot be mistaken for another.
- Measure elapsed time and enforce timeouts with the monotonic clock (`performance.now()`); use the wall clock only to say when something happened.
- A zone is a set of rules, not an offset; days can have 23 or 25 hours, offsets can be half or quarter hours, and adding 86,400,000 ms is not "tomorrow".
- Hoist computes the learner's day once, on the device, does calendar arithmetic in UTC on `YYYY-MM-DD` strings, and derives streaks from days alone so there is no streak state to drift.
- Distrust device clocks within physical limits: clamp future times instead of dropping events, check a local day against the instant, and pin the zone when formatting anything that many people share.

## Try it

Pick one of these and finish it in under an hour.

1. **Run the day tests in other zones.** In PowerShell, run `$env:TZ = "America/New_York"; npx vitest run tests/unit/streaks-freezes.test.ts`, then repeat with `Australia/Lord_Howe` and `Pacific/Kiritimati`. Confirm the zone took effect (the start time vitest prints should change). Write one sentence per zone on why the tests pass there, naming the function that makes them zone-proof.
2. **Add property-style tests.** Using a small seeded random generator like the one in `tests/unit/merge-properties.test.ts`, generate a few thousand days between 2020 and 2035 and integers between -400 and 400. Assert that `daysBetween(day, addDays(day, n)) === n` and `addDays(addDays(day, n), -n) === day`. Run them under the New York and Lord Howe zones, and include days next to each zone's 2026 clock changes on purpose. Then change `addDays` locally to use `new Date(y, m - 1, d)` and local getters, run again, and note which property fails first and on which date. Revert the change.
3. **Tabulate streak edge cases.** Write a table of `computeStreak` inputs and expected outputs for: an exercise finished at 23:59 and the next at 00:01; the Tokyo to San Francisco and Los Angeles to Sydney trips from this chapter, with and without a freeze; and a device clock three days fast. Turn the table into tests and check every expectation against the code.

## Senior signals

- When they see a time value in a review, they ask which of the four kinds it is and whether its type or format makes that clear, before they look at the arithmetic.
- They run date-heavy tests under at least two zones far apart, and they pick test dates next to clock changes and year ends on purpose.
- When a client supplies a time, they write down how far to trust it, what happens to data outside that range, and why clamping or rejecting is right for this case.

---

Next: [Numbers and floating point](10-numbers-and-floating-point.md)
