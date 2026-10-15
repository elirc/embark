import { defineChallenge } from "@/lib/content/define";

type Road = [string, string, number];

/** The driver's big map: an n by n grid of places "row,col" with roads right and down. */
function grid(n: number): Road[] {
  const roads: Road[] = [];
  for (let r = 0; r < n; r += 1) {
    for (let c = 0; c < n; c += 1) {
      if (c + 1 < n) roads.push([`${r},${c}`, `${r},${c + 1}`, 1 + ((r * 7 + c * 3) % 9)]);
      if (r + 1 < n) roads.push([`${r},${c}`, `${r + 1},${c}`, 1 + ((r * 5 + c * 11) % 9)]);
    }
  }
  return roads;
}

interface Label {
  cost: number;
  path: string[];
}

function better(x: Label, y: Label | undefined): boolean {
  if (y === undefined) return true;
  if (x.cost !== y.cost) return x.cost < y.cost;
  if (x.path.length !== y.path.length) return x.path.length < y.path.length;
  for (let i = 0; i < x.path.length; i += 1) {
    if (x.path[i] !== y.path[i]) return x.path[i]! < y.path[i]!;
  }
  return false;
}

/** Reference answer for the big tests: { cost, stops } or null. */
function bigAnswer(n: number, from: string, to: string) {
  const adj = new Map<string, [string, number][]>();
  const add = (a: string, b: string, c: number) => {
    if (!adj.has(a)) adj.set(a, []);
    adj.get(a)!.push([b, c]);
  };
  for (const [a, b, c] of grid(n)) {
    add(a, b, c);
    add(b, a, c);
  }
  const best = new Map<string, Label>([[from, { cost: 0, path: [from] }]]);
  const done = new Set<string>();
  for (;;) {
    let pick: string | null = null;
    for (const [node, label] of best) {
      if (!done.has(node) && (pick === null || better(label, best.get(pick)))) pick = node;
    }
    if (pick === null) return null;
    const here = best.get(pick)!;
    if (pick === to) return { cost: here.cost, stops: here.path.length };
    done.add(pick);
    for (const [next, c] of adj.get(pick) ?? []) {
      if (done.has(next)) continue;
      const candidate = { cost: here.cost + c, path: [...here.path, next] };
      if (better(candidate, best.get(next))) best.set(next, candidate);
    }
  }
}

const town: Road[] = [
  ["home", "shop", 4],
  ["home", "park", 1],
  ["park", "shop", 2],
  ["shop", "work", 5],
  ["park", "work", 9],
];

const DRIVER = `// The tests call routeReport. Leave it as it is.
// roads is a list of roads, or { grid: n }: a big n by n grid of places named
// "row,col", with roads to the right and down, built here. For the grid the
// report shows the cost and how many places the path visits, not the whole path.
function routeReport(roads, from, to) {
  if (Array.isArray(roads)) {
    return cheapestRoute(roads, from, to);
  }
  const list = [];
  const n = roads.grid;
  for (let r = 0; r < n; r++) {
    for (let c = 0; c < n; c++) {
      if (c + 1 < n) {
        list.push([\`\${r},\${c}\`, \`\${r},\${c + 1}\`, 1 + ((r * 7 + c * 3) % 9)]);
      }
      if (r + 1 < n) {
        list.push([\`\${r},\${c}\`, \`\${r + 1},\${c}\`, 1 + ((r * 5 + c * 11) % 9)]);
      }
    }
  }
  const result = cheapestRoute(list, from, to);
  return result === null ? null : { cost: result.cost, stops: result.path.length };
}
`;

