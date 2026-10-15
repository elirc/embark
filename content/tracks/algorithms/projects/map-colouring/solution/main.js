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

// Colours every region with the palette by backtracking, or returns null when it cannot.
function colourMap(borders, order, palette, stats = { tries: 0 }) {
  const colouring = {};

  function place(index) {
    if (index === order.length) {
      return true;
    }
    const region = order[index];
    for (const colour of palette) {
      stats.tries += 1;
      if (!canUse(borders, colouring, region, colour)) {
        continue;
      }
      colouring[region] = colour; // choose
      stats.frames?.push({ region, colour });
      if (place(index + 1)) {
        return true; // explore
      }
      delete colouring[region]; // unchoose
      stats.frames?.push({ region, colour: null });
    }
    return false;
  }

  return place(0) ? colouring : null;
}

// The fewest colours from the palette that colour the map, and the colouring itself.
function fewestColours(borders, order, palette) {
  for (let count = 1; count <= palette.length; count++) {
    const colouring = colourMap(borders, order, palette.slice(0, count));
    if (colouring !== null) {
      return { count, colouring };
    }
  }
  return null;
}

// The regions with the most neighbours first; ties in alphabetical order.
function busiestFirst(borders) {
  return Object.keys(borders).sort(
    (a, b) => borders[b].length - borders[a].length || a.localeCompare(b),
  );
}

// Draws the bare map, then replays the search one frame every DELAY milliseconds.
function play(lines, frames) {
  drawMap(lines, {});
  frames.forEach((frame, index) => {
    setTimeout(() => paintRegion(lines, frame.region, frame.colour), (index + 1) * DELAY);
  });
}

const regions = regionsOf(WEND);
console.log(`Wend has ${regions.length} regions: ${regions.join(" ")}`);

const borders = bordersOf(WEND);
for (const region of regions) {
  console.log(`${region} borders ${borders[region].join(", ")}`);
}

const greedy = greedyColouring(borders, regions, PALETTE);
console.log(`Greedy colouring used ${new Set(Object.values(greedy)).size} colours`);

const fewest = fewestColours(borders, regions, PALETTE);
console.log(`Wend needs ${fewest.count} colours`);

const three = PALETTE.slice(0, fewest.count);
const readingStats = { tries: 0 };
colourMap(borders, regions, three, readingStats);
console.log(`Reading order: ${readingStats.tries} tries`);

const busiest = busiestFirst(borders);
const busiestStats = { tries: 0 };
colourMap(borders, busiest, three, busiestStats);
console.log(`Busiest first (${busiest.join(" ")}): ${busiestStats.tries} tries`);

const search = { tries: 0, frames: [] };
colourMap(borders, regions, three, search);
console.log(`Replaying ${search.frames.length} frames`);
play(WEND, search.frames);
