import { defineProject, files, mdx } from "@/lib/content/define";

/** index.html is given whole; main.js keeps its title, constants and page elements (lines 1-16). */
const locked = [
  { file: "index.html", fromLine: 1, toLine: 53 },
  { file: "main.js", fromLine: 1, toLine: 16 },
];

/**
 * Determinism. `seed: 4` makes `randomValues(12)` give the same bars in every check run:
 *   start      [47, 17, 12, 5, 12, 26, 4, 49, 32, 35, 39, 19]  (one tie: two 12s)
 *   New bars   [37, 44, 27, 38, 22, 25, 37, 47, 49, 24, 18, 40]
 *   sorted     [4, 5, 12, 12, 17, 19, 26, 32, 35, 39, 47, 49]
 * Steps (compare + swap) on the start bars:
 *   bubble without early exit 66 + 27 = 93; with early exit 56 + 27 = 83; a second run on the
 *   sorted bars 11 + 0; selection 66 + 9 = 75; insertion 34 + 27 = 61.
 *   Bubble steps 1..7: c(0,1) s(0,1) c(1,2) s(1,2) c(2,3) s(2,3) c(3,4).
 * The player is a `setInterval`, not a chain of `setTimeout`s: under `fakeClock` a settling run
 * fires pending one-shot timers but never intervals, so the page only moves inside `wait`
 * events. At Medium (150 ms) `wait(150 * k)` shows exactly k steps; FULL covers every sort.
 * The preview runs on the real clock, so the bars animate while the learner watches.
 */
const SEED = 4;
const START = [47, 17, 12, 5, 12, 26, 4, 49, 32, 35, 39, 19];
const NEXT = [37, 44, 27, 38, 22, 25, 37, 47, 49, 24, 18, 40];
const FIXED_FIRST_BAR = "180px"; // 30 * 6, the typed-in list of the first step

type UserAction =
  | { type: "click"; selector: string }
  | { type: "change"; selector: string; value: string }
  | { type: "wait"; ms: number };

const wait = (ms: number): UserAction => ({ type: "wait", ms });
const click = (selector: string): UserAction => ({ type: "click", selector });
const choose = (selector: string, value: string): UserAction => ({
  type: "change",
  selector,
  value,
});
const SORT = click("#sort");
const NEW_BARS = click("#new-bars");
const FULL = wait(14000);
const steps = (count: number) => wait(150 * count);

/** A dom check on `selector` after `events`. */
const dom = (
  selector: string,
  assertion:
    | { text: string }
    | { class: string }
    | { exists: boolean }
    | { count: number }
    | { style: { property: string; value: string } },
  message: string,
  events: UserAction[] = [],
) => ({
  type: "dom" as const,
  selector,
  ...assertion,
  ...(events.length > 0 ? { events } : {}),
  message,
});

const height = (n: number, px: string, message: string, events: UserAction[] = []) =>
  dom(`#bars .bar:nth-child(${n})`, { style: { property: "height", value: px } }, message, events);

const value = (name: string, expected: unknown, message: string, events: UserAction[] = []) => ({
  type: "value" as const,
  name,
  expected,
  ...(events.length > 0 ? { events } : {}),
  message,
});

const call = (fn: string, args: unknown[], expected: unknown, message: string) => ({
  type: "call" as const,
  fn,
  args,
  expected,
  message,
});

const text = (selector: string, shown: string, message: string, events: UserAction[] = []) =>
  dom(selector, { text: shown }, message, events);

