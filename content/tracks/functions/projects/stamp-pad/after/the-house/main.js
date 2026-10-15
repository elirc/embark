// Stamp pad: a 16 x 16 picture made from stamps.
// A stamp is a function that colours a shape of cells wherever you put it.
import { size, setCell } from "hoist/grid";

const side = 16;
size(side, side);

// Your stamps go here.
function rect(x, y, w, h, color) {
  for (let row = y; row < y + h; row++) {
    for (let col = x; col < x + w; col++) {
      setCell(col, row, color);
    }
  }
}

function centerX(w) {
  return (side - w) / 2;
}

// Your picture goes here.
rect(0, 0, side, 11, "lightblue");
rect(0, 11, side, 5, "seagreen");
rect(centerX(6), 7, 6, 4, "peru");
rect(centerX(2), 9, 2, 2, "saddlebrown");
