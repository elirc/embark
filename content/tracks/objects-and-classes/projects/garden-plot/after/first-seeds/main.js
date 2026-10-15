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

// One plant in the garden.
class Plant {
  constructor(x, y) {
    this.x = x;
    this.y = y;
    this.age = 0;
  }

  // Makes the plant `days` days older.
  grow(days = 1) {
    this.age += days;
  }

  // Describes the plant, such as "Plant at (4, 7), age 2".
  describe() {
    return `Plant at (${this.x}, ${this.y}), age ${this.age}`;
  }

  // Colours the plant's cell.
  draw() {
    setCell(this.x, this.y, "sienna");
  }
}

const plants = [new Plant(1, 7), new Plant(4, 7), new Plant(7, 7)];

plants[1].grow();
plants[1].grow();
plants[2].grow(5);

for (const plant of plants) {
  plant.draw();
  console.log(plant.describe());
}
