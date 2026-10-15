import { defineProject, files, mdx } from "@/lib/content/define";

/** Every practice step keeps the title comments, the import, the colours and both mazes locked. */
const header = [{ file: "main.js", fromLine: 1, toLine: 46 }];

/**
 * Determinism. Nothing is random; the animation uses `setTimeout(..., index * DELAY)`. With
 * `fakeClock`, a settling run fires every pending one-shot timer, so the recorded grid calls of a
 * check run already hold the finished animation, and `gridHasPattern` sees the final picture.
 * The preview runs on the real clock, so the learner watches the search spread.
 *
 * First maze (15 x 9, goal (8, 6)): 84 open cells reachable; BFS that stops at the goal takes
 * 49 cells out of the queue, reaches 52 (51 parents) and finds a 19-cell path (18 steps).
 * Second maze (19 x 11, goal (17, 6)): BFS reaches 81 cells, path 36 cells (35 steps); the
 * same search with a stack (pop) reaches 48 cells and finds a 42-cell path (41 steps).
 * Patterns below were generated from the solution's own algorithm.
 */

/** Grid colours as letters for `gridHasPattern`; "." is an empty cell. */
const LEGEND = {
  W: "dimgray",
  S: "seagreen",
  G: "crimson",
  F: "khaki",
  V: "lightblue",
  P: "gold",
};

const MAZE1 = [
  "S....W.........",
  ".WWW.W.WWWWW.W.",
  ".W...W.W...W.W.",
  ".W.WWW.W.W.W.W.",
  "...W.....W...W.",
  ".W.W.WWWWWWW.W.",
  ".W...W..G..W...",
  ".WWWWW.WWW.WWW.",
  "...............",
];
const NEIGHBOURS1 = [
  "SF...W.........",
  "FWWW.W.WWWWW.W.",
  ".W...W.W...W.W.",
  ".W.WWW.W.W.W.W.",
  "...W.....W...W.",
  ".W.W.WWWWWWW.W.",
  ".W...W..G..W...",
  ".WWWWW.WWW.WWW.",
  "...............",
];
const FLOOD1 = [
  "SVVVVWVVVVVVVVV",
  "VWWWVWVWWWWWVWV",
  "VWVVVWVWVVVWVWV",
  "VWVWWWVWVWVWVWV",
  "VVVWVVVVVWVVVWV",
  "VWVWVWWWWWWWVWV",
  "VWVVVWVVGVVWVVV",
  "VWWWWWVWWWVWWWV",
  "VVVVVVVVVVVVVVV",
];
const PATH1 = [
  "SVVVVWV........",
  "PWWWVWVWWWWW.W.",
  "PWVVVWVWV..W.W.",
  "PWVWWWVWVW.W.W.",
  "PVVWVVVVVW...W.",
  "PWVWVWWWWWWW.W.",
  "PWVVVWPPG..W...",
  "PWWWWWPWWW.WWW.",
  "PPPPPPPVVV.....",
];
/** The cells explored before the goal; "#" (any colour) where the path is painted later in the same step. */
const STOP1 = PATH1.map((row) => row.replaceAll("P", "#"));
const ANIM1 = [
  "SVVVVWVF.......",
  "PWWWVWVWWWWW.W.",
  "PWVVVWVWVF.W.W.",
  "PWVWWWVWVW.W.W.",
  "PVVWVVVVVW...W.",
  "PWVWVWWWWWWW.W.",
  "PWVVVWPPG..W...",
  "PWWWWWPWWW.WWW.",
  "PPPPPPPVVVF....",
];
const ANIM2 = [
  "SVVVVVVVW.........W",
  "PWWWWWWVW.WWWWWWW.W",
  "PWVVVVVVW.W.....W..",
  "PWVWWWWWW.W.WWW.WW.",
  "PWVWVVVVF.W.W......",
  "PWVWVWWWWWW.W.WWWW.",
  "PVVWVVVVVVW.W.WPPG.",
  "PWWWWWWWVVW.W.WPWWW",
  "PWPPPPPWVVW...WPVVV",
  "PWPWWWPWVWWWWWWPWWV",
  "PPPWVVPPPPPPPPPPVVV",
];

/** A helperCalls check: the grid ends up looking like `rows`. */
const gridShows = (rows: string[], message: string) => ({
  type: "helperCalls" as const,
  helper: "hoist/grid" as const,
  predicate: "gridHasPattern",
  args: [rows, LEGEND],
  message,
});

const value = (name: string, expected: unknown, message: string) => ({
  type: "value" as const,
  name,
  expected,
  message,
});

