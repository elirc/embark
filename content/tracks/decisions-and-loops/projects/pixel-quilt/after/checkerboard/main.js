// Pixel quilt: a 12 x 12 patchwork, coloured one cell at a time.
// Cell (x, y) is column x from the left and row y from the top, both counted from 0.
import { size, setCell } from "hoist/grid";

const side = 12;
size(side, side);

// Your code below.

for (let y = 0; y < side; y++) {
  for (let x = 0; x < side; x++) {
    if ((x + y) % 2 === 0) {
      setCell(x, y, "navy");
    } else {
      setCell(x, y, "lightblue");
    }
  }
}
