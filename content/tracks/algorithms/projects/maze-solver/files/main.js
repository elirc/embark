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
