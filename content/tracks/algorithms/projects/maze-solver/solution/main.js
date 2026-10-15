// Maze solver: find the shortest way through a maze with breadth-first search.
// Cell (x, y) is column x from the left and row y from the top, both counted from 0.
import { size, setCell } from "hoist/grid";

const WALL = "dimgray";
const START = "seagreen";
const GOAL = "crimson";
const FRONTIER = "khaki"; // found, and waiting in the queue
const VISITED = "lightblue"; // taken out of the queue and explored
const PATH = "gold";
const DELAY = 40; // milliseconds between two animation frames

// The four directions, in the order neighbours() tries them: up, right, down, left.
const DIRECTIONS = [
  { dx: 0, dy: -1 },
  { dx: 1, dy: 0 },
  { dx: 0, dy: 1 },
  { dx: -1, dy: 0 },
];

// "#" is a wall, "." is open floor, "S" is the start and "G" is the goal.
const FIRST_MAZE = [
  "S....#.........",
  ".###.#.#####.#.",
  ".#...#.#...#.#.",
  ".#.###.#.#.#.#.",
  "...#.....#...#.",
  ".#.#.#######.#.",
  ".#...#..G..#...",
  ".#####.###.###.",
  "...............",
];

const SECOND_MAZE = [
  "S.......#.........#",
  ".######.#.#######.#",
  ".#......#.#.....#..",
  ".#.######.#.###.##.",
  ".#.#......#.#......",
  ".#.#.######.#.####.",
  "...#......#.#.#..G.",
  ".#######..#.#.#.###",
  ".#.....#..#...#....",
  ".#.###.#.######.##.",
  "...#...............",
];

// ---- Your code goes below this line. ----
function parseMaze(lines) {
  const cells = lines.map((line) => line.split(""));
  let start = null;
  let goal = null;
  cells.forEach((row, y) => {
    row.forEach((char, x) => {
      if (char === "S") {
        start = { x, y };
      } else if (char === "G") {
        goal = { x, y };
      }
    });
  });
  return { width: lines[0].length, height: lines.length, cells, start, goal };
}

function drawMaze(maze) {
  size(maze.width, maze.height);
  maze.cells.forEach((row, y) => {
    row.forEach((char, x) => {
      if (char === "#") {
        setCell(x, y, WALL);
      } else if (char === "S") {
        setCell(x, y, START);
      } else if (char === "G") {
        setCell(x, y, GOAL);
      }
    });
  });
}

function neighbours(maze, cell) {
  const found = [];
  for (const { dx, dy } of DIRECTIONS) {
    const x = cell.x + dx;
    const y = cell.y + dy;
    const inside = x >= 0 && x < maze.width && y >= 0 && y < maze.height;
    if (inside && maze.cells[y][x] !== "#") {
      found.push({ x, y });
    }
  }
  return found;
}

function paint(maze, cell, color) {
  if (maze.cells[cell.y][cell.x] === ".") {
    setCell(cell.x, cell.y, color);
  }
}

function keyOf(cell) {
  return `${cell.x},${cell.y}`;
}

function pathTo(parents, goal) {
  const path = [goal];
  let cell = goal;
  while (parents.has(keyOf(cell))) {
    cell = parents.get(keyOf(cell));
    path.unshift(cell);
  }
  return path;
}

function bfs(maze) {
  const queue = [maze.start];
  const visited = new Set([keyOf(maze.start)]);
  const parents = new Map();
  const order = [];
  const frames = [];
  let found = false;
  while (queue.length > 0) {
    const cell = queue.shift();
    order.push(cell);
    frames.push({ cell, color: VISITED });
    if (keyOf(cell) === keyOf(maze.goal)) {
      found = true;
      break;
    }
    for (const next of neighbours(maze, cell)) {
      if (!visited.has(keyOf(next))) {
        visited.add(keyOf(next));
        parents.set(keyOf(next), cell);
        queue.push(next);
        frames.push({ cell: next, color: FRONTIER });
      }
    }
  }
  const path = found ? pathTo(parents, maze.goal) : null;
  return { found, order, visited, parents, frames, path };
}

function shortestPath(lines) {
  return bfs(parseMaze(lines)).path;
}

function animate(maze, result) {
  const path = result.path ?? [];
  const frames = [...result.frames, ...path.map((cell) => ({ cell, color: PATH }))];
  frames.forEach((frame, index) => {
    setTimeout(() => paint(maze, frame.cell, frame.color), index * DELAY);
  });
}

function summary(result) {
  if (result.path === null) {
    return `No path. ${result.visited.size} cells reached.`;
  }
  return `Shortest path: ${result.path.length - 1} steps. ${result.visited.size} cells reached.`;
}

function dfs(maze) {
  const stack = [maze.start];
  const visited = new Set([keyOf(maze.start)]);
  const parents = new Map();
  let found = false;
  while (stack.length > 0) {
    const cell = stack.pop();
    if (keyOf(cell) === keyOf(maze.goal)) {
      found = true;
      break;
    }
    for (const next of neighbours(maze, cell)) {
      if (!visited.has(keyOf(next))) {
        visited.add(keyOf(next));
        parents.set(keyOf(next), cell);
        stack.push(next);
      }
    }
  }
  const path = found ? pathTo(parents, maze.goal) : null;
  return { found, visited, path };
}

const maze = parseMaze(SECOND_MAZE);
console.log(
  `Maze ${maze.width} x ${maze.height}, start (${maze.start.x}, ${maze.start.y}), goal (${maze.goal.x}, ${maze.goal.y})`,
);
drawMaze(maze);

const result = bfs(maze);
animate(maze, result);
console.log(summary(result));

const deep = dfs(maze);
console.log(`Depth-first path: ${deep.path.length - 1} steps. ${deep.visited.size} cells reached.`);
