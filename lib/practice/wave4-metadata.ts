import type { PracticeFamily } from "./metadata";

type Label = [id: string, title: string, description: string];
function group(
  difficulty: PracticeFamily["difficulty"],
  concepts: string[],
  context: string,
  labels: Label[],
): PracticeFamily[] {
  return labels.map(([id, title, description]) => ({
    id,
    title,
    description: `${description} ${context}`,
    difficulty,
    concepts,
  }));
}

/** Discovery metadata stays independent of authored source and variant builders. */
export const wave4PracticeFamilies: readonly PracticeFamily[] = [
  ...group("medium", ["stacks", "state", "events"], "Simulate a bounded stack event log.", [
    [
      "stack-final-values",
      "Read a stack's final contents",
      "Return accepted values still on the stack.",
    ],
    ["stack-pop-history", "Trace stack removals", "Collect successfully popped values in order."],
    [
      "stack-underflow-indexes",
      "Locate stack underflows",
      "Find pop events attempted on an empty stack.",
    ],
    ["stack-depth-trace", "Track stack depth", "Record occupancy after every event."],
    ["stack-top-trace", "Track the stack top", "Read the top value after every event."],
    ["stack-maximum-depth", "Find peak stack depth", "Measure the largest occupancy reached."],
    [
      "stack-threshold-survivors",
      "Count surviving large values",
      "Classify final stack values by a boundary.",
    ],
    [
      "stack-first-full-event",
      "Find first stack saturation",
      "Locate the first event at full capacity.",
    ],
    [
      "stack-accepted-pushes",
      "Count accepted stack pushes",
      "Include pushes even when later popped.",
    ],
    [
      "stack-cumulative-depth",
      "Sum stack occupancy over time",
      "Accumulate depth across the event timeline.",
    ],
  ]),
  ...group(
    "medium",
    ["queues", "state", "events"],
    "Simulate a bounded first-in-first-out queue.",
    [
      [
        "queue-final-line",
        "Read the final waiting line",
        "Return waiting values from front to back.",
      ],
      [
        "queue-service-history",
        "Trace queue service",
        "Collect values removed by successful service.",
      ],
      [
        "queue-rejected-arrivals",
        "Find rejected queue arrivals",
        "Collect arrivals denied at capacity.",
      ],
      [
        "queue-empty-service-count",
        "Count empty queue service",
        "Count attempts to serve an empty line.",
      ],
      [
        "queue-front-trace",
        "Track the queue front",
        "Read the oldest waiting value after every event.",
      ],
      ["queue-length-trace", "Track queue length", "Record line length after every event."],
      ["queue-peak-occupancy", "Find peak queue occupancy", "Measure the largest waiting line."],
      ["queue-first-full-event", "Find first full queue", "Locate the first event at capacity."],
      ["queue-waiting-sum", "Sum values still waiting", "Total values left in the final queue."],
      [
        "queue-occupancy-area",
        "Sum queue occupancy over time",
        "Accumulate waiting positions across events.",
      ],
    ],
  ),
  ...group(
    "hard",
    ["heaps", "priority-queues", "events"],
    "Simulate a capacity-limited minimum-priority queue.",
    [
      [
        "priority-take-history",
        "Trace priority removals",
        "Collect minimum values as they are taken.",
      ],
      [
        "priority-rejected-values",
        "Find rejected priorities",
        "Collect additions denied at capacity.",
      ],
      [
        "priority-min-trace",
        "Track the waiting minimum",
        "Read the best priority after every event.",
      ],
      [
        "priority-max-trace",
        "Track the waiting maximum",
        "Read the largest pending value after every event.",
      ],
      [
        "priority-final-sorted",
        "Sort remaining priorities",
        "Return the final multiset in ascending order.",
      ],
      [
        "priority-empty-takes",
        "Count empty priority takes",
        "Count removals attempted without a pending value.",
      ],
      [
        "priority-first-full",
        "Find first priority saturation",
        "Locate the first full queue event.",
      ],
      [
        "priority-final-sum",
        "Sum pending priorities",
        "Total values that remain after all events.",
      ],
      [
        "priority-occupancy-area",
        "Sum priority occupancy",
        "Accumulate pending counts over the event timeline.",
      ],
      [
        "priority-taken-below-boundary",
        "Count small priorities taken",
        "Classify successful removals by value.",
      ],
    ],
  ),
  ...group(
    "hard",
    ["graphs", "shortest-paths", "weighted-edges"],
    "Filter directed edges by cost and find shortest routes.",
    [
      [
        "weighted-distances",
        "Find every weighted distance",
        "Return shortest costs from the source.",
      ],
      [
        "weighted-reachable-vertices",
        "List weighted reachable vertices",
        "Return all vertices reached by allowed edges.",
      ],
      [
        "weighted-reachable-count",
        "Count weighted reachable vertices",
        "Count finite shortest routes.",
      ],
      [
        "weighted-unreachable-vertices",
        "List unreachable graph vertices",
        "Find vertices with no allowed route.",
      ],
      [
        "weighted-target-cost",
        "Find terminal route cost",
        "Read the shortest cost to the final vertex.",
      ],
      [
        "weighted-farthest-cost",
        "Find farthest route cost",
        "Measure the greatest finite shortest cost.",
      ],
      [
        "weighted-distance-total",
        "Sum shortest route costs",
        "Add costs of all reachable vertices.",
      ],
      [
        "weighted-within-budget",
        "Find vertices within route budget",
        "Compare total route costs with an edge limit.",
      ],
      [
        "weighted-exact-budget",
        "Find exact-budget routes",
        "Locate vertices at an exact shortest cost.",
      ],
      [
        "weighted-route-order",
        "Rank vertices by route cost",
        "Sort reachable vertices by cost and index.",
      ],
    ],
  ),
  ...group(
    "hard",
    ["trees", "forests", "traversal"],
    "Prune a parent-index forest by node values.",
    [
      [
        "forest-kept-indexes",
        "List retained forest nodes",
        "Return nodes surviving ancestor pruning.",
      ],
      [
        "forest-retained-roots",
        "List retained tree roots",
        "Find roots whose trees survive the limit.",
      ],
      [
        "forest-retained-leaves",
        "Find leaves after pruning",
        "Locate retained nodes without retained children.",
      ],
      [
        "forest-depths",
        "Measure retained node depths",
        "Return root-relative depth for every surviving node.",
      ],
      [
        "forest-path-totals",
        "Sum root-to-node paths",
        "Accumulate values along each retained ancestry path.",
      ],
      [
        "forest-subtree-totals",
        "Sum retained subtrees",
        "Total each node and its surviving descendants.",
      ],
      [
        "forest-preorder",
        "Traverse a forest preorder",
        "Visit retained parents before their children.",
      ],
      [
        "forest-postorder",
        "Traverse a forest postorder",
        "Visit retained children before their parents.",
      ],
      [
        "forest-maximum-depth",
        "Find deepest retained node",
        "Measure the maximum surviving branch depth.",
      ],
      [
        "forest-total-root-values",
        "Sum retained root values",
        "Add values of surviving independent roots.",
      ],
    ],
  ),
  ...group(
    "medium",
    ["strings", "csv", "parsing"],
    "Decode quoted CSV fields with a length limit.",
    [
      [
        "csv-decoded-fields",
        "Decode retained CSV fields",
        "Return field contents after quote decoding.",
      ],
      [
        "csv-original-indexes",
        "Keep original CSV positions",
        "Return indexes before overlong fields are removed.",
      ],
      [
        "csv-retained-count",
        "Count retained CSV fields",
        "Count fields within the decoded length limit.",
      ],
      [
        "csv-quoted-fields",
        "Extract quoted CSV fields",
        "Select fields written with surrounding quotes.",
      ],
      [
        "csv-unquoted-fields",
        "Extract unquoted CSV fields",
        "Select fields written without surrounding quotes.",
      ],
      [
        "csv-field-lengths",
        "Measure CSV field lengths",
        "Return decoded lengths for accepted fields.",
      ],
      [
        "csv-total-length",
        "Sum CSV content lengths",
        "Ignore delimiters and quote syntax in the total.",
      ],
      [
        "csv-first-retained",
        "Find first retained CSV field",
        "Skip overlong fields before choosing the first.",
      ],
      [
        "csv-last-retained",
        "Find last retained CSV field",
        "Handle trailing empty fields after filtering.",
      ],
      [
        "csv-join-retained",
        "Join accepted CSV fields",
        "Combine decoded fields with an explicit separator.",
      ],
    ],
  ),
  ...group(
    "medium",
    ["tries", "strings", "prefixes"],
    "Query a duplicate-preserving length-limited lexicon.",
    [
      [
        "lexicon-distinct-sorted",
        "Sort unique lexicon words",
        "Deduplicate retained dictionary entries.",
      ],
      [
        "lexicon-prefix-completions",
        "List prefix completions",
        "Find all words starting with a query.",
      ],
      ["lexicon-prefix-count", "Count prefix completions", "Count words under a requested prefix."],
      [
        "lexicon-exact-count",
        "Count exact dictionary matches",
        "Count duplicate entries equal to a query.",
      ],
      [
        "lexicon-shortest-completion",
        "Find shortest completion",
        "Choose a shortest word under a prefix.",
      ],
      ["lexicon-suffix-matches", "Find suffix matches", "Select words ending with the query."],
      ["lexicon-first-letters", "Collect lexicon initials", "List distinct leading characters."],
      [
        "lexicon-longest-common-prefix",
        "Find shared dictionary prefix",
        "Compare all retained words for common characters.",
      ],
      ["lexicon-length-table", "Tabulate dictionary lengths", "Count retained words by length."],
      [
        "lexicon-query-occurrences",
        "Count substring matches",
        "Find words containing a query anywhere.",
      ],
    ],
  ),
  ...group(
    "hard",
    ["records", "joins", "maps"],
    "Join purchase rows to the latest eligible price by ID.",
    [
      [
        "price-join-line-totals",
        "Price every matched line",
        "Multiply quantities by selected unit prices.",
      ],
      ["price-join-grand-total", "Total a priced order", "Sum every matched purchase line."],
      [
        "price-join-matched-ids",
        "List priced purchase IDs",
        "Keep matched rows and duplicate purchases.",
      ],
      [
        "price-join-missing-ids",
        "Find purchases without prices",
        "List rows with no eligible price.",
      ],
      [
        "price-join-match-count",
        "Count priced purchases",
        "Count matching purchase rows separately.",
      ],
      [
        "price-join-purchase-indexes",
        "Locate priced purchase rows",
        "Keep original row indexes after joining.",
      ],
      [
        "price-join-selected-prices",
        "Select latest eligible prices",
        "Read the price chosen for each purchase.",
      ],
      [
        "price-join-largest-line",
        "Find largest priced line",
        "Rank extended line totals with stable ties.",
      ],
      [
        "price-join-id-totals",
        "Group order totals by ID",
        "Sum duplicate purchase lines safely by key.",
      ],
      [
        "price-join-ranked-ids",
        "Rank priced purchase IDs",
        "Sort separate lines by descending total.",
      ],
    ],
  ),
  ...group(
    "medium",
    ["state-machines", "events", "clamping"],
    "Apply arithmetic events to a bounded state.",
    [
      ["state-final-value", "Read final bounded state", "Return the value after all events."],
      ["state-value-trace", "Trace bounded state values", "Record the state after each event."],
      [
        "state-clipped-indexes",
        "Locate clipped state events",
        "Find operations exceeding an inclusive bound.",
      ],
      ["state-clipped-count", "Count state clips", "Count operations changed by clamping."],
      ["state-positive-peak", "Find positive state peak", "Measure the greatest reached state."],
      ["state-negative-trough", "Find negative state trough", "Measure the least reached state."],
      [
        "state-first-positive-saturation",
        "Find first positive saturation",
        "Locate first contact with the upper bound.",
      ],
      ["state-zero-indexes", "Locate zero states", "Find events that leave state at zero."],
      [
        "state-positive-run",
        "Find longest positive run",
        "Count consecutive positive post-event states.",
      ],
      [
        "state-absolute-area",
        "Sum absolute state area",
        "Accumulate unsigned state magnitude over time.",
      ],
    ],
  ),
  ...group(
    "hard",
    ["intervals", "sweep-line", "timelines"],
    "Sweep weighted half-open intervals meeting a duration limit.",
    [
      [
        "timeline-busy-ticks",
        "Count busy timeline ticks",
        "Measure integer ticks covered by work.",
      ],
      [
        "timeline-peak-concurrency",
        "Find peak interval concurrency",
        "Count simultaneously active intervals.",
      ],
      ["timeline-peak-weight", "Find peak active weight", "Sum weights at the busiest tick."],
      [
        "timeline-weighted-area",
        "Measure weighted timeline area",
        "Accumulate active weight over all ticks.",
      ],
      ["timeline-first-busy", "Find first busy tick", "Locate the earliest retained active time."],
      ["timeline-last-busy", "Find last busy tick", "Locate the final covered integer time."],
      [
        "timeline-conflict-ticks",
        "List interval conflict ticks",
        "Find times with concurrent retained intervals.",
      ],
      [
        "timeline-busy-ranges",
        "Merge busy timeline ranges",
        "Return maximal continuous covered spans.",
      ],
      [
        "timeline-longest-busy-run",
        "Find longest busy stretch",
        "Count consecutive covered integer ticks.",
      ],
      [
        "timeline-longest-idle-gap",
        "Find longest internal idle gap",
        "Measure uncovered time between busy spans.",
      ],
    ],
  ),
  ...group(
    "hard",
    ["dynamic-programming", "combinatorics", "optimization"],
    "Solve a bounded optimization or sequence problem.",
    [
      ["dp-min-coins", "Minimize coin count", "Find the least unlimited coins for a target."],
      [
        "dp-coin-combinations",
        "Count unordered coin combinations",
        "Count distinct multisets reaching a target.",
      ],
      [
        "dp-ordered-step-count",
        "Count ordered step routes",
        "Count sequences of steps reaching a target.",
      ],
      [
        "dp-subset-target",
        "Find an exact subset sum",
        "Use each item at most once to hit a target.",
      ],
      [
        "dp-best-subset-under",
        "Maximize bounded subset sum",
        "Find the best one-use sum under capacity.",
      ],
      ["dp-knapsack-value", "Maximize knapsack value", "Choose weighted items within capacity."],
      ["dp-grid-min-route", "Find cheapest grid route", "Move right or down around blocked cells."],
      [
        "dp-spaced-subsequence",
        "Find spaced increasing subsequence",
        "Skip values while meeting a minimum rise.",
      ],
      [
        "dp-common-subsequence",
        "Find common subsequence length",
        "Compare limited string prefixes with gaps.",
      ],
      [
        "dp-weighted-edit-distance",
        "Measure weighted edit distance",
        "Price insertions, deletions, and substitutions.",
      ],
    ],
  ),
  ...group(
    "hard",
    ["json", "nested-data", "traversal"],
    "Traverse nested JSON values up to an inclusive depth.",
    [
      ["json-number-leaves", "Collect nested numbers", "Read numeric leaves in depth-first order."],
      ["json-string-leaves", "Collect nested strings", "Read string leaves without object keys."],
      [
        "json-number-paths",
        "Locate nested numbers",
        "Return key and index paths to numeric leaves.",
      ],
      ["json-node-count", "Count nested JSON nodes", "Include containers and the root."],
      ["json-maximum-depth", "Find visited JSON depth", "Measure the deepest visited node."],
      ["json-number-total", "Sum nested numeric leaves", "Add visited numbers only."],
      [
        "json-object-key-paths",
        "Locate nested object properties",
        "Return paths ending at own string keys.",
      ],
      [
        "json-array-lengths",
        "Measure visited array lengths",
        "Record lengths of depth-limited arrays.",
      ],
      [
        "json-limit-depth-paths",
        "Find depth-boundary JSON paths",
        "Return nodes exactly at the traversal limit.",
      ],
      [
        "json-first-large-number",
        "Find first qualifying nested number",
        "Search numeric leaves against a boundary.",
      ],
    ],
  ),
  ...group(
    "hard",
    ["parsing", "stacks", "brackets"],
    "Parse typed brackets with an inclusive depth limit.",
    [
      [
        "bracket-sequence-valid",
        "Validate typed bracket sequence",
        "Check nesting, matching, and depth.",
      ],
      [
        "bracket-first-error",
        "Locate first bracket error",
        "Find an unexpected close or over-depth open.",
      ],
      ["bracket-peak-depth", "Measure bracket nesting", "Report greatest accepted depth."],
      [
        "bracket-matched-pairs",
        "Pair bracket positions",
        "Match open and close indexes in closure order.",
      ],
      ["bracket-depth-trace", "Trace bracket depth", "Record depth after each accepted bracket."],
      [
        "bracket-complete-indexes",
        "Locate complete bracket groups",
        "Find closes ending a top-level group.",
      ],
      [
        "bracket-remaining-openers",
        "Read unmatched bracket stack",
        "Return openers remaining at termination.",
      ],
      [
        "bracket-matched-count",
        "Count completed bracket pairs",
        "Count successful closes before an error.",
      ],
      [
        "bracket-first-complete",
        "Find first complete bracket group",
        "Locate earliest top-level closure.",
      ],
      [
        "bracket-top-level-spans",
        "Measure bracket group spans",
        "Return half-open ranges of complete groups.",
      ],
    ],
  ),
  ...group(
    "hard",
    ["grids", "breadth-first-search", "paths"],
    "Traverse passable grid cells in four directions.",
    [
      ["maze-distance-grid", "Map grid hop distances", "Return shortest moves to every cell."],
      [
        "maze-reachable-coordinates",
        "List reachable grid cells",
        "Return coordinates in row-major order.",
      ],
      ["maze-reachable-count", "Count reachable grid cells", "Measure the accessible region size."],
      [
        "maze-unreachable-passable",
        "Find isolated passable cells",
        "Separate disconnected cells from blocked ones.",
      ],
      ["maze-target-steps", "Find steps to grid target", "Measure route length to bottom-right."],
      [
        "maze-farthest-steps",
        "Find farthest accessible cell",
        "Measure greatest finite hop distance.",
      ],
      [
        "maze-distance-total",
        "Sum grid hop distances",
        "Add shortest routes to all reachable cells.",
      ],
      [
        "maze-distance-layers",
        "Group grid cells by distance",
        "Build breadth-first coordinate layers.",
      ],
      [
        "maze-right-edge-reachable",
        "Find reachable right-edge rows",
        "Inspect the last cell in each row.",
      ],
      [
        "maze-boundary-reachable-count",
        "Count reachable border cells",
        "Count outer-edge coordinates once.",
      ],
    ],
  ),
  ...group(
    "hard",
    ["scheduling", "greedy", "records"],
    "Process released jobs against one machine and deadlines.",
    [
      ["schedule-accepted-ids", "List accepted jobs", "Keep admitted IDs in processing order."],
      ["schedule-rejected-ids", "List rejected jobs", "Keep rejected IDs in processing order."],
      [
        "schedule-start-times",
        "Plan admitted start times",
        "Return starts after release and prior work.",
      ],
      [
        "schedule-finish-times",
        "Plan admitted finish times",
        "Return completion times within deadlines.",
      ],
      ["schedule-idle-spans", "Find machine idle spans", "Locate waits before accepted jobs."],
      ["schedule-makespan", "Measure schedule makespan", "Read the last admitted finish time."],
      ["schedule-busy-time", "Sum machine busy time", "Total durations of admitted jobs."],
      ["schedule-maximum-wait", "Find longest job wait", "Measure release-to-start delay."],
      ["schedule-first-accepted", "Find first admitted job", "Skip rejected earlier jobs."],
      [
        "schedule-rejection-reasons",
        "Explain job rejections",
        "Report duration or deadline failure.",
      ],
    ],
  ),
];
