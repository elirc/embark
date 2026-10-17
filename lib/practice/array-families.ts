import { cases, numbers, type VariantSpec } from "./types";

export const arrayFamilies: Record<string, (variant: number) => VariantSpec> = {
  "affine-map": (n) => {
    const factor = n + 1;
    const offset = n - 30;
    return {
      parameter: "values",
      statement: `Return a new array after multiplying every number by ${factor}, then adding ${offset}. Keep the input order. An empty array returns an empty array. Inputs are finite numbers.`,
      body: `return values.map(value => value * ${factor} + (${offset}));`,
      alternative: `const result = [];\n  for (const value of values) result.push(value * ${factor} + (${offset}));\n  return result;`,
      explanation:
        "map creates one result for each input. Multiplication happens before the offset is added. The loop alternative makes the same one-to-one transformation explicit.",
      hint: "Transform one number first, then apply that exact operation to each array element.",
      tests: cases<number[]>(
        [
          ["mixed values", [1, 4, -2]],
          ["zero and duplicates", [0, 2, 2]],
          ["empty input", []],
          ["negative value", [-3]],
          ["fractional input", [0.5, -1.5]],
        ],
        (values) => values.map((value) => value * factor + offset),
      ),
      wrong: `return values.map(value => (value + (${offset || 1})) * ${factor});`,
    };
  },
  "threshold-filter": (n) => {
    const threshold = n - 30;
    return {
      parameter: "values",
      statement: `Keep only numbers greater than or equal to ${threshold}. Return an array in the original order and preserve duplicates. An empty input returns [].`,
      body: `return values.filter(value => value >= ${threshold});`,
      alternative: `const result = [];\n  for (const value of values) if (value >= ${threshold}) result.push(value);\n  return result;`,
      explanation:
        "The inclusive comparison keeps a value exactly on the threshold. filter changes membership without changing the order of the retained elements.",
      hint: "The boundary belongs in the result: compare with >=, not just >.",
      tests: cases<number[]>(
        [
          ["both sides of the threshold", [threshold - 1, threshold + 4, threshold]],
          ["keep order", [threshold + 8, threshold + 1]],
          ["empty input", []],
          ["exact boundary twice", [threshold, threshold]],
          ["nothing qualifies", [threshold - 4, threshold - 2]],
        ],
        (values) => values.filter((value) => value >= threshold),
      ),
      wrong: `return values.filter(value => value > ${threshold});`,
    };
  },
  "sum-multiples": (n) => {
    const divisor = n + 1;
    return {
      parameter: "values",
      statement: `Sum only the integers divisible by ${divisor}. Negative multiples count too. Return 0 for an empty array or when no value qualifies.`,
      body: `return values.reduce((sum, value) => value % ${divisor} === 0 ? sum + value : sum, 0);`,
      alternative: `let total = 0;\n  for (const value of values) if (value % ${divisor} === 0) total += value;\n  return total;`,
      explanation:
        "Remainder zero means divisibility, including negative multiples. A zero starting accumulator also defines the answer for an empty array.",
      hint: "Use the remainder operator to decide whether a number should reach your accumulator.",
      tests: cases<number[]>(
        [
          ["mixed multiples", [divisor, divisor + 1, divisor * 3]],
          ["negative multiples", [-divisor * 2, divisor, 1]],
          ["empty input", []],
          ["zero", [0]],
          ["no multiples", [1, divisor - 1]],
          ["repeated multiples", [divisor, divisor]],
        ],
        (values) =>
          values.filter((value) => value % divisor === 0).reduce((sum, value) => sum + value, 0),
      ),
      wrong: "return values.reduce((sum, value) => sum + value, 0);",
    };
  },
  "clamp-values": (n) => {
    const min = n - 30;
    const max = min + 7;
    return {
      parameter: "values",
      statement: `Clamp every number into the inclusive interval [${min}, ${max}]. Values below ${min} become ${min}; values above ${max} become ${max}; values inside stay the same. Return an array in input order.`,
      body: `return values.map(value => Math.min(${max}, Math.max(${min}, value)));`,
      alternative: `return values.map(value => {\n    if (value < ${min}) return ${min};\n    if (value > ${max}) return ${max};\n    return value;\n  });`,
      explanation:
        "Math.max enforces the lower bound, and Math.min enforces the upper bound. Clamping replaces outliers instead of removing them.",
      hint: "Each input needs exactly one output, including values outside the interval.",
      tests: cases<number[]>(
        [
          ["below, inside, above", [min - 4, min + 3, max + 4]],
          ["endpoints", [min, max]],
          ["empty input", []],
          ["all below", [min - 100, min - 1]],
          ["fraction inside", [min + 0.5]],
        ],
        (values) => values.map((value) => (value < min ? min : value > max ? max : value)),
      ),
      wrong: `return values.filter(value => value >= ${min} && value <= ${max});`,
    };
  },
  progression: (n) => {
    const start = n - 30;
    const step = n + 1;
    return {
      parameter: "count",
      statement: `Return count numbers starting at ${start}, adding ${step} for each next number. count is a non-negative integer. A count of 0 returns []; a count of 1 returns only the starting number.`,
      body: `return Array.from({ length: count }, (_, index) => ${start} + index * ${step});`,
      alternative: `const result = [];\n  for (let index = 0; index < count; index++) result.push(${start} + index * ${step});\n  return result;`,
      explanation:
        "The value at zero-based index i is start + i × step. Use a strict loop bound so the result contains exactly count values.",
      hint: "The first item has index zero, so no step has been added yet.",
      tests: cases<number>(
        [
          ["three values", 3],
          ["five values", 5],
          ["zero count", 0],
          ["one value", 1],
          ["longer progression", 9],
        ],
        (count) => numbers(count).map((index) => start + index * step),
      ),
      wrong: `return Array.from({ length: count }, (_, index) => ${start} + (index + 1) * ${step});`,
    };
  },
  chunks: (n) => {
    const size = n + 1;
    return {
      parameter: "values",
      statement: `Split an array of numbers into consecutive chunks of at most ${size} items. Preserve order. Keep the final shorter chunk. An empty input returns [], not [[]].`,
      body: `const result = [];\n  for (let index = 0; index < values.length; index += ${size}) result.push(values.slice(index, index + ${size}));\n  return result;`,
      alternative: `return values.reduce((groups, value, index) => {\n    if (index % ${size} === 0) groups.push([]);\n    groups[groups.length - 1].push(value);\n    return groups;\n  }, []);`,
      explanation:
        "Advance the start index by the chunk size. slice automatically stops at the array's end, preserving a partial final chunk.",
      hint: "Use different bounds for advancing the start and for slicing each group.",
      tests: cases<number[]>(
        [
          ["partial final chunk", numbers(size + 2)],
          ["one short chunk", [4]],
          ["empty input", []],
          ["exactly one full chunk", numbers(size)],
          ["two full chunks", numbers(size * 2)],
          ["duplicates", Array(size + 1).fill(7) as number[]],
        ],
        (values) =>
          numbers(Math.ceil(values.length / size)).map((index) =>
            values.slice(index * size, (index + 1) * size),
          ),
      ),
      wrong: `return values.length ? [values.slice(0, ${size})] : [];`,
    };
  },
  rotate: (n) => ({
    parameter: "values",
    statement: `Rotate an array of numbers ${n} positions to the left. Items moved off the front wrap around to the end. Offsets wrap around the array length; an empty input returns [].`,
    body: `if (values.length === 0) return [];\n  const shift = ${n} % values.length;\n  return values.slice(shift).concat(values.slice(0, shift));`,
    alternative: `if (values.length === 0) return [];\n  return values.map((_, index) => values[(index + ${n}) % values.length]);`,
    explanation:
      "A full rotation does not change the array, so reduce the offset modulo its length. Concatenating the suffix and prefix preserves the circular order.",
    hint: "Reduce the shift modulo the array length, after handling an empty array.",
    tests: cases<number[]>(
      [
        ["offset visible", numbers(n + 3)],
        ["short queue", [10, 20, 30, 40]],
        ["empty input", []],
        ["one item", [42]],
        ["exact full rotation", numbers(n)],
        ["repeated values", [1, 1, 2]],
      ],
      (values) =>
        values.length ? values.map((_, index) => values[(index + n) % values.length]) : [],
    ),
    wrong: `return values.slice(${n});`,
  }),
  stride: (n) => {
    const step = n + 1;
    return {
      parameter: "values",
      statement: `Return the values at indexes 0, ${step}, ${step * 2}, and so on. Indexes are zero-based. Keep sampling every ${step} positions until the end. An empty input returns [].`,
      body: `return values.filter((_, index) => index % ${step} === 0);`,
      alternative: `const result = [];\n  for (let index = 0; index < values.length; index += ${step}) result.push(values[index]);\n  return result;`,
      explanation:
        "Selection depends on an element's position, not its value. Index zero always qualifies when the array has at least one element.",
      hint: "Use the index parameter supplied to filter, or step through indexes in a loop.",
      tests: cases<number[]>(
        [
          ["three samples", numbers(step * 2 + 1, 10)],
          ["first item always qualifies", [99]],
          ["empty input", []],
          ["stop before next sample", numbers(step)],
          ["values differ from indexes", Array(step + 1).fill(-7) as number[]],
        ],
        (values) => values.filter((_, index) => index % step === 0),
      ),
      wrong: `return values.filter(value => value % ${step} === 0);`,
    };
  },
  "window-sums": (n) => {
    const width = n + 1;
    return {
      parameter: "values",
      statement: `Return the sum of every consecutive window of exactly ${width} numbers. Move the window one position at a time. If the array has fewer than ${width} items, return []. Partial windows do not count.`,
      body: `const result = [];\n  let sum = 0;\n  for (let index = 0; index < values.length; index++) {\n    sum += values[index];\n    if (index >= ${width}) sum -= values[index - ${width}];\n    if (index >= ${width - 1}) result.push(sum);\n  }\n  return result;`,
      alternative: `const result = [];\n  for (let index = 0; index + ${width} <= values.length; index++) {\n    result.push(values.slice(index, index + ${width}).reduce((sum, value) => sum + value, 0));\n  }\n  return result;`,
      explanation:
        "The sliding version adds the new value and subtracts the value leaving the window, giving linear time. Re-summing each slice is simpler but costs more work for large windows.",
      hint: "Do not emit a total until the first complete window has arrived.",
      tests: cases<number[]>(
        [
          ["overlapping windows", numbers(width + 3, 1)],
          ["negative numbers", numbers(width + 1, -width)],
          ["empty input", []],
          ["too few values", numbers(width - 1)],
          ["exactly one window", numbers(width, 2)],
          ["all zeros", Array(width + 2).fill(0) as number[]],
        ],
        (values) =>
          numbers(Math.max(0, values.length - width + 1)).map((index) =>
            values.slice(index, index + width).reduce((sum, value) => sum + value, 0),
          ),
      ),
      wrong: `return values.length ? [values.reduce((sum, value) => sum + value, 0)] : [];`,
    };
  },
  "top-values": (n) => ({
    parameter: "values",
    statement: `Return the largest ${n} numbers sorted from largest to smallest. Keep duplicates. If fewer than ${n} values exist, return all of them sorted numerically. An empty input returns [].`,
    body: `return [...values].sort((a, b) => b - a).slice(0, ${n});`,
    alternative: `const result = [];\n  for (const value of values) {\n    const at = result.findIndex(item => item < value);\n    result.splice(at === -1 ? result.length : at, 0, value);\n    if (result.length > ${n}) result.pop();\n  }\n  return result;`,
    explanation:
      "The numeric comparator avoids string sorting (where 9 can rank ahead of 80). Slice enforces the requested result count while preserving duplicates.",
    hint: "JavaScript's default sort compares text. Supply a numeric comparator.",
    tests: cases<number[]>(
      [
        ["numeric ordering", [9, 80, 2, 100, -4, ...numbers(n + 1)]],
        ["short input", [3, -2]],
        ["empty input", []],
        ["duplicates remain", Array(n + 2).fill(5) as number[]],
        ["negative values", numbers(n + 2, -n - 3)],
      ],
      (values) => [...values].sort((a, b) => b - a).slice(0, n),
    ),
    wrong: `return [...values].sort().reverse().slice(0, ${n});`,
  }),
  closest: (n) => {
    const target = n - 30;
    return {
      parameter: "values",
      statement: `Return the number nearest to ${target}. If two numbers are equally near, return the smaller number. Return null for an empty array. Inputs are finite numbers.`,
      body: `if (!values.length) return null;\n  return values.reduce((best, value) => {\n    const distance = Math.abs(value - (${target}));\n    const current = Math.abs(best - (${target}));\n    return distance < current || (distance === current && value < best) ? value : best;\n  });`,
      alternative: `return values.length ? [...values].sort((a, b) => Math.abs(a - (${target})) - Math.abs(b - (${target})) || a - b)[0] : null;`,
      explanation:
        "Compare absolute distances, then compare the values themselves on a tie. A null result distinguishes missing data from a legitimate zero.",
      hint: "Write down the tie rule before choosing a comparison: the smaller value wins.",
      tests: cases<number[]>(
        [
          ["nearest reading", [target + 8, target - 2, target + 1]],
          ["tie with larger first", [target + 3, target - 3]],
          ["empty input", []],
          ["exact target", [target + 1, target]],
          ["single value", [target - 99]],
          ["tie with smaller first", [target - 2, target + 2]],
        ],
        (values) =>
          values.length
            ? [...values].sort((a, b) => Math.abs(a - target) - Math.abs(b - target) || a - b)[0]
            : null,
      ),
      wrong: `return values.length ? [...values].sort((a, b) => Math.abs(a - (${target})) - Math.abs(b - (${target})))[0] : null;`,
    };
  },
  "pair-sum": (n) => {
    const target = n - 20;
    const solve = (values: number[]) => {
      for (let right = 1; right < values.length; right++)
        for (let left = 0; left < right; left++)
          if (values[left]! + values[right]! === target) return [left, right];
      return [];
    };
    return {
      parameter: "values",
      statement: `Find two different indexes whose numbers sum to ${target}. Return [left, right] with left < right. Prefer the smallest right index; if tied, prefer the smallest left index. Return [] if no pair exists. Inputs are integers.`,
      body: `const seen = new Map();\n  for (let right = 0; right < values.length; right++) {\n    const needed = ${target} - values[right];\n    if (seen.has(needed)) return [seen.get(needed), right];\n    if (!seen.has(values[right])) seen.set(values[right], right);\n  }\n  return [];`,
      alternative: `for (let right = 1; right < values.length; right++) {\n    for (let left = 0; left < right; left++) {\n      if (values[left] + values[right] === ${target}) return [left, right];\n    }\n  }\n  return [];`,
      explanation:
        "The map remembers the earliest index for each value. Check for a complement before inserting the current value so an item cannot pair with itself. The nested loops show the required tie ordering directly.",
      hint: "Store earlier values, and ask whether target minus the current value has appeared.",
      tests: cases<number[]>(
        [
          ["matching pair", [target - 3, 3, 99]],
          ["no pair", [target + 101, target + 102]],
          ["empty input", []],
          ["cannot reuse an index", [target / 2].filter(Number.isInteger)],
          ["duplicate first values", [5, 5, target - 5]],
          ["prefer earliest right", [1, target - 1, 2, target - 2]],
          ["zero complement", [0, target]],
        ],
        solve,
      ),
      wrong: `for (let right = 1; right < values.length; right++) {\n    for (let left = 0; left < right; left++) if (values[left] + values[right] === ${target}) return [values[left], values[right]];\n  }\n  return [];`,
    };
  },
  histogram: (n) => {
    const width = n + 1;
    return {
      parameter: "values",
      statement: `Count integers by bucket number Math.floor(value / ${width}). Return an object mapping bucket numbers (as keys) to their counts. Negative values use floor, not truncation toward zero. An empty input returns {}.`,
      body: `const result = {};\n  for (const value of values) {\n    const key = Math.floor(value / ${width});\n    result[key] = (result[key] ?? 0) + 1;\n  }\n  return result;`,
      alternative: `return values.reduce((result, value) => {\n    const key = Math.floor(value / ${width});\n    return { ...result, [key]: (result[key] ?? 0) + 1 };\n  }, {});`,
      explanation:
        "A bucket's key is the floor of the quotient. For example, a small negative fraction belongs to bucket -1, not bucket 0. Increment an existing count instead of overwriting it.",
      hint: "Calculate a bucket key, initialize a missing count to zero, then increment it.",
      tests: cases<number[]>(
        [
          ["several buckets", [0, width - 1, width, width * 2]],
          ["negative boundaries", [-1, -width, -width - 1]],
          ["empty input", []],
          ["same bucket repeatedly", [0, 1, 1]],
          ["exact negative boundary", [-width * 2]],
        ],
        (values) => {
          const result: Record<string, number> = {};
          for (const value of values) {
            const key = String(Math.floor(value / width));
            result[key] = (result[key] ?? 0) + 1;
          }
          return result;
        },
      ),
      wrong: `return values.reduce((result, value) => { const key = Math.trunc(value / ${width}); result[key] = (result[key] ?? 0) + 1; return result; }, {});`,
    };
  },
  "running-total": (n) => {
    const initial = n - 30;
    return {
      parameter: "changes",
      statement: `Start a balance at ${initial}. Apply each numeric change in order and return the balance after every change. Do not include the starting balance by itself. An empty list returns [].`,
      body: `let balance = ${initial};
  return changes.map(change => {
    balance += change;
    return balance;
  });`,
      alternative: `const result = [];
  let balance = ${initial};
  for (const change of changes) {
    balance += change;
    result.push(balance);
  }
  return result;`,
      explanation:
        "The accumulator carries information from one item to the next. Add the current change before saving the new balance.",
      hint: "Unlike a regular map transformation, each result depends on the previous balance.",
      tests: cases<number[]>(
        [
          ["deposits and withdrawals", [5, -2, 4]],
          ["no change", [0, 0]],
          ["empty input", []],
          ["one withdrawal", [-8]],
          ["return to starting balance", [10, -10]],
        ],
        (changes) =>
          changes.map(
            (_, index) =>
              initial + changes.slice(0, index + 1).reduce((sum, value) => sum + value, 0),
          ),
      ),
      wrong: `return changes.map(change => ${initial} + change);`,
    };
  },
  "unique-after": (n) => {
    const threshold = n - 30;
    return {
      parameter: "values",
      statement: `Return the distinct numbers greater than or equal to ${threshold}, in the order they first appear. Ignore later duplicates. An empty input returns [].`,
      body: `return [...new Set(values.filter(value => value >= ${threshold}))];`,
      alternative: `const result = [];\n  for (const value of values) {\n    if (value >= ${threshold} && !result.includes(value)) result.push(value);\n  }\n  return result;`,
      explanation:
        "First filter by the inclusive threshold. Set keeps one copy of each number and retains insertion order, so converting it back to an array preserves first appearances.",
      hint: "Solve membership and duplication as two separate decisions.",
      tests: cases<number[]>(
        [
          ["duplicates and exclusions", [threshold + 3, threshold - 1, threshold, threshold + 3]],
          ["preserve first appearance", [threshold + 9, threshold + 1, threshold + 9]],
          ["empty input", []],
          ["exact boundary repeated", [threshold, threshold]],
          ["all excluded", [threshold - 3]],
        ],
        (values) =>
          values.filter((value, index) => value >= threshold && values.indexOf(value) === index),
      ),
      wrong: `return values.filter(value => value >= ${threshold});`,
    };
  },
};