export default defineChallenge({
  id: "cheapest-route",
  track: "algorithms",
  title: "The cheapest route across town",
  difficulty: "hard",
  access: "pro",
  concepts: ["graph-data-structure", "greedy-algorithm", "adjacency-list", "map-collection", "time-complexity"],
  statement: `A delivery app knows the town's roads as \`[placeA, placeB, cost]\`: each road can be driven both ways and costs a whole number of at least 1. Write \`cheapestRoute(roads, from, to)\` that returns the cheapest way to get from \`from\` to \`to\` as \`{ cost, path }\`, where \`path\` lists every place visited, both ends included. If \`to\` cannot be reached, return \`null\`. From a place to itself costs \`0\`: \`{ cost: 0, path: [from] }\`.

When several routes cost the same, pick the one that visits **fewer places**; if that ties too, compare the paths place by place and pick the one whose first different place comes first alphabetically (\`<\`).

| Call | Returns |
| --- | --- |
| \`cheapestRoute(town, "home", "work")\` | \`{ cost: 8, path: ["home", "park", "shop", "work"] }\` |
| \`cheapestRoute(town, "home", "home")\` | \`{ cost: 0, path: ["home"] }\` |
| \`cheapestRoute(town, "home", "moon")\` | \`null\` |

where \`town\` is \`[["home", "shop", 4], ["home", "park", 1], ["park", "shop", 2], ["shop", "work", 5], ["park", "work", 9]]\`.

Breadth-first search finds the route with the fewest roads, but here roads have different costs. **Dijkstra's method** handles that: keep the best route found so far to every place; repeatedly take the **unfinished** place whose best route is cheapest (using the tie rules), mark it finished, and try extending its route along each road to an unfinished neighbour, keeping the extension if it beats that neighbour's best. When \`to\` is taken, its route is the answer.

Constraints: up to 1,600 places and 3,200 roads. Trying every possible route is exponential, far too slow for the big hidden tests; picking the next place by scanning all unfinished places is fine here (O(V² + E)).

The starter includes \`routeReport(roads, from, to)\`, which passes roads to your function, or builds a big grid map and reports only the cost and the number of places visited. The tests call \`routeReport\`.`,
  functionName: "routeReport",
  starter: `function cheapestRoute(roads, from, to) {
  // 1. Build an adjacency list: a Map from each place to [neighbour, cost] pairs,
  //    adding each road in both directions.
  // 2. Keep a Map of best labels { cost, path } and a Set of finished places.
  // 3. Repeat: pick the unfinished place with the best label (cost, then
  //    fewer places, then alphabetical path); stop at to; extend along its roads.
  // This takes the cheapest road out of each place, one step at a time, which
  // is greedy and can miss cheaper routes (or get stuck).
  if (from === to) {
    return { cost: 0, path: [from] };
  }
  let here = from;
  let cost = 0;
  const path = [from];
  while (here !== to && path.length <= roads.length) {
    let bestRoad = null;
    for (const [a, b, c] of roads) {
      const next = a === here ? b : b === here ? a : null;
      if (next !== null && !path.includes(next) && (bestRoad === null || c < bestRoad[1])) {
        bestRoad = [next, c];
      }
    }
    if (bestRoad === null) {
      return null;
    }
    here = bestRoad[0];
    cost += bestRoad[1];
    path.push(here);
  }
  return here === to ? { cost, path } : null;
}

${DRIVER}`,
  visibleTests: [
    { args: [town, "home", "work"], expected: { cost: 8, path: ["home", "park", "shop", "work"] } },
    { args: [town, "home", "home"], expected: { cost: 0, path: ["home"] } },
    { args: [town, "home", "moon"], expected: null },
  ],
  hiddenTests: [
    {
      args: [[["a", "b", 1], ["b", "d", 1], ["a", "c", 1], ["c", "d", 1], ["a", "d", 2]], "a", "d"],
      expected: { cost: 2, path: ["a", "d"] },
      label: "equal cost: fewer places wins",
    },
    {
      args: [[["a", "c", 1], ["c", "d", 1], ["a", "b", 1], ["b", "d", 1]], "a", "d"],
      expected: { cost: 2, path: ["a", "b", "d"] },
      label: "equal cost and length: the alphabetical path wins",
    },
    {
      args: [town, "work", "home"],
      expected: { cost: 8, path: ["work", "shop", "park", "home"] },
      label: "roads work in both directions",
    },
    {
      args: [[["x", "y", 3], ["p", "q", 1]], "x", "q"],
      expected: null,
      label: "two separate parts of town",
    },
    {
      args: [[["s", "a", 1], ["a", "t", 10], ["s", "b", 4], ["b", "t", 4]], "s", "t"],
      expected: { cost: 8, path: ["s", "b", "t"] },
      label: "the cheap first road is a trap",
    },
    { args: [{ grid: 40 }, "0,0", "39,39"], expected: bigAnswer(40, "0,0", "39,39"), label: "a 40 by 40 grid, corner to corner" },
    { args: [{ grid: 40 }, "0,39", "39,0"], expected: bigAnswer(40, "0,39", "39,0"), label: "a 40 by 40 grid, the other corners" },
  ],
  solution: `function better(x, y) {
  if (y === undefined) {
    return true;
  }
  if (x.cost !== y.cost) {
    return x.cost < y.cost;
  }
  if (x.path.length !== y.path.length) {
    return x.path.length < y.path.length;
  }
  for (let i = 0; i < x.path.length; i++) {
    if (x.path[i] !== y.path[i]) {
      return x.path[i] < y.path[i];
    }
  }
  return false;
}

function cheapestRoute(roads, from, to) {
  const neighbours = new Map();
  const link = (a, b, cost) => {
    if (!neighbours.has(a)) {
      neighbours.set(a, []);
    }
    neighbours.get(a).push([b, cost]);
  };
  for (const [a, b, cost] of roads) {
    link(a, b, cost);
    link(b, a, cost);
  }

  const best = new Map([[from, { cost: 0, path: [from] }]]);
  const finished = new Set();
  while (true) {
    let pick = null;
    for (const [place, label] of best) {
      if (!finished.has(place) && (pick === null || better(label, best.get(pick)))) {
        pick = place;
      }
    }
    if (pick === null) {
      return null;
    }
    const here = best.get(pick);
    if (pick === to) {
      return here;
    }
    finished.add(pick);
    for (const [next, cost] of neighbours.get(pick) ?? []) {
      if (!finished.has(next)) {
        const candidate = { cost: here.cost + cost, path: [...here.path, next] };
        if (better(candidate, best.get(next))) {
          best.set(next, candidate);
        }
      }
    }
  }
}

${DRIVER}`,
  explanation: `Dijkstra's method grows a set of **finished** places outward from \`from\`, cheapest first. It works because costs are never negative: when a place is the cheapest unfinished one, no route through some other unfinished place can reach it more cheaply later, since getting to that other place already costs at least as much. So its best route is final.

The solution keeps, for every place reached so far, the best **label** \`{ cost, path }\`. Each round picks the best unfinished label, finishes that place, and offers each neighbour the extended route. All three tie rules live in one function, \`better\`, which is used both to pick the next place and to decide whether an extension wins. Comparing labels the same way everywhere is what makes the tie rules come out right: extending two routes by the same road keeps their order, so the best route to a place is always built from the best route to the place before it.

Picking the next place by scanning every label is O(V) per round, O(V² + E) overall: about 2.5 million steps for 1,600 places. Big maps use a **priority queue** (a heap) to pick in O(log V) instead.

The starter is a **greedy** walk: always take the cheapest road out of the current place. On the trap test it takes the road costing 1 and then has to pay 10, where 4 + 4 was cheaper. Choosing what looks best locally is not the same as finding the best route.`,
  alternative: {
    code: `function cheapestRoute(roads, from, to) {
  // Bellman-Ford style: relax every road again and again until nothing improves.
  const best = new Map([[from, { cost: 0, path: [from] }]]);
  const isBetter = (x, y) =>
    y === undefined ||
    x.cost < y.cost ||
    (x.cost === y.cost &&
      (x.path.length < y.path.length ||
        (x.path.length === y.path.length && x.path.join("\\u0000") < y.path.join("\\u0000"))));
  let changed = true;
  while (changed) {
    changed = false;
    for (const [a, b, cost] of roads) {
      for (const [u, v] of [[a, b], [b, a]]) {
        const here = best.get(u);
        const known = best.get(v);
        if (here === undefined || (known !== undefined && here.cost + cost > known.cost)) {
          continue; // nothing to reach from, or already beaten on cost: skip the copy
        }
        if (!here.path.includes(v)) {
          const candidate = { cost: here.cost + cost, path: [...here.path, v] };
          if (isBetter(candidate, known)) {
            best.set(v, candidate);
            changed = true;
          }
        }
      }
    }
  }
  return best.has(to) ? best.get(to) : null;
}

${DRIVER}`,
    note: "Bellman-Ford instead of Dijkstra: keep improving routes along every road until a full sweep changes nothing. It is slower in the worst case (O(V × E)) but needs no choice of the next place, and it also copes with negative costs where Dijkstra cannot. Joining paths with a character that never appears in a name compares them place by place.",
  },
});
