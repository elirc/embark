import { defineProject, files, mdx } from "@/lib/content/define";

/**
 * Capstone: milestones state requirements and acceptance checks; the learner designs the code.
 *
 * - Four learner files. index.html and passages.js are given whole and locked; main.js keeps
 *   its two title lines locked and stats.js its title comment. The scaffold gives the state
 *   sketch, the element constants and named empty functions (render, handleKey, tick, finish,
 *   restart in main.js; the pure helpers in stats.js).
 * - The second module script in index.html (`export * from "./stats.js"`) lets `call` checks
 *   reach the pure helpers; `value` checks read `state` in main.js.
 * - `seed: 30` fixes Math.random. With one `pickPassage(list, Math.random(), current)` per new
 *   passage, the page opens on PASSAGES[5]; Escape draws index 5 again, which is the current
 *   passage, so it moves on to PASSAGES[0] (the checks exercise the "next one" rule); the
 *   punctuation toggle draws PUNCTUATED[5], and turning it off again PASSAGES[2].
 * - `fakeClock`: time passes only in `wait` events, so keys pressed between waits land on whole
 *   seconds. That makes "seconds since the first key" the same whether a learner counts ticks
 *   or reads Date.now().
 * - `storage` seeds two best scores for every check run; only milestone 8 on reads them.
 */
const locked = [
  { file: "index.html", fromLine: 1, toLine: 54 },
  { file: "passages.js", fromLine: 1, toLine: 19 },
  { file: "main.js", fromLine: 1, toLine: 2 },
  { file: "stats.js", fromLine: 1, toLine: 1 },
];

/** A copy of passages.js. */
const PASSAGES = [
  "the river bends twice before it reaches the old mill",
  "a warm kitchen smells of fresh bread and sliced lemons",
  "green parrots gather on the wire and argue about seeds",
  "she packed a map a torch and two apples for the walk",
  "rain on the tin roof made the cabin sound like a drum",
  "every good plan starts with a pencil and some patience",
];
const PUNCTUATED = [
  "Wait, is that the 7:15 train? It's early, so run!",
  "The shop opens at 9; bring cash, a bag, and a list.",
  '"Left, then right," she said. "Then straight on."',
  "Mix 2 cups of flour (sifted) with 1 egg and milk.",
  "Our team won 3-1! The coach said: rest well, everyone.",
  "Is it north-east or south-west? Check the map again.",
];

