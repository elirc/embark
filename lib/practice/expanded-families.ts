import { cases, type VariantSpec } from "./types";
import type { PracticeFamily } from "./metadata";
import { wrongForFamily } from "./expanded-wrong";

type Difficulty = PracticeFamily["difficulty"];
type Entry<T> = [string, T];
interface Definition<T> {
  id: string;
  title: string;
  description: string;
  difficulty: Difficulty;
  concepts: string[];
  statement: (n: number) => string;
  body: (n: number) => string;
  alternative: (n: number) => string;
  expected: (input: T, n: number) => unknown;
  inputs: (n: number) => Entry<T>[];
  wrong?: (n: number) => string;
  hint?: string;
}

const definitions: Array<{ family: PracticeFamily; build: (n: number) => VariantSpec }> = [];
function add<T>(definition: Definition<T>) {
  definitions.push({
    family: {
      id: definition.id,
      title: definition.title,
      description: definition.description,
      difficulty: definition.difficulty,
      concepts: definition.concepts,
    },
    build: (n) => ({
      parameter: "input",
      statement: definition.statement(n),
      body: definition.body(n),
      alternative: definition.alternative(n),
      explanation: definition.description,
      hint: definition.hint ?? `Work through the boundary for ${n}, then consider an empty input.`,
      tests: cases(definition.inputs(n), (input) => definition.expected(input, n)),
      wrong: definition.wrong ? definition.wrong(n) : wrongForFamily(definition.id, n),
    }),
  });
}

const nums = (n: number): Entry<number[]>[] => [
  ["mixed around boundary", [n - 2, n, n + 3, -n, 0]],
  ["duplicates", [n, n, n + 1, n - 1]],
  ["empty", []],
  ["single value", [n + 4]],
  ["negative and zero", [-n - 2, -1, 0, 2]],
  ["ordered values", [1, 2, 3, 4, 5, n]],
];
const words = (n: number): Entry<string>[] => [
  ["mixed text", `one  TWO three-${n} one`],
  ["repeated letters", `aaabbb${"c".repeat(n)}`],
  ["empty", ""],
  ["spacing", `  alpha   beta ${n}  `],
  ["punctuation", `a,b;a.b!${n}`],
  ["exact length", "x".repeat(n)],
  ["case variants", `${"x".repeat(n)} ${"X".repeat(n)}`],
];
function addNum(
  id: string,
  title: string,
  description: string,
  concepts: string[],
  statement: (n: number) => string,
  body: (n: number) => string,
  alternative: (n: number) => string,
  expected: (input: number[], n: number) => unknown,
  inputs: (n: number) => Entry<number[]>[] = nums,
) {
  add<number[]>({
    id,
    title,
    description,
    difficulty: "medium",
    concepts,
    statement,
    body,
    alternative,
    expected,
    inputs,
  });
}
function addText(
  id: string,
  title: string,
  description: string,
  concepts: string[],
  statement: (n: number) => string,
  body: (n: number) => string,
  alternative: (n: number) => string,
  expected: (input: string, n: number) => unknown,
  inputs: (n: number) => Entry<string>[] = words,
) {
  add<string>({
    id,
    title,
    description,
    difficulty: "medium",
    concepts,
    statement: (n) =>
      id === "first-repeated-char" ? statement(n) : `${statement(n)} Input contains ASCII text.`,
    body,
    alternative,
    expected,
    inputs,
  });
}

// Numeric algorithms: every requirement embeds the variant's boundary or target.
add<number[]>({
  id: "prefix-min",
  title: "Track the smallest reading",
  description: "Return the minimum seen after each position.",
  difficulty: "medium",
  concepts: ["arrays", "accumulators", "minimum"],
  inputs: nums,
  statement: (n) =>
    `Start with a baseline of ${n}; return the running minimum after each number. Empty input returns [].`,
  body: (n) => `let low=${n}; return input.map(value => (low=Math.min(low,value)));`,
  alternative: (n) =>
    `let low=${n}; const out=[]; for(const value of input){ if(value<low) low=value; out.push(low); } return out;`,
  expected: (a, n) => {
    let low = n;
    return a.map((v) => (low = Math.min(low, v)));
  },
  wrong: (n) => `return input.map(value => Math.min(value,${n}));`,
});
add<number[]>({
  id: "prefix-averages",
  title: "Average each prefix",
  description: "Calculate a mean for every prefix, including negative values.",
  difficulty: "medium",
  concepts: ["arrays", "prefix-sums", "averages"],
  inputs: nums,
  statement: (n) =>
    `Add a starting balance of ${n} to each prefix total; divide by the number of input values in that prefix. Return [] for empty input.`,
  body: (n) => `let sum=${n}; return input.map((value,index)=>(sum+=value)/(index+1));`,
  alternative: (n) =>
    `const result=[]; let total=${n}; for(let i=0;i<input.length;i++){total+=input[i];result.push(total/(i+1));}return result;`,
  expected: (a, n) => a.map((_, i) => (n + a.slice(0, i + 1).reduce((s, v) => s + v, 0)) / (i + 1)),
  wrong: () => `return input.map(value=>value);`,
});
add<number[]>({
  id: "suffix-sums",
  title: "Sum from each position",
  description: "Build suffix totals by traversing backward.",
  difficulty: "medium",
  concepts: ["arrays", "suffix-sums", "loops"],
  inputs: nums,
  statement: (n) =>
    `Return the sum from each position to the end, with ${n} added to every suffix total. Empty input returns [].`,
  body: (n) =>
    `const out=Array(input.length);let sum=${n};for(let i=input.length-1;i>=0;i--)out[i]=(sum+=input[i]);return out;`,
  alternative: (n) =>
    `return input.map((_,i)=>input.slice(i).reduce((sum,value)=>sum+value,${n}));`,
  expected: (a, n) => a.map((_, i) => a.slice(i).reduce((s, v) => s + v, n)),
  wrong: () => `return input.map((_,i)=>input.slice(0,i+1).reduce((s,v)=>s+v,0));`,
});
add<number[]>({
  id: "adjacent-differences",
  title: "Compare neighboring readings",
  description: "Compute signed differences between consecutive values.",
  difficulty: "easy",
  concepts: ["arrays", "indexes", "differences"],
  inputs: nums,
  statement: (n) =>
    `Treat ${n} as the reading before index zero. Return each input value minus its predecessor; empty input returns [].`,
  body: (n) => `return input.map((value,index)=>value-(index?input[index-1]:${n}));`,
  alternative: (n) =>
    `let previous=${n};const out=[];for(const value of input){out.push(value-previous);previous=value;}return out;`,
  expected: (a, n) => a.map((v, i) => v - (i ? a[i - 1] : n)),
  wrong: () => `return input.map((value,index)=>index?value-input[index-1]:value);`,
});
add<number[]>({
  id: "local-peaks",
  title: "Find local peaks",
  description: "Identify indexes strictly above both neighbors.",
  difficulty: "medium",
  concepts: ["arrays", "neighbors", "comparisons"],
  inputs: nums,
  statement: (n) =>
    `Return indexes of values strictly greater than both neighbors. Use ${n} as the missing neighbor at either end. Ties are not peaks.`,
  body: (n) =>
    `return input.flatMap((v,i)=>v>(i?input[i-1]:${n})&&v>(i+1<input.length?input[i+1]:${n})?[i]:[]);`,
  alternative: (n) =>
    `const peaks=[];for(let i=0;i<input.length;i++){const left=i?input[i-1]:${n};const right=i+1<input.length?input[i+1]:${n};if(input[i]>left&&input[i]>right)peaks.push(i);}return peaks;`,
  expected: (a, n) =>
    a.flatMap((v, i) =>
      v > (i ? a[i - 1] : n) && v > (i + 1 < a.length ? a[i + 1] : n) ? [i] : [],
    ),
  wrong: (n) => `return input.flatMap((v,i)=>v>=(i?input[i-1]:${n})?[i]:[]);`,
});
add<number[]>({
  id: "longest-streak-above",
  title: "Find the longest hot streak",
  description: "Count the longest contiguous run above a threshold.",
  difficulty: "medium",
  concepts: ["arrays", "state", "runs"],
  statement: (n) =>
    `Return the longest consecutive run of numbers strictly greater than ${n}. Return 0 for empty input or no qualifying values.`,
  body: (n) =>
    `let best=0,run=0;for(const v of input){run=v>${n}?run+1:0;best=Math.max(best,run);}return best;`,
  alternative: (n) =>
    `return input.reduce((state,v)=>{const run=v>${n}?state.run+1:0;return {run,best:Math.max(state.best,run)};},{run:0,best:0}).best;`,
  expected: (a, n) => {
    let best = 0,
      run = 0;
    for (const v of a) {
      run = v > n ? run + 1 : 0;
      best = Math.max(best, run);
    }
    return best;
  },
  wrong: (n) => `return input.filter(v=>v>${n}).length;`,
  inputs: (n) => [...nums(n), ["separate runs", [n + 1, n - 1, n + 1, n + 1]]],
});
add<number[]>({
  id: "first-crossing",
  title: "Locate a cumulative crossing",
  description: "Return the first index where a running total reaches a target.",
  difficulty: "medium",
  concepts: ["arrays", "prefix-sums", "search"],
  statement: (n) =>
    `Return the first index whose inclusive prefix sum is at least ${n}; return -1 if none does. Negative values can later undo a crossing.`,
  body: (n) =>
    `let sum=0;for(let i=0;i<input.length;i++){sum+=input[i];if(sum>=${n})return i;}return -1;`,
  alternative: (n) => `let total=0;return input.findIndex(v=>(total+=v)>=${n});`,
  expected: (a, n) => {
    let sum = 0;
    return a.findIndex((v) => (sum += v) >= n);
  },
  wrong: (n) => `return input.findIndex(v=>v>=${n});`,
  inputs: (n) => [...nums(n), ["two smaller steps", [n / 2, n / 2]]],
});
add<number[]>({
  id: "distance-from-target",
  title: "Measure target distances",
  description: "Return absolute distance of every reading from a target.",
  difficulty: "easy",
  concepts: ["arrays", "map", "absolute-value"],
  inputs: nums,
  statement: (n) =>
    `Return each number's absolute distance from ${n}, preserving input order and duplicates.`,
  body: (n) => `return input.map(v=>Math.abs(v-${n}));`,
  alternative: (n) =>
    `const out=[];for(const v of input)out.push(v<${n}?${n}-v:v-${n});return out;`,
  expected: (a, n) => a.map((v) => Math.abs(v - n)),
  wrong: (n) => `return input.map(v=>v-${n});`,
});
add<number[]>({
  id: "sign-changes",
  title: "Count sign crossings",
  description: "Count consecutive nonzero readings that change sign.",
  difficulty: "medium",
  concepts: ["arrays", "state", "sign"],
  inputs: nums,
  statement: (n) =>
    `First add ${n} to every reading, discard adjusted zeros, then count sign changes. Empty or all-zero adjusted input returns 0.`,
  body: (n) =>
    `let sign=0,count=0;for(const v of input){const s=Math.sign(v+${n});if(s){if(sign&&s!==sign)count++;sign=s;}}return count;`,
  alternative: (n) =>
    `const signs=input.map(v=>Math.sign(v+${n})).filter(Boolean);return signs.slice(1).filter((s,i)=>s!==signs[i]).length;`,
  expected: (a, n) => {
    const s = a.map((v) => Math.sign(v + n)).filter(Boolean);
    return s.slice(1).filter((v, i) => v !== s[i]).length;
  },
  wrong: () => `return input.filter(v=>v<0).length;`,
});
add<number[]>({
  id: "mode-smallest",
  title: "Find the most common value",
  description: "Resolve frequency ties by choosing the smaller number.",
  difficulty: "medium",
  concepts: ["arrays", "frequency", "maps"],
  statement: (n) =>
    `Count values after subtracting ${n} from each. Return the most frequent adjusted value; on ties choose the smallest. Return null for empty input.`,
  body: (n) =>
    `if(!input.length)return null;const counts=new Map();for(const v of input){const k=v-${n};counts.set(k,(counts.get(k)||0)+1);}return [...counts].sort((a,b)=>b[1]-a[1]||a[0]-b[0])[0][0];`,
  alternative: (n) =>
    `if(!input.length)return null;const values=input.map(v=>v-${n});return [...new Set(values)].reduce((best,v)=>{const count=values.filter(x=>x===v).length;const old=values.filter(x=>x===best).length;return count>old||count===old&&v<best?v:best;},values[0]);`,
  expected: (a, n) => {
    if (!a.length) return null;
    const counts = new Map<number, number>();
    for (const v of a) {
      const k = v - n;
      counts.set(k, (counts.get(k) || 0) + 1);
    }
    return [...counts].sort((x, y) => y[1] - x[1] || x[0] - y[0])[0]![0];
  },
  wrong: (n) => `return input.length?input[0]-${n}:null;`,
  inputs: (n) => [...nums(n), ["later value wins", [n + 2, n + 1, n + 1]]],
});

