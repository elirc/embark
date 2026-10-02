// Crossing signal: one column per tick of the clock, read from left to right.
// Rows from the top: the red, amber and green lamps, then the walk sign.
import { size, setCell } from "hoist/grid";

const ticks = 16;
size(ticks, 4);

// Your code below.

let tick = 0;
let state = "go";
let ticksInState = 0;

while (tick < ticks) {
  setCell(tick, 0, "dimgray");
  setCell(tick, 1, "dimgray");
  setCell(tick, 2, "dimgray");
  setCell(tick, 3, "dimgray");
  ticksInState++;
  const walkSign = state === "stop" ? "WALK" : "WAIT";
  console.log(`Tick ${tick}: ${state}, ${walkSign}`);

  switch (state) {
    case "go":
      setCell(tick, 2, "limegreen");
      if (ticksInState === 4) {
        state = "ready";
        ticksInState = 0;
      }
      break;
    case "ready":
      setCell(tick, 1, "orange");
      if (ticksInState === 2) {
        state = "stop";
        ticksInState = 0;
      }
      break;
    case "stop":
      setCell(tick, 0, "red");
      setCell(tick, 3, "white");
      if (ticksInState === 4) {
        state = "flashing";
        ticksInState = 0;
      }
      break;
    case "flashing":
      if (tick % 2 === 0) {
        setCell(tick, 1, "orange");
      }
      if (ticksInState === 4) {
        state = "go";
        ticksInState = 0;
      }
      break;
  }

  tick++;
}