export default defineProject({
  slug: "sorting-visualizer",
  track: "algorithms",
  title: "Sorting visualizer",
  pitch:
    "Watch three sorting algorithms put a row of bars in order, one comparison and one swap at a time. You will draw the bars from an array, write bubble sort, selection sort and insertion sort so that they report every step through a callback, record those steps and play them back on a timer, with the bars being compared in yellow and the bars being swapped in red. Counters on the page show how much work each sort does, a picker chooses the algorithm, and a speed control slows the show down or speeds it up while it plays.",
  minutes: 210,
  access: "free",
  concepts: [
    "sorting",
    "bubble-sort",
    "selection-sort",
    "insertion-sort",
    "stable-sorting",
    "time-complexity",
    "callbacks",
    "intervals",
    "rendering-from-state",
  ],
  prerequisites: [
    "algorithms/problem-solving-method",
    "algorithms/sorting-algorithms",
    "debugging-and-testing/performance-and-big-o",
    "the-dom/events",
    "the-dom/timers-and-animation",
    "the-dom/rendering-from-state",
    "functions/callbacks",
    "functions/default-and-rest-parameters",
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
      summary: "Meet the project: a row of bars that three sorting algorithms put in order.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "Three sorts, callbacks that report steps, a replay on a timer, and counting work.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished visualizer and try every control.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "dom" },
    },
    {
      id: "bars-from-numbers",
      title: "Bars from numbers",
      summary: "Turn each number of an array into a div whose height shows the number.",
      kind: "concept",
      body: mdx("steps/04-bars-from-numbers.mdx"),
      example: { files: files("examples/bars-from-numbers"), mode: "dom" },
    },
    {
      id: "draw-the-bars",
      title: "Draw the bars",
      summary: "Write render(state) and draw one bar for every number.",
      kind: "practice",
      body: mdx("steps/05-draw-the-bars.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "draw-bars",
          text: "Write a function `render(state)` that empties `barsBox`, then adds one `div` with the class `bar` for each number in `state.values`, with its `style.height` set to the number times `BAR_SCALE`, in pixels. Call `render(state)` at the bottom of your code.",
          checks: [
            dom(
              "#bars .bar",
              { count: 12 },
              "The bar box should hold one `.bar` for every number in `state.values`.",
            ),
            height(
              1,
              FIXED_FIRST_BAR,
              "Each bar should be `BAR_SCALE` pixels tall for every 1 of its number, so the first bar shows the first number.",
            ),
            height(
              3,
              "270px",
              "Every bar should follow its own number, in the same order as the list.",
            ),
          ],
          hints: [
            "Loop over `state.values`. For each number, create a `div`, give it the class, set its height and append it to the box.",
            "[createElement](/reference/create-element) makes the `div` and `append` adds it to the page. An [inline style](/reference/inline-style) needs a unit, so build the height with a [template literal](/reference/template-literal) that ends in `px`. See the Bars from numbers step.",
            'function render(state) {\n  barsBox.innerHTML = "__";\n  state.values.forEach((value) => {\n    const bar = document.createElement("___");\n    bar.className = "___";\n    bar.style.height = `${value * _________}px`;\n    barsBox.______(bar);\n  });\n}\n\nrender(_____);',
          ],
        },
      ],
      filesAfter: files("after/draw-the-bars"),
    },
    {
      id: "random-but-repeatable",
      title: "Random but repeatable",
      summary: "Make whole random numbers in a range, and see why the checks get the same ones.",
      kind: "concept",
      body: mdx("steps/06-random-but-repeatable.mdx"),
      example: {
        files: {
          "main.js":
            "console.log(Math.random());\nconsole.log(Math.random() * 6);\nconsole.log(Math.floor(Math.random() * 6));\n\nconst rolls = [];\nfor (let n = 0; n < 8; n++) {\n  rolls.push(1 + Math.floor(Math.random() * 6));\n}\nconsole.log(rolls);\n",
        },
        mode: "console",
        entry: "main.js",
      },
    },
    {
      id: "new-bars",
      title: "New bars",
      summary: "Start from random numbers, and draw a fresh set when New bars is clicked.",
      kind: "practice",
      body: mdx("steps/07-new-bars.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "random-start",
          text: "Write `randomValues(count)`, which returns an array of `count` whole numbers, each made with `1 + Math.floor(Math.random() * MAX_VALUE)`. Start `state.values` with `randomValues(COUNT)` instead of the typed-in list.",
          checks: [
            value("state.values.length", 12, "`state.values` should hold `COUNT` numbers."),
            value(
              "state.values",
              START,
              "`state.values` should come from `randomValues(COUNT)`: one `Math.random()` call per number, turned into a whole number with the formula in the task.",
            ),
            height(1, "282px", "The bars should show the random numbers."),
          ],
          hints: [
            "Start with an empty array, push `count` numbers in a loop, and return the array.",
            "`Math.random()` gives a decimal from 0 up to, but not including, 1. Times `MAX_VALUE` and rounded down with `Math.floor`, it becomes 0 to 49; adding 1 makes it 1 to 50. [Math](/reference/math) holds both functions. See the Random but repeatable step.",
            "function randomValues(count) {\n  const values = [];\n  for (let n = 0; n < _____; n++) {\n    values.____(1 + Math.floor(Math.random() * _________));\n  }\n  return ______;\n}\n\nconst state = {\n  values: randomValues(_____),\n};",
          ],
        },
        {
          id: "new-bars-button",
          text: "When `newBarsButton` is clicked, give `state.values` a fresh `randomValues(COUNT)` and call `render(state)` again.",
          checks: [
            dom(
              "#bars .bar",
              { count: 12 },
              "After a click on New bars there should still be exactly `COUNT` bars, so `render` must empty the box before it adds bars.",
              [NEW_BARS],
            ),
            height(1, "222px", "A click on New bars should draw a new set of random bars.", [
              NEW_BARS,
            ]),
            value(
              "state.values",
              NEXT,
              "After the click, `state.values` should hold the new numbers, so that later code sorts the bars you can see.",
              [NEW_BARS],
            ),
          ],
          hints: [
            "Listen for clicks on the button. Inside the listener, change the state first, then draw it.",
            "An [event listener](/reference/event-listener) runs its function on every click. The page always shows what is in `state`, so change `state.values` and call `render(state)`, the same pattern as in [Rendering from state](/lessons/the-dom/rendering-from-state).",
            'newBarsButton.addEventListener("_____", () => {\n  state.values = randomValues(_____);\n  ______(state);\n});',
          ],
        },
      ],
      filesAfter: files("after/new-bars"),
    },
    {
      id: "compare-and-swap",
      title: "Compare and swap",
      summary: "Swap two items with destructuring, and watch one pass of bubble sort.",
      kind: "concept",
      body: mdx("steps/08-compare-and-swap.mdx"),
      example: {
        files: {
          "main.js":
            'const cards = [5, 2, 8, 1];\n[cards[0], cards[1]] = [cards[1], cards[0]];\nconsole.log(cards);\n\n// One pass: compare each pair of neighbours, swap when the left one is bigger.\nconst numbers = [5, 2, 8, 1, 4];\nfor (let i = 0; i < numbers.length - 1; i++) {\n  if (numbers[i] > numbers[i + 1]) {\n    [numbers[i], numbers[i + 1]] = [numbers[i + 1], numbers[i]];\n  }\n  console.log(`After positions ${i} and ${i + 1}: ${numbers.join(" ")}`);\n}\nconsole.log(`The biggest number is now last: ${numbers[numbers.length - 1]}`);\n',
        },
        mode: "console",
        entry: "main.js",
      },
    },
    {
      id: "bubble-sort",
      title: "Bubble sort",
      summary: "Write swap and bubbleSort, and sort the bars when Sort is clicked.",
      kind: "practice",
      body: mdx("steps/09-bubble-sort.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "bubble-sort",
          text: "Write `swap(values, i, j)`, which swaps the items at positions `i` and `j`. Write `bubbleSort(values)`: an outer loop counts `end` down from the last index to 1, and an inner loop compares each pair `i`, `i + 1` for `i` below `end`, swapping them when the left one is bigger. It sorts the array it is given and returns it. When `sortButton` is clicked, sort `state.values` and render.",
          checks: [
            call(
              "bubbleSort",
              [[5, 1, 4, 2, 8]],
              [1, 2, 4, 5, 8],
              "`bubbleSort` should return the numbers from smallest to largest.",
            ),
            call(
              "bubbleSort",
              [[3, 3, 1, 2]],
              [1, 2, 3, 3],
              "Equal numbers should end up next to each other.",
            ),
            call("bubbleSort", [[9]], [9], "A list with one number is already sorted."),
            height(1, "24px", "After a click on Sort, the shortest bar should be on the left.", [
              SORT,
            ]),
            height(12, "294px", "After a click on Sort, the tallest bar should be on the right.", [
              SORT,
            ]),
            height(5, "102px", "Every bar should be in order, not only the two ends.", [SORT]),
          ],
          hints: [
            "Each pass of the inner loop carries the biggest number left in the unsorted part to its end, so the next pass can stop one place earlier.",
            "[Destructuring](/reference/destructuring) swaps two places in one line: `[a[i], a[j]] = [a[j], a[i]]`. In [bubble sort](/reference/bubble-sort) the two loops are [nested loops](/reference/nested-loop): the outer one picks where a pass ends, the inner one walks up to it. See the Compare and swap step and [Sorting algorithms](/lessons/algorithms/sorting-algorithms).",
            'function swap(values, i, j) {\n  [values[i], values[j]] = [values[_], values[_]];\n}\n\nfunction bubbleSort(values) {\n  for (let end = values.length - 1; end > _; end--) {\n    for (let i = 0; i < ___; i++) {\n      if (values[i] > values[i + 1]) {\n        swap(values, _, _____);\n      }\n    }\n  }\n  return values;\n}\n\nsortButton.addEventListener("click", () => {\n  bubbleSort(____________);\n  render(state);\n});',
          ],
        },
      ],
      filesAfter: files("after/bubble-sort"),
    },
    {
      id: "record-then-replay",
      title: "Record, then replay",
      summary:
        "Let the sort report each step through a callback, keep copies, and play them on a timer.",
      kind: "concept",
      body: mdx("steps/10-record-then-replay.mdx"),
      example: { files: files("examples/record-then-replay"), mode: "dom" },
    },
    {
      id: "record-and-play",
      title: "Record and play",
      summary: "Record every comparison and swap, then play the steps back one by one.",
      kind: "practice",
      body: mdx("steps/11-record-and-play.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "record-steps",
          text: 'Give `bubbleSort` a second parameter `onStep` with the default `() => {}`. Call `onStep("compare", i, i + 1)` just before each comparison and `onStep("swap", i, i + 1)` just after each swap. Write `recordSteps(sort, values)`: it sorts a copy of `values` with `sort`, passing a callback that pushes `{ type, i, j, values }` into a `steps` array, where `values` is a fresh copy of the sorted copy at that moment. Return `steps`. Add `steps: []` to `state`, and make the Sort button store `recordSteps(bubbleSort, state.values)` in `state.steps` and show `93 steps recorded.` (with the real count) in `statusLine`, instead of sorting.',
          checks: [
            call(
              "bubbleSort",
              [[5, 1, 4, 2, 8]],
              [1, 2, 4, 5, 8],
              "`bubbleSort` should still sort when it is called without `onStep`.",
            ),
            value(
              "state.steps.length",
              93,
              "After a click on Sort, `state.steps` should hold one step for every comparison and every swap that bubble sort makes.",
              [SORT],
            ),
            value(
              "state.steps[0]",
              { type: "compare", i: 0, j: 1, values: START },
              "The first step should be the comparison of the first two bars, with a copy of the numbers at that moment.",
              [SORT],
            ),
            value(
              "state.steps[1]",
              { type: "swap", i: 0, j: 1, values: [17, 47, 12, 5, 12, 26, 4, 49, 32, 35, 39, 19] },
              "A swap step should come straight after its comparison, and its copy should show the two numbers already swapped.",
              [SORT],
            ),
            value(
              "state.values",
              START,
              "Recording should sort a copy, so `state.values` and the bars stay as they were until the steps are played.",
              [SORT],
            ),
            text(
              "#status",
              "93 steps recorded.",
              "The status line should say how many steps were recorded, worded like the example in the task.",
              [SORT],
            ),
          ],
          hints: [
            "`bubbleSort` gets two `onStep` lines. `recordSteps` makes a copy, a `steps` array and a small arrow function that pushes one object, then calls `sort(copy, thatFunction)`.",
            "A [callback](/reference/callback) lets the sort report what it does without knowing who listens; the [default parameter](/reference/default-parameter) `() => {}` keeps it working when nobody does. Push `[...work]`, a [shallow copy](/reference/shallow-copy), or every step would share one array that ends up sorted. See the Record, then replay step.",
            'function bubbleSort(values, onStep = () => {}) {\n  // ...\n      onStep("_______", i, i + 1);\n      if (values[i] > values[i + 1]) {\n        swap(values, i, i + 1);\n        onStep("____", i, i + 1);\n      }\n  // ...\n}\n\nfunction recordSteps(sort, values) {\n  const work = [...______];\n  const steps = [];\n  sort(work, (type, i, j) => {\n    steps.push({ type, i, j, values: [..._____] });\n  });\n  return _____;\n}\n\n// in the Sort listener:\nstate.steps = recordSteps(__________, state.values);\nstatusLine.textContent = `${state.steps.______} steps recorded.`;',
          ],
        },
        {
          id: "play-steps",
          text: "Add `position: 0`, `current: null` and `timer: null` to `state`. Write `showNextStep()`: it takes `state.steps[state.position]`, adds 1 to `position`, sets `state.values` to the step's `values` and `state.current` to the step, and renders. After the last step it calls `clearInterval(state.timer)`, sets `timer` and `current` back to `null`, and shows `Sorted in 93 steps.` (with the real count). In `render`, add the step's `type` as a class to the two bars at `state.current.i` and `state.current.j`. Make the Sort button set `position` to 0 and start `state.timer = setInterval(showNextStep, Number(speedSelect.value))`.",
          checks: [
            dom(
              "#bars .bar:nth-child(1)",
              { class: "compare" },
              "One step after a click on Sort, the first bar should be marked as being compared.",
              [SORT, steps(1)],
            ),
            dom(
              "#bars .compare",
              { count: 2 },
              "Exactly two bars should be marked during a comparison.",
              [SORT, steps(1)],
            ),
            dom(
              "#bars .bar:nth-child(1)",
              { class: "swap" },
              "The second step should mark the same two bars as swapped.",
              [SORT, steps(2)],
            ),
            height(
              1,
              "102px",
              "After the swap step, the first bar should show the smaller of the two numbers.",
              [SORT, steps(2)],
            ),
            dom(
              "#bars .bar:nth-child(3)",
              { class: "compare" },
              "The interval should use the speed chosen in the list: at Fast, five steps go by in 200 milliseconds.",
              [choose("#speed", "40"), SORT, wait(200)],
            ),
            text(
              "#status",
              "Sorted in 93 steps.",
              "When the last step has been shown, the status line should say so and give the number of steps, worded like the example in the task.",
              [SORT, FULL],
            ),
            height(1, "24px", "After the last step the bars should be in order.", [SORT, FULL]),
            dom(
              "#bars .compare, #bars .swap",
              { exists: false },
              "After the last step no bar should stay marked.",
              [SORT, FULL],
            ),
            value(
              "state.timer",
              null,
              "After the last step the interval should be stopped and `state.timer` set back to `null`.",
              [SORT, FULL],
            ),
          ],
          hints: [
            "Every tick of the interval shows one recorded step: copy it into `state`, then draw. The step that makes `position` reach the length of `steps` is the last one.",
            "`setInterval(fn, ms)` calls `fn` every `ms` milliseconds and returns an id; `clearInterval(id)` stops it. Keep the id in `state.timer` so any code can stop it. Use [classList](/reference/class-list) to add the step's type to the two bars. See [interval](/reference/interval) and the Record, then replay step.",
            "function showNextStep() {\n  const step = state.steps[state.________];\n  state.position += 1;\n  state.values = step.______;\n  state.current = step;\n  if (state.position === state.steps.______) {\n    clearInterval(state._____);\n    state.timer = null;\n    state.current = null;\n    statusLine.textContent = `Sorted in ${state.steps.length} steps.`;\n  }\n  render(state);\n}\n\n// in render, inside the loop (add index as the second parameter):\nconst step = state.current;\nif (step !== null && (index === step._ || index === step._)) {\n  bar.classList.add(step.____);\n}\n\n// in the Sort listener:\nstate.position = 0;\nclearInterval(state.timer);\nstate.timer = setInterval(____________, Number(speedSelect.value));",
          ],
        },
      ],
      filesAfter: files("after/record-and-play"),
    },
    {
      id: "counting-the-work",
      title: "Counting the work",
      summary: "Count comparisons as the list grows, and see why sorts like these are O(n²).",
      kind: "concept",
      body: mdx("steps/12-counting-the-work.mdx"),
      example: {
        files: {
          "main.js":
            "function bubbleComparisons(n) {\n  let comparisons = 0;\n  for (let end = n - 1; end > 0; end--) {\n    for (let i = 0; i < end; i++) {\n      comparisons += 1;\n    }\n  }\n  return comparisons;\n}\n\nfor (const n of [5, 10, 20, 40, 80]) {\n  console.log(`${n} bars: ${bubbleComparisons(n)} comparisons, n × (n - 1) / 2 = ${(n * (n - 1)) / 2}`);\n}\n",
        },
        mode: "console",
        entry: "main.js",
      },
    },
    {
      id: "count-the-work",
      title: "Count the work",
      summary: "Show comparisons and swaps on the page, and let bubble sort stop early.",
      kind: "practice",
      body: mdx("steps/13-count-the-work.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "show-counters",
          text: "Add `comparisons: 0` and `swaps: 0` to `state`. In `showNextStep`, add 1 to `comparisons` for a compare step and to `swaps` for a swap step. Make `render` show them as `Comparisons: 3` in `comparisonsText` and `Swaps: 2` in `swapsText` (with the real counts). When Sort is clicked, set both counters back to 0 and `current` to `null`, and render before the interval starts.",
          checks: [
            text(
              "#comparisons",
              "Comparisons: 0",
              "Before any sorting, the page should show 0 comparisons, worded like the example in the task.",
            ),
            text(
              "#swaps",
              "Swaps: 0",
              "Before any sorting, the page should show 0 swaps, worded like the example in the task.",
            ),
            text(
              "#comparisons",
              "Comparisons: 3",
              "Each compare step that is shown should add 1 to the comparisons on the page.",
              [SORT, steps(5)],
            ),
            text(
              "#swaps",
              "Swaps: 2",
              "Each swap step that is shown should add 1 to the swaps on the page.",
              [SORT, steps(5)],
            ),
            text(
              "#comparisons",
              "Comparisons: 0",
              "A click on Sort should start both counts again from 0 straight away.",
              [SORT, FULL, SORT],
            ),
          ],
          hints: [
            "The counters live in `state`, change in `showNextStep`, and appear on the page through `render`, like the bars.",
            "Keeping every number on the page in [state](/reference/state) means one [render](/reference/render) function can always redraw everything. Compare `step.type` with [strict equality](/reference/strict-equality) to pick the counter. See the Counting the work step.",
            'if (step.type === "_______") {\n  state.comparisons += 1;\n} else {\n  state._____ += 1;\n}\n\n// at the end of render:\ncomparisonsText.textContent = `Comparisons: ${state.___________}`;\nswapsText.textContent = `Swaps: ${state._____}`;\n\n// in the Sort listener, before the interval starts:\nstate.current = null;\nstate.comparisons = _;\nstate.swaps = _;\nrender(_____);',
          ],
        },
        {
          id: "stop-early",
          text: "Make `bubbleSort` stop early. In each pass of the outer loop, start a `swapped` flag at `false` and set it to `true` when you swap. After a pass in which nothing was swapped, `break` out of the outer loop.",
          checks: [
            call(
              "bubbleSort",
              [[5, 1, 4, 2, 8]],
              [1, 2, 4, 5, 8],
              "`bubbleSort` should still sort every list completely.",
            ),
            text(
              "#comparisons",
              "Comparisons: 56",
              "Bubble sort should stop after the first pass without a swap, which saves some comparisons on these bars.",
              [SORT, FULL],
            ),
            text(
              "#comparisons",
              "Comparisons: 11",
              "Sorting bars that are already in order should take a single pass: one comparison for each pair of neighbours.",
              [SORT, FULL, SORT, FULL],
            ),
            text("#swaps", "Swaps: 0", "Bars that are already in order should need no swaps.", [
              SORT,
              FULL,
              SORT,
              FULL,
            ]),
          ],
          hints: [
            "A pass with no swaps means every neighbour is already in order, so the whole list is sorted.",
            "[break](/reference/break) leaves the loop it is in, so it must sit in the outer loop, after the inner loop has finished. Declare the flag with [let](/reference/let) inside the outer loop so every pass starts again with `false`. On sorted bars, this changes the [time complexity](/reference/time-complexity) from O(n²) to O(n). See the Counting the work step.",
            "for (let end = values.length - 1; end > 0; end--) {\n  let swapped = _____;\n  for (let i = 0; i < end; i++) {\n    // ... compare, and when you swap:\n    swapped = ____;\n  }\n  if (!_______) {\n    _____;\n  }\n}",
          ],
        },
      ],
      filesAfter: files("after/count-the-work"),
    },
    {
      id: "two-more-sorts",
      title: "Two more sorts",
      summary: "Selection sort and insertion sort, and what makes a sort stable.",
      kind: "concept",
      body: mdx("steps/14-two-more-sorts.mdx"),
      example: {
        files: {
          "main.js":
            'const players = [\n  { name: "Ana", score: 3 },\n  { name: "Bo", score: 1 },\n  { name: "Cy", score: 3 },\n  { name: "Di", score: 1 },\n];\n\nfunction selectionByScore(list) {\n  const items = [...list];\n  for (let start = 0; start < items.length - 1; start++) {\n    let smallest = start;\n    for (let i = start + 1; i < items.length; i++) {\n      if (items[i].score < items[smallest].score) {\n        smallest = i;\n      }\n    }\n    [items[start], items[smallest]] = [items[smallest], items[start]];\n  }\n  return items;\n}\n\nfunction insertionByScore(list) {\n  const items = [...list];\n  for (let next = 1; next < items.length; next++) {\n    let i = next;\n    while (i > 0 && items[i - 1].score > items[i].score) {\n      [items[i - 1], items[i]] = [items[i], items[i - 1]];\n      i--;\n    }\n  }\n  return items;\n}\n\nconst show = (items) => items.map((p) => `${p.name} ${p.score}`).join(", ");\nconsole.log(`Start:     ${show(players)}`);\nconsole.log(`Selection: ${show(selectionByScore(players))}`);\nconsole.log(`Insertion: ${show(insertionByScore(players))}`);\n',
        },
        mode: "console",
        entry: "main.js",
      },
    },
    {
      id: "more-sorts",
      title: "More sorts",
      summary:
        "Write selection sort and insertion sort, and let the picker choose between all three.",
      kind: "practice",
      body: mdx("steps/15-more-sorts.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "selection-sort",
          text: 'Write `selectionSort(values, onStep = () => {})`. For each `start` from 0 to the second-last index, find the index `smallest` of the smallest number from `start` onwards, calling `onStep("compare", smallest, i)` before each comparison. If `smallest` is not `start`, swap them and call `onStep("swap", start, smallest)`. Return `values`. Then add a lookup object `SORTS` with the entries `bubble` and `selection`, each `{ name, sort, stable }`; add `algorithm: "bubble"` to `state`; make Sort keep `algorithmSelect.value` in `state.algorithm` and record with that entry\'s `sort`; and when the last step is shown, display `Selection sort finished in 75 steps. It is not stable.` (the name, the count, and stable or not stable).',
          checks: [
            call(
              "selectionSort",
              [[29, 10, 14, 37, 13]],
              [10, 13, 14, 29, 37],
              "`selectionSort` should return the numbers from smallest to largest.",
            ),
            call(
              "selectionSort",
              [[2, 2, 1]],
              [1, 2, 2],
              "`selectionSort` should cope with equal numbers.",
            ),
            text(
              "#comparisons",
              "Comparisons: 66",
              "With Selection sort chosen, every position should be compared with every later one, whatever the order of the bars.",
              [choose("#algorithm", "selection"), SORT, FULL],
            ),
            text(
              "#swaps",
              "Swaps: 9",
              "Selection sort should make at most one swap per pass, and none when the smallest number is already in place.",
              [choose("#algorithm", "selection"), SORT, FULL],
            ),
            text(
              "#status",
              "Selection sort finished in 75 steps. It is not stable.",
              "When selection sort finishes, the status line should name it, give the number of steps and say that it is not stable, worded like the example in the task.",
              [choose("#algorithm", "selection"), SORT, FULL],
            ),
            text(
              "#status",
              "Bubble sort finished in 83 steps. It is stable.",
              "With Bubble sort chosen, the status line should name bubble sort and say that it is stable.",
              [SORT, FULL],
            ),
          ],
          hints: [
            "Selection sort is two loops: the inner one only remembers where the smallest number is; the one swap happens after it, in the outer loop.",
            "[Selection sort](/reference/selection-sort) only remembers where the smallest number is until the pass ends. A [lookup object](/reference/lookup-object) turns the picker's value into the right function: `SORTS[algorithmSelect.value].sort`. Functions are values, so an object can hold them like any other. See the Two more sorts step and [Sorting algorithms](/lessons/algorithms/sorting-algorithms).",
            'function selectionSort(values, onStep = () => {}) {\n  for (let start = 0; start < values.length - 1; start++) {\n    let smallest = _____;\n    for (let i = start + 1; i < values.length; i++) {\n      onStep("compare", ________, i);\n      if (values[i] < values[smallest]) {\n        smallest = _;\n      }\n    }\n    if (smallest !== start) {\n      swap(values, start, ________);\n      onStep("swap", start, smallest);\n    }\n  }\n  return values;\n}\n\nconst SORTS = {\n  bubble: { name: "Bubble sort", sort: __________, stable: true },\n  selection: { name: "Selection sort", sort: _____________, stable: _____ },\n};',
          ],
        },
        {
          id: "insertion-sort",
          text: 'Write `insertionSort(values, onStep = () => {})`. For each `next` from 1 to the last index, start `i` at `next`; while `i > 0`, call `onStep("compare", i - 1, i)`, then `break` if `values[i - 1] <= values[i]`; otherwise swap the two, call `onStep("swap", i - 1, i)` and take 1 off `i`. Return `values`, and add an `insertion` entry to `SORTS`.',
          checks: [
            call(
              "insertionSort",
              [[29, 10, 14, 37, 13]],
              [10, 13, 14, 29, 37],
              "`insertionSort` should return the numbers from smallest to largest.",
            ),
            call(
              "insertionSort",
              [[1, 2, 3, 4]],
              [1, 2, 3, 4],
              "`insertionSort` should leave a sorted list as it is.",
            ),
            text(
              "#comparisons",
              "Comparisons: 34",
              "Insertion sort should compare each new bar only with the bars it still has to pass, and stop at the first one that is not bigger.",
              [choose("#algorithm", "insertion"), SORT, FULL],
            ),
            text(
              "#swaps",
              "Swaps: 27",
              "Insertion sort should swap each new bar one place to the left until it is in place.",
              [choose("#algorithm", "insertion"), SORT, FULL],
            ),
            text(
              "#status",
              "Insertion sort finished in 61 steps. It is stable.",
              "When insertion sort finishes, the status line should name it and say that it is stable.",
              [choose("#algorithm", "insertion"), SORT, FULL],
            ),
          ],
          hints: [
            "The new bar walks left one swap at a time, and stops at the first bar that is not bigger than it. That comparison still counts, so record it before you decide.",
            "A [while loop](/reference/while-loop) suits a walk whose length you do not know in advance; [break](/reference/break) ends it early. Using `<=` (not `<`) to stop keeps equal numbers in their original order, which is what makes [insertion sort](/reference/insertion-sort) a [stable sort](/reference/stable-sort). See the Two more sorts step.",
            'function insertionSort(values, onStep = () => {}) {\n  for (let next = 1; next < values.length; next++) {\n    let i = ____;\n    while (i > 0) {\n      onStep("compare", i - 1, i);\n      if (values[i - 1] __ values[i]) {\n        break;\n      }\n      swap(values, i - 1, _);\n      onStep("swap", i - 1, i);\n      i__;\n    }\n  }\n  return values;\n}\n\n// in SORTS:\ninsertion: { name: "Insertion sort", sort: _____________, stable: ____ },',
          ],
        },
      ],
      filesAfter: files("after/more-sorts"),
    },
    {
      id: "changing-the-pace",
      title: "Changing the pace",
      summary: "Restart an interval with a new delay, and stop it from anywhere through state.",
      kind: "concept",
      body: mdx("steps/16-changing-the-pace.mdx"),
      example: { files: files("examples/changing-the-pace"), mode: "dom" },
    },
    {
      id: "controls",
      title: "Speed and New bars",
      summary: "Change the speed while a sort plays, and let New bars stop a running sort.",
      kind: "practice",
      body: mdx("steps/17-controls.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "live-speed",
          text: "Move the two lines that start the interval out of the Sort listener into a function `play()`, and call `play()` there instead. When `speedSelect` changes while a sort is playing (`state.timer` is not `null`), call `play()` again so that the new speed counts at once.",
          checks: [
            text(
              "#comparisons",
              "Comparisons: 4",
              "A new speed should count at once: 2 steps at Medium, then 5 more at Fast in the next 200 milliseconds.",
              [SORT, steps(2), choose("#speed", "40"), wait(200)],
            ),
            text(
              "#swaps",
              "Swaps: 3",
              "After the speed change, the swaps should keep up with the faster pace too.",
              [SORT, steps(2), choose("#speed", "40"), wait(200)],
            ),
            value(
              "state.timer",
              null,
              "Changing the speed while nothing is playing should not start the interval.",
              [choose("#speed", "40"), wait(1000)],
            ),
          ],
          hints: [
            "`play()` is the only place that starts the interval, and it always clears the old one first. The `change` listener only calls it while a sort is running.",
            "A running [interval](/reference/interval) keeps the delay it was started with, so a new speed means `clearInterval` and a new `setInterval`. The `change` [event](/reference/event) fires when the learner picks another option. See the Changing the pace step.",
            'function play() {\n  clearInterval(state._____);\n  state.timer = setInterval(showNextStep, Number(speedSelect._____));\n}\n\nspeedSelect.addEventListener("______", () => {\n  if (state.timer !== ____) {\n    ____();\n  }\n});',
          ],
        },
        {
          id: "new-bars-stops",
          text: "Write `stopPlaying()`, which calls `clearInterval(state.timer)` and sets `state.timer` to `null`, and use it where `showNextStep` stops after the last step. Make New bars call `stopPlaying()` first, then reset `steps` to `[]`, `position` to 0, `current` to `null` and both counters to 0, render, and show `New bars are ready. Press Sort to start.`",
          checks: [
            height(
              1,
              "222px",
              "New bars during a sort should stop it, so the new bars stay on screen instead of being replaced by old steps.",
              [SORT, steps(2), NEW_BARS, FULL],
            ),
            value(
              "state.timer",
              null,
              "New bars should stop the interval and set `state.timer` back to `null`.",
              [SORT, steps(2), NEW_BARS],
            ),
            text(
              "#comparisons",
              "Comparisons: 0",
              "The counts should start again from 0 for the new bars.",
              [SORT, steps(2), NEW_BARS],
            ),
            text(
              "#status",
              "New bars are ready. Press Sort to start.",
              "After New bars, the status line should invite a new sort, worded like the task.",
              [NEW_BARS],
            ),
          ],
          hints: [
            "Without `stopPlaying()`, the interval keeps running after New bars and copies old steps over the new numbers.",
            "Every piece of [state](/reference/state) that belongs to the old sort goes back to its starting value, so the next `render` shows a clean page. See the Changing the pace step.",
            'function stopPlaying() {\n  clearInterval(state._____);\n  state.timer = ____;\n}\n\nnewBarsButton.addEventListener("click", () => {\n  ___________();\n  state.values = randomValues(COUNT);\n  state.steps = __;\n  state.position = _;\n  state.current = ____;\n  state.comparisons = 0;\n  state.swaps = 0;\n  statusLine.textContent = "New bars are ready. Press Sort to start.";\n  render(state);\n});',
          ],
        },
      ],
      filesAfter: files("after/controls"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "Three sorts, recorded steps, a timed replay and the cost of sorting.",
      kind: "recap",
      body: mdx("steps/18-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your visualizer further.",
      kind: "recap",
      body: mdx("steps/19-next-steps.mdx"),
    },
  ],
  extensions: [
    "Add a fourth algorithm to SORTS, such as a merge sort that reports each value it writes, and give the step type its own colour.",
    "Add a Step button that shows exactly one recorded step while the sort is paused, so you can walk through a sort at your own pace.",
    "Make the ties visible: give each bar a small label with its number, and a second colour for bars that share a value, then compare where the two 12s end up after each sort.",
  ],
});