addNum(
  "median-offset",
  "Find the middle value",
  "Sort a copy and select its lower median after offsetting values.",
  ["sorting", "statistics"],
  (n) =>
    `Add ${n} to each number, then return the lower median of the sorted results. Return null for empty input.`,
  (n) =>
    `if(!input.length)return null;const a=input.map(v=>v+${n}).sort((a,b)=>a-b);return a[Math.floor((a.length-1)/2)];`,
  (n) =>
    `if(!input.length)return null;const a=[...input].sort((a,b)=>a-b);return a[(a.length-1)>>1]+${n};`,
  (a, n) => (a.length ? [...a].sort((x, y) => x - y)[Math.floor((a.length - 1) / 2)] + n : null),
);
addNum(
  "range-width",
  "Measure a collection's span",
  "Find the distance between the largest and smallest transformed values.",
  ["arrays", "min-max"],
  (n) =>
    `Multiply each value by ${n}; return the span between maximum and minimum. Return 0 for an empty input.`,
  (n) =>
    `if(!input.length)return 0;const values=input.map(v=>v*${n});return Math.max(...values)-Math.min(...values);`,
  (n) =>
    `if(!input.length)return 0;let lo=Infinity,hi=-Infinity;for(const v of input){const x=v*${n};lo=Math.min(lo,x);hi=Math.max(hi,x);}return hi-lo;`,
  (a, n) => (a.length ? (Math.max(...a) - Math.min(...a)) * n : 0),
);
addNum(
  "count-distinct",
  "Count distinct readings",
  "Count unique values after grouping by rounded buckets.",
  ["sets", "rounding"],
  (n) =>
    `Round each input divided by ${n} to its nearest integer and count distinct results. Empty input returns 0.`,
  (n) => `return new Set(input.map(v=>Math.round(v/${n}))).size;`,
  (n) =>
    `const seen=[];for(const v of input){const key=Math.round(v/${n});if(!seen.includes(key))seen.push(key);}return seen.length;`,
  (a, n) => new Set(a.map((v) => Math.round(v / n))).size,
  (n) => [...nums(n), ["two values in one bucket", [0.1, 0.2]]],
);
addNum(
  "parity-runs",
  "Group equal parity runs",
  "Split a sequence whenever even and odd parity changes.",
  ["arrays", "grouping", "parity"],
  (n) =>
    `Add ${n} to every integer, then group adjacent values of the same parity. Keep adjusted values and return [] for empty input.`,
  (n) =>
    `const out=[];for(const raw of input){const v=raw+${n};if(!out.length||Math.abs(out[out.length-1][0]%2)!==Math.abs(v%2))out.push([]);out[out.length-1].push(v);}return out;`,
  (n) =>
    `return input.map(v=>v+${n}).reduce((groups,v)=>{const last=groups[groups.length-1];if(!last||Math.abs(last[0]%2)!==Math.abs(v%2))groups.push([v]);else last.push(v);return groups;},[]);`,
  (a, n) => {
    const out: number[][] = [];
    for (const raw of a) {
      const v = raw + n;
      const last = out.at(-1);
      if (!last || Math.abs(last[0]! % 2) !== Math.abs(v % 2)) out.push([v]);
      else last.push(v);
    }
    return out;
  },
  (n) => [...nums(n), ["negative and positive odd", [-n - 1, 1]]],
);
addNum(
  "dedupe-adjacent",
  "Collapse consecutive duplicates",
  "Remove only adjacent repetitions after scaling.",
  ["arrays", "deduplication"],
  (n) =>
    `Multiply all values by ${n}; keep the first value of each consecutive equal run. Nonadjacent repetitions remain.`,
  (n) => `return input.map(v=>v*${n}).filter((v,i,a)=>i===0||v!==a[i-1]);`,
  (n) =>
    `const out=[];for(const raw of input){const v=raw*${n};if(!out.length||out[out.length-1]!==v)out.push(v);}return out;`,
  (a, n) => a.map((v) => v * n).filter((v, i, b) => !i || v !== b[i - 1]),
  (n) => [...nums(n), ["nonadjacent repeat", [n, n + 1, n]]],
);
addNum(
  "balanced-prefixes",
  "Find balanced prefixes",
  "Locate prefixes whose adjusted running sum returns to zero.",
  ["arrays", "prefix-sums"],
  (n) =>
    `Subtract ${n} from each value. Return one-based prefix lengths whose adjusted sum is zero.`,
  (n) => `let sum=0;return input.flatMap((v,i)=>(sum+=v-${n})===0?[i+1]:[]);`,
  (n) =>
    `const out=[];let total=0;for(let i=0;i<input.length;i++){total+=input[i]-${n};if(total===0)out.push(i+1);}return out;`,
  (a, n) => {
    let s = 0;
    return a.flatMap((v, i) => ((s += v - n) === 0 ? [i + 1] : []));
  },
);
addNum(
  "pair-products",
  "Multiply neighbors",
  "Return products for each adjacent pair with a variant multiplier.",
  ["arrays", "pairs"],
  (n) =>
    `For every adjacent pair return their product times ${n}; arrays shorter than two produce [].`,
  (n) => `return input.slice(1).map((v,i)=>input[i]*v*${n});`,
  (n) =>
    `const out=[];for(let i=1;i<input.length;i++)out.push(input[i-1]*input[i]*${n});return out;`,
  (a, n) => a.slice(1).map((v, i) => v * a[i]! * n || 0),
);
addNum(
  "nearest-index",
  "Locate a nearest value",
  "Resolve equal distance by earliest index.",
  ["arrays", "search", "comparisons"],
  (n) =>
    `Return the index closest to ${n}; resolve distance ties by earliest index. Empty input returns -1.`,
  (n) =>
    `let best=-1;for(let i=0;i<input.length;i++)if(best<0||Math.abs(input[i]-${n})<Math.abs(input[best]-${n}))best=i;return best;`,
  (n) =>
    `return input.reduce((best,v,i)=>best<0||Math.abs(v-${n})<Math.abs(input[best]-${n})?i:best,-1);`,
  (a, n) =>
    a.reduce((best, v, i) => (best < 0 || Math.abs(v - n) < Math.abs(a[best]! - n) ? i : best), -1),
);
addNum(
  "partition-pivot",
  "Partition around a pivot",
  "Stable partition keeps the order within each side.",
  ["arrays", "partitioning"],
  (n) =>
    `Put all values below ${n} first, followed by values at or above it. Keep original order within each group.`,
  (n) => `return input.filter(v=>v<${n}).concat(input.filter(v=>v>=${n}));`,
  (n) =>
    `const left=[],right=[];for(const v of input)(v<${n}?left:right).push(v);return [...left,...right];`,
  (a, n) => a.filter((v) => v < n).concat(a.filter((v) => v >= n)),
  (n) => [...nums(n), ["unsorted lower group", [n - 2, n - 1, n - 2]]],
);
addNum(
  "interleave-ends",
  "Weave from both ends",
  "Alternate the first and last remaining elements.",
  ["arrays", "two-pointers"],
  (n) =>
    `Add ${n} to each value, then take first, last, second, next-to-last, and so on. Return [] for empty input.`,
  (n) =>
    `const a=input.map(v=>v+${n}),out=[];let left=0,right=a.length-1;while(left<=right){out.push(a[left++]);if(left<=right)out.push(a[right--]);}return out;`,
  (n) =>
    `const a=input.map(v=>v+${n});return a.flatMap((_,i)=>i%2?[a[a.length-1-(i>>1)]]:[a[i>>1]]);`,
  (a, n) => {
    const out: number[] = [];
    let l = 0,
      r = a.length - 1;
    while (l <= r) {
      out.push(a[l++]! + n);
      if (l <= r) out.push(a[r--]! + n);
    }
    return out;
  },
);
addNum(
  "max-drawdown",
  "Find the largest drop",
  "Measure the largest fall from a prior high to a later value.",
  ["arrays", "state", "optimization"],
  (n) =>
    `Multiply each reading by ${n}, then return the largest drop from an earlier value to a later one. Return 0 if prices never fall.`,
  (n) =>
    `let high=-Infinity,best=0;for(const raw of input){const v=raw*${n};best=Math.max(best,high-v);high=Math.max(high,v);}return best;`,
  (n) =>
    `return input.reduce((best,v,i)=>Math.max(best,...input.slice(0,i).map(x=>(x-v)*${n}),0),0);`,
  (a, n) =>
    a.reduce((best, v, i) => Math.max(best, ...a.slice(0, i).map((x) => (x - v) * n), 0), 0),
);
addNum(
  "max-gain",
  "Find the largest later gain",
  "Choose an earlier buy and a later sell.",
  ["arrays", "state", "optimization"],
  (n) =>
    `Multiply each price by ${n}, then return the largest possible gain from buying earlier and selling later; return 0 if none.`,
  (n) =>
    `let low=Infinity,best=0;for(const raw of input){const v=raw*${n};best=Math.max(best,v-low);low=Math.min(low,v);}return best;`,
  (n) =>
    `return input.reduce((best,v,i)=>Math.max(best,...input.slice(0,i).map(x=>(v-x)*${n}),0),0);`,
  (a, n) =>
    a.reduce((best, v, i) => Math.max(best, ...a.slice(0, i).map((x) => (v - x) * n), 0), 0),
);
addNum(
  "count-inversions",
  "Count out-of-order pairs",
  "Count ordered index pairs whose values descend.",
  ["arrays", "sorting", "pairs"],
  (n) =>
    `Count ordered pairs i < j where the earlier value exceeds the later value, then multiply that count by ${n}.`,
  (n) =>
    `let count=0;for(let i=0;i<input.length;i++)for(let j=i+1;j<input.length;j++)if(input[i]>input[j])count++;return count*${n};`,
  (n) =>
    `return input.reduce((sum,v,i)=>sum+input.slice(i+1).filter(other=>v>other).length,0)*${n};`,
  (a, n) => a.reduce((s, v, i) => s + a.slice(i + 1).filter((x) => v > x).length, 0) * n,
);
addNum(
  "prefix-records",
  "Mark new records",
  "Find positions where a value beats all prior readings.",
  ["arrays", "prefix-max", "indexes"],
  (n) =>
    `Begin with record ${n}. Return indexes where a reading strictly exceeds every previous reading and the baseline.`,
  (n) => `let record=${n};return input.flatMap((v,i)=>v>record?(record=v,[i]):[]);`,
  (n) =>
    `const out=[];let high=${n};for(let i=0;i<input.length;i++)if(input[i]>high){out.push(i);high=input[i];}return out;`,
  (a, n) => {
    let high = n;
    return a.flatMap((v, i) => (v > high ? ((high = v), [i]) : []));
  },
);
addNum(
  "alternating-sum",
  "Add and subtract alternately",
  "Use index parity to change an accumulator's sign.",
  ["arrays", "reduce", "indexes"],
  (n) =>
    `Start at ${n}; add values at even indexes and subtract values at odd indexes. Empty input returns ${n}.`,
  (n) => `return input.reduce((sum,v,i)=>sum+(i%2?-v:v),${n});`,
  (n) =>
    `let total=${n};for(let i=0;i<input.length;i++)total+=i%2?-input[i]:input[i];return total;`,
  (a, n) => a.reduce((sum, v, i) => sum + (i % 2 ? -v : v), n),
);
addNum(
  "longest-constant-run",
  "Find a repeated run",
  "Count the longest contiguous series of equal adjusted values.",
  ["arrays", "runs"],
  (n) =>
    `Return ${n} times the length of the longest contiguous run of equal values; empty input returns 0.`,
  (n) =>
    `let best=0,run=0,previous;for(const v of input){run=v===previous?run+1:1;best=Math.max(best,run);previous=v;}return best*${n};`,
  (n) =>
    `return input.reduce((state,v,i)=>{const run=i&&v===input[i-1]?state.run+1:1;return {run,best:Math.max(state.best,run)};},{run:0,best:0}).best*${n};`,
  (a, n) =>
    a.reduce(
      (s, v, i) => {
        const run = i && v === a[i - 1] ? s.run + 1 : 1;
        return { run, best: Math.max(s.best, run) };
      },
      { run: 0, best: 0 },
    ).best * n,
  (n) => [...nums(n), ["separated repeat", [n, n + 1, n]]],
);
addNum(
  "distinct-pairs",
  "Count unique matching pairs",
  "Count distinct unordered value pairs adding to a target.",
  ["arrays", "sets", "two-sum"],
  (n) =>
    `Count distinct unordered value pairs whose sum is ${n}. Equal numbers require two occurrences.`,
  (n) =>
    `const found=new Set();for(let i=0;i<input.length;i++)for(let j=i+1;j<input.length;j++)if(input[i]+input[j]===${n})found.add(Math.min(input[i],input[j])+","+Math.max(input[i],input[j]));return found.size;`,
  (n) =>
    `const counts=new Map();for(const v of input)counts.set(v,(counts.get(v)||0)+1);let total=0;for(const v of counts.keys()){const other=${n}-v;if(v<other&&counts.has(other)||v===other&&counts.get(v)>1)total++;}return total;`,
  (a, n) => {
    const found = new Set<string>();
    for (let i = 0; i < a.length; i++)
      for (let j = i + 1; j < a.length; j++)
        if (a[i]! + a[j] === n) found.add([a[i], a[j]].sort((x, y) => x! - y!).join(","));
    return found.size;
  },
  (n) => [...nums(n), ["same pair in multiple positions", [n, 0, n, 0]]],
);
addNum(
  "rank-values",
  "Assign dense ranks",
  "Give equal numbers the same rank with no gaps.",
  ["arrays", "sorting", "maps"],
  (n) => `Return each value's dense ascending rank starting at ${n}; ties share a rank.`,
  (n) =>
    `const values=[...new Set(input)].sort((a,b)=>a-b);return input.map(v=>values.indexOf(v)+${n});`,
  (n) =>
    `const ranks=new Map();[...new Set(input)].sort((a,b)=>a-b).forEach((v,i)=>ranks.set(v,i+${n}));return input.map(v=>ranks.get(v));`,
  (a, n) => {
    const sorted = [...new Set(a)].sort((x, y) => x - y);
    return a.map((v) => sorted.indexOf(v) + n);
  },
);
addNum(
  "weighted-index-sum",
  "Weight values by position",
  "Multiply each reading by its one-based position.",
  ["arrays", "reduce", "indexes"],
  (n) =>
    `Return the sum of each value times its one-based index plus ${n} per item. Empty input returns 0.`,
  (n) => `return input.reduce((sum,v,i)=>sum+v*(i+1)+${n},0);`,
  (n) => `let total=0;for(let i=0;i<input.length;i++)total+=(i+1)*input[i]+${n};return total;`,
  (a, n) => a.reduce((s, v, i) => s + v * (i + 1) + n, 0),
);