const call = (fn: string, args: unknown[], expected: unknown, message: string) => ({
  type: "call" as const,
  fn,
  args,
  expected,
  message,
});

const prints = (expected: string, message: string) => ({
  type: "output" as const,
  mode: "contains" as const,
  expected,
  message,
});

/** A structure check: `object.method(...)` or `name(...)` appears inside the function `within`. */
const callsMethod = (name: string, within: string, message: string) => ({
  type: "structure" as const,
  rule: "contains" as const,
  construct: { is: "methodCall" as const, name },
  within,
  message,
});

/** A small maze for `call` checks: the way round goes down, along the bottom and up to G. */
const SMALL_LINES = ["S.#", ".#G", "..."];
const SMALL_MAZE = {
  width: 3,
  height: 3,
  cells: [
    ["S", ".", "#"],
    [".", "#", "G"],
    [".", ".", "."],
  ],
  start: { x: 0, y: 0 },
  goal: { x: 2, y: 1 },
};
const SMALL_PATH = [
  { x: 0, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: 2 },
  { x: 1, y: 2 },
  { x: 2, y: 2 },
  { x: 2, y: 1 },
];
const SEALED_LINES = ["S#.", "##G"];

const cell = (x: number, y: number, color: string) => ({ fn: "setCell", args: [x, y, color] });

