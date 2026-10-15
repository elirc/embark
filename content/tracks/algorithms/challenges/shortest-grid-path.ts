import { defineChallenge } from "@/lib/content/define";

/** An open size x size field with the start at the top left and the end at the bottom right. */
function openField(size: number): string[] {
  return Array.from({ length: size }, (_, r) => {
    const row = ".".repeat(size).split("");
    if (r === 0) row[0] = "S";
    if (r === size - 1) row[size - 1] = "E";
    return row.join("");
  });
}

export default defineChallenge({
  id: "shortest-grid-path",
  track: "algorithms",
  title: "Shortest way through the warehouse",
  difficulty: "hard",
  access: "pro",
  concepts: ["breadth-first-search", "graphs", "grids", "queues", "visited-set"],
  statement: `A delivery robot moves through a warehouse drawn as an array of rows:

- \`"S"\` is where the robot starts and \`"E"\` is where it must go (exactly one of each);
- \`"#"\` is a shelf the robot cannot enter, and \`"."\` is open floor;
- one **move** goes to the square directly up, down, left or right. The robot cannot leave the map.

Write \`shortestPath(map)\` that returns the **fewest** moves from \`S\` to \`E\`, or \`-1\` if \`E\` cannot be reached.

\`\`\`text
S.....
.####.      9 moves: down the left side, along the
...#..      third row, down between the shelves and
.#.#.#      along the bottom. Going right first and
.#...E      around the top takes 11.
\`\`\`

| Call | Returns |
| --- | --- |
| \`shortestPath(["S.....", ".####.", "...#..", ".#.#.#", ".#...E"])\` | \`9\` |
| \`shortestPath(["S.#.", "..#E"])\` | \`-1\` |
| \`shortestPath(["S..E"])\` | \`3\` |

Constraints: up to 100 rows of up to 100 squares, all rows the same length.`,
  functionName: "shortestPath",
  starter: `function shortestPath(map) {
  let start;
  for (let r = 0; r < map.length; r += 1) {
    const c = map[r].indexOf("S");
    if (c !== -1) {
      start = [r, c];
    }
  }
  const visited = new Set();

  function walk(r, c) {
    if (r < 0 || r >= map.length || c < 0 || c >= map[r].length) {
      return -1;
    }
    if (map[r][c] === "#" || visited.has(r + "," + c)) {
      return -1;
    }
    if (map[r][c] === "E") {
      return 0;
    }
    visited.add(r + "," + c);
    const moves = [
      [0, 1],
      [1, 0],
      [0, -1],
      [-1, 0],
    ];
    for (const [dr, dc] of moves) {
      const rest = walk(r + dr, c + dc);
      if (rest !== -1) {
        return rest + 1;
      }
    }
    return -1;
  }

  return walk(start[0], start[1]);
}
`,
  visibleTests: [
    { args: [["S.....", ".####.", "...#..", ".#.#.#", ".#...E"]], expected: 9 },
    { args: [["S.#.", "..#E"]], expected: -1 },
    { args: [["S..E"]], expected: 3 },
  ],
  hiddenTests: [
    { args: [["SE"]], expected: 1, label: "the end is next to the start" },
    {
      args: [["S....", ".###.", "E...."]],
      expected: 2,
      label: "the first direction you try is not the shortest",
    },
    {
      args: [["S......", ".#####.", ".#...#.", ".#.#.#.", "...#E#."]],
      expected: 12,
      label: "a long way round",
    },
    { args: [["S.#E", "..#.", "...."]], expected: 7, label: "a wall to walk around" },
    { args: [["S", ".", "#", "E"]], expected: -1, label: "a single column with a shelf" },
    { args: [openField(30)], expected: 58, label: "an open 30 by 30 floor" },
  ],
  solution: `function shortestPath(map) {
  let start;
  for (let r = 0; r < map.length; r += 1) {
    const c = map[r].indexOf("S");
    if (c !== -1) {
      start = [r, c];
    }
  }
  const distance = new Map([[start.join(","), 0]]);
  const queue = [start];
  for (let head = 0; head < queue.length; head += 1) {
    const [r, c] = queue[head];
    const steps = distance.get(r + "," + c);
    if (map[r][c] === "E") {
      return steps;
    }
    const neighbours = [
      [r - 1, c],
      [r + 1, c],
      [r, c - 1],
      [r, c + 1],
    ];
    for (const [nr, nc] of neighbours) {
      const key = nr + "," + nc;
      const square = map[nr]?.[nc];
      if (square !== undefined && square !== "#" && !distance.has(key)) {
        distance.set(key, steps + 1);
        queue.push([nr, nc]);
      }
    }
  }
  return -1;
}
`,
  explanation: `The starter used [depth-first search](/reference/depth-first-search): it followed one direction (right first) as far as it could and returned the length of the **first** path that reached \`E\`. A path, but not the shortest one: on the example it goes right along the top and needs 11 moves instead of 9.

[Breadth-first search](/reference/breadth-first-search) (BFS) explores in rings instead. A queue holds squares waiting to be explored, and the oldest is always taken first, so:

1. the start (0 moves) is explored first;
2. then every square 1 move away, then every square 2 moves away, and so on.

So the first time BFS reaches \`E\`, no shorter path can exist: all shorter distances were explored before. The \`distance\` Map records each square's number of moves **when it is first queued**, which doubles as the visited set: a square already in the Map is never queued again, because its first distance is already the shortest.

The queue is an array read with a moving \`head\` index. \`shift()\` would also work, but it moves every remaining item each time, which turns an O(n) search into O(n²) on a big map.

**Complexity:** each of the R × C squares is queued at most once and checks four neighbours, so O(R × C) time and O(R × C) memory. Trying every path with DFS instead can take exponential time: an open 30 by 30 floor has more paths than anyone could ever list.`,
  alternative: {
    code: `function shortestPath(map) {
  let frontier = [];
  const seen = new Set();
  for (let r = 0; r < map.length; r += 1) {
    const c = map[r].indexOf("S");
    if (c !== -1) {
      frontier.push([r, c]);
      seen.add(r + "," + c);
    }
  }
  for (let moves = 0; frontier.length > 0; moves += 1) {
    const next = [];
    for (const [r, c] of frontier) {
      if (map[r][c] === "E") {
        return moves;
      }
      for (const [nr, nc] of [[r - 1, c], [r + 1, c], [r, c - 1], [r, c + 1]]) {
        const square = map[nr]?.[nc];
        if (square !== undefined && square !== "#" && !seen.has(nr + "," + nc)) {
          seen.add(nr + "," + nc);
          next.push([nr, nc]);
        }
      }
    }
    frontier = next;
  }
  return -1;
}
`,
    note: "BFS one ring at a time: frontier holds every square exactly moves steps away, and next collects the ring after it. The ring number is the distance, so no Map of distances is needed. Same O(R × C) time; this layered form is handy when you need to do something once per distance.",
  },
});
