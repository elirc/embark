import { cases, type VariantSpec } from "./types";

export const moreRecordFamilies: Record<string, (variant: number) => VariantSpec> = {
  "sum-points": (n) => ({
    parameter: "records",
    statement: `Sum each record's numeric points plus a bonus of ${n} per record. Records have a points field. Empty input returns 0; negative points count.`,
    body: `return records.reduce((sum, record) => sum + record.points + ${n}, 0);`,
    alternative: `let total = 0; for (const record of records) total += record.points + ${n}; return total;`,
    explanation: "Add the bonus once for each record, even when its points are zero or negative.",
    hint: "The bonus depends on the number of records, not on the number of positive scores.",
    tests: cases<Array<{ points: number }>>(
      [
        ["two records", [{ points: 3 }, { points: 5 }]],
        ["negative", [{ points: -7 }, { points: 2 }]],
        ["empty", []],
        ["zero", [{ points: 0 }]],
        ["one", [{ points: 9 }]],
      ],
      (records) => records.reduce((sum, record) => sum + record.points + n, 0),
    ),
    wrong: `return records.reduce((sum, record) => sum + record.points, 0) + ${n};`,
  }),
  "add-grade": (n) => ({
    parameter: "records",
    statement: `Return new records with an added passed boolean: true when score is at least ${n}. Preserve every existing field and input order. Empty input returns [].`,
    body: `return records.map(record => ({ ...record, passed: record.score >= ${n} }));`,
    alternative: `const result = []; for (const record of records) result.push(Object.assign({}, record, { passed: record.score >= ${n} })); return result;`,
    explanation:
      "Copy each record and calculate the inclusive threshold. Do not discard existing fields.",
    hint: "A score exactly on the threshold passes.",
    tests: cases<Array<{ name: string; score: number }>>(
      [
        [
          "both sides",
          [
            { name: "a", score: n - 1 },
            { name: "b", score: n },
          ],
        ],
        ["above", [{ name: "c", score: n + 5 }]],
        ["empty", []],
        ["boundary", [{ name: "x", score: n }]],
        ["negative", [{ name: "z", score: -4 }]],
      ],
      (records) => records.map((record) => ({ ...record, passed: record.score >= n })),
    ),
    wrong: `return records.map(record => ({ ...record, passed: record.score > ${n} }));`,
  }),
  "select-minimum": (n) => ({
    parameter: "records",
    statement: `Return names of records whose numeric quantity is at least ${n}, preserving input order and duplicates. Empty input returns [].`,
    body: `return records.filter(record => record.quantity >= ${n}).map(record => record.name);`,
    alternative: `const names = []; for (const record of records) if (record.quantity >= ${n}) names.push(record.name); return names;`,
    explanation:
      "Filter by an inclusive quantity threshold, then project names without deduplicating them.",
    hint: "Keep duplicate names when they come from separate qualifying records.",
    tests: cases<Array<{ name: string; quantity: number }>>(
      [
        [
          "mixed",
          [
            { name: "a", quantity: n - 1 },
            { name: "b", quantity: n },
            { name: "b", quantity: n + 1 },
          ],
        ],
        ["all below", [{ name: "x", quantity: n - 2 }]],
        ["empty", []],
        ["boundary", [{ name: "a", quantity: n }]],
        [
          "order",
          [
            { name: "z", quantity: n + 2 },
            { name: "a", quantity: n + 1 },
          ],
        ],
      ],
      (records) => records.filter((r) => r.quantity >= n).map((r) => r.name),
    ),
    wrong: `return [...new Set(records.filter(record => record.quantity > ${n}).map(record => record.name))];`,
  }),
  "index-products": (n) => ({
    parameter: "records",
    statement: `Build an object keyed by product id, with value price + ${n}. If an id appears twice, the last record wins. IDs are safe nonempty strings. Empty input returns {}.`,
    body: `const result = {}; for (const record of records) result[record.id] = record.price + ${n}; return result;`,
    alternative: `return Object.fromEntries(records.map(record => [record.id, record.price + ${n}]));`,
    explanation:
      "Assign each id in sequence; later assignments replace earlier prices under the same key.",
    hint: "Use an object or entries to create a lookup by id.",
    tests: cases<Array<{ id: string; price: number }>>(
      [
        [
          "two ids",
          [
            { id: "a", price: 1 },
            { id: "b", price: 3 },
          ],
        ],
        [
          "duplicate id",
          [
            { id: "a", price: 2 },
            { id: "a", price: 8 },
          ],
        ],
        ["empty", []],
        ["negative price", [{ id: "x", price: -2 }]],
        ["zero", [{ id: "z", price: 0 }]],
      ],
      (records) => Object.fromEntries(records.map((record) => [record.id, record.price + n])),
    ),
    wrong: `return Object.fromEntries(records.map(record => [record.id, record.price]));`,
  }),
  "tally-status": (n) => ({
    parameter: "records",
    statement: `Count records with status "open" and points at least ${n}. Return {open: count, other: count}; other includes every remaining record. Empty input returns both zeros.`,
    body: `const result = { open: 0, other: 0 }; for (const record of records) result[record.status === "open" && record.points >= ${n} ? "open" : "other"]++; return result;`,
    alternative: `const open = records.filter(record => record.status === "open" && record.points >= ${n}).length; return { open, other: records.length - open };`,
    explanation:
      "A record counts as open only if both conditions hold. Every record belongs to exactly one bucket.",
    hint: "An open record below the points threshold belongs in other.",
    tests: cases<Array<{ status: string; points: number }>>(
      [
        [
          "mixed",
          [
            { status: "open", points: n },
            { status: "open", points: n - 1 },
            { status: "closed", points: n + 2 },
          ],
        ],
        ["all qualifying", [{ status: "open", points: n + 1 }]],
        ["empty", []],
        ["boundary", [{ status: "open", points: n }]],
        ["closed", [{ status: "closed", points: n + 5 }]],
      ],
      (records) => {
        const open = records.filter((r) => r.status === "open" && r.points >= n).length;
        return { open, other: records.length - open };
      },
    ),
    wrong: `const open = records.filter(record => record.status === "open").length; return { open, other: records.length - open };`,
  }),
  "sort-scores": (n) => ({
    parameter: "records",
    statement: `Return record names sorted by distance of score from ${n}, nearest first. Break distance ties by name in ascending ASCII order. Do not mutate the input. Empty input returns [].`,
    body: `return [...records].sort((a, b) => Math.abs(a.score - ${n}) - Math.abs(b.score - ${n}) || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)).map(record => record.name);`,
    alternative: `const remaining = [...records], names = []; while (remaining.length) { let best = 0; for (let i = 1; i < remaining.length; i++) { const a = remaining[i], b = remaining[best]; if (Math.abs(a.score - ${n}) < Math.abs(b.score - ${n}) || (Math.abs(a.score - ${n}) === Math.abs(b.score - ${n}) && a.name < b.name)) best = i; } names.push(remaining.splice(best, 1)[0].name); } return names;`,
    explanation: "Compare absolute distances numerically; compare names only when distances tie.",
    hint: "Two scores equally far from the target still need a deterministic order.",
    tests: cases<Array<{ name: string; score: number }>>(
      [
        [
          "different distances",
          [
            { name: "far", score: n + 8 },
            { name: "near", score: n + 1 },
          ],
        ],
        [
          "distance tie",
          [
            { name: "z", score: n + 2 },
            { name: "a", score: n - 2 },
          ],
        ],
        ["empty", []],
        [
          "exact",
          [
            { name: "x", score: n },
            { name: "y", score: n + 1 },
          ],
        ],
        [
          "same score",
          [
            { name: "b", score: n },
            { name: "a", score: n },
          ],
        ],
      ],
      (records) =>
        [...records]
          .sort(
            (a, b) =>
              Math.abs(a.score - n) - Math.abs(b.score - n) ||
              (a.name < b.name ? -1 : a.name > b.name ? 1 : 0),
          )
          .map((r) => r.name),
    ),
    wrong: `return [...records].sort((a, b) => Math.abs(a.score - ${n}) - Math.abs(b.score - ${n})).map(record => record.name);`,
  }),
  "merge-counts": (n) => ({
    parameter: "data",
    statement: `Merge data.left and data.right count objects. Add ${n} to each count from the right before adding it to the matching left count. Keys only on one side are kept. Empty objects produce {}. Keys are safe strings.`,
    body: `const result = { ...data.left }; for (const [key, count] of Object.entries(data.right)) result[key] = (result[key] ?? 0) + count + ${n}; return result;`,
    alternative: `return Object.fromEntries([...new Set([...Object.keys(data.left), ...Object.keys(data.right)])].map(key => [key, (data.left[key] ?? 0) + (key in data.right ? data.right[key] + ${n} : 0)]));`,
    explanation:
      "The bonus applies once per key on the right, including keys absent from the left.",
    hint: "Left-only keys do not receive the bonus.",
    tests: cases<{ left: Record<string, number>; right: Record<string, number> }>(
      [
        ["overlap", { left: { a: 2, b: 3 }, right: { a: 4, c: 1 } }],
        ["right only", { left: {}, right: { x: 0 } }],
        ["empty", { left: {}, right: {} }],
        ["left only", { left: { x: 5 }, right: {} }],
        ["negative", { left: { z: -2 }, right: { z: -3 } }],
      ],
      (data) => {
        const result = { ...data.left };
        for (const [key, count] of Object.entries(data.right))
          result[key] = (result[key] ?? 0) + count + n;
        return result;
      },
    ),
    wrong: `return { ...data.left, ...data.right };`,
  }),
  "top-records": (n) => ({
    parameter: "records",
    statement: `Return the top ${n} record names ordered by numeric score descending. Break score ties by name in ascending ASCII order. Keep duplicate records. If fewer than ${n}, return all; empty input returns [].`,
    body: `return [...records].sort((a, b) => b.score - a.score || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0)).slice(0, ${n}).map(record => record.name);`,
    alternative: `const sorted = []; for (const record of records) { let at = sorted.findIndex(item => item.score < record.score || (item.score === record.score && item.name > record.name)); if (at < 0) at = sorted.length; sorted.splice(at, 0, record); } return sorted.slice(0, ${n}).map(record => record.name);`,
    explanation:
      "Sort by score numerically, then apply a stable tie rule before taking the requested count.",
    hint: "Do not sort scores as strings or discard tied records.",
    tests: cases<Array<{ name: string; score: number }>>(
      [
        [
          "over limit",
          [
            ...Array(n).fill({ name: "x", score: 1 }),
            { name: "best", score: 90 },
            { name: "low", score: -2 },
          ],
        ],
        [
          "score tie",
          [
            { name: "z", score: 4 },
            { name: "a", score: 4 },
          ],
        ],
        ["empty", []],
        ["short", [{ name: "only", score: 3 }]],
        [
          "numeric",
          [
            { name: "nine", score: 9 },
            { name: "ten", score: 10 },
          ],
        ],
      ],
      (records) =>
        [...records]
          .sort((a, b) => b.score - a.score || (a.name < b.name ? -1 : a.name > b.name ? 1 : 0))
          .slice(0, n)
          .map((r) => r.name),
    ),
    wrong: `return [...records].sort((a, b) => String(b.score).localeCompare(String(a.score))).slice(0, ${n}).map(record => record.name);`,
  }),
  "group-initial": (n) => ({
    parameter: "records",
    statement: `Group record names by the first ${n} characters of their name. Preserve name order and duplicates within each group. Names are nonempty ASCII strings. Empty input returns {}.`,
    body: `const groups = {}; for (const record of records) { const key = record.name.slice(0, ${n}); (groups[key] ??= []).push(record.name); } return groups;`,
    alternative: `return records.reduce((groups, record) => { const key = record.name.substring(0, ${n}); return { ...groups, [key]: [...(groups[key] ?? []), record.name] }; }, {});`,
    explanation:
      "Slice the requested prefix to form each group key, then append names in source order.",
    hint: "Short names use their entire name as the key.",
    tests: cases<Array<{ name: string }>>(
      [
        [
          "shared prefix",
          [{ name: "a".repeat(n) + "x" }, { name: "a".repeat(n) + "y" }, { name: "b".repeat(n) }],
        ],
        ["short names", [{ name: "a" }, { name: "ab" }]],
        ["empty", []],
        ["duplicates", [{ name: "x" }, { name: "x" }]],
        ["case", [{ name: "A".repeat(n) }, { name: "a".repeat(n) }]],
      ],
      (records) => {
        const groups: Record<string, string[]> = {};
        for (const record of records) (groups[record.name.slice(0, n)] ??= []).push(record.name);
        return groups;
      },
    ),
    wrong: `const groups = {}; for (const record of records) (groups[record.name.slice(0, ${n + 1})] ??= []).push(record.name); return groups;`,
  }),
  "join-orders": (n) => ({
    parameter: "data",
    statement: `For each order in data.orders, return {id, total} where total is order.quantity × the matching product's price plus ${n}. Product ids are unique. If no product matches, omit that order. Preserve order and duplicates. Empty orders returns [].`,
    body: `const prices = new Map(data.products.map(product => [product.id, product.price])); return data.orders.flatMap(order => prices.has(order.productId) ? [{ id: order.id, total: order.quantity * prices.get(order.productId) + ${n} }] : []);`,
    alternative: `const result = []; for (const order of data.orders) { const product = data.products.find(item => item.id === order.productId); if (product) result.push({ id: order.id, total: order.quantity * product.price + ${n} }); } return result;`,
    explanation:
      "Join each order to its product by id. A missing product excludes the order; the fee applies to each matched order.",
    hint: "A product price of zero is still a valid match.",
    tests: cases<{
      products: Array<{ id: string; price: number }>;
      orders: Array<{ id: string; productId: string; quantity: number }>;
    }>(
      [
        [
          "matched and missing",
          {
            products: [{ id: "p", price: 3 }],
            orders: [
              { id: "a", productId: "p", quantity: 2 },
              { id: "b", productId: "x", quantity: 4 },
            ],
          },
        ],
        [
          "two orders",
          {
            products: [{ id: "p", price: 2 }],
            orders: [
              { id: "a", productId: "p", quantity: 1 },
              { id: "b", productId: "p", quantity: 3 },
            ],
          },
        ],
        ["empty", { products: [], orders: [] }],
        [
          "zero price",
          { products: [{ id: "z", price: 0 }], orders: [{ id: "c", productId: "z", quantity: 5 }] },
        ],
        ["missing all", { products: [], orders: [{ id: "d", productId: "q", quantity: 2 }] }],
      ],
      (data) =>
        data.orders.flatMap((order) => {
          const product = data.products.find((p) => p.id === order.productId);
          return product ? [{ id: order.id, total: order.quantity * product.price + n }] : [];
        }),
    ),
    wrong: `return data.orders.map(order => ({ id: order.id, total: order.quantity * (data.products.find(product => product.id === order.productId)?.price ?? 0) + ${n} }));`,
  }),
};
