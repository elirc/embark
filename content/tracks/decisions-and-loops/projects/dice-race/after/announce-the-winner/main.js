// Dice race: Red and Blue roll a die each round and move that many cells.
// Row 0 is Red's lane and row 1 is Blue's lane. The black cells mark the finish.
import { size, setCell } from "hoist/grid";

const finish = 16;
size(finish + 6, 2);
setCell(finish, 0, "black");
setCell(finish, 1, "black");

// Your code below.

let redPos = 0;
let bluePos = 0;
let round = 0;

while (redPos < finish && bluePos < finish) {
  round++;

  const redRoll = Math.floor(Math.random() * 6) + 1;
  redPos = redPos + redRoll;
  setCell(redPos, 0, "crimson");
  console.log(`Round ${round}: Red rolls ${redRoll} and moves to ${redPos}`);
  if (redPos >= finish) {
    break;
  }

  const blueRoll = Math.floor(Math.random() * 6) + 1;
  bluePos = bluePos + blueRoll;
  setCell(bluePos, 1, "royalblue");
  console.log(`Round ${round}: Blue rolls ${blueRoll} and moves to ${bluePos}`);
}

let winner = "";
if (redPos >= finish) {
  winner = "Red";
  setCell(finish, 0, "gold");
} else {
  winner = "Blue";
  setCell(finish, 1, "gold");
}
console.log(`${winner} wins after ${round} rounds!`);
