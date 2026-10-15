import { engineeringTrack, type EngineeringEntry } from "./engineering-authoring";

const entries: EngineeringEntry[] = [
  {
    id: "linear-search-first-match",
    bugDistractors: [
      "findIndex returns one-based positions",
      "Strings cannot be searched this way",
      "Indexes need sorting",
    ],
    title: "Linear search and first match",
    lesson: "algorithms/string-and-array-patterns",
    summary: "Scan until the first matching item is found.",
    mechanism:
      "Linear search examines values in order and stops at the first match. It works on unsorted data and preserves the meaning of first, but a missing value requires inspecting the whole collection.",
    limit:
      "A first-match search answers a different question from collecting all matches. Return an explicit missing result so index zero is not confused with failure.",
    analogy: [
      "Look through a stack of cards from top to bottom until the requested card appears.",
      "Card order = array order",
      "First found card = first match",
      "The card may be at the bottom or absent, requiring a full scan.",
    ],
    code: "const names = ['Mira', 'Ada', 'Ada'];\nconsole.log(names.findIndex(name => name === 'Ada'));\nconsole.log(names.findIndex(name => name === 'Lin'));",
    output: "1\n-1",
    steps: [
      "Check each position from left to right.",
      "The first Ada is at index one.",
      "An absent name yields -1, not zero.",
    ],
    question: [
      "What does first-match linear search return for duplicate Ada values?",
      "The index of the earliest Ada",
      "Every matching index",
      "The last matching index",
      "A sorted copy",
    ],
    bug: [
      "const names = ['Ada'];\nconst index = names.findIndex(name => name === 'Ada');\nif (!index) console.log('missing');",
      "Why is index zero misread?",
      "Zero is falsy even though it is a valid found index",
      "Compare the result explicitly with -1 to detect absence.",
    ],
    compare: [
      "Collect all matches",
      "const names = ['Ada', 'Lin', 'Ada'];\nconsole.log(names.filter(n => n === 'Ada').length);",
      "Filtering answers how many or which values match, while first-match search can stop early.",
    ],
    build: [
      "First available seat",
      "Return the first open seat index from an unsorted seat list.",
      "Represent no open seat explicitly",
      "Add a test where the open seat is at index zero.",
    ],
  },
  {
    id: "lower-bound-search",
    bugDistractors: [
      "Midpoint must move right",
      "Upper boundary starts at final index",
      "Duplicates need a separate scan",
    ],
    title: "Lower bound binary search",
    lesson: "algorithms/binary-search",
    summary: "Find the first sorted position at or above a target.",
    mechanism:
      "Lower-bound search maintains a half-open interval that could contain the first value at least as large as the target. On a qualifying midpoint it keeps the left half, including that midpoint.",
    limit:
      "The input must be sorted by the same comparison used in the search. The answer can equal the array length when no value qualifies; this is an insertion position, not an existing element.",
    analogy: [
      "A librarian narrows a sorted shelf to the first title in a chosen alphabetic range.",
      "Shelf interval = candidate range",
      "Qualifying book = possible answer",
      "An unsorted shelf breaks the narrowing rule.",
    ],
    code: "function lower(a, x) { let lo = 0, hi = a.length; while (lo < hi) { const m = Math.floor((lo + hi) / 2); if (a[m] < x) lo = m + 1; else hi = m; } return lo; }\nconsole.log(lower([1, 3, 3, 7], 3));\nconsole.log(lower([1, 3, 3, 7], 8));",
    output: "1\n4",
    steps: [
      "The interval starts at zero through length.",
      "A qualifying midpoint remains a candidate for the first match.",
      "Length is a valid insertion point beyond the final item.",
    ],
    question: [
      "What does lower bound return for duplicate threes?",
      "The first index whose value is at least three",
      "The last index of three",
      "A random matching index",
      "The number of comparisons",
    ],
    bug: [
      "function lower(a, x) { let lo = 0, hi = a.length; while (lo < hi) { const m = Math.floor((lo + hi) / 2); if (a[m] < x) lo = m + 1; else hi = m - 1; } return lo; }\nconsole.log(lower([1, 3, 3, 7], 3));",
      "What candidate is wrongly discarded?",
      "A qualifying midpoint may be the first valid position",
      "Set hi to m so the candidate midpoint remains in the interval.",
    ],
    compare: [
      "Linear first qualifying index",
      "const a = [1, 3, 3, 7];\nconsole.log(a.findIndex(v => v >= 3));",
      "A linear scan works without binary-search bookkeeping but visits up to every element.",
    ],
    build: [
      "Insertion marker",
      "Find where a new score belongs in a sorted score list.",
      "Return the first valid insertion position",
      "Test a target below all values and above all values.",
    ],
  },
  {
    id: "upper-bound-search",
    bugDistractors: [
      "Return final equal index",
      "Midpoint rounds the wrong way",
      "Copy input before searching",
    ],
    title: "Upper bound binary search",
    lesson: "algorithms/binary-search",
    summary: "Find the first sorted value strictly above a target.",
    mechanism:
      "Upper-bound search moves right past every value less than or equal to the target. Its final position is the first greater value, which also lets you count duplicates by subtracting lower bound.",
    limit:
      "Strictness matters: changing <= to < turns upper bound into lower bound. Keep the half-open interval invariant and verify empty and all-equal inputs.",
    analogy: [
      "A queue marker is placed immediately after everyone with a ticket number up to three.",
      "Ticket numbers = sorted values",
      "Marker = upper bound",
      "The queue must stay sorted for midpoint decisions to be valid.",
    ],
    code: "function upper(a, x) { let lo = 0, hi = a.length; while (lo < hi) { const m = Math.floor((lo + hi) / 2); if (a[m] <= x) lo = m + 1; else hi = m; } return lo; }\nconsole.log(upper([1, 3, 3, 7], 3));\nconsole.log(upper([1, 3, 3, 7], 0));",
    output: "3\n0",
    steps: [
      "Values equal to three are passed over.",
      "The first greater value is seven at index three.",
      "When all values exceed a target, the result is zero.",
    ],
    question: [
      "What distinguishes upper bound from lower bound?",
      "Equal values are skipped in upper bound",
      "Upper bound sorts the input",
      "Upper bound searches backward only",
      "Upper bound requires a Set",
    ],
    bug: [
      "function upper(a, x) { let lo = 0, hi = a.length; while (lo < hi) { const m = Math.floor((lo + hi) / 2); if (a[m] < x) lo = m + 1; else hi = m; } return lo; }\nconsole.log(upper([1, 3, 3, 7], 3));",
      "What comparison makes this a lower bound?",
      "Using < keeps equal values on the candidate side",
      "Use <= to move past values equal to the target.",
    ],
    compare: [
      "Count via scan",
      "const a = [1, 3, 3, 7];\nconsole.log(a.filter(v => v === 3).length);",
      "A scan is simple; lower and upper bounds answer repeated range queries efficiently on sorted data.",
    ],
    build: [
      "Score range counter",
      "Count repeated target scores using separate lower and upper positions.",
      "Subtract lower from upper",
      "Test a score that does not occur in the list.",
    ],
  },
  {
    id: "comparator-transitivity",
    bugDistractors: [
      "Comparator returns only booleans",
      "Compare numbers as text",
      "Ties must be removed",
    ],
    title: "Comparator ordering contract",
    lesson: "algorithms/sorting-algorithms",
    summary: "Write comparison rules that form a consistent order.",
    mechanism:
      "A comparator should return a negative, zero, or positive number according to pair order. A consistent rule must be transitive so sorting can reason about the same pair relationships across many comparisons.",
    limit:
      "Returning only zero or one for less-than comparisons violates the expected sign rule. For records with ties, define a secondary key if the product needs a deterministic total order.",
    analogy: [
      "A tournament ranking rule must give consistent answers across every pair of players.",
      "Pair decision = comparator result",
      "Consistent ranking = transitivity",
      "An inconsistent rule can create cycles that no sorted list can satisfy.",
    ],
    code: "const scores = [10, 2, 7];\nconsole.log([...scores].sort((a, b) => a - b).join(','));",
    output: "2,7,10",
    steps: [
      "Subtracting numbers gives the required sign.",
      "The resulting order is ascending numeric value.",
      "A tie returns zero; add a secondary key when needed.",
    ],
    question: [
      "What should compare(a, b) return when a comes before b?",
      "A negative number",
      "Always true",
      "Always zero",
      "The string 'before'",
    ],
    bug: [
      "const scores = [10, 2, 7];\nconsole.log(scores.sort((a, b) => a > b ? 1 : 0));",
      "What contract does this comparator break?",
      "It never returns a negative value when a belongs before b",
      "Return a negative, zero, or positive result for less, equal, or greater cases.",
    ],
    compare: [
      "Default string sort",
      "console.log([10, 2, 7].sort().join(','));",
      "Default sorting compares string forms, so numeric values need a numeric comparator.",
    ],
    build: [
      "Leaderboard comparator",
      "Sort players by descending score then ascending name.",
      "Return zero only for equal ranking keys",
      "Test two equal scores and three differently ordered names.",
    ],
  },
  {
    id: "top-k-selection",
    bugDistractors: [
      "slice takes last k sorted values",
      "Deduplicate before ranking",
      "Comparator returns zero or one",
    ],
    title: "Select the top k values",
    lesson: "algorithms/sorting-algorithms",
    summary: "Sort a copy and take only the requested prefix.",
    mechanism:
      "For a modest list, sort a copy by descending score and slice the first k entries. The copy protects the original order, while slice handles k larger than the list length naturally.",
    limit:
      "Sorting all n values costs more work than specialized selection for very large data, but is easier to audit for small lists. State how ties are ordered so the result is predictable.",
    analogy: [
      "A judge ranks every entry, then reads the first three names.",
      "Ranking = sort",
      "First three = slice",
      "Ranking every entry may be excessive if there are millions of entries.",
    ],
    code: "const scores = [12, 4, 20, 8];\nconsole.log([...scores].sort((a, b) => b - a).slice(0, 2).join(','));\nconsole.log(scores.join(','));",
    output: "20,12\n12,4,20,8",
    steps: [
      "Copy to preserve input order.",
      "Sort descending and take two values.",
      "A k larger than length simply returns all values.",
    ],
    question: [
      "Why copy before sorting?",
      "To keep the caller's original array order",
      "To make slice asynchronous",
      "To remove duplicate scores",
      "To avoid comparing numbers",
    ],
    bug: [
      "const scores = [12, 4, 20];\nconst top = scores.sort((a, b) => a - b).slice(0, 2);\nconsole.log(top);",
      "Why are these not the highest two?",
      "Ascending sort places the smallest scores in the sliced prefix",
      "Sort descending before taking the first k items.",
    ],
    compare: [
      "Mutating sort",
      "const scores = [12, 4, 20];\nconsole.log(scores.sort((a,b)=>b-a).slice(0,2));\nconsole.log(scores);",
      "Sorting the original also changes the list a caller may still need in its prior order.",
    ],
    build: [
      "Top product list",
      "Return the three highest-rated products without changing source order.",
      "Specify tie order by product ID",
      "Handle an empty list and k greater than list length.",
    ],
  },
  {
    id: "merge-sorted-streams",
    bugDistractors: ["Remove equal values", "Advance both cursors together", "Sort output again"],
    title: "Merge two sorted sequences",
    lesson: "algorithms/sorting-algorithms",
    summary: "Produce one sorted result by advancing two cursors.",
    mechanism:
      "When two inputs are already sorted, compare their current values and take the smaller one. Each cursor advances only after its value is copied, so every input item enters the result exactly once.",
    limit:
      "This procedure relies on both inputs being sorted by the same rule. After one input is exhausted, append the remainder of the other or its values will disappear.",
    analogy: [
      "Merge two numbered queues by repeatedly inviting the lower front number.",
      "Queue fronts = cursors",
      "Invited people = output",
      "An unsorted queue can hide a lower number behind its front.",
    ],
    code: "function merge(a, b) { const out = []; let i = 0, j = 0; while (i < a.length && j < b.length) out.push(a[i] <= b[j] ? a[i++] : b[j++]); return out.concat(a.slice(i), b.slice(j)); }\nconsole.log(merge([1, 4], [2, 3, 5]).join(','));",
    output: "1,2,3,4,5",
    steps: [
      "Compare the two current values.",
      "Take one and advance only its cursor.",
      "Append the remaining tail after a side ends.",
    ],
    question: [
      "What must happen after one input is exhausted?",
      "Append the untouched tail of the other input",
      "Restart both cursors",
      "Discard larger values",
      "Sort the output backwards",
    ],
    bug: [
      "function merge(a, b) { const out = []; let i = 0, j = 0; while (i < a.length && j < b.length) out.push(a[i] < b[j] ? a[i++] : b[j++]); return out; }\nconsole.log(merge([1], [2, 3]));",
      "Why is the result incomplete?",
      "The remaining tail is never appended after the loop",
      "Copy the unconsumed values from both inputs before returning.",
    ],
    compare: [
      "Concatenate and sort",
      "console.log([1, 4].concat([2, 3, 5]).sort((a,b)=>a-b).join(','));",
      "Concatenate-then-sort is simpler but ignores the useful guarantee that each input is already sorted.",
    ],
    build: [
      "Merged activity feed",
      "Merge two time-sorted event feeds while preserving every event.",
      "Advance only the chosen feed cursor",
      "Add an empty-feed case and define tie order.",
    ],
  },
  {
    id: "quickselect-partition",
    bugDistractors: [
      "Pivot must be an array value",
      "filter mutates input",
      "Equal values belong left",
    ],
    title: "Partition around a pivot",
    lesson: "algorithms/sorting-algorithms",
    summary: "Place smaller values before a pivot without fully sorting.",
    mechanism:
      "Partitioning moves values below a pivot to one side and values at or above it to the other. This is the core operation behind selection algorithms that seek one rank without ordering the whole collection.",
    limit:
      "A partition does not sort values within either side. Pivot choices affect performance, and in-place partitioning mutates the list unless a copy is made first.",
    analogy: [
      "A teacher separates students below a height marker from those at or above it.",
      "Marker = pivot",
      "Groups = partition sides",
      "Students within each group are not automatically sorted by height.",
    ],
    code: "const values = [8, 2, 7, 1, 5];\nconst pivot = 5;\nconst parts = [values.filter(n => n < pivot), values.filter(n => n >= pivot)];\nconsole.log(parts.map(part => part.join(',')).join(' | '));",
    output: "2,1 | 8,7,5",
    steps: [
      "Use five as the threshold.",
      "Two and one go left; the other values go right.",
      "Each side still needs sorting if complete order is required.",
    ],
    question: [
      "What does a partition guarantee?",
      "Every left value is below the pivot threshold",
      "Each side is internally sorted",
      "The input has no duplicates",
      "The pivot is always the median",
    ],
    bug: [
      "const values = [8, 2, 7, 1, 5];\nconst left = values.filter(n => n < 5);\nconsole.log(left[0] <= left[1]);",
      "What false assumption might this code make?",
      "A partition side is not guaranteed to be sorted",
      "Sort the side if ordered values are required, or use only the partition guarantee.",
    ],
    compare: [
      "Fully sorted copy",
      "console.log([8, 2, 7, 1, 5].sort((a,b)=>a-b).join(','));",
      "Full sorting produces more information than a selection task may require.",
    ],
    build: [
      "Threshold bucket",
      "Split scores below a passing threshold from scores at or above it.",
      "Preserve all input scores exactly once",
      "Add a follow-up selection for the smallest score in the upper bucket.",
    ],
  },
  {
    id: "search-result-insertion",
    bugDistractors: [
      "Candidate index is one-based",
      "Negative splice always appends",
      "Target must already exist",
    ],
    title: "Search result and insertion point",
    lesson: "algorithms/binary-search",
    summary: "Use a sorted search position for both lookup and insertion.",
    mechanism:
      "A lower-bound position tells where a target first appears or should be inserted. Check the value at that position to distinguish an existing match from an insertion point.",
    limit:
      "The position may equal the array length, so read it safely. Insert into a copied array when callers need the original untouched, and keep the same comparison rule for search and insertion.",
    analogy: [
      "A catalog tells you the shelf slot for a title even if the title is not yet owned.",
      "Shelf slot = lower bound",
      "Book at slot = found match",
      "The slot after the last book is valid for insertion but has no current book.",
    ],
    code: "const values = [2, 4, 8];\nconst target = 6;\nconst pos = values.findIndex(n => n >= target);\nconst at = pos === -1 ? values.length : pos;\nconsole.log(at);\nconsole.log(values[at] === target);",
    output: "2\nfalse",
    steps: [
      "Find the first value at least six.",
      "Index two holds eight, so six is absent.",
      "When no value qualifies, insertion is at length.",
    ],
    question: [
      "How do you decide whether the target is present?",
      "Compare the value at the insertion position with the target",
      "Assume every insertion position is a match",
      "Check only the previous value",
      "Use the array length as a boolean",
    ],
    bug: [
      "const values = [2, 4, 8];\nconst at = values.findIndex(n => n >= 9);\nvalues.splice(at, 0, 9);\nconsole.log(values);",
      "Why is insertion misplaced for nine?",
      "findIndex returns -1 when no value qualifies, and splice(-1) inserts before the last item",
      "Translate -1 to values.length before inserting.",
    ],
    compare: [
      "Separate includes check",
      "const values = [2, 4, 8];\nconsole.log(values.includes(6));\nconsole.log(values.findIndex(n => n >= 6));",
      "A single insertion-position calculation can support both lookup and placement.",
    ],
    build: [
      "Sorted guest list",
      "Find a guest or insert their name at the correct alphabetic position.",
      "Report found versus newly inserted",
      "Test insertion before all names and after all names.",
    ],
  },
];

export const searchingSorting = engineeringTrack("searching-sorting", entries);
