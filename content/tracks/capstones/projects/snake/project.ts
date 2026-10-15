import { defineProject, files, mdx } from "@/lib/content/define";

/**
 * Capstone: every practice step is a milestone that states requirements and acceptance checks
 * (DECISIONS.md, "Milestone 11 — capstones"). The page (index.html) is given whole and locked;
 * main.js keeps its title and settings (lines 1-9) locked.
 *
 * The board is a dom grid of 400 `.cell` divs with `data-x` / `data-y`, not hoist/grid: `dom`
 * and `value` checks can replay key presses and clock ticks, `helperCalls` checks cannot.
 *
 * `fakeClock` makes the game loop repeatable: time only passes in `wait` events, and a bare
 * `setInterval` does not run while a check settles. The snake moves every 200 ms, starting
 * 200 ms after the page loads, so `wait(700)` is three moves. Waits end between ticks.
 *
 * `seed` 119870 fixes Math.random. With the food rule of milestone 4 (free cells in reading
 * order, one `Math.floor(Math.random() * free.length)` pick per placement), the first three
 * foods all land on row 10, straight ahead of the snake: (14, 10), (16, 10) and (18, 10). So
 * a snake that never turns eats at 800, 1200 and 1600 ms, reaches level 2 (180 ms per move)
 * after the third, and hits the right wall with a score of 3 (at 1960 ms, or 2000 ms before
 * milestone 9). The high score starts as "1" in storage, so that crash beats it.
 */
const SEED = 119870;
const SIZE = 20;

type Cell = { x: number; y: number };
type UserAction =
  | { type: "keydown"; selector: string; key: string }
  | { type: "click"; selector: string }
  | { type: "wait"; ms: number };

const key = (k: string): UserAction => ({ type: "keydown", selector: "body", key: k });
const wait = (ms: number): UserAction => ({ type: "wait", ms });
const click = (selector: string): UserAction => ({ type: "click", selector });
const UP = key("ArrowUp");
const DOWN = key("ArrowDown");
const LEFT = key("ArrowLeft");
const SPACE = key(" ");
/** Long enough for a snake that never turns to eat three foods and hit the right wall. */
const CRASH = [wait(2500)];

const START: Cell[] = [
  { x: 10, y: 10 },
  { x: 9, y: 10 },
  { x: 8, y: 10 },
];

/** The board cell at (x, y). */
const at = (x: number, y: number) => `#board .cell[data-x="${x}"][data-y="${y}"]`;

/** Every cell of the board in reading order, except `skip`: a snake that fills the board. */
const allBut = (...skip: Cell[]): Cell[] => {
  const cells: Cell[] = [];
  for (let y = 0; y < SIZE; y++) {
    for (let x = 0; x < SIZE; x++) {
      if (!skip.some((c) => c.x === x && c.y === y)) cells.push({ x, y });
    }
  }
  return cells;
};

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

/** main.js lines 1-9 (title and settings) and the whole page stay locked. */
const locked = [
  { file: "main.js", fromLine: 1, toLine: 9 },
  { file: "index.html", fromLine: 1, toLine: 42 },
];