// Text and parsing drills use literal ASCII rules so results remain deterministic.
addText(
  "word-count",
  "Count words",
  "Split on whitespace and ignore empty pieces.",
  ["strings", "tokenization"],
  (n) => `Count whitespace-separated words with at least ${n} characters. Empty text returns 0.`,
  (n) => `return input.trim().split(/\\s+/).filter(w=>w.length>=${n}).length;`,
  (n) =>
    `let count=0;for(const word of input.match(/\\S+/g)||[])if(word.length>=${n})count++;return count;`,
  (s, n) => (s.match(/\S+/g) || []).filter((w) => w.length >= n).length,
);
addText(
  "initials",
  "Extract initials",
  "Take the first character of eligible whitespace separated words.",
  ["strings", "tokenization"],
  (n) => `Return uppercase initials of words at least ${n} characters long, joined without spaces.`,
  (n) =>
    `return (input.match(/\\S+/g)||[]).filter(w=>w.length>=${n}).map(w=>w[0].toUpperCase()).join("");`,
  (n) =>
    `let out="";for(const word of input.trim().split(/\\s+/))if(word.length>=${n})out+=word.charAt(0).toUpperCase();return out;`,
  (s, n) =>
    (s.match(/\S+/g) || [])
      .filter((w) => w.length >= n)
      .map((w) => w[0]!.toUpperCase())
      .join(""),
);
addText(
  "reverse-words",
  "Reverse word order",
  "Keep words intact while reversing their order.",
  ["strings", "arrays"],
  (n) =>
    `Keep only whitespace-separated words at least ${n} characters long, reverse their order, and join with one space.`,
  (n) => `return (input.match(/\\S+/g)||[]).filter(w=>w.length>=${n}).reverse().join(" ");`,
  (n) =>
    `const out=[];for(const word of input.trim().split(/\\s+/))if(word.length>=${n})out.unshift(word);return out.join(" ");`,
  (s, n) =>
    (s.match(/\S+/g) || [])
      .filter((w) => w.length >= n)
      .reverse()
      .join(" "),
);
addText(
  "unique-words",
  "Keep first distinct words",
  "Deduplicate words case insensitively while preserving first spelling.",
  ["strings", "sets"],
  (n) =>
    `Keep first occurrence of each word of at least ${n} characters, comparing case insensitively. Join with one space.`,
  (n) =>
    `const seen=new Set();return (input.match(/\\S+/g)||[]).filter(w=>{const key=w.toLowerCase();if(w.length<${n}||seen.has(key))return false;seen.add(key);return true;}).join(" ");`,
  (n) =>
    `const out=[];for(const word of input.match(/\\S+/g)||[])if(word.length>=${n}&&!out.some(x=>x.toLowerCase()===word.toLowerCase()))out.push(word);return out.join(" ");`,
  (s, n) => {
    const seen = new Set<string>();
    return (s.match(/\S+/g) || [])
      .filter((w) => {
        const k = w.toLowerCase();
        if (w.length < n || seen.has(k)) return false;
        seen.add(k);
        return true;
      })
      .join(" ");
  },
);
addText(
  "word-frequencies",
  "Count word frequencies",
  "Normalize case and tally eligible words.",
  ["strings", "maps", "frequency"],
  (n) =>
    `Count whitespace-separated words at least ${n} characters long, case insensitively. Return a plain object of lowercase keys.`,
  (n) =>
    `const counts=new Map();for(const word of input.match(/\\S+/g)||[]){const k=word.toLowerCase();if(k.length>=${n})counts.set(k,(counts.get(k)||0)+1);}return Object.fromEntries(counts);`,
  (n) =>
    `return Object.fromEntries((input.match(/\\S+/g)||[]).filter(w=>w.length>=${n}).map(w=>w.toLowerCase()).map((w,_,all)=>[w,all.filter(x=>x===w).length]));`,
  (s, n) => {
    const counts = new Map<string, number>();
    for (const w of s.match(/\S+/g) || []) {
      const k = w.toLowerCase();
      if (k.length >= n) counts.set(k, (counts.get(k) || 0) + 1);
    }
    return Object.fromEntries(counts);
  },
  (n) => [...words(n), ["reserved property names", "constructor constructor toString __proto__"]],
);
addText(
  "longest-word",
  "Find longest eligible word",
  "Choose earliest word when lengths tie.",
  ["strings", "search"],
  (n) =>
    `Return the first longest whitespace-separated word with at least ${n} characters; return "" if none qualifies.`,
  (n) =>
    `return (input.match(/\\S+/g)||[]).reduce((best,w)=>w.length>=${n}&&w.length>best.length?w:best,"");`,
  (n) =>
    `let best="";for(const w of input.trim().split(/\\s+/))if(w.length>=${n}&&w.length>best.length)best=w;return best;`,
  (s, n) =>
    (s.match(/\S+/g) || []).reduce(
      (best, w) => (w.length >= n && w.length > best.length ? w : best),
      "",
    ),
);
addText(
  "count-digits",
  "Count qualifying digit characters",
  "Compare digit values to a variant threshold.",
  ["strings", "digits"],
  (n) =>
    `Ignore the first ${n} characters, then count ASCII digit characters whose value is at least ${n % 10}.`,
  (n) => `return [...input.slice(${n})].filter(c=>c>="0"&&c<="9"&&Number(c)>=${n % 10}).length;`,
  (n) =>
    `let count=0;for(const c of input.slice(${n}))if(/^[0-9]$/.test(c)&&Number(c)>=${n % 10})count++;return count;`,
  (s, n) => [...s.slice(n)].filter((c) => c >= "0" && c <= "9" && Number(c) >= n % 10).length,
  (n) => [
    ["mixed digits", `${"x".repeat(n)}a1b9c${n % 10}z0`],
    ["repeated digit", String(n % 10).repeat(4)],
    ["empty", ""],
    ["no digits", "abc!?."],
    ["all digits", "0123456789"],
  ],
);
addText(
  "digit-sum",
  "Sum decimal digits",
  "Extract ASCII digits and sum their values.",
  ["strings", "digits", "reduce"],
  (n) => `Sum ASCII digit values in the text, then add ${n}. Text with no digits returns ${n}.`,
  (n) => `return [...input].reduce((sum,c)=>sum+(c>="0"&&c<="9"?Number(c):0),${n});`,
  (n) => `let sum=${n};for(const match of input.match(/[0-9]/g)||[])sum+=Number(match);return sum;`,
  (s, n) => [...s].reduce((sum, c) => sum + (c >= "0" && c <= "9" ? Number(c) : 0), n),
  (n) => [
    ["mixed", `a1b9${n % 10}`],
    ["digits", "12345"],
    ["empty", ""],
    ["letters", "abc"],
    ["zeros", "0000"],
  ],
);
addText(
  "mask-digits",
  "Hide decimal digits",
  "Replace digits at or above a threshold with a marker.",
  ["strings", "map", "digits"],
  (n) =>
    `Keep the first ${n} characters unchanged; replace later ASCII digits at least ${n % 10} with #.`,
  (n) =>
    `return input.slice(0,${n})+[...input.slice(${n})].map(c=>c>="0"&&c<="9"&&Number(c)>=${n % 10}?"#":c).join("");`,
  (n) =>
    `let out=input.slice(0,${n});for(const c of input.slice(${n}))out+=/^[0-9]$/.test(c)&&Number(c)>=${n % 10}?"#":c;return out;`,
  (s, n) =>
    s.slice(0, n) +
    [...s.slice(n)].map((c) => (c >= "0" && c <= "9" && Number(c) >= n % 10 ? "#" : c)).join(""),
  (n) => [
    ["mixed", `${"x".repeat(n)}a1b9${n % 10}`],
    ["digits", "0123456789"],
    ["empty", ""],
    ["letters", "abc"],
    ["repeated", "999"],
  ],
);
addText(
  "palindrome-clean",
  "Check a normalized palindrome",
  "Ignore punctuation and compare lowercase letters and digits.",
  ["strings", "two-pointers"],
  (n) =>
    `Keep lowercase ASCII letters and digits, then ignore the first ${n} normalized characters. Return whether the remainder is a palindrome.`,
  (n) =>
    `const s=input.toLowerCase().replace(/[^a-z0-9]/g,"").slice(${n});return s===s.split("").reverse().join("");`,
  (n) =>
    `const s=input.toLowerCase().replace(/[^a-z0-9]/g,"").slice(${n});for(let i=0,j=s.length-1;i<j;i++,j--)if(s[i]!==s[j])return false;return true;`,
  (s, n) => {
    const x = s
      .toLowerCase()
      .replace(/[^a-z0-9]/g, "")
      .slice(n);
    return x === [...x].reverse().join("");
  },
  (n) => [
    ["palindrome", `${"x".repeat(n)}abba`],
    ["unequal", "race a car"],
    ["empty", ""],
    ["punctuation", "A man, a plan, a canal: Panama"],
    ["short", "x"],
  ],
);
addText(
  "caesar-letters",
  "Shift lowercase letters",
  "Wrap ASCII lowercase letters through the alphabet.",
  ["strings", "character-codes"],
  (n) =>
    `Shift lowercase a-z letters forward by ${n} positions with alphabetic wraparound; leave all other characters unchanged.`,
  (n) =>
    `return [...input].map(c=>c>="a"&&c<="z"?String.fromCharCode(97+(c.charCodeAt(0)-97+${n % 26})%26):c).join("");`,
  (n) =>
    `let out="";for(const c of input){const code=c.charCodeAt(0);out+=code>=97&&code<=122?String.fromCharCode(97+(code-97+${n % 26})%26):c;}return out;`,
  (s, n) =>
    [...s]
      .map((c) =>
        c >= "a" && c <= "z"
          ? String.fromCharCode(97 + ((c.charCodeAt(0) - 97 + (n % 26)) % 26))
          : c,
      )
      .join(""),
  (n) => [
    ["wrap", `xyz${n}`],
    ["mixed", "aZ 9!z"],
    ["empty", ""],
    ["alphabet", "abcdefghijklmnopqrstuvwxyz"],
    ["uppercase", "ABC"],
  ],
);
addText(
  "run-length-counts",
  "Describe character runs",
  "Encode each consecutive run as a character and count.",
  ["strings", "runs", "compression"],
  (n) =>
    `Ignore the first ${n} characters, then return consecutive runs as [character,count] pairs.`,
  (n) =>
    `const s=input.slice(${n}),out=[];for(const c of s){const last=out[out.length-1];if(last&&last[0]===c)last[1]++;else out.push([c,1]);}return out;`,
  (n) =>
    `const s=input.slice(${n});return [...s].reduce((out,c)=>{if(out.length&&out[out.length-1][0]===c)out[out.length-1][1]++;else out.push([c,1]);return out;},[]);`,
  (s, n) => {
    const out: Array<[string, number]> = [];
    for (const c of s.slice(n)) {
      const last = out.at(-1);
      if (last && last[0] === c) last[1]++;
      else out.push([c, 1]);
    }
    return out;
  },
);
addText(
  "every-nth-char",
  "Sample characters",
  "Select zero-based positions divisible by a stride.",
  ["strings", "indexes"],
  (n) =>
    `Return characters at indexes 0, ${n + 1}, ${2 * (n + 1)}, and so on. Empty text returns "".`,
  (n) => `return [...input].filter((_,i)=>i%${n + 1}===0).join("");`,
  (n) => `let out="";for(let i=0;i<input.length;i+=${n + 1})out+=input[i];return out;`,
  (s, n) => [...s].filter((_, i) => i % (n + 1) === 0).join(""),
);
addText(
  "split-lines-numbered",
  "Number nonblank lines",
  "Trim each line and number retained lines in order.",
  ["strings", "parsing", "formatting"],
  (n) =>
    `Trim each line, discard blanks, and prefix retained lines with consecutive numbers starting at ${n} followed by ": ". Return an array.`,
  (n) =>
    `return input.split(/\\r?\\n/).map(s=>s.trim()).filter(Boolean).map((s,i)=>String(i+${n})+": "+s);`,
  (n) =>
    `const out=[];for(const line of input.split(/\\r?\\n/)){const s=line.trim();if(s)out.push(String(${n}+out.length)+": "+s);}return out;`,
  (s, n) =>
    s
      .split(/\r?\n/)
      .map((x) => x.trim())
      .filter(Boolean)
      .map((x, i) => `${i + n}: ${x}`),
  (n) => [
    ["mixed", ` alpha\n\n beta ${n}\n gamma`],
    ["blank", " \n \n"],
    ["empty", ""],
    ["one", "one"],
    ["windows", "a\r\nb"],
  ],
);
addText(
  "csv-fields",
  "Parse a simple CSV row",
  "Split unquoted comma fields and trim whitespace.",
  ["strings", "parsing", "arrays"],
  (n) =>
    `Split on commas, trim fields, and keep only fields with at least ${n} characters. There are no quoted commas.`,
  (n) => `return input.split(",").map(s=>s.trim()).filter(s=>s.length>=${n});`,
  (n) =>
    `const out=[];for(const field of input.split(",")){const value=field.trim();if(value.length>=${n})out.push(value);}return out;`,
  (s, n) =>
    s
      .split(",")
      .map((x) => x.trim())
      .filter((x) => x.length >= n),
  (n) => [
    ["mixed", `a, alpha, beta${n}, ${"x".repeat(n)}, z`],
    ["spaces", "  one , two  "],
    ["empty", ""],
    ["commas", ",,,"],
    ["single", "abcdefgh"],
  ],
);
addText(
  "query-pairs",
  "Parse simple query pairs",
  "Read unescaped key=value pairs separated by ampersands.",
  ["strings", "parsing", "objects"],
  (n) =>
    `Parse raw key=value pairs separated by &, keeping keys at least ${n} characters. Missing = means empty value; last duplicate wins.`,
  (n) =>
    `const entries=[];for(const part of input.split("&")){if(!part)continue;const i=part.indexOf("="),key=i<0?part:part.slice(0,i);if(key.length>=${n})entries.push([key,i<0?"":part.slice(i+1)]);}return Object.fromEntries(entries);`,
  (n) =>
    `return Object.fromEntries(input.split("&").filter(Boolean).map(part=>{const i=part.indexOf("=");return [i<0?part:part.slice(0,i),i<0?"":part.slice(i+1)];}).filter(([key])=>key.length>=${n}));`,
  (s, n) => {
    const entries: Array<[string, string]> = [];
    for (const part of s.split("&")) {
      if (!part) continue;
      const i = part.indexOf("="),
        k = i < 0 ? part : part.slice(0, i);
      if (k.length >= n) entries.push([k, i < 0 ? "" : part.slice(i + 1)]);
    }
    return Object.fromEntries(entries);
  },
  (n) => [
    ["normal", `a=1&alpha=${n}&${"k".repeat(n)}=v&beta=two`],
    ["duplicates", "long=1&long=2"],
    ["empty", ""],
    ["missing equals", "abc&abcd=x"],
    ["extra equals", "hello=a=b"],
    ["reserved property names", "__proto__=a&constructor=b&toString=c"],
    ["long duplicate key", `${"k".repeat(n)}=first&${"k".repeat(n)}=last`],
  ],
);
addText(
  "bracket-balanced",
  "Validate bracket pairs",
  "Match nested round, square, and curly brackets.",
  ["strings", "stack"],
  (n) =>
    `Ignore the first ${n} characters; return whether (), [], and {} are properly nested. Ignore other characters.`,
  (n) =>
    `const stack=[],open="([{",close=")]}";for(const c of input.slice(${n})){const a=open.indexOf(c),b=close.indexOf(c);if(a>=0)stack.push(a);else if(b>=0&&stack.pop()!==b)return false;}return stack.length===0;`,
  (n) =>
    `const stack=[];const pairs={")":"(","]":"[","}":"{"};for(const c of input.slice(${n})){if("([{".includes(c))stack.push(c);else if(Object.hasOwn(pairs,c)&&stack.pop()!==pairs[c])return false;}return !stack.length;`,
  (s, n) => {
    const stack: string[] = [];
    const pairs: Record<string, string> = { ")": "(", "]": "[", "}": "{" };
    for (const c of s.slice(n)) {
      if ("([{".includes(c)) stack.push(c);
      else if (Object.hasOwn(pairs, c) && stack.pop() !== pairs[c]) return false;
    }
    return !stack.length;
  },
  (n) => [
    ["nested", `${"x".repeat(n)}([{}])`],
    ["wrong order", "([)]"],
    ["wrong order after prefix", `${"x".repeat(n)}([)]`],
    ["empty", ""],
    ["unclosed", "((("],
    ["plain", "abc"],
  ],
);
addText(
  "first-repeated-char",
  "Find first repeated character",
  "Track the earliest second occurrence of a character.",
  ["strings", "sets", "search"],
  (n) =>
    `Ignore the first ${n} Unicode characters. Return the first character seen a second time, or null if none repeats. Case matters.`,
  (n) =>
    `const seen=new Set();for(const c of [...input].slice(${n})){if(seen.has(c))return c;seen.add(c);}return null;`,
  (n) => `const chars=[...input].slice(${n});return chars.find((c,i)=>chars.indexOf(c)<i)??null;`,
  (s, n) => {
    const seen = new Set<string>();
    for (const c of [...s].slice(n)) {
      if (seen.has(c)) return c;
      seen.add(c);
    }
    return null;
  },
  (n) => [
    ...words(n),
    ["Unicode repeat", `${"x".repeat(n)}\u{1F600}a\u{1F600}`],
    ["different repeats", `${"x".repeat(n)}abcba`],
  ],
);
addText(
  "character-histogram",
  "Count alphabetic characters",
  "Count only lowercase normalized ASCII letters.",
  ["strings", "frequency"],
  (n) =>
    `Ignore the first ${n} characters, lowercase the rest, then count ASCII a-z letters in a plain object.`,
  (n) =>
    `const out={};for(const c of input.slice(${n}).toLowerCase())if(c>="a"&&c<="z")out[c]=(out[c]||0)+1;return out;`,
  (n) =>
    `return [...input.slice(${n}).toLowerCase()].reduce((out,c)=>{if(/[a-z]/.test(c))out[c]=(out[c]||0)+1;return out;},{});`,
  (s, n) => {
    const out: Record<string, number> = {};
    for (const c of s.slice(n).toLowerCase()) if (c >= "a" && c <= "z") out[c] = (out[c] || 0) + 1;
    return out;
  },
  (n) => [...words(n), ["uppercase after prefix", `${"x".repeat(n)}AAa`]],
);
addText(
  "common-prefix",
  "Find a common prefix",
  "Find the longest shared prefix among newline-separated strings.",
  ["strings", "prefix", "loops"],
  (n) =>
    `Use nonempty trimmed lines after skipping the first ${n} lines. Return their longest common prefix; return "" when no lines remain.`,
  (n) =>
    `const lines=input.split(/\\r?\\n/).slice(${n}).map(s=>s.trim()).filter(Boolean);if(!lines.length)return "";let prefix=lines[0];for(const line of lines)while(!line.startsWith(prefix))prefix=prefix.slice(0,-1);return prefix;`,
  (n) =>
    `const lines=input.split(/\\r?\\n/).slice(${n}).map(s=>s.trim()).filter(Boolean);return lines.reduce((prefix,line)=>{let i=0;while(i<prefix.length&&prefix[i]===line[i])i++;return prefix.slice(0,i);},lines[0]||"");`,
  (s, n) => {
    const lines = s
      .split(/\r?\n/)
      .slice(n)
      .map((x) => x.trim())
      .filter(Boolean);
    return lines.reduce((p, x) => {
      let i = 0;
      while (i < p.length && p[i] === x[i]) i++;
      return p.slice(0, i);
    }, lines[0] || "");
  },
  (n) => [
    ["shared", `${Array(n).fill("ignored").join("\n")}\nprefix-one\nprefix-two\nprefix-${n}`],
    ["none", "cat\ndog"],
    ["empty", ""],
    ["single", "alpha"],
    ["blanks", "\n abc\n abd"],
  ],
);

