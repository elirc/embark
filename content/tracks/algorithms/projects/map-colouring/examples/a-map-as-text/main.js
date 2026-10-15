import { size, setCell } from "hoist/grid";

// A small farm: three fields and a pond. Each letter is one field.
const FARM = [
  "~~~~~~~~",
  "~PPPQQQ~",
  "~PPwwQQ~",
  "~RRwwQQ~",
  "~RRRRRR~",
  "~~~~~~~~",
];
const COLOURS = { P: "wheat", Q: "yellowgreen", R: "peru", w: "steelblue" };

// A Set keeps each letter once, in the order it was first added.
const seen = new Set();
for (const line of FARM) {
  for (const char of line) {
    if (char !== "~") {
      seen.add(char);
    }
  }
}
console.log([...seen]);

// lines[y][x] reads one character: row first, then column.
console.log(`The cell at x 3, y 2 is ${FARM[2][3]}`);

size(FARM[0].length, FARM.length);
FARM.forEach((line, y) => {
  [...line].forEach((char, x) => {
    setCell(x, y, COLOURS[char] ?? "lightcyan");
  });
});
