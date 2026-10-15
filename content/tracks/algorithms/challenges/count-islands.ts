import { defineChallenge } from "@/lib/content/define";

/** A rows x cols map where land and water alternate like a chessboard. */
function chessboard(rows: number, cols: number): string[] {
  return Array.from({ length: rows }, (_, r) =>
    Array.from({ length: cols }, (_, c) => ((r + c) % 2 === 0 ? "#" : ".")).join(""),
  );
}

/** A 41 x 41 map with one island that winds back and forth like a snake. */
function snake(size: number): string[] {
  return Array.from({ length: size }, (_, r) => {
    if (r % 2 === 0) return "#".repeat(size);
    const gapAtLeft = r % 4 === 1;
    return gapAtLeft ? ".".repeat(size - 1) + "#" : "#" + ".".repeat(size - 1);
  });
}

export default defineChallenge({
  id: "count-islands",
  track: "algorithms",
  title: "Count the islands",
  difficulty: "medium",
  access: "pro",
  concepts: ["graphs", "grids", "breadth-first-search", "depth-first-search", "visited-set"],
  statement: `A map is an array of rows, each row a string: \`"#"\` is land and \`"."\` is water. Land squares that touch **up, down, left or right** belong to the same island. Squares that only touch at a corner do not. Write \`countIslands(map)\` that returns how many islands the map has.

\`\`\`text
##..#
#...#      3 islands: the three squares at the top left,
..#..      the two on the right, and the one in the middle
.....
\`\`\`

| Call | Returns |
| --- | --- |
| \`countIslands(["##..#", "#...#", "..#..", "....."])\` | \`3\` |
| \`countIslands(["#.#", "#.#", "###"])\` | \`1\`: the bottom row joins both arms |
| \`countIslands(["#.#", ".#.", "#.#"])\` | \`5\`: corners do not connect |

Constraints: up to 200 rows of up to 200 squares; every row has the same length. An empty map (\`[]\`) has no islands.`,
  functionName: "countIslands",
  starter: `function countIslands(map) {
  let islands = 0;
  for (let r = 0; r < map.length; r += 1) {
    for (let c = 0; c < map[r].length; c += 1) {
      const isLand = map[r][c] === "#";
      const landAbove = r > 0 && map[r - 1][c] === "#";
      const landLeft = c > 0 && map[r][c - 1] === "#";
      if (isLand && !landAbove && !landLeft) {
        islands += 1;
      }
    }
  }
  return islands;
}
`,
  visibleTests: [
    { args: [["##..#", "#...#", "..#..", "....."]], expected: 3 },
    { args: [["#.#", "#.#", "###"]], expected: 1 },
    { args: [["#.#", ".#.", "#.#"]], expected: 5 },
  ],
  hiddenTests: [
    { args: [[]], expected: 0, label: "an empty map" },
    { args: [["....", "...."]], expected: 0, label: "only water" },
    { args: [["####", "####"]], expected: 1, label: "only land" },
    {
      args: [["#####", "#...#", "#.#.#", "#...#", "#####"]],
      expected: 2,
      label: "an island in a lake inside a ring of land",
    },
    { args: [["#.#.#", "#####"]], expected: 1, label: "three arms joined at the bottom" },
    { args: [chessboard(40, 40)], expected: 800, label: "a 40 by 40 chessboard" },
    { args: [snake(41)], expected: 1, label: "one long snake of land on a 41 by 41 map" },
  ],
  solution: `function countIslands(map) {
  const visited = new Set();
  let islands = 0;
  for (let r = 0; r < map.length; r += 1) {
    for (let c = 0; c < map[r].length; c += 1) {
      if (map[r][c] !== "#" || visited.has(r + "," + c)) {
        continue;
      }
      islands += 1;
      const queue = [[r, c]];
      visited.add(r + "," + c);
      for (let head = 0; head < queue.length; head += 1) {
        const [row, col] = queue[head];
        const neighbours = [
          [row - 1, col],
          [row + 1, col],
          [row, col - 1],
          [row, col + 1],
        ];
        for (const [nr, nc] of neighbours) {
          const key = nr + "," + nc;
          if (map[nr]?.[nc] === "#" && !visited.has(key)) {
            visited.add(key);
            queue.push([nr, nc]);
          }
        }
      }
    }
  }
  return islands;
}
`,
  explanation: `Think of the map as a [graph](/reference/graph-data-structure): every land square is a node, and an edge joins two land squares that touch. An island is then a group of nodes that are all reachable from each other, and the task is to count those groups.

Scan the map square by square. Each time you meet land that no earlier island has claimed, that is a **new** island: count it, then visit every square of it so that none of them is counted again. Visiting uses [breadth-first search](/reference/breadth-first-search) (BFS):

1. Put the first square in a queue and mark it **visited**.
2. Take squares from the queue one at a time. For each of the four neighbours that is land and not yet visited, mark it and add it to the queue.
3. When the queue runs out, the whole island is marked.

Marking a square when it **enters** the queue (not when it leaves) keeps it from being added twice. Without the visited set, two neighbours would add each other back and forth forever. The queue is read with a moving \`head\` index instead of \`shift()\`, which would move every item each time. \`map[nr]?.[nc]\` gives \`undefined\` for a row or column outside the map, so the edges need no extra checks.

The starter counted land squares with no land above or to the left. That works for simple shapes but counts a U or a comb as several islands, because each arm starts on its own and only joins the others further down.

**Complexity:** every square is visited once and has four neighbours, so O(R × C) time and O(R × C) memory for the visited set and the queue.`,
  alternative: {
    code: `function countIslands(map) {
  const seen = map.map((row) => Array(row.length).fill(false));
  function sink(r, c) {
    if (r < 0 || r >= map.length || c < 0 || c >= map[r].length) {
      return;
    }
    if (map[r][c] !== "#" || seen[r][c]) {
      return;
    }
    seen[r][c] = true;
    sink(r - 1, c);
    sink(r + 1, c);
    sink(r, c - 1);
    sink(r, c + 1);
  }
  let islands = 0;
  for (let r = 0; r < map.length; r += 1) {
    for (let c = 0; c < map[r].length; c += 1) {
      if (map[r][c] === "#" && !seen[r][c]) {
        islands += 1;
        sink(r, c);
      }
    }
  }
  return islands;
}
`,
    note: "Depth-first search with recursion: sink marks a square and calls itself on its four neighbours, so it follows one path as far as it goes before backing up. Shorter to write, same O(R × C) time, and a grid of booleans replaces the Set. On a very large island the recursion gets very deep, and too many nested calls end in a stack overflow (RangeError); BFS with a queue has no such limit.",
  },
});