type Row = { id: string; group: string; value: number; active: boolean };
const rows = (n: number): Entry<Row[]>[] => [
  [
    "mixed",
    [
      { id: "a", group: "red", value: n - 1, active: true },
      { id: "b", group: "blue", value: n + 2, active: false },
      { id: "a", group: "red", value: n + 4, active: true },
    ],
  ],
  [
    "ties",
    [
      { id: "x", group: "blue", value: n, active: true },
      { id: "y", group: "blue", value: n, active: false },
    ],
  ],
  ["empty", []],
  ["one", [{ id: "solo", group: "green", value: -n, active: true }]],
  [
    "inactive",
    [
      { id: "p", group: "red", value: 0, active: false },
      { id: "q", group: "green", value: n + 1, active: false },
    ],
  ],
];
function addRows(
  id: string,
  title: string,
  description: string,
  concepts: string[],
  statement: (n: number) => string,
  body: (n: number) => string,
  alternative: (n: number) => string,
  expected: (input: Row[], n: number) => unknown,
  inputs: (n: number) => Entry<Row[]>[] = rows,
) {
  add<Row[]>({
    id,
    title,
    description,
    difficulty: "medium",
    concepts,
    statement,
    body,
    alternative,
    expected,
    inputs,
  });
}

addRows(
  "sum-active",
  "Sum active values",
  "Select records by a flag before adding their values.",
  ["records", "filter", "reduce"],
  (n) => `Sum value plus ${n} for active records only. Empty input returns 0.`,
  (n) => `return input.reduce((sum,r)=>sum+(r.active?r.value+${n}:0),0);`,
  (n) => `let sum=0;for(const r of input)if(r.active)sum+=r.value+${n};return sum;`,
  (a, n) => a.filter((r) => r.active).reduce((s, r) => s + r.value + n, 0),
);
addRows(
  "average-active",
  "Average selected records",
  "Compute the mean of qualifying records.",
  ["records", "filter", "averages"],
  (n) =>
    `Average values of active records with value at least ${n}; return null if none qualifies.`,
  (n) =>
    `const a=input.filter(r=>r.active&&r.value>=${n});return a.length?a.reduce((s,r)=>s+r.value,0)/a.length:null;`,
  (n) =>
    `let sum=0,count=0;for(const r of input)if(r.active&&r.value>=${n}){sum+=r.value;count++;}return count?sum/count:null;`,
  (a, n) => {
    const b = a.filter((r) => r.active && r.value >= n);
    return b.length ? b.reduce((s, r) => s + r.value, 0) / b.length : null;
  },
);
addRows(
  "group-totals",
  "Total values by group",
  "Accumulate numeric values under group keys.",
  ["records", "grouping", "objects"],
  (n) =>
    `For each group, sum record values plus ${n} per record. Return a plain object; empty input returns {}.`,
  (n) =>
    `const out={};for(const r of input)out[r.group]=(out[r.group]||0)+r.value+${n};return out;`,
  (n) => `return input.reduce((out,r)=>({...out,[r.group]:(out[r.group]||0)+r.value+${n}}),{});`,
  (a, n) => {
    const out: Record<string, number> = {};
    for (const r of a) out[r.group] = (out[r.group] || 0) + r.value + n;
    return out;
  },
);
addRows(
  "group-counts",
  "Count qualifying records by group",
  "Build a frequency table after threshold filtering.",
  ["records", "grouping", "frequency"],
  (n) =>
    `Count active records whose value is at least ${n}, grouped by group. Omit groups with zero matches.`,
  (n) =>
    `const out={};for(const r of input)if(r.active&&r.value>=${n})out[r.group]=(out[r.group]||0)+1;return out;`,
  (n) =>
    `return input.filter(r=>r.active&&r.value>=${n}).reduce((out,r)=>{out[r.group]=(out[r.group]||0)+1;return out;},{});`,
  (a, n) => {
    const out: Record<string, number> = {};
    for (const r of a) if (r.active && r.value >= n) out[r.group] = (out[r.group] || 0) + 1;
    return out;
  },
);
addRows(
  "best-by-group",
  "Select best record by group",
  "Break equal scores with lexicographic IDs.",
  ["records", "grouping", "comparisons"],
  (n) =>
    `Among records with value at least ${n}, return each group's best ID. Higher value wins; equal value picks smaller ID. Omit groups with no eligible records.`,
  (n) =>
    `const best={};for(const r of input){if(r.value<${n})continue;const old=best[r.group];if(!old||r.value>old.value||r.value===old.value&&r.id<old.id)best[r.group]=r;}return Object.fromEntries(Object.entries(best).map(([g,r])=>[g,r.id]));`,
  (n) =>
    `const out={};for(const group of new Set(input.filter(r=>r.value>=${n}).map(r=>r.group))){out[group]=input.filter(r=>r.group===group&&r.value>=${n}).sort((a,b)=>b.value-a.value||a.id.localeCompare(b.id))[0].id;}return out;`,
  (a, n) => {
    const out: Record<string, string> = {};
    for (const g of new Set(a.filter((r) => r.value >= n).map((r) => r.group)))
      out[g] = a
        .filter((r) => r.group === g && r.value >= n)
        .sort((x, y) => y.value - x.value || x.id.localeCompare(y.id))[0]!.id;
    return out;
  },
);
addRows(
  "active-ids",
  "List selected IDs",
  "Keep order and duplicate IDs for qualifying records.",
  ["records", "filter", "map"],
  (n) =>
    `Return IDs of active records with values strictly above ${n}, preserving order and duplicates.`,
  (n) => `return input.filter(r=>r.active&&r.value>${n}).map(r=>r.id);`,
  (n) => `const out=[];for(const r of input)if(r.active&&r.value>${n})out.push(r.id);return out;`,
  (a, n) => a.filter((r) => r.active && r.value > n).map((r) => r.id),
);
addRows(
  "unique-record-ids",
  "Select latest record per ID",
  "Keep the last occurrence of each ID in final appearance order.",
  ["records", "maps", "deduplication"],
  (n) =>
    `Keep the last record for each ID after adding ${n} to its value. Return records in order of those final appearances.`,
  (n) =>
    `return input.filter((r,i)=>input.findLastIndex(x=>x.id===r.id)===i).map(r=>({...r,value:r.value+${n}}));`,
  (n) =>
    `const out=[];for(let i=0;i<input.length;i++)if(!input.slice(i+1).some(x=>x.id===input[i].id))out.push({...input[i],value:input[i].value+${n}});return out;`,
  (a, n) =>
    a
      .filter((r, i) => a.findLastIndex((x) => x.id === r.id) === i)
      .map((r) => ({ ...r, value: r.value + n })),
);
addRows(
  "sort-record-flags",
  "Sort records by activity",
  "Sort active records first, then by value and ID.",
  ["records", "sorting", "comparators"],
  (n) =>
    `Sort records with active first, then value descending, then ID ascending. Return only the first ${n} IDs without mutating input.`,
  (n) =>
    `return [...input].sort((a,b)=>Number(b.active)-Number(a.active)||b.value-a.value||a.id.localeCompare(b.id)).slice(0,${n}).map(r=>r.id);`,
  (n) =>
    `const a=[...input];a.sort((x,y)=>x.active!==y.active?(x.active?-1:1):x.value!==y.value?y.value-x.value:x.id.localeCompare(y.id));return a.slice(0,${n}).map(r=>r.id);`,
  (a, n) =>
    [...a]
      .sort(
        (x, y) =>
          Number(y.active) - Number(x.active) || y.value - x.value || x.id.localeCompare(y.id),
      )
      .slice(0, n)
      .map((r) => r.id),
  (n) => [
    ...rows(n),
    [
      "more than the limit",
      Array.from({ length: n + 2 }, (_, i) => ({
        id: String(i),
        group: "g",
        value: i,
        active: i % 2 === 0,
      })),
    ],
  ],
);
addRows(
  "group-averages",
  "Average each group",
  "Compute separate means for each group.",
  ["records", "grouping", "averages"],
  (n) => `For each group, average value+${n} over its records. Return a plain object.`,
  (n) =>
    `const sums={},counts={};for(const r of input){sums[r.group]=(sums[r.group]||0)+r.value+${n};counts[r.group]=(counts[r.group]||0)+1;}return Object.fromEntries(Object.keys(sums).map(g=>[g,sums[g]/counts[g]]));`,
  (n) =>
    `const out={};for(const g of new Set(input.map(r=>r.group))){const a=input.filter(r=>r.group===g);out[g]=a.reduce((s,r)=>s+r.value+${n},0)/a.length;}return out;`,
  (a, n) => {
    const out: Record<string, number> = {};
    for (const g of new Set(a.map((r) => r.group))) {
      const b = a.filter((r) => r.group === g);
      out[g] = b.reduce((s, r) => s + r.value + n, 0) / b.length;
    }
    return out;
  },
);
addRows(
  "record-rank",
  "Rank records within group",
  "Assign dense descending ranks within each group.",
  ["records", "sorting", "ranking"],
  (n) =>
    `For every record return its dense descending rank within its group starting at ${n}; equal values share rank. Keep input order.`,
  (n) =>
    `return input.map(r=>${n}+new Set(input.filter(x=>x.group===r.group&&x.value>r.value).map(x=>x.value)).size);`,
  (n) =>
    `const values={};for(const g of new Set(input.map(r=>r.group)))values[g]=[...new Set(input.filter(r=>r.group===g).map(r=>r.value))].sort((a,b)=>b-a);return input.map(r=>values[r.group].indexOf(r.value)+${n});`,
  (a, n) =>
    a.map(
      (r) =>
        n +
        new Set(a.filter((x) => x.group === r.group && x.value > r.value).map((x) => x.value)).size,
    ),
  (n) => [
    ...rows(n),
    [
      "shared higher score",
      [
        { id: "a", group: "g", value: n + 2, active: true },
        { id: "b", group: "g", value: n + 2, active: true },
        { id: "c", group: "g", value: n, active: true },
      ],
    ],
  ],
);
addRows(
  "partition-records",
  "Partition records by threshold",
  "Return below, equal, and above ID lists.",
  ["records", "partitioning"],
  (n) =>
    `Partition IDs by whether value is below, equal to, or above ${n}. Preserve order in each list.`,
  (n) =>
    `return {below:input.filter(r=>r.value<${n}).map(r=>r.id),equal:input.filter(r=>r.value===${n}).map(r=>r.id),above:input.filter(r=>r.value>${n}).map(r=>r.id)};`,
  (n) =>
    `const out={below:[],equal:[],above:[]};for(const r of input)out[r.value<${n}?"below":r.value>${n}?"above":"equal"].push(r.id);return out;`,
  (a, n) => ({
    below: a.filter((r) => r.value < n).map((r) => r.id),
    equal: a.filter((r) => r.value === n).map((r) => r.id),
    above: a.filter((r) => r.value > n).map((r) => r.id),
  }),
);
addRows(
  "active-balance",
  "Track active balance",
  "Apply active record values to a starting balance.",
  ["records", "prefix-sums", "state"],
  (n) =>
    `Start balance at ${n}; return balance after each record, adding its value only when active.`,
  (n) => `let balance=${n};return input.map(r=>r.active?(balance+=r.value):balance);`,
  (n) =>
    `const out=[];let balance=${n};for(const r of input){if(r.active)balance+=r.value;out.push(balance);}return out;`,
  (a, n) => {
    let balance = n;
    return a.map((r) => (r.active ? (balance += r.value) : balance));
  },
);
addRows(
  "group-members",
  "List members by group",
  "Collect record IDs under their group keys.",
  ["records", "grouping"],
  (n) =>
    `For each group, list IDs of records with value at least ${n}, preserving order and duplicates.`,
  (n) =>
    `const out={};for(const r of input)if(r.value>=${n})(out[r.group]??=[]).push(r.id);return out;`,
  (n) =>
    `return input.filter(r=>r.value>=${n}).reduce((out,r)=>{out[r.group]=[...(out[r.group]||[]),r.id];return out;},{});`,
  (a, n) => {
    const out: Record<string, string[]> = {};
    for (const r of a) if (r.value >= n) (out[r.group] ??= []).push(r.id);
    return out;
  },
);
addRows(
  "lookup-active",
  "Build an active lookup",
  "Map IDs to latest qualifying values.",
  ["records", "maps", "objects"],
  (n) =>
    `Create an ID-to-value lookup from active records with value at least ${n}; later duplicate IDs overwrite earlier ones.`,
  (n) =>
    `const out={};for(const r of input)if(r.active&&r.value>=${n})out[r.id]=r.value;return out;`,
  (n) =>
    `return Object.fromEntries(input.filter(r=>r.active&&r.value>=${n}).map(r=>[r.id,r.value]));`,
  (a, n) =>
    Object.fromEntries(a.filter((r) => r.active && r.value >= n).map((r) => [r.id, r.value])),
);

