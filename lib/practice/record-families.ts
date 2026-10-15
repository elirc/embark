import { cases, numbers, type VariantSpec } from "./types";

type Score = { name: string; score: number };
type Item = { price: number; quantity: number };
type Interval = [number, number];

export const recordFamilies: Record<string, (variant: number) => VariantSpec> = {
  "scale-object": (n) => {
    const factor = n + 1;
    return {
      parameter: "record",
      statement: `Return an object with the same own enumerable string keys as record, but multiply every numeric value by ${factor}. All input values are finite numbers. An empty object returns {}. Keys such as "constructor" are ordinary data keys.`,
      body: `return Object.fromEntries(Object.entries(record).map(([key, value]) => [key, value * ${factor}]));`,
      alternative: `const entries = [];\n  for (const key of Object.keys(record)) entries.push([key, record[key] * ${factor}]);\n  return Object.fromEntries(entries);`,
      explanation:
        "Object.entries exposes key/value pairs. Transform only the value, then use Object.fromEntries to rebuild own data properties safely, including unusual key names.",
      hint: "Keep each entry's key and change only its value.",
      tests: cases<Record<string, number>>(
        [
          ["several values", { red: 3, blue: -2 }],
          ["zero", { total: 0 }],
          ["empty object", {}],
          ["fraction", { half: 0.5 }],
          [
            "unusual own keys",
            Object.fromEntries([
              ["__proto__", 2],
              ["constructor", 4],
            ]),
          ],
        ],
        (record) =>
          Object.fromEntries(Object.entries(record).map(([key, value]) => [key, value * factor])),
      ),
      wrong: `return Object.fromEntries(Object.entries(record).map(([key, value]) => [key, value + ${factor}]));`,
    };
  },
  "prefix-keys": (n) => {
    const prefix = `v${n}_`;
    return {
      parameter: "record",
      statement: `Return an object with "${prefix}" prepended to every own enumerable string key of record. Preserve each value, including false, null, 0, and empty strings. An empty object returns {}.`,
      body: `return Object.fromEntries(Object.entries(record).map(([key, value]) => [${JSON.stringify(prefix)} + key, value]));`,
      alternative: `const result = {};\n  for (const key of Object.keys(record)) result[${JSON.stringify(prefix)} + key] = record[key];\n  return result;`,
      explanation:
        "Renaming a property is a transformation of its key, not its value. Entries let you keep falsy values without accidentally filtering them out.",
      hint: "Do not test whether a value is truthy before copying it.",
      tests: cases<Record<string, unknown>>(
        [
          ["rename two fields", { name: "Ada", score: 7 }],
          ["falsy values", { zero: 0, no: false, empty: "", missing: null }],
          ["empty object", {}],
          ["empty key", { "": 3 }],
          ["already prefixed key", { [prefix + "name"]: "Lin" }],
          ["nested value", { detail: { ok: true } }],
        ],
        (record) =>
          Object.fromEntries(Object.entries(record).map(([key, value]) => [prefix + key, value])),
      ),
      wrong: `return Object.fromEntries(Object.entries(record).filter(([, value]) => value).map(([key, value]) => [${JSON.stringify(prefix)} + key, value]));`,
    };
  },
  "pick-fields": (n) => {
    const keys = ["name", `field${n}`, "active"];
    const allowed = JSON.stringify(keys);
    return {
      parameter: "record",
      statement: `Copy only these own properties, when present: ${keys.map((key) => `"${key}"`).join(", ")}. Ignore all other properties. Do not add missing properties. Preserve falsy values. Input is an ordinary JSON object.`,
      body: `return Object.fromEntries(${allowed}.filter(key => Object.hasOwn(record, key)).map(key => [key, record[key]]));`,
      alternative: `const result = {};\n  for (const key of ${allowed}) {\n    if (Object.prototype.hasOwnProperty.call(record, key)) result[key] = record[key];\n  }\n  return result;`,
      explanation:
        "Property existence differs from truthiness. Object.hasOwn correctly recognizes an existing property whose value is false, zero, null, or an empty string.",
      hint: "Check whether the property exists, not whether its value converts to true.",
      tests: cases<Record<string, unknown>>(
        [
          ["selected and ignored fields", { name: "Ada", [`field${n}`]: 12, extra: 99 }],
          ["preserve false", { active: false, name: "" }],
          ["empty object", {}],
          ["zero and null", { [`field${n}`]: 0, name: null }],
          ["wrong numbered field", { [`field${n + 1}`]: "ignore" }],
          ["all requested properties", { active: true, name: "Lin", [`field${n}`]: [1, 2] }],
        ],
        (record) =>
          Object.fromEntries(Object.entries(record).filter(([key]) => keys.includes(key))),
      ),
      wrong: `return Object.fromEntries(${allowed}.filter(key => record[key]).map(key => [key, record[key]]));`,
    };
  },
  "qualifying-records": (n) => ({
    parameter: "records",
    statement: `Each record has a string name and numeric score. Return the names of records with score at least ${n}. Preserve input order and repeated names. An empty input returns [].`,
    body: `return records.filter(record => record.score >= ${n}).map(record => record.name);`,
    alternative: `const names = [];\n  for (const record of records) if (record.score >= ${n}) names.push(record.name);\n  return names;`,
    explanation:
      "Filtering chooses which records qualify. Mapping then projects just their names. The comparison includes a score exactly equal to the cutoff.",
    hint: "Decide which records survive before transforming each one into its name.",
    tests: cases<Score[]>(
      [
        [
          "above and below cutoff",
          [
            { name: "Ada", score: n - 1 },
            { name: "Lin", score: n + 1 },
          ],
        ],
        ["exact cutoff", [{ name: "Sam", score: n }]],
        ["empty input", []],
        [
          "duplicates",
          [
            { name: "Ada", score: n },
            { name: "Ada", score: n + 3 },
          ],
        ],
        ["none qualify", [{ name: "Noor", score: n - 4 }]],
        ["empty name is data", [{ name: "", score: n }]],
      ],
      (records) => records.flatMap((record) => (record.score >= n ? [record.name] : [])),
    ),
    wrong: `return records.filter(record => record.score > ${n}).map(record => record.name);`,
  }),
  "group-records": (n) => {
    const width = n + 1;
    return {
      parameter: "records",
      statement: `Each record has a string name and integer score. Group names by Math.floor(score / ${width}). Return an object whose keys are band numbers and whose values are arrays of names in original order. Include repeated names and negative score bands. Empty input returns {}.`,
      body: `const groups = {};\n  for (const record of records) {\n    const band = Math.floor(record.score / ${width});\n    (groups[band] ??= []).push(record.name);\n  }\n  return groups;`,
      alternative: `return records.reduce((groups, record) => {\n    const band = Math.floor(record.score / ${width});\n    return { ...groups, [band]: [...(groups[band] ?? []), record.name] };\n  }, {});`,
      explanation:
        "Each band holds a collection, not a single record. Append to the existing collection to preserve earlier members. Floor assigns negative scores to the correct lower band.",
      hint: "Initialize an array only the first time you encounter a band, then append names.",
      tests: cases<Score[]>(
        [
          [
            "two bands",
            [
              { name: "Ada", score: 0 },
              { name: "Lin", score: width },
              { name: "Sam", score: 1 },
            ],
          ],
          [
            "negative scores",
            [
              { name: "Noor", score: -1 },
              { name: "Kai", score: -width },
            ],
          ],
          ["empty input", []],
          ["exact boundary", [{ name: "Ada", score: width * 2 }]],
          [
            "repeated names",
            [
              { name: "Ada", score: 0 },
              { name: "Ada", score: 1 },
            ],
          ],
        ],
        (records) => {
          const groups: Record<string, string[]> = {};
          for (const record of records)
            (groups[String(Math.floor(record.score / width))] ??= []).push(record.name);
          return groups;
        },
      ),
      wrong: `const groups = {};\n  for (const record of records) groups[Math.floor(record.score / ${width})] = [record.name];\n  return groups;`,
    };
  },
  "lower-bound": (n) => {
    const target = n - 30;
    return {
      parameter: "values",
      statement: `The input numbers are sorted in ascending order. Return the first index whose value is greater than or equal to ${target}. If no such value exists, return the array length. For duplicates, return the first qualifying index. An empty input returns 0.`,
      body: `let low = 0;\n  let high = values.length;\n  while (low < high) {\n    const middle = Math.floor((low + high) / 2);\n    if (values[middle] < ${target}) low = middle + 1;\n    else high = middle;\n  }\n  return low;`,
      alternative: `const index = values.findIndex(value => value >= ${target});\n  return index === -1 ? values.length : index;`,
      explanation:
        "Binary search narrows a half-open interval [low, high). Equality moves the upper bound left, so duplicates resolve to the first position. The linear alternative is useful for checking the behavior on small arrays. Tests verify the result, not runtime complexity.",
      hint: "When the middle value qualifies, a valid answer might still exist to its left.",
      tests: cases<number[]>(
        [
          ["target between values", [target - 3, target - 1, target + 2, target + 9]],
          ["duplicate targets", [target - 1, target, target, target + 1]],
          ["empty input", []],
          ["everything below", [target - 3, target - 2]],
          ["everything above", [target + 1, target + 5]],
          ["exact singleton", [target]],
          ["longer array", numbers(70, target - 35)],
        ],
        (values) => {
          const index = values.findIndex((value) => value >= target);
          return index < 0 ? values.length : index;
        },
      ),
      wrong: `return values.findIndex(value => value >= ${target});`,
    };
  },
  "inventory-total": (n) => ({
    parameter: "items",
    statement: `Each item has non-negative integer price and quantity. Add a fee of ${n} to the price of each unit, then multiply by quantity. Return the sum across all items. A zero quantity contributes 0, and an empty basket returns 0.`,
    body: `return items.reduce((total, item) => total + (item.price + ${n}) * item.quantity, 0);`,
    alternative: `let total = 0;\n  for (const item of items) total += item.price * item.quantity + ${n} * item.quantity;\n  return total;`,
    explanation:
      "The fee applies to each unit, so quantity multiplies both the price and the fee. A zero quantity should not add even one fee.",
    hint: "Put price plus fee inside parentheses before multiplying by quantity.",
    tests: cases<Item[]>(
      [
        [
          "several basket rows",
          [
            { price: 10, quantity: 2 },
            { price: 3, quantity: 4 },
          ],
        ],
        ["one unit", [{ price: 9, quantity: 1 }]],
        ["empty basket", []],
        ["zero quantity", [{ price: 100, quantity: 0 }]],
        ["free units still pay fee", [{ price: 0, quantity: 3 }]],
        [
          "duplicate rows",
          [
            { price: 2, quantity: 2 },
            { price: 2, quantity: 2 },
          ],
        ],
      ],
      (items) =>
        items
          .map((item) => item.price * item.quantity + n * item.quantity)
          .reduce((sum, value) => sum + value, 0),
    ),
    wrong: `return items.reduce((total, item) => total + item.price * item.quantity + ${n}, 0);`,
  }),
  checksum: (n) => {
    const modulus = n + 2;
    return {
      parameter: "values",
      statement: `Start checksum at 0. For each integer, replace checksum with (checksum * 31 + value) modulo ${modulus}. Normalize the result to the range 0 through ${modulus - 1}, even for negative values. Return the final checksum. Empty input returns 0.`,
      body: `return values.reduce((checksum, value) => ((checksum * 31 + value) % ${modulus} + ${modulus}) % ${modulus}, 0);`,
      alternative: `let checksum = 0;\n  for (const value of values) {\n    checksum = (checksum * 31 + value) % ${modulus};\n    if (checksum < 0) checksum += ${modulus};\n  }\n  return checksum === 0 ? 0 : checksum;`,
      explanation:
        "A rolling checksum carries its previous state into each update, making order matter. JavaScript remainder can be negative; adding the modulus and reducing again produces a non-negative value.",
      hint: "JavaScript's % operator is remainder. Normalize negative remainders before returning.",
      tests: cases<number[]>(
        [
          ["positive sequence", [1, 5, 8]],
          ["negative value", [-1]],
          ["empty input", []],
          ["zero", [0]],
          ["exact modulus", [modulus, -modulus]],
          ["mixed signs", [modulus + 2, -modulus * 3 - 1, 4]],
          ["reversed order", [8, 5, 1]],
        ],
        (values) => {
          let sum = 0;
          for (const value of values) {
            sum = (sum * 31 + value) % modulus;
            if (sum < 0) sum += modulus;
          }
          return sum === 0 ? 0 : sum;
        },
      ),
      wrong: `return values.reduce((checksum, value) => (checksum * 31 + value) % ${modulus}, 0);`,
    };
  },
  "merge-intervals": (n) => {
    const gap = n - 1;
    const merge = (intervals: Interval[]) => {
      const result: Interval[] = [];
      for (const [start, end] of [...intervals].sort((a, b) => a[0] - b[0] || a[1] - b[1])) {
        const previous = result[result.length - 1];
        if (previous && start - previous[1] <= gap) previous[1] = Math.max(previous[1], end);
        else result.push([start, end]);
      }
      return result;
    };
    return {
      parameter: "intervals",
      statement: `Each interval is [start, end] with integer start <= end. Sort by start, then merge intervals whenever the next start is at most ${gap} beyond the current end. Overlapping and touching intervals merge too. Return sorted merged intervals. Empty input returns [].`,
      body: `const sorted = intervals.map(pair => [...pair]).sort((a, b) => a[0] - b[0] || a[1] - b[1]);\n  const result = [];\n  for (const [start, end] of sorted) {\n    const previous = result[result.length - 1];\n    if (previous && start <= previous[1] + ${gap}) previous[1] = Math.max(previous[1], end);\n    else result.push([start, end]);\n  }\n  return result;`,
      alternative: `return [...intervals].sort((a, b) => a[0] - b[0]).reduce((result, [start, end]) => {\n    const previous = result[result.length - 1];\n    if (!previous || start - previous[1] > ${gap}) return [...result, [start, end]];\n    return [...result.slice(0, -1), [previous[0], Math.max(previous[1], end)]];\n  }, []);`,
      explanation:
        "Sorting puts the next possible merge beside the active interval. Keep the maximum end so a nested interval cannot shrink the range. The allowed gap is inclusive, and each merge can enable the next one.",
      hint: "After sorting, compare each interval only to the last merged interval.",
      tests: cases<Interval[]>(
        [
          [
            "unsorted overlap",
            [
              [8, 10],
              [1, 5],
              [3, 9],
            ],
          ],
          [
            "gap exactly allowed",
            [
              [0, 2],
              [2 + gap, 5 + gap],
            ],
          ],
          ["empty input", []],
          [
            "gap too large",
            [
              [0, 2],
              [3 + gap, 5 + gap],
            ],
          ],
          [
            "nested interval",
            [
              [1, 20],
              [2, 3],
            ],
          ],
          [
            "chain of merges",
            [
              [0, 1],
              [1 + gap, 2 + gap],
              [2 + gap * 2, 3 + gap * 2],
            ],
          ],
          [
            "negative and zero-width intervals",
            [
              [-3, -1],
              [-1, -1],
              [0, 0],
            ],
          ],
        ],
        merge,
      ),
      wrong: "return [...intervals].sort((a, b) => a[0] - b[0]);",
    };
  },
};
