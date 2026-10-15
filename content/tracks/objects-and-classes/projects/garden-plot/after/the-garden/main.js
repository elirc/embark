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
  constructor() {
    this.plants = [];
    this.day = 0;
  }

  // Puts a plant in the garden.
  add(plant) {
    this.plants.push(plant);
  }

  // One day passes, and every plant grows.
  nextDay() {
    this.day += 1;
    this.plants.forEach((plant) => plant.grow());
  }

  // How many plants are grown.
  get ready() {
    return this.plants.filter((plant) => plant.stage === "grown").length;
  }

  // Describes the day, such as "Day 2: 6 of 9 plants ready".
  report() {
    return `Day ${this.day}: ${this.ready} of ${this.plants.length} plants ready`;
  }

  // Clears the grid and draws every plant.
  draw() {
    clear();
    this.plants.forEach((plant) => plant.draw());
  }
}

const plants = [new Plant(1, 7), new Plant(4, 7), new Plant(7, 7), new Plant(10, 7)];
plants[3].age = 3; // a seedling bought 3 days old

plants[1].grow();
plants[1].grow();
plants[2].grow(5);

try {
  plants[3].age = -1;
} catch (error) {
  console.log(error.message);
}

const carrots = [new Carrot(1, 5), new Carrot(4, 5), new Carrot(7, 5)];
carrots[1].grow(2);
carrots[2].grow(3);

const sunflowers = [new Sunflower(1, 3), new Sunflower(5, 3)];
sunflowers[0].grow(6);
sunflowers[1].grow(2);

plants.push(...carrots, ...sunflowers);

const garden = new Garden();
for (const plant of plants) {
  garden.add(plant);
}

for (let day = 1; day <= 2; day++) {
  garden.nextDay();
  console.log(garden.report());
}

garden.draw();
