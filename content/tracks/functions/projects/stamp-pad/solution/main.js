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

const mirror = (x, w = 1) => side - x - w;

function dots(color, y, ...xs) {
  for (let i = 0; i < xs.length; i++) {
    setCell(xs[i], y, color);
  }
}

function repeatAcross(start, step, stamp) {
  for (let x = start; x < side; x += step) {
    stamp(x);
  }
}

function makeCycle(...colors) {
  let count = 0;
  return () => {
    const color = colors[count % colors.length];
    count++;
    return color;
  };
}

const nextPetal = makeCycle("tomato", "gold", "orchid");

const flower = (x) => {
  setCell(x, 13, nextPetal());
  setCell(x, 14, "darkgreen");
};

function roof(x, y, w, color) {
  if (w <= 0) {
    return;
  }
  rect(x, y, w, 1, color);
  roof(x + 1, y - 1, w - 2, color);
}

function inCircle(x, y, cx, cy, r) {
  return (x - cx) * (x - cx) + (y - cy) * (y - cy) <= r * r;
}

function disc(cx, cy, r, color) {
  for (let y = 0; y < side; y++) {
    for (let x = 0; x < side; x++) {
      if (inCircle(x, y, cx, cy, r)) {
        setCell(x, y, color);
      }
    }
  }
}

// Your picture goes here.
rect(0, 0, side, 11, "lightblue");
rect(0, 11, side, 5, "seagreen");
rect(centerX(6), 7, 6, 4, "peru");
rect(centerX(2), 9, 2, 2, "saddlebrown");
rect(6, 8, 1, 1, "lightyellow");
rect(mirror(6), 8, 1, 1, "lightyellow");
dots("white", 10, 0, 2, 4, 11, 13, 15);
repeatAcross(1, 3, flower);
roof(centerX(8), 6, 8, "firebrick");
disc(13, 2, 2, "gold");