type Interval = [number, number];
const intervals = (n: number): Entry<Interval[]>[] => [
  [
    "overlap",
    [
      [0, n + 2],
      [n, n + 4],
      [n + 3, n + 7],
    ],
  ],
  [
    "disjoint",
    [
      [-n, -n + 1],
      [n, n + 1],
    ],
  ],
  ["empty", []],
  ["point", [[n, n]]],
  [
    "nested",
    [
      [0, n + 5],
      [1, 2],
      [n, n + 1],
    ],
  ],
];
function addIntervals(
  id: string,
  title: string,
  description: string,
  concepts: string[],
  statement: (n: number) => string,
  body: (n: number) => string,
  alternative: (n: number) => string,
  expected: (a: Interval[], n: number) => unknown,
  inputs: (n: number) => Entry<Interval[]>[] = intervals,
) {
  add<Interval[]>({
    id,
    title,
    description,
    difficulty: "hard",
    concepts,
    statement,
    body,
    alternative,
    expected,
    inputs,
  });
}
addIntervals(
  "interval-coverage",
  "Measure union coverage",
  "Merge overlapping half-open intervals before measuring length.",
  ["intervals", "sorting"],
  (n) =>
    `Clip half-open intervals to [0,${n + 8}), then return their total union coverage. Touching intervals do not add overlap.`,
  (n) =>
    `const a=input.map(([s,e])=>[Math.max(0,s),Math.min(${n + 8},e)]).filter(([s,e])=>s<e).sort((x,y)=>x[0]-y[0]);if(!a.length)return 0;let total=0,left=a[0][0],right=a[0][1];for(const [s,e] of a.slice(1)){if(s>right){total+=right-left;left=s;right=e;}else right=Math.max(right,e);}return total+right-left;`,
  (n) =>
    `const points=new Set();for(const [s,e] of input)for(let x=Math.max(0,s);x<Math.min(${n + 8},e);x++)points.add(x);return points.size;`,
  (a, n) => {
    const points = new Set<number>();
    for (const [s, e] of a) for (let x = Math.max(0, s); x < Math.min(n + 8, e); x++) points.add(x);
    return points.size;
  },
  (n) => [...intervals(n), ["crosses domain end", [[0, n + 20]]]],
);
addIntervals(
  "max-overlap",
  "Find peak overlap",
  "Count simultaneous half-open intervals.",
  ["intervals", "sweep-line"],
  (n) =>
    `Ignore intervals shorter than ${n}, then return the maximum number active at any moment. Treat [start,end) as half-open.`,
  (n) =>
    `const events=[];for(const [s,e] of input)if(e-s>=${n}){events.push([s,1],[e,-1]);}events.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);let active=0,best=0;for(const [,delta] of events)best=Math.max(best,active+=delta);return best;`,
  (n) =>
    `let best=0;for(const [s,e] of input){if(e-s<${n})continue;let count=0;for(const [a,b] of input)if(b-a>=${n}&&a<=s&&s<b)count++;best=Math.max(best,count);}return best;`,
  (a, n) =>
    Math.max(
      0,
      ...a
        .filter(([s, e]) => e - s >= n)
        .map(([s]) => a.filter(([x, y]) => y - x >= n && x <= s && s < y).length),
    ),
);
addIntervals(
  "point-in-intervals",
  "Find intervals containing a point",
  "Search half-open ranges for a fixed point.",
  ["intervals", "filter"],
  (n) =>
    `Return indexes of half-open intervals containing point ${n}; an end equal to ${n} does not contain it.`,
  (n) => `return input.flatMap(([s,e],i)=>s<=${n}&&${n}<e?[i]:[]);`,
  (n) =>
    `const out=[];for(let i=0;i<input.length;i++)if(input[i][0]<=${n}&&${n}<input[i][1])out.push(i);return out;`,
  (a, n) => a.flatMap(([s, e], i) => (s <= n && n < e ? [i] : [])),
);
addIntervals(
  "interval-gaps",
  "Find gaps between intervals",
  "Return uncovered spans between merged ranges.",
  ["intervals", "sorting", "merging"],
  (n) =>
    `Clip intervals to [0,${n + 8}) and return positive uncovered gaps in that domain. Use half-open ranges.`,
  (n) =>
    `const a=input.map(([s,e])=>[Math.max(0,s),Math.min(${n + 8},e)]).filter(([s,e])=>s<e).sort((x,y)=>x[0]-y[0]);const out=[];let end=0;for(const [s,e] of a){if(s>end)out.push([end,s]);end=Math.max(end,e);}if(end<${n + 8})out.push([end,${n + 8}]);return out;`,
  (n) =>
    `const covered=Array(${n + 8}).fill(false);for(const [s,e] of input)for(let x=Math.max(0,s);x<Math.min(${n + 8},e);x++)covered[x]=true;const out=[];for(let i=0;i<covered.length;){if(covered[i]){i++;continue;}const start=i;while(i<covered.length&&!covered[i])i++;out.push([start,i]);}return out;`,
  (a, n) => {
    const covered = Array(n + 8).fill(false);
    for (const [s, e] of a)
      for (let i = Math.max(0, s); i < Math.min(n + 8, e); i++) covered[i] = true;
    const out: number[][] = [];
    for (let i = 0; i < covered.length;) {
      if (covered[i]) {
        i++;
        continue;
      }
      const start = i;
      while (i < covered.length && !covered[i]) i++;
      out.push([start, i]);
    }
    return out;
  },
);
addIntervals(
  "schedule-capacity",
  "Check schedule capacity",
  "Detect whether concurrent intervals exceed a limit.",
  ["scheduling", "intervals", "sweep-line"],
  (n) => `Return whether no more than ${n} nonempty half-open intervals overlap at once.`,
  (n) =>
    `const events=[];for(const [s,e] of input)if(s<e)events.push([s,1],[e,-1]);events.sort((a,b)=>a[0]-b[0]||a[1]-b[1]);let active=0;for(const [,d] of events)if((active+=d)>${n})return false;return true;`,
  (n) => `return input.every(([s])=>input.filter(([a,b])=>a<=s&&s<b).length<=${n});`,
  (a, n) => a.every(([s]) => a.filter(([x, y]) => x <= s && s < y).length <= n),
  (n) => [
    ...intervals(n),
    ["one beyond capacity", Array.from({ length: n + 1 }, () => [0, n + 2] as Interval)],
    [
      "many disjoint meetings",
      Array.from({ length: n + 1 }, (_, i) => [i * 2, i * 2 + 1] as Interval),
    ],
  ],
);
addIntervals(
  "earliest-finish",
  "Choose compatible meetings",
  "Greedily select maximum count by end time.",
  ["scheduling", "greedy", "sorting"],
  (n) =>
    `Choose the maximum number of nonoverlapping half-open meetings that finish by time ${n}. Ignore empty intervals.`,
  (n) =>
    `const a=input.filter(([s,e])=>s<e&&e<=${n}).sort((x,y)=>x[1]-y[1]||x[0]-y[0]);let end=-Infinity,count=0;for(const [s,e] of a)if(s>=end){count++;end=e;}return count;`,
  (n) =>
    `let end=-Infinity,count=0;for(const [s,e] of [...input].filter(([s,e])=>s<e&&e<=${n}).sort((a,b)=>a[1]-b[1]))if(s>=end){end=e;count++;}return count;`,
  (a, n) => {
    let end = -Infinity,
      count = 0;
    for (const [s, e] of [...a].filter(([s, e]) => s < e && e <= n).sort((x, y) => x[1] - y[1]))
      if (s >= end) {
        end = e;
        count++;
      }
    return count;
  },
  (n) => [
    ...intervals(n),
    [
      "deadline boundary",
      [
        [0, n],
        [n, n + 1],
      ],
    ],
  ],
);
addIntervals(
  "interval-intersections",
  "Intersect each interval with a window",
  "Clip ranges and drop empty results.",
  ["intervals", "intersection"],
  (n) =>
    `Intersect each half-open interval with [0,${n}) in input order; drop empty intersections.`,
  (n) => `return input.map(([s,e])=>[Math.max(0,s),Math.min(${n},e)]).filter(([s,e])=>s<e);`,
  (n) =>
    `const out=[];for(const [s,e] of input){const left=Math.max(0,s),right=Math.min(${n},e);if(left<right)out.push([left,right]);}return out;`,
  (a, n) => a.map(([s, e]) => [Math.max(0, s), Math.min(n, e)]).filter(([s, e]) => s < e),
);

