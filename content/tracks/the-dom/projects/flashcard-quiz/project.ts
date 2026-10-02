import { defineProject, files, mdx } from "@/lib/content/define";

/** The title comments and the ten given cards (lines 1-16 of main.js) stay locked. */
const header = [{ file: "main.js", fromLine: 1, toLine: 16 }];

/**
 * `seed` fixes Math.random during checks. With seed 5 and the swap loop the steps teach
 * (from the last index down to 1, `j = Math.floor(Math.random() * (i + 1))`), the first
 * shuffle of `cards` is [5, 3, 7, 8, 2, 0, 4, 1, 9, 6] and the second (Play again) is
 * [3, 8, 6, 1, 9, 0, 4, 5, 7, 2]. `fakeClock` makes the countdown repeatable: time only passes
 * in `wait` events.
 */
const SEED = 5;

const SPIDER = "How many legs does a spider have?";
const PLANTS = "Which gas do plants take in from the air?";
const HEART = "Which organ pumps blood around your body?";
const HEXAGON = "How many sides does a hexagon have?";

type UserAction =
  | { type: "click"; selector: string }
  | { type: "keydown"; selector?: string; key: string }
  | { type: "wait"; ms: number };

const click = (selector: string): UserAction => ({ type: "click", selector });
const press = (key: string): UserAction => ({ type: "keydown", key });
const wait = (ms: number): UserAction => ({ type: "wait", ms });

/** Flip the current card, then answer it. */
const flipAndAnswer = (knewIt: boolean): UserAction[] => [
  click("#card"),
  click(knewIt ? "#knew" : "#missed"),
];
/** Answer every card in order: true is "I knew it", false is "Didn't know". */
const answerAll = (answers: boolean[]): UserAction[] => answers.flatMap(flipAndAnswer);
const ALL_KNOWN = answerAll(Array.from({ length: 10 }, () => true));
/** Six known, four missed. */
const MIXED = answerAll([true, false, true, true, false, true, false, true, true, false]);

/** A dom check on `selector` after `events`, with a text, class or presence assertion. */
const dom = (
  selector: string,
  assertion:
    | { text: string }
    | { class: string }
    | { exists: boolean }
    | { count: number }
    | { attribute: { name: string; value?: string } },
  message: string,
  events: UserAction[] = [],
) => ({
  type: "dom" as const,
  selector,
  ...assertion,
  ...(events.length > 0 ? { events } : {}),
  message,
});

const value = (name: string, expected: unknown, message: string) => ({
  type: "value" as const,
  name,
  expected,
  message,
});

