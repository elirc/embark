// Map colouring: colour every region of a map so that no two neighbours share a colour.
// Cell (x, y) is column x from the left and row y from the top, both counted from 0.
import { size, setCell } from "hoist/grid";

const SEA = "~";
const SEA_COLOUR = "lightcyan";
const LAND_COLOUR = "silver"; // land that has no colour yet
const PALETTE = ["tomato", "gold", "mediumseagreen", "cornflowerblue"];
const DELAY = 60; // milliseconds between two animation frames

// The island of Wend. Each letter is one region; "~" is sea.
const WEND = [
  "~~~~~~~~~~~~~~~~~~~",
  "~~~~~AAAAAABB~~~~~~",
  "~~~CCAAAAABBBBBB~~~",
  "~~CCCCAAAABBBBBD~~~",
  "~CCEEEFFFFBBBBBDD~~",
  "~EEEEEFFFFBBGGGHDD~",
  "~EEEEFFFFIIGGGGHHH~",
  "~EEEEFIIIIIGGGGHHH~",
  "~EEEIIIIIIIGGGGHH~~",
  "~~EIIIIIIIIGGGGH~~~",
  "~~~~~IIIIIIGG~~~~~~",
  "~~~~~~~~~II~~~~~~~~",
  "~~~~~~~~~~~~~~~~~~~",
];

// ---- Your code goes below this line. ----

// Every region's letter, in the order you meet them reading the map like a page.
function regionsOf(lines) {
  const seen = new Set();
  for (const line of lines) {
    for (const char of line) {
      if (char !== SEA) {
        seen.add(char);
      }
    }
  }
  return [...seen];
}

// Paints one region's cells in `colour`, or in LAND_COLOUR when `colour` is null.
function paintRegion(lines, region, colour) {
  lines.forEach((line, y) => {
    [...line].forEach((char, x) => {
      if (char === region) {
        setCell(x, y, colour ?? LAND_COLOUR);
      }
    });
  });
}

// Paints the whole map: the sea, then every region in its colour from `colouring`.
function drawMap(lines, colouring) {
  size(lines[0].length, lines.length);
  lines.forEach((line, y) => {
    [...line].forEach((char, x) => {
      if (char === SEA) {
        setCell(x, y, SEA_COLOUR);
      }
    });
  });
  for (const region of regionsOf(lines)) {
    paintRegion(lines, region, colouring[region]);
  }
}

// Which regions touch which: an adjacency list with each list in alphabetical order.
function bordersOf(lines) {
  const touching = {};
  for (const region of regionsOf(lines)) {
    touching[region] = new Set();
  }
  lines.forEach((line, y) => {
    [...line].forEach((here, x) => {
      if (here === SEA) {
        return;
      }
      for (const there of [line[x + 1], lines[y + 1]?.[x]]) {
        if (there !== undefined && there !== SEA && there !== here) {
          touching[here].add(there);
          touching[there].add(here);
        }
      }
    });
  });
  const borders = {};
  for (const [region, neighbours] of Object.entries(touching)) {
    borders[region] = [...neighbours].sort();
  }
  return borders;
}

// True when no neighbour of `region` already has `colour`.
function canUse(borders, colouring, region, colour) {
  return borders[region].every((neighbour) => colouring[neighbour] !== colour);
}

// Gives each region, in order, the first colour of the palette that it can use.
function greedyColouring(borders, order, palette) {
  const colouring = {};
  for (const region of order) {
    colouring[region] = palette.find((colour) => canUse(borders, colouring, region, colour));
  }
  return colouring;
}

const regions = regionsOf(WEND);
console.log(`Wend has ${regions.length} regions: ${regions.join(" ")}`);

const borders = bordersOf(WEND);
for (const region of regions) {
  console.log(`${region} borders ${borders[region].join(", ")}`);
}

const greedy = greedyColouring(borders, regions, PALETTE);
console.log(`Greedy colouring used ${new Set(Object.values(greedy)).size} colours`);

drawMap(WEND, greedy);