export default defineProject({
  slug: "maze-solver",
  track: "algorithms",
  title: "Maze solver",
  pitch:
    "Teach the computer to find its way through a maze. You will turn rows of text into a grid of walls and floor, list the open cells next to any cell, then search outwards from the start with a queue and a set of visited cells: breadth-first search. By remembering where each cell was reached from, you walk back from the goal to get the shortest path, and an animation colours the search as it spreads and then lights up the way in gold. Your solver also says when there is no way through, and in a second, bigger maze it races against a depth-first search that uses a stack instead.",
  minutes: 200,
  access: "pro",
  concepts: [
    "breadth-first-search",
    "depth-first-search",
    "graphs",
    "queues",
    "stacks",
    "sets",
    "maps",
    "grids",
    "timers",
  ],
  prerequisites: [
    "algorithms/problem-solving-method",
    "algorithms/hash-maps",
    "algorithms/stacks-and-queues",
    "algorithms/trees-and-graphs",
    "arrays-and-objects/map-and-set",
    "arrays-and-objects/nested-data",
    "decisions-and-loops/nested-loops",
    "async/timers-and-callbacks",
    "modern-javascript/optional-chaining-and-nullish",
  ],
  mode: "canvas",
  helpers: ["hoist/grid"],
  fakeClock: true,
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a program that finds the shortest way through a maze.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "Grids as graphs, queues, visited sets, parent maps and breadth-first search.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished solver and watch the search spread through the maze.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "canvas" },
    },
    {
      id: "a-maze-as-text",
      title: "A maze as text",
      summary: "Split rows of text into a grid of characters, and draw it cell by cell.",
      kind: "concept",
      body: mdx("steps/04-a-maze-as-text.mdx"),
      example: {
        files: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nconst ROOM = [\n  "#######",\n  "#S..#.#",\n  "#.#...#",\n  "#...#G#",\n  "#######",\n];\n\nconst cells = ROOM.map((line) => line.split(""));\nconsole.log(cells[1]);\nconsole.log(`The character at x 5, y 3 is ${cells[3][5]}`);\n\nsize(cells[0].length, cells.length);\ncells.forEach((row, y) => {\n  row.forEach((char, x) => {\n    if (char === "#") {\n      setCell(x, y, "dimgray");\n    } else if (char === "S") {\n      setCell(x, y, "seagreen");\n    } else if (char === "G") {\n      setCell(x, y, "crimson");\n    }\n  });\n});\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "read-and-draw",
      title: "Read and draw the maze",
      summary: "Parse the maze into an object, then draw its walls, start and goal.",
      kind: "practice",
      body: mdx("steps/05-read-and-draw.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "parse-maze",
          text: 'Write `parseMaze(lines)`. It returns an object with `width` (the length of a line), `height` (the number of lines), `cells` (each line split into an array of characters), and `start` and `goal`, the `{ x, y }` positions of `"S"` and `"G"`. Then create `const maze = parseMaze(FIRST_MAZE);` and print `Maze 15 x 9, start (0, 0), goal (8, 6)`, built from the maze object.',
          checks: [
            call(
              "parseMaze",
              [SMALL_LINES],
              SMALL_MAZE,
              "`parseMaze` should return the width, the height, the rows as arrays of characters, and the positions of S and G, with no other properties.",
            ),
            {
              type: "output",
              mode: "equals",
              expected: "Maze 15 x 9, start (0, 0), goal (8, 6)",
              message:
                "The console should show the size of the first maze and where it starts and ends, worded like the example in the task.",
            },
          ],
          hints: [
            "`map` turns every line into an array of characters. Then two `forEach` loops, one inside the other, visit every character with its `x` and `y`.",
            'A maze is [nested data](/reference/nested-data): `cells[y][x]` picks a row first, then a character in it. `split("")` cuts a string into single characters. Use [let](/reference/let) for `start` and `goal`, because you only find them inside the loops. See the A maze as text step.',
            'function parseMaze(lines) {\n  const cells = lines.map((line) => line._____(""));\n  let start = null;\n  let goal = null;\n  cells.forEach((row, y) => {\n    row.forEach((char, x) => {\n      if (char === "S") {\n        start = { x, y };\n      } else if (char === "_") {\n        goal = { _, _ };\n      }\n    });\n  });\n  return { width: lines[0]._____, height: lines.______, cells, start, goal };\n}\n\nconst maze = parseMaze(__________);\nconsole.log(`Maze ${maze.width} x ${maze.______}, start (${maze.start.x}, ${maze.start.y}), goal (${maze.goal._}, ${maze.goal._})`);',
          ],
        },
        {
          id: "draw-maze",
          text: "Write `drawMaze(maze)`. It sets the grid to the maze's `width` and `height` with `size`, then colours every wall `WALL`, the start `START` and the goal `GOAL`, leaving open floor empty. Call `drawMaze(maze)`.",
          checks: [
            {
              type: "helperCalls",
              helper: "hoist/grid",
              sequence: [{ fn: "size", args: [15, 9] }],
              message: "The grid should be as wide and as tall as the first maze.",
            },
            gridShows(
              MAZE1,
              "Every wall should be dim grey, the start green and the goal red, and every open cell should stay empty.",
            ),
          ],
          hints: [
            "Walk over `maze.cells` with the same two loops as `parseMaze`, and choose a colour from the character.",
            "`size(columns, rows)` sets up the grid and `setCell(x, y, color)` colours one cell; the colour constants are in the locked lines at the top. An `if`, `else if` chain picks the colour, as in the A maze as text step.",
            'function drawMaze(maze) {\n  size(maze._____, maze.______);\n  maze.cells.forEach((row, y) => {\n    row.forEach((char, x) => {\n      if (char === "#") {\n        setCell(x, y, ____);\n      } else if (char === "S") {\n        setCell(x, y, _____);\n      } else if (char === "G") {\n        setCell(x, y, ____);\n      }\n    });\n  });\n}\n\ndrawMaze(____);',
          ],
        },
      ],
      filesAfter: files("after/read-and-draw"),
    },
    {
      id: "next-door-cells",
      title: "Next-door cells",
      summary: "Find the cells next to a cell with a list of directions and a bounds check.",
      kind: "concept",
      body: mdx("steps/06-next-door-cells.mdx"),
      example: {
        files: {
          "main.js":
            'const DIRECTIONS = [\n  { dx: 0, dy: -1 },\n  { dx: 1, dy: 0 },\n  { dx: 0, dy: 1 },\n  { dx: -1, dy: 0 },\n];\nconst width = 4;\nconst height = 3;\n\nfunction inside(x, y) {\n  return x >= 0 && x < width && y >= 0 && y < height;\n}\n\nconst cells = [\n  { x: 1, y: 1 },\n  { x: 0, y: 0 },\n  { x: 3, y: 2 },\n];\nfor (const cell of cells) {\n  const next = [];\n  for (const { dx, dy } of DIRECTIONS) {\n    const x = cell.x + dx;\n    const y = cell.y + dy;\n    if (inside(x, y)) {\n      next.push(`(${x}, ${y})`);\n    }\n  }\n  console.log(`(${cell.x}, ${cell.y}) has ${next.length} neighbours: ${next.join(" ")}`);\n}\n',
        },
        mode: "console",
      },
    },
    {
      id: "neighbours",
      title: "Neighbours",
      summary: "List the open cells next to a cell, and paint the ones next to the start.",
      kind: "practice",
      body: mdx("steps/07-neighbours.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "open-neighbours",
          text: 'Write `neighbours(maze, cell)`. For each direction in `DIRECTIONS`, in order, work out `x` and `y` of the cell next door, and keep `{ x, y }` when it is inside the grid and not a wall (`"#"`). Return the list. Then write `paint(maze, cell, color)`, which colours the cell only when it is open floor (`"."`), and paint every neighbour of `maze.start` with `FRONTIER`.',
          checks: [
            call(
              "neighbours",
              [SMALL_MAZE, { x: 0, y: 0 }],
              [
                { x: 1, y: 0 },
                { x: 0, y: 1 },
              ],
              "A corner cell should only get the neighbours inside the grid, in the order up, right, down, left.",
            ),
            call(
              "neighbours",
              [SMALL_MAZE, { x: 1, y: 2 }],
              [
                { x: 2, y: 2 },
                { x: 0, y: 2 },
              ],
              "A neighbour that is a wall should be left out.",
            ),
            call(
              "neighbours",
              [SMALL_MAZE, { x: 2, y: 2 }],
              [
                { x: 2, y: 1 },
                { x: 1, y: 2 },
              ],
              "The goal is not a wall, so it counts as an open neighbour.",
            ),
            gridShows(
              NEIGHBOURS1,
              "The two open cells next to the start should be khaki, and the rest of the maze unchanged.",
            ),
          ],
          hints: [
            "Four directions, one loop. Check that `x` and `y` are inside the grid before you read `maze.cells[y][x]`.",
            "Each direction is an [object](/reference/object) `{ dx, dy }`, so [destructuring](/reference/destructuring) in `for (const { dx, dy } of DIRECTIONS)` gives you both numbers. A cell outside the grid has no row to read, so test the bounds first; `&&` stops at the first false part. See the Next-door cells step.",
            'function neighbours(maze, cell) {\n  const found = [];\n  for (const { dx, dy } of DIRECTIONS) {\n    const x = cell.x + __;\n    const y = cell.y + __;\n    const inside = x >= 0 && x < maze._____ && y >= 0 && y < maze.______;\n    if (inside && maze.cells[_][_] !== "#") {\n      found.push({ x, y });\n    }\n  }\n  return _____;\n}\n\nfunction paint(maze, cell, color) {\n  if (maze.cells[cell.y][cell.x] === "_") {\n    setCell(cell.x, cell.y, _____);\n  }\n}\n\nneighbours(maze, maze._____).forEach((cell) => paint(maze, cell, ________));',
          ],
        },
      ],
      filesAfter: files("after/neighbours"),
    },
    {
      id: "a-queue-and-a-visited-set",
      title: "A queue and a visited set",
      summary:
        "Breadth-first search: take cells from the front of a queue, and never add one twice.",
      kind: "concept",
      body: mdx("steps/08-a-queue-and-a-visited-set.mdx"),
      example: {
        files: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nconst SIDE = 11;\nconst COLORS = ["crimson", "darkorange", "gold", "yellowgreen", "mediumseagreen", "teal", "steelblue", "slateblue", "orchid", "pink", "lavender"];\nsize(SIDE, SIDE);\n\nconst keyOf = (cell) => `${cell.x},${cell.y}`;\nconst start = { x: 5, y: 5, distance: 0 };\nconst queue = [start];\nconst visited = new Set([keyOf(start)]);\n\nwhile (queue.length > 0) {\n  const cell = queue.shift();\n  setCell(cell.x, cell.y, COLORS[cell.distance]);\n  for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {\n    const next = { x: cell.x + dx, y: cell.y + dy, distance: cell.distance + 1 };\n    const inside = next.x >= 0 && next.x < SIDE && next.y >= 0 && next.y < SIDE;\n    if (inside && !visited.has(keyOf(next))) {\n      visited.add(keyOf(next));\n      queue.push(next);\n    }\n  }\n}\n\nconsole.log(`Visited ${visited.size} cells, each one once.`);\nconsole.log(new Set([{ x: 1, y: 1 }]).has({ x: 1, y: 1 }), visited.has("1,1"));\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "explore",
      title: "Explore the maze",
      summary: "Write breadth-first search and colour every cell it can reach.",
      kind: "practice",
      body: mdx("steps/09-explore.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "breadth-first",
          text: 'Write `keyOf(cell)`, which returns text like `"3,4"` for `{ x: 3, y: 4 }`. Write `bfs(maze)`: a `queue` array that starts with `maze.start`, a `visited` Set that starts with the start\'s key, and an `order` array. While the queue is not empty, take the first cell with `shift()`, push it onto `order`, and push every neighbour whose key is not in `visited` onto the queue, adding its key to `visited` first. Return `{ order, visited }`. Replace the frontier line with `const result = bfs(maze);` and paint every cell of `result.order` with `VISITED`.',
          checks: [
            value(
              "result.visited.size",
              84,
              "`result.visited` should be a Set holding the key of every open cell the search can reach, each one once.",
            ),
            value(
              "result.order.length",
              84,
              "Every reachable cell should be taken out of the queue exactly once, so `order` is as long as `visited`.",
            ),
            value("result.order[0]", { x: 0, y: 0 }, "The search should start at the start cell."),
            value(
              "result.order[1]",
              { x: 1, y: 0 },
              "The start's neighbours should come next, in the order `neighbours` gives them.",
            ),
            callsMethod(
              "shift",
              "bfs",
              "Take each cell from the front of the queue with `shift()`.",
            ),
            gridShows(
              FLOOD1,
              "Every open cell the search reaches should be light blue, while the start and the goal keep their colours.",
            ),
          ],
          hints: [
            "The queue holds cells that have been found but not explored yet. The visited Set stops a cell from being added twice.",
            "In [breadth-first search](/reference/breadth-first-search), the [queue](/reference/queue) serves first in, first out: `push` adds at the back and `shift` takes from the front. A [Set](/reference/set-collection) compares text by value, so store `keyOf(cell)`, not the cell object. Add a key when the cell joins the queue, not when it leaves. See the A queue and a visited set step.",
            "function keyOf(cell) {\n  return `${cell._},${cell._}`;\n}\n\nfunction bfs(maze) {\n  const queue = [maze._____];\n  const visited = new Set([keyOf(maze.start)]);\n  const order = [];\n  while (queue.length > _) {\n    const cell = queue._____();\n    order.push(cell);\n    for (const next of neighbours(maze, cell)) {\n      if (!visited.___(keyOf(next))) {\n        visited.___(keyOf(next));\n        queue.____(next);\n      }\n    }\n  }\n  return { order, visited };\n}\n\nconst result = bfs(maze);\nresult.order.forEach((cell) => paint(maze, cell, _______));",
          ],
        },
      ],
      filesAfter: files("after/explore"),
    },
    {
      id: "remember-the-way-back",
      title: "Remember the way back",
      summary: "Record where each cell was reached from in a Map, then walk back from the goal.",
      kind: "concept",
      body: mdx("steps/10-remember-the-way-back.mdx"),
      example: {
        files: {
          "main.js":
            'const doors = {\n  hall: ["kitchen", "stairs"],\n  kitchen: ["hall", "garden"],\n  stairs: ["hall", "landing"],\n  landing: ["stairs", "attic", "bedroom"],\n  garden: ["kitchen", "shed"],\n  bedroom: ["landing"],\n  attic: ["landing"],\n  shed: ["garden"],\n};\n\nconst parents = new Map();\nconst queue = ["hall"];\nconst visited = new Set(["hall"]);\nwhile (queue.length > 0) {\n  const room = queue.shift();\n  for (const next of doors[room]) {\n    if (!visited.has(next)) {\n      visited.add(next);\n      parents.set(next, room);\n      queue.push(next);\n    }\n  }\n}\nconsole.log(parents);\n\nconst way = ["attic"];\nlet room = "attic";\nwhile (parents.has(room)) {\n  room = parents.get(room);\n  way.unshift(room);\n}\nconsole.log(way.join(" -> "));\n',
        },
        mode: "console",
      },
    },
    {
      id: "find-the-path",
      title: "Find the path",
      summary: "Stop at the goal, record parents, and rebuild the shortest path.",
      kind: "practice",
      body: mdx("steps/11-find-the-path.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "stop-at-goal",
          text: "In `bfs`, add a `parents` Map and a `found` flag that starts `false`. When a cell is taken out of the queue and its key equals the goal's key, set `found` to `true` and `break`. When a neighbour is added to the queue, also record `parents.set(keyOf(next), cell)`. Return `{ found, order, visited, parents }`.",
          checks: [
            value(
              "result.found",
              true,
              "`result.found` should be `true` once the search reaches the goal.",
            ),
            value(
              "result.order[48]",
              { x: 8, y: 6 },
              "The search should stop as soon as the goal is taken out of the queue, so the goal is the last cell in `order`.",
            ),
            value(
              "result.visited.size",
              52,
              "Stopping at the goal should leave part of the maze unreached.",
            ),
            value(
              "result.parents.size",
              51,
              "`parents` should hold one entry for every cell reached, except the start, which has no parent.",
            ),
            gridShows(
              STOP1,
              "Only the cells taken out of the queue before the goal should be light blue now.",
            ),
          ],
          hints: [
            "Check for the goal right after `shift()`, before you look at the neighbours.",
            "A [Map](/reference/map-collection) stores a value for each key: here, for each cell's key, the cell it was reached from. Compare the keys with [strict equality](/reference/strict-equality), since two `{ x, y }` objects are never `===`. [break](/reference/break) leaves the `while` loop. See the Remember the way back step.",
            "const parents = new ___();\nlet found = _____;\n// ... after shift() and order.push(cell):\nif (keyOf(cell) === keyOf(maze.____)) {\n  found = true;\n  _____;\n}\n// ... when a neighbour joins the queue:\nparents.___(keyOf(next), ____);\n// ... at the end:\nreturn { found, order, visited, _______ };",
          ],
        },
        {
          id: "walk-back",
          text: "Write `pathTo(parents, goal)`: start a `path` array with the goal, and while `parents` has the current cell's key, step to its parent and put it at the front of `path` with `unshift`. Return `path`. At the end of `bfs`, compute `path = pathTo(parents, maze.goal)` and add it to the returned object. Write `shortestPath(lines)`, which returns `bfs(parseMaze(lines)).path`. Paint every cell of `result.path` with `PATH` after the visited cells.",
          checks: [
            value(
              "result.path.length",
              19,
              "`result.path` should list every cell of the shortest way, from the start to the goal.",
            ),
            value("result.path[0]", { x: 0, y: 0 }, "The path should begin at the start."),
            value("result.path[18]", { x: 8, y: 6 }, "The path should end at the goal."),
            call(
              "shortestPath",
              [SMALL_LINES],
              SMALL_PATH,
              "`shortestPath` should return the cells of the shortest way from S to G, in order.",
            ),
            gridShows(
              PATH1,
              "The shortest path should be gold from the start to the goal, over the light blue search.",
            ),
          ],
          hints: [
            "Walking back from the goal gives the path backwards, so put each parent at the front of the array instead of the back.",
            "The start is the only reached cell with no entry in `parents`, so `parents.has(...)` turns false exactly when you get there. `unshift` adds to the front of an [array](/reference/array). See the Remember the way back step.",
            "function pathTo(parents, goal) {\n  const path = [____];\n  let cell = goal;\n  while (parents.___(keyOf(cell))) {\n    cell = parents.___(keyOf(cell));\n    path._______(cell);\n  }\n  return path;\n}\n\nfunction shortestPath(lines) {\n  return bfs(parseMaze(_____)).____;\n}\n\nresult.path.forEach((cell) => paint(maze, cell, ____));",
          ],
        },
      ],
      filesAfter: files("after/find-the-path"),
    },
    {
      id: "frames-over-time",
      title: "Frames over time",
      summary: "Record what to colour while the search runs, then play it back with setTimeout.",
      kind: "concept",
      body: mdx("steps/12-frames-over-time.mdx"),
      example: {
        files: {
          "main.js":
            'import { size, setCell } from "hoist/grid";\n\nconst STEP_MS = 150;\nsize(10, 3);\n\nconst frames = [];\nfor (let x = 0; x < 10; x++) {\n  frames.push({ x, y: 1, color: x % 2 === 0 ? "teal" : "orange" });\n}\n\nframes.forEach((frame, index) => {\n  setTimeout(() => setCell(frame.x, frame.y, frame.color), index * STEP_MS);\n});\nconsole.log(`Scheduled ${frames.length} frames. The last one shows after ${(frames.length - 1) * STEP_MS} ms.`);\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "animate",
      title: "Animate the search",
      summary: "Colour cells as they join and leave the queue, one frame at a time.",
      kind: "practice",
      body: mdx("steps/13-animate.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "animate-frames",
          text: "In `bfs`, add a `frames` array and return it too. Push `{ cell, color: VISITED }` when a cell is taken out of the queue, and `{ cell: next, color: FRONTIER }` when a neighbour joins it. Write `animate(maze, result)`: it adds a `{ cell, color: PATH }` frame for each cell of `result.path` after the search frames, then schedules every frame with `setTimeout`, `index * DELAY` milliseconds after the start, to `paint` its cell. Replace the two painting lines with `animate(maze, result)`.",
          checks: [
            {
              type: "structure",
              rule: "contains",
              construct: { is: "functionCall", name: "setTimeout" },
              within: "animate",
              message: "Schedule the frames with `setTimeout` inside `animate`.",
            },
            {
              type: "helperCalls",
              helper: "hoist/grid",
              sequence: [
                cell(1, 0, "khaki"),
                cell(0, 1, "khaki"),
                cell(1, 0, "lightblue"),
                cell(2, 0, "khaki"),
                cell(0, 1, "lightblue"),
              ],
              message:
                "Cells should turn khaki when they join the queue and light blue when they leave it, in the order the search finds them.",
            },
            gridShows(
              ANIM1,
              "At the end, cells still waiting in the queue should stay khaki, explored cells light blue, and the path gold.",
            ),
          ],
          hints: [
            "Two `frames.push` lines in `bfs`, next to `order.push(cell)` and `queue.push(next)`. `animate` builds one list of frames and gives each one its own timer.",
            "`setTimeout(fn, ms)` runs `fn` once, `ms` milliseconds from now, and returns at once, so a loop can schedule hundreds of frames in no time. Multiplying by the frame's position spaces them out. See [timer](/reference/timer) and the Frames over time step.",
            "// in bfs:\nframes.push({ cell, color: _______ });\nframes.push({ cell: next, color: ________ });\n\nfunction animate(maze, result) {\n  const frames = [...result.frames, ...result.path.map((cell) => ({ cell, color: ____ }))];\n  frames.forEach((frame, index) => {\n    __________(() => paint(maze, frame.cell, frame._____), index * _____);\n  });\n}",
          ],
        },
      ],
      filesAfter: files("after/animate"),
    },
    {
      id: "when-there-is-no-way",
      title: "When there is no way",
      summary: "An empty queue means every reachable cell is explored. Count steps on a path.",
      kind: "concept",
      body: mdx("steps/14-when-there-is-no-way.mdx"),
      example: {
        files: {
          "main.js":
            'const keyOf = (x, y) => `${x},${y}`;\n\nfunction stepsToGoal(lines) {\n  const width = lines[0].length;\n  const height = lines.length;\n  const queue = [{ x: 0, y: 0, steps: 0 }];\n  const visited = new Set([keyOf(0, 0)]);\n  while (queue.length > 0) {\n    const cell = queue.shift();\n    if (lines[cell.y][cell.x] === "G") {\n      return cell.steps;\n    }\n    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {\n      const x = cell.x + dx;\n      const y = cell.y + dy;\n      const open = x >= 0 && x < width && y >= 0 && y < height && lines[y][x] !== "#";\n      if (open && !visited.has(keyOf(x, y))) {\n        visited.add(keyOf(x, y));\n        queue.push({ x, y, steps: cell.steps + 1 });\n      }\n    }\n  }\n  return null;\n}\n\nconsole.log(stepsToGoal(["S..", ".#.", "..G"]));\nconst answer = stepsToGoal(["S.#", "..#", "##G"]);\nconsole.log(answer);\nconsole.log(answer === null ? "No way through" : `${answer} steps`);\n',
        },
        mode: "console",
      },
    },
    {
      id: "no-path",
      title: "No path, and the count",
      summary: "Return null when the goal cannot be reached, and print what the search found.",
      kind: "practice",
      body: mdx("steps/15-no-path.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "no-path-summary",
          text: "Make `bfs` set `path` to `pathTo(parents, maze.goal)` only when `found` is true, and to `null` otherwise. In `animate`, use `result.path ?? []` so a missing path adds no frames. Write `summary(result)`: it returns `No path. 3 cells reached.` when `path` is `null`, and otherwise `Shortest path: 18 steps. 52 cells reached.`, where the steps are one less than the cells on the path and the cells reached are `visited.size`. Print `summary(result)`.",
          checks: [
            call(
              "shortestPath",
              [SEALED_LINES],
              null,
              "`shortestPath` should return `null` for a maze whose goal is walled off.",
            ),
            call(
              "shortestPath",
              [SMALL_LINES],
              SMALL_PATH,
              "`shortestPath` should still return the path when there is one.",
            ),
            call(
              "summary",
              [{ path: null, visited: { size: 3 } }],
              "No path. 3 cells reached.",
              "`summary` should say there is no path when `path` is `null`, and still count the cells reached.",
            ),
            prints(
              "Shortest path: 18 steps. 52 cells reached.",
              "The console should show the length of the shortest path in steps and how many cells were reached, worded like the example in the task.",
            ),
          ],
          hints: [
            "A path of 19 cells has 18 steps between them. Without a path, `pathTo` would return just the goal, which looks like a path of one cell.",
            "`null` is the usual way to say 'there is no answer'. The [nullish coalescing](/reference/nullish-coalescing) operator `??` gives the right side only when the left side is `null` or `undefined`. A [conditional operator](/reference/conditional-operator) chooses between the two paths in one line. See the When there is no way step.",
            "const path = found ? pathTo(parents, maze.goal) : ____;\n\n// in animate:\nconst path = result.path __ [];\n\nfunction summary(result) {\n  if (result.path === ____) {\n    return `No path. ${result.visited.____} cells reached.`;\n  }\n  return `Shortest path: ${result.path.length - _} steps. ${result.visited.size} cells reached.`;\n}\n\nconsole.log(summary(______));",
          ],
        },
      ],
      filesAfter: files("after/no-path"),
    },
    {
      id: "stack-or-queue",
      title: "Stack or queue",
      summary: "Change shift to pop and breadth-first search becomes depth-first search.",
      kind: "concept",
      body: mdx("steps/16-stack-or-queue.mdx"),
      example: {
        files: {
          "main.js":
            'const keyOf = (cell) => `${cell.x},${cell.y}`;\n\nfunction explore(takeNext) {\n  const list = [{ x: 0, y: 0 }];\n  const seen = new Set(["0,0"]);\n  const order = [];\n  while (list.length > 0) {\n    const cell = takeNext(list);\n    order.push(`${cell.x}${cell.y}`);\n    for (const [dx, dy] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {\n      const next = { x: cell.x + dx, y: cell.y + dy };\n      const inside = next.x >= 0 && next.x < 3 && next.y >= 0 && next.y < 3;\n      if (inside && !seen.has(keyOf(next))) {\n        seen.add(keyOf(next));\n        list.push(next);\n      }\n    }\n  }\n  return order.join(" ");\n}\n\nconsole.log(`Queue (shift): ${explore((list) => list.shift())}`);\nconsole.log(`Stack (pop):   ${explore((list) => list.pop())}`);\n',
        },
        mode: "console",
      },
    },
    {
      id: "second-maze",
      title: "A second maze",
      summary: "Solve a bigger maze, then race breadth-first against depth-first search.",
      kind: "practice",
      body: mdx("steps/17-second-maze.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "bigger-maze",
          text: "Change your program to solve `SECOND_MAZE` instead of `FIRST_MAZE`. Nothing else should need to change.",
          checks: [
            prints(
              "Maze 19 x 11, start (0, 0), goal (17, 6)",
              "The console should describe the second maze.",
            ),
            gridShows(
              ANIM2,
              "The grid should show the second maze, searched and solved, with its shortest path in gold.",
            ),
            prints(
              "Shortest path: 35 steps. 81 cells reached.",
              "The summary should describe the search of the second maze.",
            ),
          ],
          hints: [
            "Only one word in your code names the maze.",
            "Every function takes the maze as a [parameter](/reference/parameter) and reads its size from it, so the same code works on any maze, or on any [graph](/reference/graph-data-structure). See [Trees and graphs](/lessons/algorithms/trees-and-graphs).",
            "const maze = parseMaze(___________);",
          ],
        },
        {
          id: "depth-first",
          text: "Write `dfs(maze)`, a copy of the search part of `bfs` that uses a `stack` and takes cells with `pop()` instead of `shift()`, with no `order` or `frames`. It returns `{ found, visited, path }`. Print `Depth-first path: 41 steps. 48 cells reached.` for the same maze, with the real counts, after the summary.",
          checks: [
            callsMethod(
              "pop",
              "dfs",
              "Take each cell from the end of the stack with `pop()` in `dfs`.",
            ),
            prints(
              "Depth-first path: 41 steps. 48 cells reached.",
              "The console should show how long the depth-first path is and how many cells that search reached, worded like the example in the task.",
            ),
            prints(
              "Shortest path: 35 steps. 81 cells reached.",
              "The breadth-first summary should still be printed too.",
            ),
          ],
          hints: [
            "Only the line that takes the next cell really changes. A stack serves last in, first out, so the search keeps following the newest cell it found.",
            "A [stack](/reference/stack) adds and takes at the same end: `push` and `pop`. [Depth-first search](/reference/depth-first-search) finds a path, but not always the shortest one: it runs down one corridor as far as it can before it tries another. See the Stack or queue step.",
            "function dfs(maze) {\n  const stack = [maze.start];\n  // ... the same visited and parents as bfs\n  while (stack.length > 0) {\n    const cell = stack.___();\n    // ... the same goal test and neighbour loop as bfs\n  }\n  const path = found ? pathTo(parents, maze.goal) : null;\n  return { found, visited, path };\n}\n\nconst deep = dfs(maze);\nconsole.log(`Depth-first path: ${deep.path.length - _} steps. ${deep.visited.____} cells reached.`);",
          ],
        },
      ],
      filesAfter: files("after/second-maze"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "Grids as graphs, breadth-first search, parents and paths.",
      kind: "recap",
      body: mdx("steps/18-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your maze solver further.",
      kind: "recap",
      body: mdx("steps/19-next-steps.mdx"),
    },
  ],
  extensions: [
    "Draw the depth-first search too: give dfs its own frames and colours, and animate it after the breadth-first search so you can compare how each one spreads.",
    "Make a third maze with several equally short routes, and change the order of DIRECTIONS to see which of them breadth-first search picks.",
    'Let some floor cells cost more to cross, such as mud marked with "~", and find the cheapest path instead of the shortest by always exploring the cheapest cell found so far.',
  ],
});
