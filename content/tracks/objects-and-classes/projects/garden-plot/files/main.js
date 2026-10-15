// Garden plot: a vegetable garden that grows one day at a time
// Cell (x, y) is column x from the left and row y from the top, both counted from 0.
import { size, setCell, clear } from "hoist/grid";

const COLUMNS = 12;
const ROWS = 8;
size(COLUMNS, ROWS);

// This year's plan: l = lettuce, c = carrot, s = sunflower, . = bare soil.
const PLAN = [
  "............",
  "............",
  "............",
  ".s...s...s..",
  "............",
  ".c..c..c..c.",
  "............",
  ".l..l..l..l.",
];

// ---- Your code goes below this line. ----
