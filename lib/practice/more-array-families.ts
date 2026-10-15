import { cases, numbers, type VariantSpec } from "./types";

/** Additional array drills. Every constant changes the task and at least one example. */
export const moreArrayFamilies: Record<string, (variant: number) => VariantSpec> = {
  "count-greater": (n) => {
    const limit = n - 30;
    return {
      parameter: "values",
      statement: `Count numbers strictly greater than ${limit}. Equal values do not count. Return 0 for an empty array.`,
      body: `return values.filter(value => value > ${limit}).length;`,
      alternative: `let count = 0; for (const value of values) if (value > ${limit}) count++; return count;`,
      explanation:
        "A strict comparison excludes the boundary. Either filter first or increment a counter while visiting each item.",
      hint: "Check the value equal to the limit before choosing the comparison operator.",
      tests: cases<number[]>(
        [
          ["mixed", [limit - 1, limit, limit + 1, limit + 5]],
          ["all above", [limit + 2, limit + 3]],
          ["empty", []],
          ["boundary only", [limit, limit]],
          ["negative side", [limit - 5, limit - 2]],
        ],
        (values) => values.reduce((count, value) => count + Number(value > limit), 0),
      ),
      wrong: `return values.filter(value => value >= ${limit}).length;`,
    };
  },
  "index-bonus": (n) => ({
    parameter: "values",
    statement: `Return a new array where the value at zero-based index i is increased by i × ${n}. Keep order and length. Empty input returns [].`,
    body: `return values.map((value, index) => value + index * ${n});`,
    alternative: `const result = []; for (let index = 0; index < values.length; index++) result.push(values[index] + index * ${n}); return result;`,
    explanation:
      "The position, not the value, determines the bonus. The first item gets no bonus because its index is zero.",
    hint: "Use the index supplied by map or a counted loop.",
    tests: cases<number[]>(
      [
        ["several positions", [5, 5, 5, 5]],
        ["negative values", [-2, 0, -2]],
        ["empty", []],
        ["single item", [9]],
        ["zeros", [0, 0, 0]],
      ],
      (values) => values.map((value, index) => value + index * n),
    ),
    wrong: `return values.map((value, index) => value + (index + 1) * ${n});`,
  }),
  "drop-every": (n) => {
    const interval = n + 1;
    return {
      parameter: "values",
      statement: `Remove the item at each one-based position divisible by ${interval}. Keep every other item in order. An empty array returns [].`,
      body: `return values.filter((_, index) => (index + 1) % ${interval} !== 0);`,
      alternative: `const result = []; for (let index = 0; index < values.length; index++) if ((index + 1) % ${interval} !== 0) result.push(values[index]); return result;`,
      explanation:
        "Array indexes start at zero, while the requested positions start at one. Add one before checking the remainder.",
      hint: "Translate index to one-based position before testing divisibility.",
      tests: cases<number[]>(
        [
          ["two removals", numbers(interval * 2 + 1, 10)],
          ["first boundary", numbers(interval)],
          ["empty", []],
          ["shorter than interval", numbers(interval - 1)],
          ["duplicates", Array(interval + 1).fill(7) as number[]],
        ],
        (values) => values.filter((_, index) => (index + 1) % interval !== 0),
      ),
      wrong: `return values.filter((_, index) => index % ${interval} !== 0);`,
    };
  },
  "bounded-product": (n) => {
    const cap = n + 2;
    return {
      parameter: "values",
      statement: `Multiply non-negative integers from left to right, returning the smaller of the product and ${cap}. Stop growth at ${cap}; an empty array has product 1. A zero makes the product zero.`,
      body: `return values.reduce((product, value) => Math.min(${cap}, product * value), 1);`,
      alternative: `let product = 1; for (const value of values) product = Math.min(${cap}, product * value); return product;`,
      explanation:
        "The multiplicative identity is one. Clamp after every multiplication, while still visiting later zeros.",
      hint: "Do not stop iterating when you reach the cap: a later zero matters.",
      tests: cases<number[]>(
        [
          ["hit cap", [2, cap, 2]],
          ["zero after cap", [cap, 3, 0]],
          ["empty", []],
          ["below cap", [1, 2]],
          ["zero first", [0, cap]],
        ],
        (values) => values.reduce((product, value) => Math.min(cap, product * value), 1),
      ),
      wrong: `let product = 1; for (const value of values) { product = Math.min(${cap}, product * value); if (product === ${cap}) break; } return product;`,
    };
  },
  "prefix-max": (n) => {
    const floor = n - 30;
    return {
      parameter: "values",
      statement: `Start with a maximum of ${floor}. After each finite number, return the greatest value seen so far, including that starting floor. Empty input returns [].`,
      body: `let best = ${floor}; return values.map(value => (best = Math.max(best, value)));`,
      alternative: `const result = []; let best = ${floor}; for (const value of values) { if (value > best) best = value; result.push(best); } return result;`,
      explanation:
        "Carry the best value forward. A value below the starting floor cannot lower any output.",
      hint: "Save the maximum after considering each new value.",
      tests: cases<number[]>(
        [
          ["rises and falls", [floor - 2, floor + 3, floor + 1, floor + 5]],
          ["all below", [floor - 4, floor - 1]],
          ["empty", []],
          ["exact floor", [floor]],
          ["one large value", [floor + 9]],
        ],
        (values) => values.map((_, index) => Math.max(floor, ...values.slice(0, index + 1))),
      ),
      wrong: `return values.map((value, index) => Math.max(${floor}, value));`,
    };
  },
  "reverse-groups": (n) => {
    const size = n + 1;
    return {
      parameter: "values",
      statement: `Reverse each consecutive group of at most ${size} items independently. Reverse the final short group too. Preserve the input array; empty input returns [].`,
      body: `const result = []; for (let i = 0; i < values.length; i += ${size}) result.push(...values.slice(i, i + ${size}).reverse()); return result;`,
      alternative: `return Array.from({ length: Math.ceil(values.length / ${size}) }, (_, group) => values.slice(group * ${size}, (group + 1) * ${size}).reverse()).flat();`,
      explanation:
        "Take a fresh slice for each group, reverse that slice, and append it. Slicing avoids changing the source array.",
      hint: "Think about the last group when its size is less than the requested width.",
      tests: cases<number[]>(
        [
          ["full and short", numbers(size * 2 + 2)],
          ["one full group", numbers(size)],
          ["empty", []],
          ["short group", numbers(Math.max(1, size - 1))],
          ["duplicates", [1, 2, 2, 3, ...numbers(size)]],
        ],
        (values) =>
          numbers(Math.ceil(values.length / size)).flatMap((group) =>
            values.slice(group * size, (group + 1) * size).reverse(),
          ),
      ),
      wrong: `return [...values].reverse();`,
    };
  },
  "gap-alerts": (n) => {
    const gap = n;
    return {
      parameter: "values",
      statement: `Given ascending integers, return zero-based indexes i where values[i] - values[i - 1] is strictly greater than ${gap}. Start at i = 1. Arrays shorter than two return [].`,
      body: `const result = []; for (let i = 1; i < values.length; i++) if (values[i] - values[i - 1] > ${gap}) result.push(i); return result;`,
      alternative: `return values.flatMap((value, i) => i && value - values[i - 1] > ${gap} ? [i] : []);`,
      explanation:
        "Compare each reading with its immediate predecessor. The gap equal to the limit does not qualify.",
      hint: "Begin at index one so every comparison has a predecessor.",
      tests: cases<number[]>(
        [
          ["large and small gaps", [0, gap, gap * 2 + 1, gap * 3 + 2]],
          ["exact boundary", [2, gap + 2]],
          ["empty", []],
          ["single", [7]],
          ["negative start", [-gap - 2, 0, gap + 1]],
        ],
        (values) => values.flatMap((value, i) => (i && value - values[i - 1]! > gap ? [i] : [])),
      ),
      wrong: `return values.flatMap((value, i) => i && value - values[i - 1] >= ${gap} ? [i] : []);`,
    };
  },
  "longest-rise": (n) => {
    const step = n;
    return {
      parameter: "values",
      statement: `Find the length of the longest consecutive run where every next integer is at least ${step} greater than the previous one. A one-item run has length 1; empty input returns 0.`,
      body: `let best = 0, run = 0; for (let i = 0; i < values.length; i++) { run = i && values[i] - values[i - 1] >= ${step} ? run + 1 : 1; best = Math.max(best, run); } return best;`,
      alternative: `if (!values.length) return 0; const lengths = values.map((_, i) => { let length = 1; while (i > 0 && values[i] - values[i - 1] >= ${step}) { length++; i--; } return length; }); return Math.max(...lengths);`,
      explanation:
        "Reset the current run when adjacent values fail the minimum rise; preserve the largest run seen anywhere.",
      hint: "Compare neighbors, not the current value with the first value of a run.",
      tests: cases<number[]>(
        [
          ["two runs", [0, step, step * 2, 0, step]],
          ["all qualify", [0, step, step * 2, step * 3]],
          ["empty", []],
          ["single", [5]],
          ["just too small", [0, step - 1, step * 2]],
        ],
        (values) => {
          let best = 0,
            run = 0;
          values.forEach((value, i) => {
            run = i && value - values[i - 1]! >= step ? run + 1 : 1;
            best = Math.max(best, run);
          });
          return best;
        },
      ),
      wrong: `return values.length ? values.length : 0;`,
    };
  },
  "max-window-sum": (n) => {
    const width = n + 1;
    return {
      parameter: "values",
      statement: `Return the greatest sum among complete consecutive windows of exactly ${width} finite numbers. Return null if there is no complete window. Negative totals remain negative.`,
      body: `if (values.length < ${width}) return null; let sum = 0, best = -Infinity; for (let i = 0; i < values.length; i++) { sum += values[i]; if (i >= ${width}) sum -= values[i - ${width}]; if (i >= ${width - 1}) best = Math.max(best, sum); } return best;`,
      alternative: `if (values.length < ${width}) return null; const sums = []; for (let i = 0; i + ${width} <= values.length; i++) sums.push(values.slice(i, i + ${width}).reduce((a, b) => a + b, 0)); return Math.max(...sums);`,
      explanation:
        "Sliding a window adds the entering number and removes the leaving number. Start the best total below all finite totals so negatives work.",
      hint: "Do not use zero as the initial best value when all windows can be negative.",
      tests: cases<number[]>(
        [
          ["overlapping windows", [...Array(width).fill(1), 9, -3]],
          ["all negative", Array(width + 1).fill(-2) as number[]],
          ["empty", []],
          ["too short", numbers(width - 1)],
          ["exact width", Array(width).fill(4) as number[]],
        ],
        (values) =>
          values.length < width
            ? null
            : Math.max(
                ...numbers(values.length - width + 1).map((i) =>
                  values.slice(i, i + width).reduce((a, b) => a + b, 0),
                ),
              ),
      ),
      wrong: `if (values.length < ${width}) return null; return Math.max(0, ...Array.from({length: values.length - ${width} + 1}, (_, i) => values.slice(i, i + ${width}).reduce((a,b) => a+b, 0)));`,
    };
  },
  "pair-gap": (n) => {
    const gap = n;
    return {
      parameter: "values",
      statement: `Find two different indexes [left, right] with left < right and values[right] - values[left] = ${gap}. Prefer the smallest right index, then smallest left. Return [] if absent. Inputs are integers.`,
      body: `const earliest = new Map(); for (let right = 0; right < values.length; right++) { const leftValue = values[right] - ${gap}; if (earliest.has(leftValue)) return [earliest.get(leftValue), right]; if (!earliest.has(values[right])) earliest.set(values[right], right); } return [];`,
      alternative: `for (let right = 1; right < values.length; right++) for (let left = 0; left < right; left++) if (values[right] - values[left] === ${gap}) return [left, right]; return [];`,
      explanation:
        "For each right value, seek an earlier value smaller by the gap. Remember the earliest index for deterministic ties.",
      hint: "Check for an earlier complement before storing the current item.",
      tests: cases<number[]>(
        [
          ["match", [4, 4 + gap, 99]],
          ["first right wins", [0, gap, 1, gap + 1]],
          ["empty", []],
          ["one item", [gap]],
          ["duplicate left", [3, 3, 3 + gap]],
          ["no match", [0, gap + 1]],
        ],
        (values) => {
          for (let right = 1; right < values.length; right++)
            for (let left = 0; left < right; left++)
              if (values[right]! - values[left]! === gap) return [left, right];
          return [];
        },
      ),
      wrong: `for (let right = 1; right < values.length; right++) for (let left = 0; left < right; left++) if (values[right] - values[left] === ${gap}) return [values[left], values[right]]; return [];`,
    };
  },
};