type Matrix = number[][];
const matrices = (n: number): Entry<Matrix>[] => [
  [
    "square",
    [
      [1, n, 3],
      [n + 1, n, -2],
      [4, 5, n + 2],
    ],
  ],
  [
    "rectangle",
    [
      [n, 2, 3],
      [4, n + 1, 6],
    ],
  ],
  ["empty", []],
  ["one cell", [[n]]],
  ["one row", [[1, 2, n, 4]]],
];
function addMatrix(
  id: string,
  title: string,
  description: string,
  concepts: string[],
  statement: (n: number) => string,
  body: (n: number) => string,
  alternative: (n: number) => string,
  expected: (a: Matrix, n: number) => unknown,
) {
  add<Matrix>({
    id,
    title,
    description,
    difficulty: "medium",
    concepts,
    statement: (n) =>
      `${statement(n)} Input rows are nonempty, rectangular, and contain finite numbers.`,
    body,
    alternative,
    expected,
    inputs: matrices,
  });
}
addMatrix(
  "matrix-transpose",
  "Transpose a grid",
  "Swap row and column coordinates while preserving values.",
  ["matrices", "indexes"],
  (n) =>
    `Add ${n} to each cell of a rectangular matrix, then transpose it. Empty input returns [].`,
  (n) => `return input.length?input[0].map((_,c)=>input.map(row=>row[c]+${n})):[];`,
  (n) =>
    `if(!input.length)return [];const out=Array.from({length:input[0].length},()=>[]);for(const row of input)for(let c=0;c<row.length;c++)out[c].push(row[c]+${n});return out;`,
  (a, n) => (a.length ? a[0]!.map((_, c) => a.map((row) => row[c]! + n)) : []),
);
addMatrix(
  "matrix-row-totals",
  "Sum each row",
  "Reduce each matrix row independently.",
  ["matrices", "reduce"],
  (n) => `Return each row's sum with ${n} added once per row. Empty input returns [].`,
  (n) => `return input.map(row=>row.reduce((s,v)=>s+v,${n}));`,
  (n) =>
    `const out=[];for(const row of input){let sum=${n};for(const v of row)sum+=v;out.push(sum);}return out;`,
  (a, n) => a.map((row) => row.reduce((s, v) => s + v, n)),
);
addMatrix(
  "matrix-column-totals",
  "Sum each column",
  "Accumulate values vertically across rows.",
  ["matrices", "loops"],
  (n) => `Return each column sum with ${n} added once per column. Empty input returns [].`,
  (n) => `return input.length?input[0].map((_,c)=>input.reduce((s,row)=>s+row[c],${n})):[];`,
  (n) =>
    `if(!input.length)return [];const out=Array(input[0].length).fill(${n});for(const row of input)for(let c=0;c<row.length;c++)out[c]+=row[c];return out;`,
  (a, n) => (a.length ? a[0]!.map((_, c) => a.reduce((s, row) => s + row[c]!, n)) : []),
);
addMatrix(
  "matrix-rotate",
  "Rotate a grid clockwise",
  "Reindex cells by column then reverse row order.",
  ["matrices", "rotation"],
  (n) =>
    `Add ${n} to each cell and rotate a rectangular grid 90 degrees clockwise. Empty input returns [].`,
  (n) => `return input.length?input[0].map((_,c)=>input.map(row=>row[c]+${n}).reverse()):[];`,
  (n) =>
    `if(!input.length)return [];const out=[];for(let c=0;c<input[0].length;c++){const row=[];for(let r=input.length-1;r>=0;r--)row.push(input[r][c]+${n});out.push(row);}return out;`,
  (a, n) => (a.length ? a[0]!.map((_, c) => a.map((row) => row[c]! + n).reverse()) : []),
);
addMatrix(
  "matrix-main-diagonal",
  "Read a diagonal",
  "Take cells where row index equals column index.",
  ["matrices", "indexes"],
  (n) => `Return main-diagonal cells plus ${n}; stop at the shorter matrix dimension.`,
  (n) => `return input.flatMap((row,r)=>r<row.length?[row[r]+${n}]:[]);`,
  (n) =>
    `const out=[];for(let i=0;i<input.length;i++)if(i<input[i].length)out.push(input[i][i]+${n});return out;`,
  (a, n) => a.flatMap((row, i) => (i < row.length ? [row[i]! + n] : [])),
);
addMatrix(
  "matrix-border-sum",
  "Sum border cells",
  "Count every edge cell once, including corners.",
  ["matrices", "boundaries"],
  (n) => `Sum border cells of a rectangular matrix and add ${n}. Empty input returns ${n}.`,
  (n) =>
    `let total=${n};for(let r=0;r<input.length;r++)for(let c=0;c<input[r].length;c++)if(r===0||c===0||r===input.length-1||c===input[r].length-1)total+=input[r][c];return total;`,
  (n) =>
    `return input.flatMap((row,r)=>row.filter((_,c)=>r===0||r===input.length-1||c===0||c===row.length-1)).reduce((s,v)=>s+v,${n});`,
  (a, n) =>
    a
      .flatMap((row, r) =>
        row.filter((_, c) => r === 0 || r === a.length - 1 || c === 0 || c === row.length - 1),
      )
      .reduce((s, v) => s + v, n),
);
addMatrix(
  "matrix-row-maxima",
  "Find row maxima",
  "Choose each row's largest value.",
  ["matrices", "comparisons"],
  (n) => `Return each nonempty row's maximum plus ${n}; an empty matrix returns [].`,
  (n) => `return input.map(row=>Math.max(...row)+${n});`,
  (n) =>
    `const out=[];for(const row of input){let high=-Infinity;for(const v of row)high=Math.max(high,v);out.push(high+${n});}return out;`,
  (a, n) => a.map((row) => Math.max(...row) + n),
);
addMatrix(
  "matrix-snake",
  "Flatten rows in a snake",
  "Alternate left-to-right and right-to-left row traversal.",
  ["matrices", "traversal"],
  (n) => `Add ${n} to cells, then flatten even rows left-to-right and odd rows right-to-left.`,
  (n) => `return input.flatMap((row,r)=>(r%2?[...row].reverse():row).map(v=>v+${n}));`,
  (n) =>
    `const out=[];for(let r=0;r<input.length;r++){const row=r%2?[...input[r]].reverse():input[r];for(const v of row)out.push(v+${n});}return out;`,
  (a, n) => a.flatMap((row, r) => (r % 2 ? [...row].reverse() : row).map((v) => v + n)),
);
addMatrix(
  "matrix-threshold-counts",
  "Count qualifying cells by row",
  "Count cells above a threshold separately for each row.",
  ["matrices", "filter"],
  (n) => `Return a count for each row of cells strictly greater than ${n}.`,
  (n) => `return input.map(row=>row.filter(v=>v>${n}).length);`,
  (n) =>
    `const out=[];for(const row of input){let count=0;for(const v of row)if(v>${n})count++;out.push(count);}return out;`,
  (a, n) => a.map((row) => row.filter((v) => v > n).length),
);
addMatrix(
  "matrix-prefix-grid",
  "Build a two-dimensional prefix grid",
  "Each output cell sums the rectangle above and to its left.",
  ["matrices", "prefix-sums"],
  (n) =>
    `Return a grid where each cell sums input rows 0..r and columns 0..c, plus ${n} once. Empty input returns [].`,
  (n) =>
    `const out=[];for(let r=0;r<input.length;r++){out[r]=[];for(let c=0;c<input[r].length;c++)out[r][c]=input[r][c]+(r?out[r-1][c]:0)+(c?out[r][c-1]:0)-(r&&c?out[r-1][c-1]:0)+(r===0&&c===0?${n}:0);}return out;`,
  (n) =>
    `return input.map((row,r)=>row.map((_,c)=>input.slice(0,r+1).reduce((sum,line)=>sum+line.slice(0,c+1).reduce((s,v)=>s+v,0),${n})));`,
  (a, n) =>
    a.map((row, r) =>
      row.map((_, c) =>
        a
          .slice(0, r + 1)
          .reduce((s, line) => s + line.slice(0, c + 1).reduce((q, v) => q + v, 0), n),
      ),
    ),
);

