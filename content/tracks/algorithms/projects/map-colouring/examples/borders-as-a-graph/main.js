const FARM = [
  "~~~~~~~~",
  "~PPPQQQ~",
  "~PPwwQQ~",
  "~RRwwQQ~",
  "~RRRRRR~",
  "~~~~~~~~",
];

// One Set per field, so a border seen many times is only kept once.
const touching = { P: new Set(), Q: new Set(), R: new Set(), w: new Set() };

FARM.forEach((line, y) => {
  [...line].forEach((here, x) => {
    if (here === "~") {
      return;
    }
    // Only look right and down: every border between two cells is seen exactly once.
    for (const there of [line[x + 1], FARM[y + 1]?.[x]]) {
      if (there !== undefined && there !== "~" && there !== here) {
        touching[here].add(there);
        touching[there].add(here);
      }
    }
  });
});

// The adjacency list: each field with a sorted array of its neighbours.
const borders = {};
for (const [field, neighbours] of Object.entries(touching)) {
  borders[field] = [...neighbours].sort();
}
console.log(borders);
