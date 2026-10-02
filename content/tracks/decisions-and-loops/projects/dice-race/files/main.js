// Dice race: Red and Blue roll a die each round and move that many cells.
// Row 0 is Red's lane and row 1 is Blue's lane. The black cells mark the finish.
import { size, setCell } from "hoist/grid";

const finish = 16;
size(finish + 6, 2);
setCell(finish, 0, "black");
setCell(finish, 1, "black");

// Your code below.
