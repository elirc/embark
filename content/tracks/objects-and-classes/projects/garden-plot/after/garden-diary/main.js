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
  constructor(x, y, daysToGrow = 4) {
    this.x = x;
    this.y = y;
    this.daysToGrow = daysToGrow;
    this.age = 0;
  }

  get age() {
    return this._age;
  }

  // Refuses an age below 0, and keeps the age in _age.
  set age(days) {
    if (days < 0) {
      throw new RangeError("Age cannot be below 0.");
    }
    this._age = days;
  }

  // "seed", "sprout" or "grown", worked out from the age.
  get stage() {
    if (this.age === 0) {
      return "seed";
    }
    if (this.age < this.daysToGrow) {
      return "sprout";
    }
    return "grown";
  }

  // The colour of the plant's cell.
  get colour() {
    if (this.stage === "seed") {
      return "sienna";
    }
    if (this.stage === "sprout") {
      return "yellowgreen";
    }
    return "forestgreen";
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
    setCell(this.x, this.y, this.colour);
  }

  // Makes the plant a letter of the plan stands for, or returns null for bare soil.
  static fromLetter(letter, x, y) {
    if (letter === "l") {
      return new Plant(x, y);
    }
    if (letter === "c") {
      return new Carrot(x, y);
    }
    if (letter === "s") {
      return new Sunflower(x, y);
    }
    return null;
  }
}

// A carrot grows in 3 days and turns orange when it is ready.
class Carrot extends Plant {
  constructor(x, y) {
    super(x, y, 3);
  }

  get colour() {
    if (this.stage === "grown") {
      return "orange";
    }
    return super.colour;
  }
}

// A sunflower grows in 6 days, then stands two cells taller with a gold head.
class Sunflower extends Plant {
  constructor(x, y) {
    super(x, y, 6);
  }

  draw() {
    super.draw();
    if (this.stage === "grown") {
      setCell(this.x, this.y - 1, "forestgreen");
      setCell(this.x, this.y - 2, "gold");
    }
  }
}

// A garden holds plants and looks after them all.
class Garden {
  #plants = [];

  constructor() {
    this.day = 0;
  }

  // A copy of the list of plants, so code outside cannot change the garden's own list.
  get plants() {
    return [...this.#plants];
  }

  // Puts a plant in the garden, unless its cell already has one.
  add(plant) {
    const taken = this.#plants.some((other) => other.x === plant.x && other.y === plant.y);
    if (taken) {
      throw new RangeError(`There is already a plant at (${plant.x}, ${plant.y}).`);
    }
    this.#plants.push(plant);
  }

  // One day passes, and every plant grows.
  nextDay() {
    this.day += 1;
    this.#plants.forEach((plant) => plant.grow());
  }

  // How many plants are grown.
  get ready() {
    return this.#plants.filter((plant) => plant.stage === "grown").length;
  }

  // Describes the day, such as "Day 2: 6 of 9 plants ready".
  report() {
    return `Day ${this.day}: ${this.ready} of ${this.#plants.length} plants ready`;
  }

  // Clears the grid and draws every plant.
  draw() {
    clear();
    this.#plants.forEach((plant) => plant.draw());
  }

  // A frozen page for the diary: where each plant is and what colour it is today.
  snapshot() {
    const page = this.#plants.map((plant) =>
      Object.freeze({ x: plant.x, y: plant.y, colour: plant.colour }),
    );
    return Object.freeze(page);
  }

  // Makes a garden from a plan: one text row per grid row, one letter per cell.
  static fromPlan(plan) {
    const garden = new Garden();
    for (let y = 0; y < plan.length; y++) {
      for (let x = 0; x < plan[y].length; x++) {
        const plant = Plant.fromLetter(plan[y][x], x, y);
        if (plant !== null) {
          garden.add(plant);
        }
      }
    }
    return garden;
  }
}

// Colours the grid from one page of the diary.
function drawPage(page) {
  clear();
  for (const cell of page) {
    setCell(cell.x, cell.y, cell.colour);
  }
}

const garden = Garden.fromPlan(PLAN);
const diary = []; // one frozen page per day
const SHOW_DAY = 3; // the day of the diary to draw

for (let day = 1; day <= 5; day++) {
  garden.nextDay();
  diary.push(garden.snapshot());
  console.log(garden.report());
}

drawPage(diary[SHOW_DAY - 1]);

// The garden's rules at work.
try {
  garden.add(new Carrot(1, 5));
} catch (error) {
  console.log(error.message);
}
garden.plants.push(new Carrot(0, 0));
console.log(`Plants in the garden: ${garden.plants.length}`);
