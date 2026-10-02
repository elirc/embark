// Dice race: Red and Blue roll a die each round and move that many cells.
// Row 0 is Red's lane and row 1 is Blue's lane. The black cells mark the finish.
import { size, setCell } from "hoist/grid";

const finish = 16;
size(finish + 6, 2);
setCell(finish, 0, "black");
setCell(finish, 1, "black");

// Your code below.

let redPos = 0;
let round = 0;

while (redPos < finish) {
  round++;
  const roll = Math.floor(Math.random() * 6) + 1;
  redPos = redPos + roll;
  setCell(redPos, 0, "crimson");
  console.log(`Round ${round}: Red rolls ${roll} and moves to ${redPos}`);
}
