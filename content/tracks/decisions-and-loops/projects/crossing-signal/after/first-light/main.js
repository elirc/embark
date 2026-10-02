// Crossing signal: one column per tick of the clock, read from left to right.
// Rows from the top: the red, amber and green lamps, then the walk sign.
import { size, setCell } from "hoist/grid";

const ticks = 16;
size(ticks, 4);

// Your code below.

let tick = 0;
let state = "go";

while (tick < ticks) {
  setCell(tick, 0, "dimgray");
  setCell(tick, 1, "dimgray");
  setCell(tick, 2, "dimgray");
  setCell(tick, 3, "dimgray");
  console.log(`Tick ${tick}`);

  switch (state) {
    case "go":
      setCell(tick, 2, "limegreen");
      break;
  }

  tick++;
}
