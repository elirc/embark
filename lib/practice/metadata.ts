import type { Challenge } from "@/lib/content/schemas";
import { expandedPracticeFamilies } from "./expanded-metadata";
import { wave4PracticeFamilies } from "./wave4-metadata";

export const VARIANTS_PER_FAMILY = 60;

export interface PracticeFamily {
  id: string;
  title: string;
  description: string;
  difficulty: Challenge["difficulty"];
  concepts: string[];
}

/** These are authored exercise families, each with 60 parameterized practice variants. */
export const PRACTICE_FAMILIES: readonly PracticeFamily[] = [
  {
    id: "affine-map",
    title: "Transform every number",
    description: "Map numbers through a multiplier and an offset.",
    difficulty: "easy",
    concepts: ["arrays", "map", "arithmetic"],
  },
  {
    id: "threshold-filter",
    title: "Keep the qualifying values",
    description: "Filter an array while keeping order and duplicates.",
    difficulty: "easy",
    concepts: ["arrays", "filter", "comparisons"],
  },
  {
    id: "sum-multiples",
    title: "Add only the multiples",
    description: "Combine divisibility checks with an accumulator.",
    difficulty: "easy",
    concepts: ["loops", "remainder", "reduce"],
  },
  {
    id: "clamp-values",
    title: "Keep values in bounds",
    description: "Clamp each number into an inclusive interval.",
    difficulty: "easy",
    concepts: ["arrays", "conditionals", "arithmetic"],
  },
  {
    id: "progression",
    title: "Build a number sequence",
    description: "Generate an arithmetic progression of the requested length.",
    difficulty: "easy",
    concepts: ["loops", "arrays", "arithmetic"],
  },
  {
    id: "chunks",
    title: "Pack an array into chunks",
    description: "Split a collection and preserve its final partial chunk.",
    difficulty: "medium",
    concepts: ["arrays", "loops", "slice"],
  },
  {
    id: "rotate",
    title: "Rotate the queue",
    description: "Move elements left by a fixed offset with wraparound.",
    difficulty: "medium",
    concepts: ["arrays", "remainder", "slice"],
  },
  {
    id: "stride",
    title: "Sample at regular intervals",
    description: "Pick every nth item using zero-based positions.",
    difficulty: "easy",
    concepts: ["arrays", "filter", "indexes"],
  },
  {
    id: "window-sums",
    title: "Sliding window totals",
    description: "Calculate every complete consecutive window total.",
    difficulty: "hard",
    concepts: ["arrays", "algorithms", "sliding-window"],
  },
  {
    id: "top-values",
    title: "Rank the highest values",
    description: "Sort numerically and keep the largest requested count.",
    difficulty: "medium",
    concepts: ["arrays", "sorting", "slice"],
  },
  {
    id: "closest",
    title: "Find the nearest reading",
    description: "Select the nearest number with an explicit tie breaker.",
    difficulty: "medium",
    concepts: ["arrays", "reduce", "comparisons"],
  },
  {
    id: "pair-sum",
    title: "Find a matching pair",
    description: "Find two different indexes whose values hit a target.",
    difficulty: "hard",
    concepts: ["arrays", "algorithms", "maps"],
  },
  {
    id: "histogram",
    title: "Build a numeric histogram",
    description: "Count numbers in floor-based buckets, including negatives.",
    difficulty: "medium",
    concepts: ["objects", "reduce", "arithmetic"],
  },
  {
    id: "running-total",
    title: "Track a running balance",
    description: "Return every balance after applying a list of changes.",
    difficulty: "easy",
    concepts: ["arrays", "loops", "accumulators"],
  },
  {
    id: "unique-after",
    title: "Filter and deduplicate",
    description: "Keep the first occurrence of qualifying values.",
    difficulty: "medium",
    concepts: ["arrays", "sets", "filter"],
  },
  {
    id: "long-words",
    title: "Select the longer words",
    description: "Tokenize whitespace and filter by minimum word length.",
    difficulty: "easy",
    concepts: ["strings", "filter", "regular-expressions"],
  },
  {
    id: "truncate",
    title: "Fit text into a preview",
    description: "Shorten text to a limit that includes the ellipsis.",
    difficulty: "easy",
    concepts: ["strings", "slice", "conditionals"],
  },
  {
    id: "pad-label",
    title: "Make fixed-width labels",
    description: "Pad text to a minimum width without clipping it.",
    difficulty: "easy",
    concepts: ["strings", "loops", "formatting"],
  },
  {
    id: "text-groups",
    title: "Group characters",
    description: "Split text into fixed-width groups with a separator.",
    difficulty: "medium",
    concepts: ["strings", "loops", "slice"],
  },
  {
    id: "replace-token",
    title: "Replace literal tokens",
    description: "Replace every exact, case-sensitive token occurrence.",
    difficulty: "easy",
    concepts: ["strings", "split", "join"],
  },
  {
    id: "count-token",
    title: "Count exact occurrences",
    description: "Count non-overlapping occurrences of a literal token.",
    difficulty: "medium",
    concepts: ["strings", "loops", "search"],
  },
  {
    id: "scale-object",
    title: "Scale a record",
    description: "Transform an object's numeric values and preserve its keys.",
    difficulty: "medium",
    concepts: ["objects", "entries", "map"],
  },
  {
    id: "prefix-keys",
    title: "Namespace object keys",
    description: "Create an object with a namespace on every key.",
    difficulty: "medium",
    concepts: ["objects", "entries", "strings"],
  },
  {
    id: "pick-fields",
    title: "Select requested fields",
    description: "Copy selected own properties without inventing missing ones.",
    difficulty: "medium",
    concepts: ["objects", "properties", "loops"],
  },
  {
    id: "qualifying-records",
    title: "Find qualifying records",
    description: "Filter score records and project their names.",
    difficulty: "easy",
    concepts: ["objects", "filter", "map"],
  },
  {
    id: "group-records",
    title: "Group score records",
    description: "Group names into score bands while retaining source order.",
    difficulty: "medium",
    concepts: ["objects", "reduce", "grouping"],
  },
  {
    id: "lower-bound",
    title: "Binary search insertion point",
    description: "Find where a target belongs in a sorted array.",
    difficulty: "hard",
    concepts: ["arrays", "algorithms", "binary-search"],
  },
  {
    id: "inventory-total",
    title: "Calculate a basket total",
    description: "Reduce quantities and unit prices with a per-item fee.",
    difficulty: "medium",
    concepts: ["objects", "reduce", "arithmetic"],
  },
  {
    id: "checksum",
    title: "Build a rolling checksum",
    description: "Fold a number sequence into a bounded checksum.",
    difficulty: "hard",
    concepts: ["reduce", "remainder", "algorithms"],
  },
  {
    id: "merge-intervals",
    title: "Merge nearby intervals",
    description: "Sort and merge ranges separated by an allowed gap.",
    difficulty: "hard",
    concepts: ["sorting", "arrays", "algorithms"],
  },
  {
    id: "count-greater",
    title: "Count above a boundary",
    description: "Count values beyond a strict numeric limit.",
    difficulty: "easy",
    concepts: ["arrays", "filter", "comparisons"],
  },
  {
    id: "index-bonus",
    title: "Add a position bonus",
    description: "Use each index in an arithmetic transformation.",
    difficulty: "easy",
    concepts: ["arrays", "map", "indexes"],
  },
  {
    id: "drop-every",
    title: "Drop periodic items",
    description: "Translate one-based positions into array indexes.",
    difficulty: "easy",
    concepts: ["arrays", "filter", "remainder"],
  },
  {
    id: "bounded-product",
    title: "Cap a running product",
    description: "Accumulate a product without losing later zeros.",
    difficulty: "medium",
    concepts: ["arrays", "reduce", "arithmetic"],
  },
  {
    id: "prefix-max",
    title: "Track the best so far",
    description: "Carry a maximum forward through a sequence.",
    difficulty: "medium",
    concepts: ["arrays", "accumulators", "map"],
  },
  {
    id: "reverse-groups",
    title: "Reverse groups independently",
    description: "Reverse fixed-size slices, including the final short slice.",
    difficulty: "medium",
    concepts: ["arrays", "slice", "algorithms"],
  },
  {
    id: "gap-alerts",
    title: "Detect large gaps",
    description: "Find adjacent readings separated by more than a limit.",
    difficulty: "medium",
    concepts: ["arrays", "indexes", "comparisons"],
  },
  {
    id: "longest-rise",
    title: "Find the longest rising run",
    description: "Track a consecutive run with a minimum step.",
    difficulty: "hard",
    concepts: ["arrays", "algorithms", "accumulators"],
  },
  {
    id: "max-window-sum",
    title: "Find the strongest window",
    description: "Find a maximum complete window total, even for negatives.",
    difficulty: "hard",
    concepts: ["arrays", "sliding-window", "algorithms"],
  },
  {
    id: "pair-gap",
    title: "Find a pair with a gap",
    description: "Find ordered indexes with a precise numeric difference.",
    difficulty: "hard",
    concepts: ["arrays", "maps", "algorithms"],
  },
  {
    id: "trim-lines",
    title: "Clean and limit lines",
    description: "Trim lines, skip blanks, and take a fixed number.",
    difficulty: "easy",
    concepts: ["strings", "split", "filter"],
  },
  {
    id: "vowels-before",
    title: "Count vowels in a prefix",
    description: "Count vowel characters before an exact index.",
    difficulty: "easy",
    concepts: ["strings", "slice", "regular-expressions"],
  },
  {
    id: "join-repeated",
    title: "Repeat with separators",
    description: "Join copies of text without extra separators.",
    difficulty: "easy",
    concepts: ["strings", "arrays", "join"],
  },
  {
    id: "prefix-match",
    title: "Match a literal prefix",
    description: "Check an exact case-sensitive leading pattern.",
    difficulty: "easy",
    concepts: ["strings", "prefixes", "comparisons"],
  },
  {
    id: "capitalize-words",
    title: "Capitalize selected words",
    description: "Normalize whitespace while changing only leading words.",
    difficulty: "medium",
    concepts: ["strings", "map", "formatting"],
  },
  {
    id: "mask-prefix",
    title: "Mask leading characters",
    description: "Hide an exact prefix without changing text length.",
    difficulty: "easy",
    concepts: ["strings", "slice", "formatting"],
  },
  {
    id: "remove-after",
    title: "Remove late digits",
    description: "Filter digits based on their original positions.",
    difficulty: "medium",
    concepts: ["strings", "filter", "indexes"],
  },
  {
    id: "longest-limited-word",
    title: "Find the longest eligible word",
    description: "Track a length-limited winner with first-tie preference.",
    difficulty: "medium",
    concepts: ["strings", "reduce", "comparisons"],
  },
  {
    id: "bracket-depth",
    title: "Validate bracket depth",
    description: "Check balanced nesting and a maximum depth.",
    difficulty: "hard",
    concepts: ["strings", "algorithms", "stacks"],
  },
  {
    id: "compress-runs",
    title: "Limit repeated characters",
    description: "Keep a capped number from each consecutive run.",
    difficulty: "medium",
    concepts: ["strings", "loops", "algorithms"],
  },
  {
    id: "sum-points",
    title: "Add record points",
    description: "Sum numeric fields with a per-record bonus.",
    difficulty: "easy",
    concepts: ["objects", "reduce", "arithmetic"],
  },
  {
    id: "add-grade",
    title: "Mark passing records",
    description: "Copy records and add a computed boolean field.",
    difficulty: "easy",
    concepts: ["objects", "map", "comparisons"],
  },
  {
    id: "select-minimum",
    title: "Select stocked names",
    description: "Project names after an inclusive quantity check.",
    difficulty: "easy",
    concepts: ["objects", "filter", "map"],
  },
  {
    id: "index-products",
    title: "Index products by id",
    description: "Create a lookup with last-record precedence.",
    difficulty: "medium",
    concepts: ["objects", "entries", "maps"],
  },
  {
    id: "tally-status",
    title: "Count status buckets",
    description: "Partition records using two conditions.",
    difficulty: "medium",
    concepts: ["objects", "reduce", "conditionals"],
  },
  {
    id: "sort-scores",
    title: "Rank nearby scores",
    description: "Sort by target distance with a name tie breaker.",
    difficulty: "hard",
    concepts: ["objects", "sorting", "comparisons"],
  },
  {
    id: "merge-counts",
    title: "Merge count tables",
    description: "Combine object values with a right-side bonus.",
    difficulty: "medium",
    concepts: ["objects", "entries", "arithmetic"],
  },
  {
    id: "top-records",
    title: "Rank top records",
    description: "Take highest scores with deterministic ties.",
    difficulty: "hard",
    concepts: ["objects", "sorting", "slice"],
  },
  {
    id: "group-initial",
    title: "Group names by prefix",
    description: "Collect records using a variable-length text key.",
    difficulty: "medium",
    concepts: ["objects", "grouping", "strings"],
  },
  {
    id: "join-orders",
    title: "Join orders to products",
    description: "Match records by id and compute totals.",
    difficulty: "hard",
    concepts: ["objects", "maps", "algorithms"],
  },
  ...expandedPracticeFamilies,
  ...wave4PracticeFamilies,
];

export const PRACTICE_COUNT = PRACTICE_FAMILIES.length * VARIANTS_PER_FAMILY;

export function filterPracticeFamilies(filters: {
  query?: string;
  difficulty?: string;
  family?: string;
}) {
  const words = (filters.query ?? "").trim().toLowerCase().split(/\s+/).filter(Boolean);
  return PRACTICE_FAMILIES.filter((family) => {
    if (filters.difficulty && family.difficulty !== filters.difficulty) return false;
    if (filters.family && family.id !== filters.family) return false;
    const text = `${family.title} ${family.description} ${family.concepts.join(" ")}`.toLowerCase();
    return words.every((word) => text.includes(word));
  });
}