export default defineProject({
  slug: "snake",
  track: "capstones",
  title: "Snake",
  pitch:
    "Build the classic snake game on your own, from a list of requirements. A snake glides across a 20 by 20 board, you steer it with the arrow keys, and every piece of food it eats makes it longer and faster. You decide how to model the game: the state, a game loop on a timer, pure functions for moves and collisions, a fair way to place food, a high score that survives a reload, pause and restart. Ten milestones each state what the game must do and how it will be tested, and you write every line yourself.",
  minutes: 210,
  access: "free",
  kind: "capstone",
  concepts: [
    "game-loop",
    "set-interval",
    "keyboard-events",
    "render-from-state",
    "pure-functions",
    "collision-detection",
    "local-storage",
  ],
  prerequisites: [
    "decisions-and-loops/nested-loops",
    "functions/pure-functions",
    "arrays-and-objects/map-filter-find",
    "arrays-and-objects/destructuring-and-spread",
    "arrays-and-objects/nested-data",
    "the-dom/creating-and-removing",
    "the-dom/text-attributes-classes",
    "the-dom/events",
    "the-dom/timers-and-animation",
    "the-dom/local-storage",
    "the-dom/rendering-from-state",
    "objects-and-classes/immutability",
  ],
  mode: "dom",
  entry: "index.html",
  helpers: [],
  seed: SEED,
  fakeClock: true,
  storage: { "snake-best": "1" },
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "How a capstone works, and the game you are about to build.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Play the finished game, and read the plan of ten milestones.",
      kind: "concept",
      body: mdx("steps/02-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "dom" },
    },
    {
      id: "board-and-snake",
      title: "Milestone 1: The board and the snake",
      summary: "A 20 by 20 board of cells, and a three-cell snake drawn from state.",
      kind: "practice",
      body: mdx("steps/03-board-and-snake.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "build-the-board",
          text: "Fill `#board` with 400 `.cell` elements in reading order, each with `data-x` and `data-y`, drawn by a `render()` function.",
          checks: [
            dom(
              "#board .cell",
              { count: 400 },
              "The board should hold one `.cell` for each of its 20 by 20 squares.",
            ),
            dom(
              "#board .cell:nth-child(1)",
              { attribute: { name: "data-x", value: "0" } },
              "The first cell should be column 0, with its column in `data-x`.",
            ),
            dom(
              "#board .cell:nth-child(21)",
              { attribute: { name: "data-y", value: "1" } },
              "The cells should go in reading order: the 21st cell starts row 1, with its row in `data-y`.",
            ),
            dom(
              "#board .cell:nth-child(400)",
              { attribute: { name: "data-x", value: "19" } },
              "The last cell should be column 19 of the bottom row.",
            ),
          ],
          hints: [
            "Two loops, one inside the other: rows on the outside, columns on the inside, so the cells come out in reading order.",
            "[createElement](/reference/create-element) makes a cell and `append` adds it. Numbers stored in a [data attribute](/reference/dataset) come back as text. See [Creating and removing elements](/lessons/the-dom/creating-and-removing).",
            "Think of `render()` as the only function that knows what the page looks like. For now it can empty the board and build every cell again; milestone 10 makes it faster.",
          ],
        },
        {
          id: "draw-the-snake",
          text: "Keep the game in a top-level `state` object whose `snake` is the starting snake from the requirements, and let `render()` mark its cells with `snake`, and its head with `head` too.",
          checks: [
            value(
              "state.snake",
              START,
              "`state.snake` should list the snake's cells head first, as `{ x, y }` objects: (10, 10), (9, 10) and (8, 10).",
            ),
            dom(
              "#board .cell.snake",
              { count: 3 },
              "Every cell of the snake, and only those, should have the class `snake`.",
            ),
            dom(
              "#board .cell.head",
              { count: 1 },
              "Exactly one cell, the head, should have the class `head`.",
            ),
            dom(at(10, 10), { class: "head" }, "The head should be drawn at column 10, row 10."),
            dom(at(8, 10), { class: "snake" }, "The tail should be drawn at column 8, row 10."),
          ],
          hints: [
            "Decide on the data first: an array of `{ x, y }` objects, head first. Then ask, for every cell, whether the snake covers it.",
            'This is [state](/reference/state) and [render](/reference/render): the page is drawn from the data, never edited by hand. `some` answers "does any part match?". See [Rendering from state](/lessons/the-dom/rendering-from-state).',
            "Comparing two cells comes up again and again in this game. A tiny helper that says whether two `{ x, y }` objects are the same cell will pay for itself many times.",
          ],
        },
      ],
      filesAfter: files("after/board-and-snake"),
    },
    {
      id: "on-the-move",
      title: "Milestone 2: On the move",
      summary: "Pure functions for one step, and a game loop that moves the snake.",
      kind: "practice",
      body: mdx("steps/04-on-the-move.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "pure-moves",
          text: "Write the pure functions `nextHead(head, direction)` and `moveSnake(snake, direction, grow)`.",
          checks: [
            call(
              "nextHead",
              [
                { x: 10, y: 10 },
                { x: 1, y: 0 },
              ],
              { x: 11, y: 10 },
              "`nextHead` should return the cell one step from the head in the direction given.",
            ),
            call(
              "nextHead",
              [
                { x: 0, y: 5 },
                { x: 0, y: -1 },
              ],
              { x: 0, y: 4 },
              "Moving up should make `y` one smaller, since row 0 is the top row.",
            ),
            call(
              "moveSnake",
              [START, { x: 0, y: -1 }, false],
              [
                { x: 10, y: 9 },
                { x: 10, y: 10 },
                { x: 9, y: 10 },
              ],
              "`moveSnake` should return the snake one step on: a new head in front, and the last cell gone.",
            ),
            call(
              "moveSnake",
              [START, { x: 1, y: 0 }, true],
              [
                { x: 11, y: 10 },
                { x: 10, y: 10 },
                { x: 9, y: 10 },
                { x: 8, y: 10 },
              ],
              "When `grow` is true, `moveSnake` should keep the last cell, so the snake gets one cell longer.",
            ),
          ],
          hints: [
            "A move adds one cell at the front and, usually, drops one at the back. The middle of the snake does not change.",
            "A [pure function](/reference/pure-function) returns a new value and never changes its arguments. [Spread syntax](/reference/spread-syntax) and `slice` build new arrays. See [Pure functions and side effects](/lessons/functions/pure-functions).",
            "Let `moveSnake` build on `nextHead` instead of repeating the arithmetic. Keep both free of `state` and the page, so they are easy to test on their own.",
          ],
        },
        {
          id: "game-loop",
          text: "Add `direction` to the state and move the snake one step every `START_SPEED` milliseconds with `setInterval`, redrawing after each move.",
          checks: [
            value(
              "state.snake[0]",
              { x: 10, y: 10 },
              "The snake should wait for the first tick before it moves.",
            ),
            value(
              "state.snake",
              [
                { x: 13, y: 10 },
                { x: 12, y: 10 },
                { x: 11, y: 10 },
              ],
              "After three ticks (a little over 600 ms) the snake should have moved three cells to the right, still three cells long.",
              [wait(700)],
            ),
            dom(
              at(13, 10),
              { class: "head" },
              "The page should follow the state: after three ticks the head is drawn three cells further right.",
              [wait(700)],
            ),
            dom(
              "#board .cell.snake",
              { count: 3 },
              "The tail should follow the head, so only three cells are `snake` after the moves.",
              [wait(700)],
            ),
          ],
          hints: [
            "One function, called on a timer, does one step of the game: work out the new snake, store it, redraw.",
            "`setInterval(fn, ms)` calls a [callback](/reference/callback) every `ms` milliseconds until it is stopped. See [Timers and animation frames](/lessons/the-dom/timers-and-animation).",
            "Keep the id that `setInterval` returns in a variable now. Later milestones need to stop the loop and start it again.",
          ],
        },
      ],
      filesAfter: files("after/on-the-move"),
    },
    {
      id: "steering",
      title: "Milestone 3: Steering",
      summary: "Arrow keys turn the snake, but it can never reverse into itself.",
      kind: "practice",
      body: mdx("steps/05-steering.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "no-reversing",
          text: "Write the pure function `isOpposite(a, b)`, which says whether two directions point exactly opposite ways.",
          checks: [
            call(
              "isOpposite",
              [
                { x: 1, y: 0 },
                { x: -1, y: 0 },
              ],
              true,
              "Right and left are opposite directions.",
            ),
            call(
              "isOpposite",
              [
                { x: 0, y: -1 },
                { x: 0, y: 1 },
              ],
              true,
              "Up and down are opposite directions.",
            ),
            call(
              "isOpposite",
              [
                { x: 1, y: 0 },
                { x: 0, y: 1 },
              ],
              false,
              "Right and down are not opposite: that is a quarter turn.",
            ),
            call(
              "isOpposite",
              [
                { x: 0, y: 1 },
                { x: 0, y: 1 },
              ],
              false,
              "A direction is not opposite to itself.",
            ),
          ],
          hints: [
            "Write the four directions as `{ x, y }` steps and look at what opposite pairs have in common.",
            "Two directions are opposite when each part of one is the negative of the same part of the other. Return the [boolean](/reference/boolean) straight from the comparison. See [Booleans and comparisons](/lessons/decisions-and-loops/booleans-and-comparisons).",
            "Avoid listing all pairs by hand: one rule about `x` and one about `y`, joined with `&&`, covers every case.",
          ],
        },
        {
          id: "arrow-keys",
          text: "Listen for arrow keys on the page and turn the snake on its next move, ignoring any key that would reverse it, even two quick keys within one tick.",
          checks: [
            value(
              "state.snake[0]",
              { x: 10, y: 9 },
              "Pressing the up arrow should make the next move go up a row.",
              [UP, wait(300)],
            ),
            value(
              "state.snake[0]",
              { x: 9, y: 11 },
              "Down and then left, one tick apart, should turn the snake twice.",
              [DOWN, wait(300), LEFT, wait(200)],
            ),
            value(
              "state.snake[0]",
              { x: 11, y: 10 },
              "Pressing left while the snake moves right should be ignored: the snake cannot reverse.",
              [LEFT, wait(300)],
            ),
            value(
              "state.snake[0]",
              { x: 10, y: 9 },
              "Up and then left within the same tick should not fold the snake back on itself: only up counts, because left is opposite to the way it last moved.",
              [UP, LEFT, wait(300)],
            ),
          ],
          hints: [
            "Separate two ideas: the way the snake moved last, and the way it will move next. A key changes the second; a tick copies it into the first.",
            "A `keydown` [event listener](/reference/event-listener) on `document` hears every key, and `event.key` names it (`ArrowUp`, ...). [preventDefault](/reference/prevent-default) stops the arrows from scrolling the page. See [Events and listeners](/lessons/the-dom/events).",
            "Map key names to direction objects in one lookup object, so the listener needs no `if` per key. Compare a new direction with the last move, not with the last key.",
          ],
        },
      ],
      filesAfter: files("after/steering"),
    },
    {
      id: "food",
      title: "Milestone 4: Food",
      summary: "Place food on a random free cell, fairly and repeatably.",
      kind: "practice",
      body: mdx("steps/06-food.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "free-cells",
          text: "Write `freeCells(snake)`, the cells the snake does not cover in reading order, and `placeFood(snake)`, which picks one of them at random.",
          checks: [
            call(
              "freeCells",
              [allBut({ x: 3, y: 7 }, { x: 15, y: 2 })],
              [
                { x: 15, y: 2 },
                { x: 3, y: 7 },
              ],
              "`freeCells` should return every cell the snake does not cover, row by row from the top, left to right in each row.",
            ),
            call(
              "placeFood",
              [allBut({ x: 19, y: 19 })],
              { x: 19, y: 19 },
              "`placeFood` should only ever pick a free cell: with one free cell left, it must pick that one.",
            ),
            call(
              "placeFood",
              [allBut({ x: 0, y: 0 })],
              { x: 0, y: 0 },
              "`placeFood` should be able to pick the very first cell too.",
            ),
          ],
          hints: [
            "`freeCells` walks the whole board, like `render()` does, and keeps the cells that are not part of the snake.",
            "`Math.floor(Math.random() * n)` is a whole number from 0 to `n - 1`, a valid [index](/reference/index) into a list of `n` items. See [Creating and indexing arrays](/lessons/arrays-and-objects/creating-arrays).",
            "Picking from the free cells, instead of guessing random cells until one is free, never loops for long and uses exactly one random number per food. That is also what makes the checks repeatable.",
          ],
        },
        {
          id: "place-the-food",
          text: "Add `food` to the state with `placeFood` when the game starts, and draw it with the class `food`.",
          checks: [
            value(
              "state.food",
              { x: 14, y: 10 },
              "`state.food` should be placed by `placeFood` when the game starts. Checks fix the random numbers, so with the rule in the requirements the food always lands on the same cell.",
            ),
            dom(
              "#board .cell.food",
              { count: 1 },
              "Exactly one cell should have the class `food`.",
            ),
            dom(
              at(14, 10),
              { class: "food" },
              "The cell in `state.food` should be the one drawn with the class `food`.",
            ),
          ],
          hints: [
            "The food is part of the game's data, so it belongs in `state`. `render()` decides which cell shows it.",
            "Use `Math.random` only inside `placeFood`, and call it once when the game starts, so the [state](/reference/state) holds the result. See [Rendering from state](/lessons/the-dom/rendering-from-state).",
            "If the food lands somewhere else in the checks, look for a second `Math.random()` call, or a different order of free cells: both change which cell the fixed random numbers pick.",
          ],
        },
      ],
      filesAfter: files("after/food"),
    },
    {
      id: "eating",
      title: "Milestone 5: Eating",
      summary: "The snake grows and scores when its head reaches the food.",
      kind: "practice",
      body: mdx("steps/07-eating.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "grow-and-score",
          text: "When the head moves onto the food, grow the snake by one cell, add 1 to `state.score`, place new food and show the score in `#score`, like `Score: 4`.",
          checks: [
            value("state.score", 0, "`state.score` should start at 0."),
            dom(
              "#score",
              { text: "Score: 0" },
              "The score line should show `Score: 0` at the start.",
            ),
            value(
              "state.snake.length",
              4,
              "After the head reaches the food, the snake should be one cell longer.",
              [wait(900)],
            ),
            value("state.score", 1, "Eating the food should add 1 to `state.score`.", [wait(900)]),
            dom(
              "#score",
              { text: "Score: 1" },
              "The score line should show the new score after the snake eats.",
              [wait(900)],
            ),
            value(
              "state.food",
              { x: 16, y: 10 },
              "Eaten food should be replaced by new food from `placeFood`, on a free cell of the longer snake.",
              [wait(900)],
            ),
            dom(
              "#board .cell.food",
              { count: 1 },
              "There should still be exactly one food on the board after eating.",
              [wait(900)],
            ),
          ],
          hints: [
            "Work out the new head first, then decide: does it land on the food? That one answer decides whether the snake grows, the score changes and new food appears.",
            "`moveSnake` already takes `grow`. Place the new food for the snake as it is after the move, so it cannot land on the new head. See [Rendering from state](/lessons/the-dom/rendering-from-state).",
            "Keep the tick in a clear order: compute, change the state, render. The score line is drawn by `render()` like everything else.",
          ],
        },
      ],
      filesAfter: files("after/eating"),
    },
    {
      id: "crashing",
      title: "Milestone 6: Crashing",
      summary: "Walls and the snake's own body end the game.",
      kind: "practice",
      body: mdx("steps/08-crashing.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "crash-rules",
          text: "Write the pure functions `hitsWall(cell)` and `hitsSelf(head, body)`.",
          checks: [
            call(
              "hitsWall",
              [{ x: -1, y: 5 }],
              true,
              "A cell left of column 0 is outside the board.",
            ),
            call(
              "hitsWall",
              [{ x: 20, y: 0 }],
              true,
              "Column 20 is outside the board: the columns go from 0 to 19.",
            ),
            call(
              "hitsWall",
              [{ x: 4, y: 20 }],
              true,
              "Row 20 is below the board: the rows go from 0 to 19.",
            ),
            call(
              "hitsWall",
              [{ x: 19, y: 19 }],
              false,
              "The bottom-right cell, (19, 19), is still on the board.",
            ),
            call(
              "hitsSelf",
              [
                { x: 5, y: 5 },
                [
                  { x: 5, y: 6 },
                  { x: 5, y: 5 },
                  { x: 6, y: 5 },
                ],
              ],
              true,
              "`hitsSelf` should be true when the head shares a cell with any part of the body.",
            ),
            call(
              "hitsSelf",
              [
                { x: 5, y: 4 },
                [
                  { x: 5, y: 6 },
                  { x: 5, y: 5 },
                ],
              ],
              false,
              "`hitsSelf` should be false when the head is on a cell of its own.",
            ),
          ],
          hints: [
            "Each function answers one yes-or-no question about cells, so each can be a single `return` of a condition.",
            "Combine conditions with [logical operators](/reference/logical-operator): `||` when any one of them is enough. `some` asks whether any item of an array matches. See [map, filter and find](/lessons/arrays-and-objects/map-filter-find).",
            "Use `SIZE`, not 20, so the rules still hold if the board ever changes size. Reuse your same-cell helper in `hitsSelf`.",
          ],
        },
        {
          id: "game-over",
          text: 'When a move would hit a wall or the body, end the game: keep the snake where it was, stop the loop, set `state.status` to `"over"` and show the game-over message in `#status`.',
          checks: [
            value("state.status", "playing", '`state.status` should start as `"playing"`.'),
            dom(
              "#status",
              { text: "Use the arrow keys to steer." },
              "While the game is on, the status line should show the steering message from the requirements.",
            ),
            value(
              "state.status",
              "over",
              "Running into the right wall should end the game.",
              CRASH,
            ),
            value(
              "state.snake[0]",
              { x: 19, y: 10 },
              "The move into the wall should not happen: the head stays on the last cell of the board.",
              CRASH,
            ),
            value(
              "state.snake[0]",
              { x: 19, y: 10 },
              "After the crash the loop should stop, so the snake stays still.",
              [...CRASH, wait(2000)],
            ),
            dom(
              "#status",
              { text: "Game over! Press Restart to play again." },
              "After a crash the status line should show the game-over message from the requirements.",
              CRASH,
            ),
            value(
              "state.snake[0]",
              { x: 10, y: 0 },
              "Steering straight up should end the game at the top wall, with the head on row 0.",
              [UP, wait(2500)],
            ),
          ],
          hints: [
            "Check the new head before you store the move. If it crashes, end the game and leave the tick early.",
            "`clearInterval` with the loop's id stops it. A status in the [state](/reference/state), with one message per status, keeps `render()` in charge of the text. An [early return](/reference/early-return) skips the rest of the tick.",
            "Check the body after the move, not before: the tail moves out of the way on a normal step, so the head may follow it into that cell.",
          ],
        },
      ],
      filesAfter: files("after/crashing"),
    },
    {
      id: "high-score",
      title: "Milestone 7: A high score that lasts",
      summary: "Keep the best score in localStorage and show it.",
      kind: "practice",
      body: mdx("steps/09-high-score.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "show-the-best",
          text: "Read the best score saved under `BEST_KEY` when the game starts, keep it in `state.best` (0 when nothing valid is saved) and show it in `#best`, like `Best: 12`.",
          checks: [
            value(
              "state.best",
              1,
              "`state.best` should be read from localStorage when the game starts, as a number. The checks start with a best score of 1 saved.",
            ),
            dom(
              "#best",
              { text: "Best: 1" },
              "The best line should show the saved best score when the game starts.",
            ),
          ],
          hints: [
            "Reading the saved score is a small job of its own: get the text, turn it into a number, fall back to 0.",
            "[localStorage](/reference/local-storage) stores text, and `getItem` returns `null` for a key that was never set. `Number(...)` turns text into a number. See [Saving data with localStorage](/lessons/the-dom/local-storage).",
            "Decide what counts as valid (a whole number above 0) and treat everything else as no score, so a bad saved value cannot break the game.",
          ],
        },
        {
          id: "save-the-best",
          text: "When a game ends with a score above the best, update `state.best`, save it under `BEST_KEY` and show it. A lower score never replaces the best.",
          checks: [
            {
              type: "storage",
              key: "snake-best",
              equals: "3",
              events: CRASH,
              message:
                "When the game ends with a new best score, it should be saved under `BEST_KEY`.",
            },
            dom(
              "#best",
              { text: "Best: 3" },
              "The best line should show the new best score as soon as the game ends.",
              CRASH,
            ),
            {
              type: "storage",
              key: "snake-best",
              equals: "1",
              events: [UP, wait(2500)],
              message: "A game that ends below the best score should leave the saved best alone.",
            },
          ],
          hints: [
            "There is exactly one moment when the best score can change: the moment the game ends.",
            "`localStorage.setItem(key, text)` saves a value; numbers are turned into text. See [Saving data with localStorage](/lessons/the-dom/local-storage) and [persistence](/reference/persistence).",
            "Compare before you save. Keep the best in the state as well, so `render()` can show it without reading storage on every frame.",
          ],
        },
      ],
      filesAfter: files("after/high-score"),
    },
    {
      id: "pause-and-restart",
      title: "Milestone 8: Pause and restart",
      summary: "Space and the Pause button pause the game; Restart starts a new one.",
      kind: "practice",
      body: mdx("steps/10-pause-and-restart.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "pause",
          text: 'Space and `#pause` toggle between `"playing"` and `"paused"`. A paused snake stays still and ignores arrow keys; the status line and the button text change.',
          checks: [
            value(
              "state.snake[0]",
              { x: 10, y: 10 },
              "After Space, the snake should stay where it is.",
              [SPACE, wait(1000)],
            ),
            value("state.status", "paused", 'Space should set `state.status` to `"paused"`.', [
              SPACE,
            ]),
            dom(
              "#status",
              { text: "Paused. Press Space to carry on." },
              "While paused, the status line should show the paused message from the requirements.",
              [SPACE],
            ),
            dom(
              "#pause",
              { text: "Resume" },
              "While paused, the Pause button should read `Resume`.",
              [SPACE],
            ),
            value(
              "state.snake[0]",
              { x: 10, y: 10 },
              "Clicking the Pause button should pause the game too.",
              [click("#pause"), wait(1000)],
            ),
            value(
              "state.snake[0]",
              { x: 12, y: 10 },
              "A second Space should carry on: two ticks later the snake has moved two cells.",
              [SPACE, wait(1000), SPACE, wait(500)],
            ),
            value(
              "state.snake[0]",
              { x: 11, y: 10 },
              "Arrow keys pressed while paused should be ignored.",
              [SPACE, UP, SPACE, wait(300)],
            ),
            dom(
              "#status",
              { text: "Game over! Press Restart to play again." },
              "Space should do nothing once the game is over.",
              [...CRASH, SPACE],
            ),
          ],
          hints: [
            "Pausing is a status, like game over. One function toggles it, and both Space and the button call that function.",
            '`clearInterval` stops the loop and a new `setInterval` starts it again. The Space key\'s `event.key` is a single space, `" "`. See [Timers and animation frames](/lessons/the-dom/timers-and-animation).',
            "Give the loop two small functions, one to start it and one to stop it. Starting should always stop any old loop first, so two loops can never run at once.",
          ],
        },
        {
          id: "restart",
          text: '`#restart` starts a new game at any time: the starting snake and direction, a score of 0, new food and the status `"playing"`, while the best score stays.',
          checks: [
            value(
              "state.snake",
              START,
              "After Restart, the snake should be the starting snake again.",
              [...CRASH, click("#restart")],
            ),
            value("state.score", 0, "After Restart, the score should be 0.", [
              ...CRASH,
              click("#restart"),
            ]),
            dom(
              "#status",
              { text: "Use the arrow keys to steer." },
              "After Restart, the game should be on again, with the steering message.",
              [...CRASH, click("#restart")],
            ),
            dom("#best", { text: "Best: 3" }, "Restart should keep the best score.", [
              ...CRASH,
              click("#restart"),
            ]),
            value(
              "state.snake[0]",
              { x: 13, y: 10 },
              "After Restart the snake should move again, one cell per tick.",
              [...CRASH, click("#restart"), wait(700)],
            ),
            value(
              "state.snake[0]",
              { x: 13, y: 10 },
              "Restarting during a game should not leave the old loop running: the snake should still move one cell per tick.",
              [wait(500), click("#restart"), wait(700)],
            ),
          ],
          hints: [
            "A new game is the same as the first game. Write one function that builds a fresh starting state, and use it both at the start and on Restart.",
            "A function that returns a new object is a small factory: every call gives a fresh [object](/reference/object), so nothing from the old game leaks in. Remember to keep `best`. See [Rendering from state](/lessons/the-dom/rendering-from-state).",
            "If the snake runs at double speed after a restart, two intervals are running. Stop the old loop before you start the new one.",
          ],
        },
      ],
      filesAfter: files("after/pause-and-restart"),
    },
    {
      id: "speeding-up",
      title: "Milestone 9: Speeding up",
      summary: "Every few points the snake gets faster, and the level shows it.",
      kind: "practice",
      body: mdx("steps/11-speeding-up.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "speed-for",
          text: "Write the pure function `speedFor(score)`: `START_SPEED`, minus `SPEED_STEP` for every full `POINTS_PER_LEVEL` points, but never below `MIN_SPEED`.",
          checks: [
            call("speedFor", [0], 200, "A score of 0 should give the starting speed."),
            call(
              "speedFor",
              [2],
              200,
              "The speed should not change until a full level of points is reached.",
            ),
            call("speedFor", [3], 180, "Each full level of points should take off one speed step."),
            call("speedFor", [8], 160, "Two full levels should take off two steps."),
            call(
              "speedFor",
              [40],
              80,
              "However high the score, the speed should never drop below `MIN_SPEED`.",
            ),
          ],
          hints: [
            "First work out how many full levels the score has reached, then the speed for that many levels, then apply the limit.",
            "`Math.floor` rounds down to a whole number, and `Math.max(a, b)` gives the larger of two numbers, which makes it a floor for a value. See [Numbers and arithmetic](/lessons/first-steps/numbers).",
            "Use the four locked settings, not the numbers they hold today, so changing a setting changes the game.",
          ],
        },
        {
          id: "speed-up",
          text: "Keep the delay in `state.speed`. After each meal, if `speedFor` gives a new speed, store it and restart the loop at that speed. Show the level in `#level`, like `Level 2`.",
          checks: [
            value("state.speed", 200, "`state.speed` should start at `START_SPEED`."),
            dom(
              "#level",
              { text: "Level 1" },
              "The level line should show `Level 1` at the start.",
            ),
            value(
              "state.speed",
              180,
              "After the third meal the score is 3, so `state.speed` should be one step faster.",
              [wait(1700)],
            ),
            dom(
              "#level",
              { text: "Level 2" },
              "After the third meal the level line should show level 2.",
              [wait(1700)],
            ),
            value(
              "state.snake[0]",
              { x: 19, y: 10 },
              "After speeding up, the loop should really run faster: the next move comes 180 ms after the third meal, not 200 ms.",
              [wait(1790)],
            ),
            value("state.speed", 200, "Restart should bring the speed back to the start.", [
              ...CRASH,
              click("#restart"),
            ]),
          ],
          hints: [
            "The speed only changes when the score changes, so the place where the snake eats is the place to check it.",
            "An [interval](/reference/interval) cannot change its delay. Stop it and start a new one with the new delay. See [Timers and animation frames](/lessons/the-dom/timers-and-animation).",
            "If your loop already has start and stop functions that read the delay from the state, speeding up is only two lines: store the speed, start the loop again.",
          ],
        },
      ],
      filesAfter: files("after/speeding-up"),
    },
    {
      id: "polish",
      title: "Milestone 10: Polish",
      summary: "Create the cells once, render only changes classes, and show the crash.",
      kind: "practice",
      body: mdx("steps/12-polish.mdx"),
      readOnly: locked,
      tasks: [
        {
          id: "build-once",
          text: "Create the 400 cells once, when the page loads. `render()` should only update what each cell shows, without creating elements.",
          checks: [
            {
              type: "structure",
              rule: "lacks",
              construct: { is: "methodCall", name: "createElement" },
              within: "render",
              message:
                "`render()` should not create elements any more: build the cells once, outside it, and let `render()` update them.",
            },
            dom(
              "#board .cell",
              { count: 400 },
              "The board should still hold exactly 400 cells after several moves, with none added or lost.",
              [wait(700)],
            ),
            dom(
              at(13, 10),
              { class: "head" },
              "The head should still move: after three ticks it is drawn three cells to the right.",
              [wait(700)],
            ),
            dom(at(11, 10), { class: "snake" }, "The body should still follow the head.", [
              wait(700),
            ]),
            dom(
              "#board .cell.head",
              { count: 1 },
              "A cell the head has left should lose the class `head`, so only one cell has it.",
              [wait(700)],
            ),
            dom(
              "#board .cell.snake",
              { count: 3 },
              "Cells the tail has left should lose the class `snake`.",
              [wait(700)],
            ),
          ],
          hints: [
            "Split drawing in two: building the board, which happens once, and showing the state on it, which happens on every tick.",
            "`classList.toggle(name, condition)` adds the class when the condition is true and removes it when it is false, so each cell can be brought up to date in one line per class. See [Text, attributes and classes](/lessons/the-dom/text-attributes-classes).",
            "Keep the cells in an array as you create them. `render()` can then loop over that array instead of searching the page.",
          ],
        },
        {
          id: "show-the-crash",
          text: "When the game is over, draw the head's cell with the class `crash` as well, so the player sees where the snake hit. No cell has `crash` while a game is on.",
          checks: [
            dom(
              "#board .cell.crash",
              { count: 0 },
              "While the game is on, no cell should have the class `crash`.",
            ),
            dom(
              at(19, 10),
              { class: "crash" },
              "After running into the right wall, the head's cell should have the class `crash`.",
              CRASH,
            ),
            dom(
              "#board .cell.crash",
              { count: 1 },
              "Only the head's cell should be marked with `crash`.",
              CRASH,
            ),
            dom("#board .cell.crash", { count: 0 }, "Restart should clear the crash mark.", [
              ...CRASH,
              click("#restart"),
            ]),
          ],
          hints: [
            "Nothing new needs storing: the head and the status are already in the state.",
            "A class that depends on two facts is one condition with `&&`. Because [render](/reference/render) reads the state, the mark comes and goes by itself. See [Rendering from state](/lessons/the-dom/rendering-from-state).",
            "Resist adding the class inside the crash code: let `render()` decide it, like every other class, so Restart clears it without extra work.",
          ],
        },
      ],
      filesAfter: files("after/polish"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "A whole game from state, pure functions, a timer and storage.",
      kind: "recap",
      body: mdx("steps/13-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your game further.",
      kind: "recap",
      body: mdx("steps/14-next-steps.mdx"),
    },
  ],
  extensions: [
    "Let the snake pass through the walls and come out on the other side, with a setting to switch between walls and wrap-around.",
    "Add obstacles: a few blocked cells per level that the snake must avoid and food must never land on.",
    "Add touch controls: swipe on the board, or four on-screen arrow buttons, so the game works on a phone.",
  ],
});