/** The sandbox's seeded Math.random (lib/runner/sandbox/random.ts). */
function mulberry32(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function pickPassage(list: string[], random: number, current: string) {
  const index = Math.floor(random * list.length);
  return list[index] === current ? list[(index + 1) % list.length]! : list[index]!;
}
const SEED = 30;
const draws = mulberry32(SEED);
const [R1, R2, R3] = [draws(), draws(), draws()] as [number, number, number];
/** The passage on screen when the page opens. */
const FIRST = pickPassage(PASSAGES, R1, "");
/** After Escape or New passage. */
const SECOND = pickPassage(PASSAGES, R2, FIRST);
/** After turning punctuation on, and then off again. */
const PUNCT = pickPassage(PUNCTUATED, R2, FIRST);
const PLAIN_AGAIN = pickPassage(PASSAGES, R3, PUNCT);

const wpm = (chars: number, seconds: number) =>
  seconds <= 0 ? 0 : Math.round(chars / 5 / (seconds / 60));
const accuracy = (correct: number, errors: number) =>
  correct + errors === 0 ? 100 : Math.round((correct / (correct + errors)) * 100);

const BEST_KEY = "hoist-typing-best";
const SAVED_BEST = [
  { wpm: 38, accuracy: 97 },
  { wpm: 31, accuracy: 92 },
];

type UserAction =
  | { type: "keydown"; key: string; selector?: string }
  | { type: "click"; selector: string }
  | { type: "change"; selector: string; value: string }
  | { type: "wait"; ms: number };

/** One keydown per character, sent to the page (the body). */
const type = (text: string): UserAction[] =>
  text.split("").map((key) => ({ type: "keydown", key }));
const press = (key: string, selector?: string): UserAction => ({
  type: "keydown",
  key,
  ...(selector ? { selector } : {}),
});
const wait = (ms: number): UserAction => ({ type: "wait", ms });
const escape = press("Escape");
const punctuation = (on: boolean): UserAction => ({
  type: "change",
  selector: "#punctuation",
  value: on ? "true" : "false",
});

/** The first 10 characters of FIRST, all correct. */
const TEN = FIRST.slice(0, 10);
/** Ten right, then two wrong, then the minute runs out. */
const TIME_UP = [...type(TEN), ...type("zz"), wait(60000)];
/** The whole first passage: one key, ten seconds, then the rest. */
const COMPLETE = [...type(FIRST[0]!), wait(10000), ...type(FIRST.slice(1))];
const COMPLETE_WPM = wpm(FIRST.length, 10);

const withEvents = (events?: UserAction[]) => (events && events.length > 0 ? { events } : {});
const text = (selector: string, expected: string, message: string, events?: UserAction[]) => ({
  type: "dom" as const,
  selector,
  text: expected,
  ...withEvents(events),
  message,
});
const hasClass = (selector: string, name: string, message: string, events?: UserAction[]) => ({
  type: "dom" as const,
  selector,
  class: name,
  ...withEvents(events),
  message,
});
const exists = (selector: string, present: boolean, message: string, events?: UserAction[]) => ({
  type: "dom" as const,
  selector,
  exists: present,
  ...withEvents(events),
  message,
});
const count = (selector: string, n: number, message: string, events?: UserAction[]) => ({
  type: "dom" as const,
  selector,
  count: n,
  ...withEvents(events),
  message,
});
const call = (fn: string, args: unknown[], expected: unknown, message: string) => ({
  type: "call" as const,
  fn,
  args,
  expected,
  message,
});
const value = (name: string, expected: unknown, message: string, events: UserAction[]) => ({
  type: "value" as const,
  name,
  expected,
  events,
  message,
});
const span = (n: number) => `#passage span:nth-child(${n})`;

export default defineProject({
  slug: "typing-trainer",
  track: "capstones",
  title: "Typing trainer",
  pitch:
    "Build a typing trainer from a list of requirements. It picks a passage, colours every character green or red as you type, counts your mistakes, runs a one-minute clock that starts with your first key, shows live words per minute and accuracy, and ends on a results screen. Best scores are kept between visits, Escape starts a new passage, and a punctuation setting makes it harder. Every milestone says what the trainer must do and how it will be checked; how you write it is up to you.",
  minutes: 180,
  access: "pro",
  kind: "capstone",
  concepts: [
    "state",
    "render-function",
    "keyboard-events",
    "set-interval",
    "pure-functions",
    "string-methods",
    "local-storage",
    "json",
  ],
  prerequisites: [
    "first-steps/strings",
    "decisions-and-loops/if-else",
    "functions/pure-functions",
    "arrays-and-objects/map-filter-find",
    "arrays-and-objects/sorting-and-searching",
    "arrays-and-objects/json",
    "the-dom/text-attributes-classes",
    "the-dom/events",
    "the-dom/timers-and-animation",
    "the-dom/local-storage",
    "the-dom/rendering-from-state",
    "modern-javascript/structuring-programs",
  ],
  mode: "dom",
  entry: "index.html",
  helpers: [],
  seed: SEED,
  fakeClock: true,
  storage: { [BEST_KEY]: JSON.stringify(SAVED_BEST) },
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "the-brief",
      title: "The brief",
      summary: "How a capstone works, and what this trainer must do.",
      kind: "intro",
      body: mdx("steps/01-the-brief.mdx"),
    },
    {
      id: "the-finished-trainer",
      title: "The finished trainer",
      summary: "Try the finished trainer and read the scaffold.",
      kind: "concept",
      body: mdx("steps/02-the-finished-trainer.mdx"),
      example: { files: files("solution"), mode: "dom", entry: "index.html" },
    },
    {
      id: "show-a-passage",
      title: "Milestone 1: Show a passage",
      summary: "Pick a passage at random and show it one character at a time.",
      kind: "practice",
      body: mdx("steps/03-show-a-passage.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "pick-a-passage",
          text: "`pickPassage(list, random, current)` returns the passage at `Math.floor(random * list.length)`, or the one after it when that is `current`.",
          checks: [
            call(
              "pickPassage",
              [["red", "green", "blue"], 0.5, ""],
              "green",
              "`pickPassage` should use the random number to choose a position in the list.",
            ),
            call(
              "pickPassage",
              [["red", "green", "blue"], 0, ""],
              "red",
              "A random number of 0 should give the first passage.",
            ),
            call(
              "pickPassage",
              [["red", "green", "blue"], 0.5, "green"],
              "blue",
              "When the chosen passage is the current one, `pickPassage` should give the next one.",
            ),
            call(
              "pickPassage",
              [["red", "green", "blue"], 0.9, "blue"],
              "red",
              "After the last passage, the next one is the first.",
            ),
          ],
          hints: [
            "Multiply the random number by the length of the list and round down to get a position.",
            "`Math.random()` gives a number from 0 up to (not including) 1, so `Math.floor(random * length)` is always a valid index. The remainder operator `%` wraps a position round to 0. See the [numbers](/lessons/first-steps/numbers) lesson.",
            "Design: the function gets the random number as an argument instead of calling `Math.random()` itself, so it stays pure and easy to check; the caller decides where randomness comes from.",
          ],
        },
        {
          id: "show-the-passage",
          text: "When the page opens, `state.passage` holds a passage picked from `PASSAGES` with one `Math.random()`, and `#passage` shows it as one `span` per character.",
          checks: [
            text(
              "#passage",
              FIRST,
              'When the page opens, `#passage` should show the passage that `pickPassage(PASSAGES, Math.random(), "")` picks. Hoist fixes the random numbers during checks, so it is always the same one.',
            ),
            count(
              "#passage span",
              FIRST.length,
              "`#passage` should hold exactly one span per character of the passage, spaces included.",
            ),
            text(span(1), FIRST[0]!, "The first span should hold the first character."),
          ],
          hints: [
            "Pick the passage when the state is created, then let `render` empty `#passage` and add a span for each character.",
            '`split("")` turns text into an array of characters. Setting `textContent` keeps a space a real space. See the [rendering from state](/lessons/the-dom/rendering-from-state) lesson.',
            "Design: `render` should draw everything from `state` and nothing else, so it can be called after any change; separate spans now make colouring each character easy later.",
          ],
        },
      ],
      filesAfter: files("after/show-a-passage"),
    },
    {
      id: "capture-typing",
      title: "Milestone 2: Capture typing",
      summary: "Turn key presses into typed text, with Backspace.",
      kind: "practice",
      body: mdx("steps/04-capture-typing.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "keys-to-text",
          text: "Pressing a character key adds it to `state.typed`, Backspace removes the last one, other keys do nothing, and nothing can be typed past the end of the passage.",
          checks: [
            value(
              "state.typed",
              FIRST.slice(0, 3),
              "Typed characters should be added to `state.typed`.",
              type(FIRST.slice(0, 3)),
            ),
            value(
              "state.typed",
              "xq",
              "Wrong characters should be added too: mistakes are part of what was typed.",
              type("xq"),
            ),
            value("state.typed", FIRST.slice(0, 2), "Backspace should remove the last character.", [
              ...type(FIRST.slice(0, 3)),
              press("Backspace"),
            ]),
            value(
              "state.typed",
              FIRST[0],
              "Keys such as Shift, Enter and the arrows should not add anything.",
              [press("Shift"), ...type(FIRST[0]!), press("ArrowLeft"), press("Enter")],
            ),
            value(
              "state.typed",
              "",
              "Backspace with nothing typed should leave `state.typed` empty.",
              [press("Backspace")],
            ),
            value("state.typed", FIRST, "Typing should stop at the end of the passage.", [
              ...type(FIRST),
              ...type("xyz"),
            ]),
          ],
          hints: [
            "Listen for `keydown` on the whole document. Handle Backspace first, then accept only keys whose name is a single character.",
            '`event.key` is the character for printable keys (`"a"`, `" "`) and a word for the others (`"Shift"`, `"Backspace"`), so its length tells them apart. `slice(0, -1)` drops the last character. See the [events](/lessons/the-dom/events) lesson.',
            "Design: the handler only changes the state and calls `render`; it never touches the spans itself. Calling `event.preventDefault()` for typed keys stops Space from scrolling the page.",
          ],
        },
      ],
      filesAfter: files("after/capture-typing"),
    },
    {
      id: "highlight-characters",
      title: "Milestone 3: Highlight characters",
      summary: "Colour every typed character right or wrong, and mark the next one.",
      kind: "practice",
      body: mdx("steps/05-highlight-characters.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "diff-chars",
          text: '`diffChars(target, typed)` returns one entry per character of `target`: `"correct"`, `"incorrect"` or `"pending"`.',
          checks: [
            call(
              "diffChars",
              ["cat", "cot"],
              ["correct", "incorrect", "correct"],
              "Each typed character should be compared with the character in the same position.",
            ),
            call(
              "diffChars",
              ["cat", "c"],
              ["correct", "pending", "pending"],
              'Characters not typed yet should be `"pending"`.',
            ),
            call("diffChars", ["", ""], [], "An empty target should give an empty list."),
          ],
          hints: [
            "Walk through the target's characters by position and compare each with the typed character at the same position, if there is one.",
            "`map` gives you each item and its index. Past the end of a string, `typed[i]` is `undefined`. See the [map, filter and find](/lessons/arrays-and-objects/map-filter-find) lesson.",
            "Design: the function knows nothing about spans or colours; it returns plain words that `render` turns into classes.",
          ],
        },
        {
          id: "colour-spans",
          text: "Each span has the class `correct` or `incorrect` once typed, and the span of the next character to type has the class `current`.",
          checks: [
            hasClass(
              span(1),
              "current",
              "When the page opens, the first character should be the current one.",
            ),
            hasClass(
              span(1),
              "correct",
              "A correctly typed character should have the class `correct`.",
              type(FIRST.slice(0, 2)),
            ),
            hasClass(
              span(3),
              "current",
              "After two characters, the third should be the current one.",
              type(FIRST.slice(0, 2)),
            ),
            hasClass(
              span(3),
              "incorrect",
              "A wrongly typed character should have the class `incorrect`.",
              type(FIRST.slice(0, 2) + "x"),
            ),
            count(
              "#passage .incorrect",
              0,
              "After Backspace, the removed character should no longer be marked.",
              [...type(FIRST.slice(0, 2) + "x"), press("Backspace")],
            ),
            count(
              "#passage .correct",
              2,
              "Only the typed characters should be marked: two typed, two `correct`.",
              type(FIRST.slice(0, 2)),
            ),
          ],
          hints: [
            "In `render`, ask `diffChars` for the marks once, then give each span the class for its position.",
            "`classList.add` adds a class; an element can have several, so a span can be `current` as well. See the [text, attributes and classes](/lessons/the-dom/text-attributes-classes) lesson.",
            "Design: because `render` rebuilds the spans from the state every time, Backspace needs no special code to remove a colour.",
          ],
        },
      ],
      filesAfter: files("after/highlight-characters"),
    },
    {
      id: "count-mistakes",
      title: "Milestone 4: Count mistakes",
      summary: "Count right and wrong key presses and show the accuracy.",
      kind: "practice",
      body: mdx("steps/06-count-mistakes.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "correct-and-errors",
          text: "Every typed key adds 1 to `state.correct` or `state.errors`, Backspace changes neither, and `#accuracy` shows `accuracy(correct, errors)` with a `%` sign.",
          checks: [
            call(
              "accuracy",
              [9, 1],
              90,
              "`accuracy(9, 1)` should be 90: nine of ten presses were right.",
            ),
            call("accuracy", [2, 1], 67, "`accuracy` should round to a whole percentage."),
            call("accuracy", [0, 0], 100, "Before any key press, the accuracy should be 100."),
            value(
              "state.correct",
              2,
              "Each key that matches the passage should add 1 to `state.correct`.",
              type(FIRST.slice(0, 2) + "x"),
            ),
            value(
              "state.errors",
              1,
              "Each key that does not match should add 1 to `state.errors`.",
              type(FIRST.slice(0, 2) + "x"),
            ),
            value(
              "state.errors",
              1,
              "A mistake should still count after it is fixed with Backspace.",
              [...type(FIRST.slice(0, 2) + "x"), press("Backspace"), ...type(FIRST[2]!)],
            ),
            text("#accuracy", "100%", "Before typing, `#accuracy` should show 100%."),
            text(
              "#accuracy",
              "67%",
              "Two right and one wrong should show 67%.",
              type(FIRST.slice(0, 2) + "x"),
            ),
          ],
          hints: [
            "Before adding a key to `typed`, compare it with the passage's character at the position it is about to fill.",
            "That position is `state.typed.length`. `Math.round` turns 66.67 into 67. See the [if, else if, else](/lessons/decisions-and-loops/if-else) lesson.",
            "Design: count key presses, not the current text, so a mistake that was fixed still shows in the accuracy; that is what makes accuracy worth watching.",
          ],
        },
      ],
      filesAfter: files("after/count-mistakes"),
    },
    {
      id: "the-clock",
      title: "Milestone 5: The clock",
      summary: "A one-minute countdown that starts with the first key.",
      kind: "practice",
      body: mdx("steps/07-the-clock.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "countdown",
          text: "`#timer` shows `state.secondsLeft`: 60 until the first key, then one less every second, stopping at 0.",
          checks: [
            text("#timer", "60", "When the page opens, `#timer` should show 60."),
            text(
              "#timer",
              "60",
              "The clock should wait for the first key: with no typing, it stays at 60.",
              [wait(5000)],
            ),
            text("#timer", "57", "Three seconds after the first key, `#timer` should show 57.", [
              ...type(FIRST[0]!),
              wait(3000),
            ]),
            value("state.secondsLeft", 50, "`state.secondsLeft` should count down once a second.", [
              ...type(FIRST[0]!),
              wait(10000),
            ]),
            text(
              "#timer",
              "57",
              "More keys should not start a second clock: the time should still fall by one a second.",
              [...type(FIRST.slice(0, 4)), wait(3000)],
            ),
            text("#timer", "0", "The clock should stop at 0 instead of counting below it.", [
              ...type(FIRST[0]!),
              wait(70000),
            ]),
          ],
          hints: [
            "Start a `setInterval` the first time a character is typed, and keep its id so you know it is running. Each tick takes 1 off and renders.",
            "`setInterval(fn, 1000)` calls `fn` every second and returns an id; `clearInterval(id)` stops it. See the [timers and animation frames](/lessons/the-dom/timers-and-animation) lesson.",
            'Design: keep the timer id in its own variable outside the state, with `null` meaning "not running", so starting it twice is easy to prevent.',
          ],
        },
      ],
      filesAfter: files("after/the-clock"),
    },
    {
      id: "live-wpm",
      title: "Milestone 6: Live speed",
      summary: "Words per minute, updated every second and every key.",
      kind: "practice",
      body: mdx("steps/08-live-wpm.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "words-per-minute",
          text: "`wpm(chars, seconds)` counts 5 characters as a word, and `#wpm` shows the speed of the correct key presses so far, updated every second and on every key.",
          checks: [
            call(
              "wpm",
              [50, 60],
              10,
              "`wpm(50, 60)` should be 10: 50 characters is 10 words, in one minute.",
            ),
            call("wpm", [10, 6], 20, "`wpm(10, 6)` should be 20: 2 words in a tenth of a minute."),
            call("wpm", [7, 30], 3, "`wpm` should round to a whole number."),
            call(
              "wpm",
              [10, 0],
              0,
              "With no time passed, `wpm` should return 0 instead of dividing by zero.",
            ),
            text("#wpm", "0", "Before typing, `#wpm` should show 0."),
            text(
              "#wpm",
              "20",
              "Six seconds after typing 10 correct characters, `#wpm` should show 20: it updates every second.",
              [...type(TEN), wait(6000)],
            ),
            text(
              "#wpm",
              "40",
              "`#wpm` should also update on each key: 10 correct characters after 3 seconds is 40.",
              [...type(TEN.slice(0, 5)), wait(3000), ...type(TEN.slice(5))],
            ),
          ],
          hints: [
            "The seconds that have passed are the starting 60 minus `state.secondsLeft`. Work out the speed in `render`, which both the keys and the clock call.",
            "Words are characters divided by 5, and a minute is seconds divided by 60. Guard against 0 seconds before dividing. See the [pure functions](/lessons/functions/pure-functions) lesson.",
            "Design: no new state is needed; speed is worked out from what the state already holds each time the page is drawn.",
          ],
        },
      ],
      filesAfter: files("after/live-wpm"),
    },
    {
      id: "finish-and-results",
      title: "Milestone 7: Finish and results",
      summary: "End the run on time or on the last character, and show the results.",
      kind: "practice",
      body: mdx("steps/09-finish-and-results.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "time-up",
          text: "When the clock reaches 0, the run finishes: `state.finished` is true, `#results` shows the words per minute, accuracy and errors, and keys no longer type.",
          checks: [
            exists("#results[hidden]", true, "While typing, the results should stay hidden."),
            exists(
              "#results:not([hidden])",
              true,
              "When the time runs out, `#results` should show.",
              TIME_UP,
            ),
            value(
              "state.finished",
              true,
              "When the time runs out, `state.finished` should be true.",
              TIME_UP,
            ),
            text(
              "#result-wpm",
              String(wpm(10, 60)),
              "The results should show the words per minute of the correct key presses over the whole minute.",
              TIME_UP,
            ),
            text(
              "#result-accuracy",
              `${accuracy(10, 2)}%`,
              "The results should show the accuracy with a % sign.",
              TIME_UP,
            ),
            text(
              "#result-errors",
              "2",
              "The results should show how many wrong keys were pressed.",
              TIME_UP,
            ),
            value(
              "state.typed",
              `${TEN}zz`,
              "Once the run is over, keys should not type anything.",
              [...TIME_UP, ...type("ab")],
            ),
          ],
          hints: [
            "Write `finish` so it stops the clock and sets `state.finished`, call it from the tick that reaches 0, and let `render` show or hide `#results`.",
            "Setting an element's `hidden` property to `false` shows it. An early `return` at the top of the key handler ignores keys once the run is over. See the [rendering from state](/lessons/the-dom/rendering-from-state) lesson.",
            "Design: the results come from the same state and the same `wpm` and `accuracy` helpers as the live numbers, so they always agree.",
          ],
        },
        {
          id: "complete-passage",
          text: "Typing the whole passage correctly also finishes the run at once, with the time taken so far.",
          checks: [
            exists(
              "#results:not([hidden])",
              true,
              "Typing the last character of the passage correctly should finish the run.",
              COMPLETE,
            ),
            text(
              "#result-wpm",
              String(COMPLETE_WPM),
              "The whole passage in 10 seconds should give the words per minute for 10 seconds, not for a minute.",
              COMPLETE,
            ),
            text(
              "#result-accuracy",
              "100%",
              "A passage typed without mistakes should show 100%.",
              COMPLETE,
            ),
            text("#timer", "50", "Finishing early should stop the clock.", [
              ...COMPLETE,
              wait(5000),
            ]),
          ],
          hints: [
            "After adding a key to `typed`, compare `typed` with the whole passage.",
            "Strict equality `===` compares two strings character by character. `clearInterval` stops the clock wherever it is. See the [booleans and comparisons](/lessons/decisions-and-loops/booleans-and-comparisons) lesson.",
            'Design: both ways of ending a run call the same `finish`, so there is only one place that decides what "over" means.',
          ],
        },
      ],
      filesAfter: files("after/finish-and-results"),
    },
    {
      id: "best-scores",
      title: "Milestone 8: Best scores",
      summary: "Keep the five best runs in localStorage.",
      kind: "practice",
      body: mdx("steps/10-best-scores.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "add-score",
          text: "`addScore(scores, score)` returns a new list with the score added, best first (more words per minute, then higher accuracy), at most 5 long.",
          checks: [
            call(
              "addScore",
              [[], { wpm: 20, accuracy: 90 }],
              [{ wpm: 20, accuracy: 90 }],
              "Adding to an empty list should give a list of one score.",
            ),
            call(
              "addScore",
              [
                [
                  { wpm: 30, accuracy: 90 },
                  { wpm: 25, accuracy: 99 },
                ],
                { wpm: 30, accuracy: 95 },
              ],
              [
                { wpm: 30, accuracy: 95 },
                { wpm: 30, accuracy: 90 },
                { wpm: 25, accuracy: 99 },
              ],
              "Scores should be sorted by words per minute, and by accuracy when the speeds are equal.",
            ),
            call(
              "addScore",
              [
                [50, 40, 30, 20, 10].map((n) => ({ wpm: n, accuracy: 90 })),
                { wpm: 35, accuracy: 90 },
              ],
              [50, 40, 35, 30, 20].map((n) => ({ wpm: n, accuracy: 90 })),
              "The list should keep only the five best scores.",
            ),
          ],
          hints: [
            "Make a new list with the old scores and the new one, sort it, and keep the first five.",
            "A compare function can fall back to a second rule with `||` when the first one gives 0. `slice(0, 5)` keeps at most five items. See the [sorting and searching](/lessons/arrays-and-objects/sorting-and-searching) lesson.",
            "Design: copy before sorting, because `sort` changes the array it is called on and the list passed in is not yours to change.",
          ],
        },
        {
          id: "save-best",
          text: "When the page opens, `#best` lists the saved scores as `38 WPM, 97%`; each finished run is added with `addScore` and the list is saved as JSON under `hoist-typing-best`.",
          checks: [
            count(
              "#best li",
              2,
              "When the page opens, `#best` should list the scores an earlier visit saved.",
            ),
            text(
              "#best li:nth-child(1)",
              "38 WPM, 97%",
              "Each score should read like `38 WPM, 97%`.",
            ),
            {
              type: "storage",
              key: BEST_KEY,
              json: true,
              equals: [{ wpm: COMPLETE_WPM, accuracy: 100 }, ...SAVED_BEST],
              events: COMPLETE,
              message: "A finished run should be added to the saved scores, best first.",
            },
            text(
              "#best li:nth-child(1)",
              `${COMPLETE_WPM} WPM, 100%`,
              "A new best score should appear at the top of the list straight away.",
              COMPLETE,
            ),
            count("#best li", 3, "A slow run should be added at the bottom of the list.", TIME_UP),
          ],
          hints: [
            "Read the saved list when the state is created, add the score in `finish`, save it there too, and let `render` draw the list.",
            "`localStorage` keeps text: `JSON.stringify` on the way in, `JSON.parse` on the way out, and `getItem` gives `null` when nothing was saved yet. See the [saving data with localStorage](/lessons/the-dom/local-storage) lesson.",
            "Design: `state.best` is the one copy the page draws from; storage is only where it waits between visits.",
          ],
        },
      ],
      filesAfter: files("after/best-scores"),
    },
    {
      id: "restart",
      title: "Milestone 9: Go again",
      summary: "Escape or New passage starts over with a different passage.",
      kind: "practice",
      body: mdx("steps/11-restart.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "new-passage",
          text: "Escape (at any time) and `#restart` start a new run: a different passage from `pickPassage`, nothing typed, no counts, the clock stopped at 60, and the results hidden.",
          checks: [
            text(
              "#passage",
              SECOND,
              "Escape should show a new passage, picked with the next random number and never the same as the current one.",
              [...type(FIRST.slice(0, 2)), escape],
            ),
            text("#passage", SECOND, "The New passage button should do the same as Escape.", [
              { type: "click", selector: "#restart" },
            ]),
            value("state.typed", "", "A new run should start with nothing typed.", [
              ...type(FIRST.slice(0, 2)),
              escape,
            ]),
            value("state.errors", 0, "A new run should start with no errors.", [
              ...type("xx"),
              escape,
            ]),
            text(
              "#timer",
              "60",
              "A new run should stop the clock and wait for the first key again.",
              [...type(FIRST[0]!), wait(5000), escape, wait(3000)],
            ),
            text(
              "#timer",
              "58",
              "The clock should start again with the first key of the new run.",
              [...type(FIRST[0]!), wait(5000), escape, ...type(SECOND[0]!), wait(2000)],
            ),
            exists(
              "#results[hidden]",
              true,
              "Escape on the results screen should hide the results.",
              [...COMPLETE, escape],
            ),
          ],
          hints: [
            "`restart` stops the clock, forgets its id, picks a passage different from the current one, and resets every count before rendering.",
            "Check for Escape before the check that ignores keys after a run, so it works on the results screen too. `element.focus()` moves the keyboard to an element. See the [events](/lessons/the-dom/events) lesson.",
            "Design: list every field of the state and decide, for each one, whether a new run resets it; the best scores and the punctuation setting are the ones that stay.",
          ],
        },
      ],
      filesAfter: files("after/restart"),
    },
    {
      id: "difficulty-and-keyboard",
      title: "Milestone 10: Difficulty and keyboard",
      summary: "A punctuation setting, and controls that never swallow typing.",
      kind: "practice",
      body: mdx("steps/12-difficulty-and-keyboard.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "punctuation-setting",
          text: "Turning `#punctuation` on or off stores it in `state.punctuation` and starts a new run with a passage from `PUNCTUATED` or `PASSAGES`.",
          checks: [
            value(
              "state.punctuation",
              true,
              "Ticking the box should set `state.punctuation` to true.",
              [punctuation(true)],
            ),
            text(
              "#passage",
              PUNCT,
              "With punctuation on, the new passage should come from `PUNCTUATED`.",
              [punctuation(true)],
            ),
            text(
              "#passage",
              PLAIN_AGAIN,
              "Turning punctuation off should start a new run from `PASSAGES` again.",
              [punctuation(true), punctuation(false)],
            ),
            value("state.typed", "", "Changing the setting should start a new run.", [
              ...type(FIRST.slice(0, 2)),
              punctuation(true),
            ]),
          ],
          hints: [
            "Listen for `change` on the checkbox, store its `checked` value in the state, and reuse `restart`.",
            "A checkbox's `checked` property is `true` or `false`. The conditional operator picks one of two lists in a single expression. See the [switch and the conditional operator](/lessons/decisions-and-loops/switch-and-conditional) lesson.",
            "Design: `restart` reads the setting from the state to choose the list, so every way of starting a run respects it.",
          ],
        },
        {
          id: "keyboard-only",
          text: "Keys pressed while the checkbox or a button has focus do not type (Escape still starts a new run), and after a restart the focus goes back to `#passage`.",
          checks: [
            value(
              "state.typed",
              "",
              "A key pressed while the checkbox has focus should not type.",
              [press("a", "#punctuation")],
            ),
            value(
              "state.typed",
              "",
              "A key pressed while the New passage button has focus should not type.",
              [press(" ", "#restart")],
            ),
            value(
              "state.typed",
              PUNCT.slice(0, 2),
              "After changing the setting, typing on the page should work straight away.",
              [punctuation(true), ...type(PUNCT.slice(0, 2))],
            ),
          ],
          hints: [
            "At the top of the key handler, after the Escape check, look at where the key was pressed and stop if it was a control.",
            '`event.target` is the element that had focus; `matches("input, button")` tests it with a CSS selector. Space on a focused checkbox ticks it, so it must not also type a space. See the [bubbling and delegation](/lessons/the-dom/bubbling-and-delegation) lesson.',
            'Design: the passage has `tabindex="0"`, so it can take focus; giving it focus after every restart means a person never has to reach for the mouse.',
          ],
        },
      ],
      filesAfter: files("solution"),
    },
    {
      id: "what-you-built",
      title: "What you built",
      summary: "Look back at the design, and ideas for taking it further.",
      kind: "recap",
      body: mdx("steps/13-what-you-built.mdx"),
    },
  ],
  extensions: [
    "Show the slowest characters: count the mistakes per expected character and list the five you miss most, saved between visits, then pick passages that use them.",
    "Add a 30 and a 120 second mode with radio buttons, keep a separate best list for each length, and show which one is active.",
    "Draw a line chart of your speed second by second after each run, using hoist/chart with one point per second of the run.",
  ],
});