export default defineProject({
  slug: "flashcard-quiz",
  track: "the-dom",
  title: "Flashcard quiz",
  pitch:
    "Build a flashcard quiz that tests you against the clock. Ten science questions sit in an array of card objects. You will keep everything that changes in one state object, draw the page from it with a single render function, flip cards with a click or the Space bar, score your answers, shuffle the deck, count down a minute with setInterval and finish with a results screen and a Play again button. By the end, every click follows the same pattern: change the state, then render.",
  minutes: 180,
  access: "pro",
  concepts: [
    "state",
    "render-function",
    "dom-events",
    "keyboard-events",
    "hidden-attribute",
    "shuffling",
    "set-interval",
  ],
  prerequisites: [
    "the-dom/selecting-elements",
    "the-dom/text-attributes-classes",
    "the-dom/events",
    "the-dom/timers-and-animation",
    "the-dom/rendering-from-state",
    "arrays-and-objects/creating-arrays",
    "arrays-and-objects/objects",
    "arrays-and-objects/destructuring-and-spread",
  ],
  mode: "dom",
  entry: "index.html",
  helpers: [],
  seed: SEED,
  fakeClock: true,
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a timed flashcard quiz.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "State, a render function, events, a shuffle and a timer.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Play the finished quiz once before you build it.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "dom" },
    },
    {
      id: "state-and-render",
      title: "State and render",
      summary: "Keep what changes in one object, and draw the page from it.",
      kind: "concept",
      body: mdx("steps/04-state-and-render.mdx"),
      example: { files: files("examples/state-and-render"), mode: "dom" },
    },
    {
      id: "first-card",
      title: "The first card",
      summary: "Create the state and show the first question, the progress and the score.",
      kind: "practice",
      body: mdx("steps/05-first-card.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "state-and-render",
          text: "Create a `state` object with `index: 0` and `flipped: false`. Write `render()` so it puts the front of `cards[state.index]` into `#card-text`, and call it once at the bottom of your code.",
          checks: [
            value("state.index", 0, "`state.index` should start at 0, the first card."),
            value(
              "state.flipped",
              false,
              "`state.flipped` should start as `false`, so the question shows first.",
            ),
            dom(
              "#card-text",
              { text: SPIDER },
              "When the page loads, the card should show the question of the first card.",
            ),
          ],
          hints: [
            "Make the object first, then a function that reads it. Nothing shows until you call `render()`.",
            "`state` is an object with two [properties](/reference/property). `document.querySelector` finds an element, and setting its `textContent` changes its text. See [Rendering from state](/lessons/the-dom/rendering-from-state).",
            'const cardText = document.querySelector("__________");\n\nconst state = {\n  index: _,\n  flipped: _____,\n};\n\nfunction render() {\n  const card = cards[state._____];\n  cardText.textContent = card._____;\n}\n\nrender();',
          ],
        },
        {
          id: "progress-and-score",
          text: "Add `score: 0` to `state`. Make `render()` show the card number and the number of cards in `#progress`, like `1 / 10`, and the score in `#score`, like `Score: 0`.",
          checks: [
            value("state.score", 0, "`state.score` should start at 0."),
            dom(
              "#progress",
              { text: "1 / 10" },
              "The progress line should show which card you are on and how many cards there are, like `1 / 10`.",
            ),
            dom(
              "#score",
              { text: "Score: 0" },
              "The score line should say `Score:` followed by the score.",
            ),
          ],
          hints: [
            "`state.index` counts from 0, but people count cards from 1. Add 1 before you show it.",
            "A [template literal](/reference/template-literal) puts values into text with `${...}`. The number of cards is `cards.length`.",
            "progressText.textContent = `${state.index + _} / ${cards.______}`;\nscoreText.textContent = `Score: ${state._____}`;",
          ],
        },
      ],
      filesAfter: files("after/first-card"),
    },
    {
      id: "clicks-and-keys",
      title: "Clicks and keys",
      summary: "Listen for a click on one element and for a key anywhere on the page.",
      kind: "concept",
      body: mdx("steps/06-clicks-and-keys.mdx"),
      example: { files: files("examples/clicks-and-keys"), mode: "dom" },
    },
    {
      id: "flip-the-card",
      title: "Flip the card",
      summary: "Turn the card over with a click or the Space bar.",
      kind: "practice",
      body: mdx("steps/07-flip-the-card.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "click-to-flip",
          text: "When `#card` is clicked, switch `state.flipped` between `true` and `false` and call `render()`. Make `render()` show the back of the card while it is flipped, and give `#card` the class `flipped` only then.",
          checks: [
            dom("#card-text", { text: "Eight" }, "Clicking the card should show its answer.", [
              click("#card"),
            ]),
            dom("#card", { class: "flipped" }, "A flipped card should have the class `flipped`.", [
              click("#card"),
            ]),
            dom(
              "#card-text",
              { text: SPIDER },
              "Clicking the card a second time should turn it back to the question.",
              [click("#card"), click("#card")],
            ),
            dom(
              "#card.flipped",
              { exists: false },
              "After a second click, `#card` should lose the class `flipped` again.",
              [click("#card"), click("#card")],
            ),
          ],
          hints: [
            "Write a `flip` function that changes `state.flipped` and then calls `render()`. Pass `flip` to `addEventListener`.",
            "`!` turns a [boolean](/reference/boolean) round. In `render()`, the conditional operator picks the side, and [classList](/reference/class-list)`.toggle(name, on)` adds the class when `on` is true and removes it otherwise. See [Events and listeners](/lessons/the-dom/events).",
            'const cardButton = document.querySelector("#card");\n\nfunction flip() {\n  state.flipped = !state._______;\n  render();\n}\n\ncardButton.addEventListener("_____", flip);\n\n// in render():\ncardText.textContent = state.flipped ? card.____ : card.front;\ncardButton.classList.toggle("_______", state.flipped);',
          ],
        },
        {
          id: "space-to-flip",
          text: 'Listen for `keydown` on `document`. When the key is a space (`event.key` is `" "`), call `event.preventDefault()` and flip the card the same way as a click.',
          checks: [
            dom(
              "#card-text",
              { text: "Eight" },
              "Pressing Space should flip the card to its answer.",
              [press(" ")],
            ),
            dom(
              "#card-text",
              { text: SPIDER },
              "Other keys should leave the card as it is: only Space flips it.",
              [press("Enter")],
            ),
          ],
          hints: [
            "Your `flip` function already does the work. The key listener only decides when to call it.",
            'The [event listener](/reference/event-listener) receives an [event object](/reference/event-object), and `event.key` holds the key as text: a space is `" "`. [preventDefault](/reference/prevent-default) stops the browser\'s own action for Space, such as scrolling the page. See [Events and listeners](/lessons/the-dom/events).',
            'document.addEventListener("_______", (event) => {\n  if (event.___ === " ") {\n    event.______________();\n    ____();\n  }\n});',
          ],
        },
      ],
      filesAfter: files("after/flip-the-card"),
    },
    {
      id: "update-then-render",
      title: "Update, then render",
      summary: "Handlers change state; render makes the page match, buttons included.",
      kind: "concept",
      body: mdx("steps/08-update-then-render.mdx"),
      example: { files: files("examples/update-then-render"), mode: "dom" },
    },
    {
      id: "mark-your-answer",
      title: "Mark your answer",
      summary: "Score the card, move on, and stop at the last one.",
      kind: "practice",
      body: mdx("steps/09-mark-your-answer.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "knew-it",
          text: "When `#knew` is clicked, add 1 to `state.score`, move `state.index` on to the next card, turn that card to its question side and call `render()`.",
          checks: [
            dom(
              "#score",
              { text: "Score: 1" },
              "After flipping a card and clicking I knew it, the score should go up by 1.",
              flipAndAnswer(true),
            ),
            dom(
              "#progress",
              { text: "2 / 10" },
              "After an answer, the progress line should move on to the next card.",
              flipAndAnswer(true),
            ),
            dom(
              "#card-text",
              { text: PLANTS },
              "After an answer, the next card should show its question side.",
              flipAndAnswer(true),
            ),
          ],
          hints: [
            "Write one `answer(knewIt)` function for both buttons. For this task it adds to the score when `knewIt` is true, then moves on.",
            "Change the [state](/reference/state) first, then [render](/reference/render) once. An arrow function such as `() => answer(true)` lets a listener pass an argument. See [Rendering from state](/lessons/the-dom/rendering-from-state).",
            'const knewButton = document.querySelector("#knew");\n\nfunction answer(knewIt) {\n  if (knewIt) {\n    state.score += _;\n  }\n  state.index += _;\n  state.flipped = _____;\n  render();\n}\n\nknewButton.addEventListener("click", () => answer(____));',
          ],
        },
        {
          id: "did-not-know",
          text: "When `#missed` is clicked, move on to the next card in the same way, without changing the score.",
          checks: [
            dom(
              "#progress",
              { text: "2 / 10" },
              "After clicking Didn't know, the progress line should move on to the next card.",
              flipAndAnswer(false),
            ),
            dom(
              "#score",
              { text: "Score: 0" },
              "Clicking Didn't know should leave the score as it was.",
              flipAndAnswer(false),
            ),
            dom(
              "#card-text",
              { text: PLANTS },
              "After clicking Didn't know, the next card should show its question side.",
              flipAndAnswer(false),
            ),
          ],
          hints: [
            "You need one more listener, not a new function.",
            "Your `answer` function takes a [parameter](/reference/parameter) that says which button was clicked. Call it with `false` this time.",
            'const missedButton = document.querySelector("#missed");\n\nmissedButton.addEventListener("click", () => answer(_____));',
          ],
        },
        {
          id: "look-first",
          text: "In `render()`, disable both answer buttons while the card shows its question, and enable them once it is flipped.",
          checks: [
            dom(
              "#knew",
              { attribute: { name: "disabled" } },
              "Before the card is flipped, the I knew it button should be disabled.",
            ),
            dom(
              "#missed",
              { attribute: { name: "disabled" } },
              "Before the card is flipped, the Didn't know button should be disabled.",
            ),
            dom(
              "#knew[disabled]",
              { exists: false },
              "Once the card is flipped, the answer buttons should be enabled again.",
              [click("#card")],
            ),
          ],
          hints: [
            "A button has a `disabled` property. Set it from `state.flipped` every time you render.",
            "`button.disabled = true` greys a button out and stops its clicks; `false` turns it back on. Because `render()` runs after every change, one line per button keeps them right. See [Text, attributes and classes](/lessons/the-dom/text-attributes-classes).",
            "knewButton.disabled = !state._______;\nmissedButton.________ = !state.flipped;",
          ],
        },
        {
          id: "last-card",
          text: "Add `finished: false` to `state`. When the last card is answered, set `state.finished` to `true` instead of moving on. Once the quiz is finished, clicks on the card and the answer buttons should change nothing.",
          checks: [
            value("state.finished", false, "`state.finished` should start as `false`."),
            dom(
              "#progress",
              { text: "10 / 10" },
              "After the last card is answered, the progress line should stay on the last card.",
              ALL_KNOWN,
            ),
            dom(
              "#score",
              { text: "Score: 10" },
              "Once the quiz is finished, more clicks should not change the score.",
              [...ALL_KNOWN, click("#card"), click("#knew")],
            ),
          ],
          hints: [
            "In `answer`, check whether `state.index` is the last index before you move on. Start `answer` and `flip` with a guard that returns when the quiz is finished.",
            "The last index is `cards.length - 1`. An [early return](/reference/early-return) at the top of a function skips the rest of it.",
            "function answer(knewIt) {\n  if (state.________) {\n    return;\n  }\n  // ... score\n  if (state.index === cards.length - _) {\n    state.finished = ____;\n  } else {\n    // ... move on\n  }\n  render();\n}",
          ],
        },
      ],
      filesAfter: files("after/mark-your-answer"),
    },
    {
      id: "showing-and-hiding",
      title: "Showing and hiding",
      summary: "Switch between two parts of a page with the hidden property.",
      kind: "concept",
      body: mdx("steps/10-showing-and-hiding.mdx"),
      example: { files: files("examples/showing-and-hiding"), mode: "dom" },
    },
    {
      id: "the-finish-screen",
      title: "The finish screen",
      summary: "Swap the quiz for a results screen when the last card is done.",
      kind: "practice",
      body: mdx("steps/11-the-finish-screen.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "show-the-finish",
          text: "In `render()`, hide `#quiz` and show `#finish` when `state.finished` is `true`, and the other way round when it is not. Put the result in `#final-score`, like `You knew 7 of 10 cards.`",
          checks: [
            dom(
              "#finish:not([hidden])",
              { exists: true },
              "After the last answer, the finish screen should appear.",
              MIXED,
            ),
            dom(
              "#quiz[hidden]",
              { exists: true },
              "After the last answer, the question area should be hidden.",
              MIXED,
            ),
            dom(
              "#final-score",
              { text: "You knew 6 of 10 cards." },
              "The finish screen should say how many cards you knew out of how many, worded like the example in the task.",
              MIXED,
            ),
            dom(
              "#finish[hidden]",
              { exists: true },
              "While the quiz is still running, the finish screen should stay hidden.",
            ),
          ],
          hints: [
            "Two lines in `render()` decide which section shows, both from `state.finished`. A third writes the result.",
            "Setting an element's `hidden` property to `true` hides it, and `false` shows it again. The two sections always take opposite values, so one uses `!`. See [Rendering from state](/lessons/the-dom/rendering-from-state).",
            'const quizSection = document.querySelector("#quiz");\nconst finishSection = document.querySelector("#finish");\nconst finalScore = document.querySelector("#final-score");\n\n// in render():\nquizSection.hidden = state.________;\nfinishSection.hidden = !state.________;\nfinalScore.textContent = `You knew ${state._____} of ${cards.______} cards.`;',
          ],
        },
      ],
      filesAfter: files("after/the-finish-screen"),
    },
    {
      id: "shuffling-a-copy",
      title: "Shuffling a copy",
      summary: "Mix up an array with a swap loop, without touching the original.",
      kind: "concept",
      body: mdx("steps/12-shuffling-a-copy.mdx"),
      example: { files: files("examples/shuffling-a-copy"), mode: "console", entry: "main.js" },
    },
    {
      id: "shuffle-the-deck",
      title: "Shuffle the deck",
      summary: "Play the cards in a new order every time.",
      kind: "practice",
      body: mdx("steps/13-shuffle-the-deck.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "shuffle",
          text: "Write `shuffle(list)` with the swap loop from the previous step, so it returns a shuffled copy. Make `const deck = shuffle(cards);` and use `deck` instead of `cards` everywhere below it.",
          checks: [
            value("deck.length", 10, "`deck` should hold all 10 cards."),
            value(
              "cards[0].front",
              SPIDER,
              "`cards` itself should keep its order: shuffle a copy of it, not the array itself.",
            ),
            dom(
              "#card-text",
              { text: HEART },
              "The first card on the page should be the first card of the shuffled deck. Hoist fixes the random numbers during checks, so the swap loop from the step always puts the same card first.",
            ),
            dom(
              "#progress",
              { text: "1 / 10" },
              "The progress line should still count the cards of the deck, like `1 / 10`.",
            ),
          ],
          hints: [
            "Copy the list with spread, loop from the last index down to 1, and swap each item with a random one at or before it.",
            "`[...list]` uses [spread syntax](/reference/spread-syntax) to make a new [array](/reference/array) with the same items, and `[a[i], a[j]] = [a[j], a[i]]` swaps two items. See the Shuffling a copy step and [Destructuring and spread](/lessons/arrays-and-objects/destructuring-and-spread).",
            "function shuffle(list) {\n  const copy = [..._____];\n  for (let i = copy.length - 1; i > _; i--) {\n    const j = Math.floor(Math.random() * (i + _));\n    [copy[i], copy[j]] = [copy[_], copy[_]];\n  }\n  return ____;\n}\n\nconst deck = shuffle(_____);",
          ],
        },
      ],
      filesAfter: files("after/shuffle-the-deck"),
    },
    {
      id: "counting-down",
      title: "Counting down",
      summary: "Run code every second with setInterval, and stop it with clearInterval.",
      kind: "concept",
      body: mdx("steps/14-counting-down.mdx"),
      example: { files: files("examples/counting-down"), mode: "dom" },
    },
    {
      id: "the-countdown",
      title: "The countdown",
      summary: "Give the quiz one minute, and finish when the time runs out.",
      kind: "practice",
      body: mdx("steps/15-the-countdown.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "tick-down",
          text: "Add `secondsLeft: 60` to `state` and show it in `#timer`, like `Time: 60`. Start a `setInterval` that takes 1 off `state.secondsLeft` every second and calls `render()`.",
          checks: [
            value("state.secondsLeft", 60, "`state.secondsLeft` should start at 60."),
            dom(
              "#timer",
              { text: "Time: 60" },
              "When the page loads, the timer should show the whole minute, like `Time: 60`.",
            ),
            dom(
              "#timer",
              { text: "Time: 57" },
              "Three seconds later, the timer should have counted down by 3.",
              [wait(3000)],
            ),
          ],
          hints: [
            "Write a `tick` function that changes the state and renders. Then ask `setInterval` to call it every 1000 milliseconds.",
            "`setInterval(fn, ms)` sets up an [interval](/reference/interval): it calls a [callback](/reference/callback) again and again, every `ms` milliseconds, and returns an id you can use to stop it later. See [Timers and animation frames](/lessons/the-dom/timers-and-animation).",
            "let timerId = null;\n\nfunction tick() {\n  state.secondsLeft -= _;\n  render();\n}\n\n// in render():\ntimerText.textContent = `Time: ${state.___________}`;\n\n// at the bottom, before render():\ntimerId = setInterval(____, ____);",
          ],
        },
        {
          id: "time-up",
          text: "Write `finish()`, which sets `state.finished` to `true` and stops the interval with `clearInterval(timerId)`. Call it from `tick` when the time reaches 0, and from `answer` instead of setting `finished` there.",
          checks: [
            dom(
              "#finish:not([hidden])",
              { exists: true },
              "When the time runs out, the finish screen should appear.",
              [wait(60000)],
            ),
            dom(
              "#final-score",
              { text: "You knew 1 of 10 cards." },
              "When the time runs out, the finish screen should show the score so far.",
              [...flipAndAnswer(true), wait(60000)],
            ),
            dom(
              "#timer",
              { text: "Time: 0" },
              "The timer should stop at 0 instead of counting below it.",
              [wait(70000)],
            ),
            dom(
              "#timer",
              { text: "Time: 60" },
              "When the last card is answered, the timer should stop too.",
              [...ALL_KNOWN, wait(5000)],
            ),
          ],
          hints: [
            "Both ways of ending the quiz should do the same two things, so put them in one function and call it from both places.",
            "`clearInterval(id)` stops the interval that `setInterval` returned that id for. Keep the id in a `let` variable so `finish` can reach it. See [Timers and animation frames](/lessons/the-dom/timers-and-animation).",
            "function finish() {\n  state.finished = ____;\n  _____________(timerId);\n}\n\nfunction tick() {\n  state.secondsLeft -= 1;\n  if (state.secondsLeft === _) {\n    ______();\n  }\n  render();\n}",
          ],
        },
      ],
      filesAfter: files("after/the-countdown"),
    },
    {
      id: "starting-over",
      title: "Starting over",
      summary: "Put the whole set-up in one function and call it again to restart.",
      kind: "concept",
      body: mdx("steps/16-starting-over.mdx"),
      example: { files: files("examples/starting-over"), mode: "dom" },
    },
    {
      id: "play-again",
      title: "Play again",
      summary: "Restart the quiz with a new deck, a new score and a new minute.",
      kind: "practice",
      body: mdx("steps/17-play-again.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "restart",
          text: "Write `startGame()`, which shuffles a new `deck`, sets every value in `state` back to its starting value, starts the countdown and calls `render()`. Call it once when the page loads and again whenever `#restart` is clicked.",
          checks: [
            dom(
              "#finish[hidden]",
              { exists: true },
              "After Play again, the finish screen should be hidden.",
              [...ALL_KNOWN, click("#restart")],
            ),
            dom(
              "#quiz:not([hidden])",
              { exists: true },
              "After Play again, the question area should be back.",
              [...ALL_KNOWN, click("#restart")],
            ),
            dom(
              "#score",
              { text: "Score: 0" },
              "After Play again, the score should start from 0.",
              [...ALL_KNOWN, click("#restart")],
            ),
            dom(
              "#progress",
              { text: "1 / 10" },
              "After Play again, the quiz should start from the first card.",
              [...ALL_KNOWN, click("#restart")],
            ),
            dom(
              "#card-text",
              { text: HEXAGON },
              "Play again should shuffle a new deck, so the cards come in a new order.",
              [...ALL_KNOWN, click("#restart")],
            ),
            dom(
              "#timer",
              { text: "Time: 58" },
              "After Play again, one countdown should start again from 60.",
              [...ALL_KNOWN, click("#restart"), wait(2000)],
            ),
          ],
          hints: [
            "Move the lines that set up a game (the shuffle, the interval and the first `render()`) into `startGame`, and reset every property of `state` there too.",
            "`deck` gets a new array on every restart, so it must be declared with [let](/reference/let) now. A function passed to `addEventListener` runs on every click, so the same set-up runs again. See the Starting over step.",
            'let deck = [];\n\nfunction startGame() {\n  deck = _______(cards);\n  state.index = 0;\n  state.flipped = _____;\n  state.score = _;\n  state.secondsLeft = __;\n  state.finished = _____;\n  timerId = setInterval(tick, 1000);\n  ______();\n}\n\nrestartButton.addEventListener("click", _________);\n\nstartGame();',
          ],
        },
      ],
      filesAfter: files("after/play-again"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "State, render, events, a shuffle and a timer working together.",
      kind: "recap",
      body: mdx("steps/18-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your quiz further.",
      kind: "recap",
      body: mdx("steps/19-next-steps.mdx"),
    },
  ],
  extensions: [
    "Keep the cards you did not know in a second array, and add a Practise missed cards button to the finish screen that plays only those.",
    "Save the best score with localStorage and show it on the finish screen, with a message when a new best is set.",
    "Let the arrow keys answer too: the right arrow for I knew it and the left arrow for Didn't know, but only once the card is flipped.",
  ],
});