type Graph = number[][];
const graphs = (n: number): Entry<Graph>[] => [
  ["branch", [[1, 2], [2, 3], [3], []]],
  ["cycle", [[1], [2], [0]]],
  ["empty", []],
  ["isolated", [[], [], []]],
  ["self loops", [[0, 1], [1], []]],
  ["variant edge", [[...Array(n).fill(1), (n % 3) + 1], [2], [3], []]],
  [
    "variant vertices",
    Array.from({ length: n + 3 }, (_, i) => (i === n ? [n, n + 1, n + 2] : i === n + 1 ? [n] : [])),
  ],
  ["repeated edge", [[1, 1], []]],
  ["variant sink", Array.from({ length: n + 2 }, (_, i) => (i === n ? [] : [n]))],
  [
    "variant chain",
    Array.from({ length: n + 3 }, (_, i) => (i === n ? [n + 1] : i === n + 1 ? [n + 2] : [])),
  ],
];
function addGraph(
  id: string,
  title: string,
  description: string,
  concepts: string[],
  statement: (n: number) => string,
  body: (n: number) => string,
  alternative: (n: number) => string,
  expected: (a: Graph, n: number) => unknown,
) {
  add<Graph>({
    id,
    title,
    description,
    difficulty: "hard",
    concepts,
    statement: (n) =>
      `${statement(n)} Input is a directed adjacency list for vertices 0 through length-1; edges use valid indexes and may repeat.`,
    body,
    alternative,
    expected,
    inputs: graphs,
  });
}
addGraph(
  "graph-outdegrees",
  "Count outgoing edges",
  "Use adjacency list lengths as directed degrees.",
  ["graphs", "adjacency-lists"],
  (n) => `Return each vertex's outgoing edge count plus ${n}. Repeated edges count repeatedly.`,
  (n) => `return input.map(edges=>edges.length+${n});`,
  (n) =>
    `const out=[];for(const edges of input){let count=${n};for(const edge of edges)count++;out.push(count);}return out;`,
  (a, n) => a.map((edges) => edges.length + n),
);
addGraph(
  "graph-indegrees",
  "Count incoming edges",
  "Accumulate directed edges at destination vertices.",
  ["graphs", "adjacency-lists"],
  (n) =>
    `Return incoming edge counts plus ${n} for vertices 0 through length-1. Repeated edges count repeatedly.`,
  (n) =>
    `const out=Array(input.length).fill(${n});for(const edges of input)for(const to of edges)out[to]++;return out;`,
  (n) =>
    `return input.map((_,v)=>${n}+input.reduce((s,edges)=>s+edges.filter(to=>to===v).length,0));`,
  (a, n) =>
    a.map((_, v) => n + a.reduce((s, edges) => s + edges.filter((to) => to === v).length, 0)),
);
addGraph(
  "graph-reverse",
  "Reverse directed edges",
  "Construct an adjacency list for the reversed graph.",
  ["graphs", "adjacency-lists"],
  (n) =>
    `Reverse every directed edge, adding ${n} duplicate copies of each reversed edge. Sort each destination list ascending.`,
  (n) =>
    `const out=Array.from({length:input.length},()=>[]);for(let from=0;from<input.length;from++)for(const to of input[from])for(let k=0;k<=${n};k++)out[to].push(from);return out.map(edges=>edges.sort((a,b)=>a-b));`,
  (n) =>
    `return input.map((_,to)=>input.flatMap((edges,from)=>edges.filter(v=>v===to).flatMap(()=>Array(${n + 1}).fill(from))).sort((a,b)=>a-b));`,
  (a, n) =>
    a.map((_, to) =>
      a
        .flatMap((edges, from) =>
          edges.filter((v) => v === to).flatMap(() => Array(n + 1).fill(from)),
        )
        .sort((x, y) => x - y),
    ),
);
addGraph(
  "graph-reachable",
  "List reachable vertices",
  "Traverse directed edges from a chosen start.",
  ["graphs", "depth-first-search"],
  (n) =>
    `Start at vertex ${n} when present, otherwise wrap modulo vertex count. Return sorted reachable vertices including start. Empty graph returns [].`,
  (n) =>
    `if(!input.length)return [];const seen=new Set(),stack=[${n}<input.length?${n}:${n}%input.length];while(stack.length){const v=stack.pop();if(seen.has(v))continue;seen.add(v);stack.push(...input[v]);}return [...seen].sort((a,b)=>a-b);`,
  (n) =>
    `if(!input.length)return [];const start=${n}<input.length?${n}:${n}%input.length,seen=new Set([start]),queue=[start];for(let i=0;i<queue.length;i++)for(const v of input[queue[i]])if(!seen.has(v)){seen.add(v);queue.push(v);}return [...seen].sort((a,b)=>a-b);`,
  (a, n) => {
    if (!a.length) return [];
    const start = n < a.length ? n : n % a.length;
    const seen = new Set<number>([start]),
      queue = [start];
    for (let i = 0; i < queue.length; i++)
      for (const v of a[queue[i]]!)
        if (!seen.has(v)) {
          seen.add(v);
          queue.push(v);
        }
    return [...seen].sort((x, y) => x - y);
  },
);
addGraph(
  "graph-shortest-hops",
  "Measure shortest routes",
  "Breadth first search records minimum edge counts.",
  ["graphs", "breadth-first-search"],
  (n) =>
    `Start at vertex ${n} when present, otherwise wrap modulo graph size. Return shortest directed hop counts; use -1 when unreachable. Empty graph returns [].`,
  (n) =>
    `if(!input.length)return [];const dist=Array(input.length).fill(-1),queue=[${n}<input.length?${n}:${n}%input.length];dist[queue[0]]=0;for(let i=0;i<queue.length;i++)for(const v of input[queue[i]])if(dist[v]<0){dist[v]=dist[queue[i]]+1;queue.push(v);}return dist;`,
  (n) =>
    `if(!input.length)return [];const dist=Array(input.length).fill(-1);dist[${n}<input.length?${n}:${n}%input.length]=0;let changed=true;while(changed){changed=false;for(let u=0;u<input.length;u++)if(dist[u]>=0)for(const v of input[u])if(dist[v]<0||dist[v]>dist[u]+1){dist[v]=dist[u]+1;changed=true;}}return dist;`,
  (a, n) => {
    if (!a.length) return [];
    const d = Array(a.length).fill(-1),
      q = [n < a.length ? n : n % a.length];
    d[q[0]!] = 0;
    for (let i = 0; i < q.length; i++)
      for (const v of a[q[i]!]!)
        if (d[v] < 0) {
          d[v] = d[q[i]!]! + 1;
          q.push(v);
        }
    return d;
  },
);
addGraph(
  "graph-self-loops",
  "Find self-loop vertices",
  "Detect vertices that include themselves as a neighbor.",
  ["graphs", "filter"],
  (n) =>
    `Return vertices with a self-loop whose index is at least ${n}. Return each vertex only once.`,
  (n) => `return input.flatMap((edges,v)=>v>=${n}&&edges.includes(v)?[v]:[]);`,
  (n) =>
    `const out=[];for(let v=${n};v<input.length;v++)if(input[v].some(to=>to===v))out.push(v);return out;`,
  (a, n) => a.flatMap((edges, v) => (v >= n && edges.includes(v) ? [v] : [])),
);
addGraph(
  "graph-sinks",
  "Find terminal vertices",
  "Locate vertices without outgoing edges.",
  ["graphs", "filter"],
  (n) => `Return vertices with no outgoing edges and index at least ${n}.`,
  (n) => `return input.flatMap((edges,v)=>v>=${n}&&edges.length===0?[v]:[]);`,
  (n) =>
    `const out=[];for(let v=${n};v<input.length;v++)if(input[v].length===0)out.push(v);return out;`,
  (a, n) => a.flatMap((edges, v) => (v >= n && !edges.length ? [v] : [])),
);
addGraph(
  "graph-two-step",
  "Find two-hop destinations",
  "Collect vertices reachable in exactly two directed edges.",
  ["graphs", "sets", "paths"],
  (n) =>
    `Start at vertex ${n} when present, otherwise wrap modulo graph size. Return sorted distinct destinations of exactly two-edge paths. Empty graph returns [].`,
  (n) =>
    `if(!input.length)return [];return [...new Set(input[${n}<input.length?${n}:${n}%input.length].flatMap(v=>input[v]))].sort((a,b)=>a-b);`,
  (n) =>
    `if(!input.length)return [];const out=new Set(),start=${n}<input.length?${n}:${n}%input.length;for(const middle of input[start])for(const end of input[middle])out.add(end);return [...out].sort((a,b)=>a-b);`,
  (a, n) =>
    a.length
      ? [...new Set(a[n < a.length ? n : n % a.length]!.flatMap((v) => a[v]!))].sort(
          (x, y) => x - y,
        )
      : [],
);
addGraph(
  "graph-mutual-edges",
  "Find reciprocated links",
  "Report undirected pairs with edges in both directions.",
  ["graphs", "sets", "pairs"],
  (n) =>
    `Return sorted [low,high] vertex pairs with edges both ways and low at least ${n}; ignore self-loops.`,
  (n) =>
    `const out=[];for(let u=${n};u<input.length;u++)for(let v=u+1;v<input.length;v++)if(input[u].includes(v)&&input[v].includes(u))out.push([u,v]);return out;`,
  (n) =>
    `return input.flatMap((edges,u)=>u<${n}?[]:[...new Set(edges)].filter(v=>v>u&&input[v].includes(u)).map(v=>[u,v])).sort((a,b)=>a[0]-b[0]||a[1]-b[1]);`,
  (a, n) =>
    a
      .flatMap((edges, u) =>
        u < n
          ? []
          : [...new Set(edges)].filter((v) => v > u && a[v]!.includes(u)).map((v) => [u, v]),
      )
      .sort((x, y) => x[0]! - y[0]! || x[1]! - y[1]!),
);
addGraph(
  "graph-edge-cut",
  "Filter edges by destination",
  "Keep only edges to allowed vertex indexes.",
  ["graphs", "filter", "adjacency-lists"],
  (n) =>
    `Return a new adjacency list keeping only edges whose destination index is at least ${n}. Preserve edge order and duplicates.`,
  (n) => `return input.map(edges=>edges.filter(to=>to>=${n}));`,
  (n) =>
    `const out=[];for(const edges of input){const row=[];for(const to of edges)if(to>=${n})row.push(to);out.push(row);}return out;`,
  (a, n) => a.map((edges) => edges.filter((to) => to >= n)),
);

export const expandedPracticeFamilies = definitions.map((definition) => definition.family);
export const expandedFamilyBuilders = Object.fromEntries(
  definitions.map((definition) => [definition.family.id, definition.build]),
) as Record<string, (n: number) => VariantSpec>;
