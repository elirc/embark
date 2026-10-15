import { deepTrack } from "./deep-authoring";

export const dataPipelines = deepTrack("data-pipelines", [
  {
    id: "inner-join-by-key",
    title: "Join related records by an ID",
    level: "intermediate",
    lesson: "arrays-and-objects/nested-data",
    summary: "Use a key lookup to combine only records with matching partners.",
    tags: ["joins", "Map", "records"],
    principle:
      "An inner join matches records from two collections on a shared key and keeps only rows with partners on both sides. A Map can index one side so each left record finds its partner without rescanning the full list.",
    pitfall:
      "A missing Map entry and an entry whose value is undefined need different handling when undefined is allowed. Define whether duplicate keys are errors or overwrite earlier records before building the index.",
    story: "A registrar combines student names with course rosters by matching student numbers.",
    mapping: ["Key = student number", "Inner join = matched enrollment"],
    boundary:
      "Real database joins can include duplicate keys and yield multiple rows per match; this example assumes unique IDs.",
    code: "const people = [{ id: 1, name: 'Ada' }, { id: 2, name: 'Lin' }];\nconst scores = [{ id: 2, score: 9 }];\nconst byId = new Map(scores.map(x => [x.id, x]));\nconsole.log(people.filter(p => byId.has(p.id)).map(p => `${p.name}:${byId.get(p.id).score}`).join(','));",
    output: "Lin:9",
    steps: [
      ["Index", "Build a score lookup keyed by ID."],
      ["Match", "Only Lin has a score partner."],
      ["Combine", "The matched name and score become one label."],
    ],
    question: [
      "Which rows does an inner join keep?",
      [
        "Every left row",
        "Only rows with matches on both sides",
        "Every right row",
        "Only unmatched rows",
      ],
      1,
      "An inner join includes records only where the join key matches on both sides.",
    ],
    bug: [
      "const users = [{ id: 1, name: 'A' }];\nconst scores = [{ id: 2, score: 5 }];\nconsole.log(users.map(u => scores.find(s => s.id === u.id).score));",
      "Why does this fail?",
      [
        "find returns undefined for an unmatched key",
        "map cannot read objects",
        "ID values are strings",
        "score is private",
      ],
      0,
      "Filter or branch on the missing match before reading its fields.",
    ],
    recall: [
      "What does an inner join omit?",
      "It omits records whose join key has no partner on the other side.",
    ],
    interview: [
      "How would you join two lists with unique IDs?",
      ["Index one side by ID", "Define missing-match policy", "Check duplicate IDs"],
      "How would the output change if the right side allowed duplicate IDs?",
    ],
    compare: [
      "Nested search",
      "const a = [{ id: 1 }], b = [{ id: 1, x: 2 }];\nconsole.log(a.map(x => b.find(y => y.id === x.id)?.x));",
      "Nested find is concise for tiny lists but rescans the right side for every left record.",
    ],
    build: [
      "Catalog price join",
      "Combine products and prices by product ID, keeping only priced products.",
      ["Use an ID lookup", "Handle unmatched products", "Reject duplicate price IDs"],
      "Report IDs that exist only in the price list.",
    ],
  },
  {
    id: "left-join-missing-match",
    title: "Keep unmatched left records",
    level: "intermediate",
    lesson: "arrays-and-objects/nested-data",
    summary: "Model a left join with an explicit missing-partner value.",
    tags: ["joins", "missing data", "records"],
    principle:
      "A left join keeps every record from the left collection, attaching matching right data where available. When no right partner exists, an explicit null makes the missing relationship visible to downstream code.",
    pitfall:
      "Using a fallback zero for a missing score can confuse no score with an actual zero score. Preserve the distinction until the display or business rule deliberately chooses how to present it.",
    story:
      "A class list includes every student, including those who have not submitted an assignment.",
    mapping: ["Left list = class roster", "Missing match = no submission"],
    boundary:
      "A left join can multiply rows when the right collection has several matches per key.",
    code: "const users = [{ id: 1, name: 'Ada' }, { id: 2, name: 'Lin' }];\nconst marks = new Map([[2, 0]]);\nconsole.log(users.map(u => `${u.name}:${marks.has(u.id) ? marks.get(u.id) : 'missing'}`).join(','));",
    output: "Ada:missing,Lin:0",
    steps: [
      ["Keep left rows", "Both users remain in the result."],
      ["Check match", "Ada has no mark; Lin has a zero mark."],
      ["Represent", "Missing and zero are shown distinctly."],
    ],
    question: [
      "What is the defining behavior of a left join?",
      [
        "It keeps every left record",
        "It keeps only matched records",
        "It drops zero values",
        "It sorts both inputs",
      ],
      0,
      "Every left-side record remains whether or not the right side matches.",
    ],
    bug: [
      "const score = new Map([[2, 0]]).get(2) || 'missing';\nconsole.log(score);",
      "Why is a real zero score lost?",
      [
        "Zero is falsy under ||",
        "Map converts numbers to text",
        "The key is absent",
        "get returns null",
      ],
      0,
      "Use has or a nullish policy that preserves valid zero values.",
    ],
    recall: [
      "How does a left join treat an unmatched left record?",
      "It retains the left record and represents the missing right-side data explicitly.",
    ],
    interview: [
      "How would you show unsubmitted grades?",
      ["Keep all students", "Distinguish missing from zero", "Define duplicate submission policy"],
      "What does an inner join omit in the same case?",
    ],
    compare: [
      "Inner join",
      "const ids = [1, 2], marks = new Map([[2, 0]]);\nconsole.log(ids.filter(id => marks.has(id)).join(','));",
      "The inner join keeps only IDs with a matching mark.",
    ],
    build: [
      "Roster report",
      "Display all roster members alongside scores or a missing label.",
      ["Preserve all roster rows", "Keep zero as a score", "Represent missing separately"],
      "Add a separate count of members without submissions.",
    ],
  },
  {
    id: "stable-deduplication-key",
    title: "Deduplicate by a chosen identity key",
    level: "intermediate",
    lesson: "arrays-and-objects/map-and-set",
    summary: "Keep the first occurrence of each logical record key while preserving order.",
    tags: ["deduplication", "Set", "identity"],
    principle:
      "A Set can record which keys have already appeared while a filter keeps the first occurrence of each key. This preserves input order and makes the chosen notion of identity explicit.",
    pitfall:
      "Putting whole object references in a Set does not deduplicate equal-looking records from separate allocations. Choose a stable key, and decide whether the first or latest duplicate should win.",
    story:
      "At an event entrance, a badge number is stamped on first arrival; later scans of that number are ignored.",
    mapping: ["Set = stamped badge numbers", "Filter = admit first record"],
    boundary: "Badge numbers must truly identify a person; a bad key can merge distinct records.",
    code: "const rows = [{ id: 2, v: 'first' }, { id: 1, v: 'one' }, { id: 2, v: 'later' }];\nconst seen = new Set();\nconst unique = rows.filter(row => !seen.has(row.id) && seen.add(row.id));\nconsole.log(unique.map(row => row.v).join(','));",
    output: "first,one",
    steps: [
      ["Read first key", "ID two is admitted and recorded."],
      ["Read new key", "ID one is admitted next."],
      ["Read duplicate", "The later ID two row is skipped."],
    ],
    question: [
      "What determines which duplicate survives this filter?",
      ["The highest ID", "The first occurrence", "The last occurrence", "A random occurrence"],
      1,
      "The Set is updated during left-to-right filtering, so the first key wins.",
    ],
    bug: [
      "const rows = [{ id: 1 }, { id: 1 }];\nconsole.log(new Set(rows).size);",
      "Why are there still two values?",
      [
        "Objects are distinct references",
        "Set ignores numbers",
        "The IDs are missing",
        "Set sorts duplicates",
      ],
      0,
      "Deduplicate by row.id or another logical key, not object reference.",
    ],
    recall: [
      "Why does new Set(objects) not deduplicate equal-shaped records?",
      "Separate objects have distinct reference identities even when their fields match.",
    ],
    interview: [
      "How would you remove duplicate imported records?",
      ["Define a logical key", "Choose first or last wins", "Preserve intended order"],
      "How would you report conflicting data among duplicate keys?",
    ],
    compare: [
      "Last wins lookup",
      "const rows = [{ id: 1, v: 'old' }, { id: 1, v: 'new' }];\nconsole.log([...new Map(rows.map(x => [x.id, x])).values()][0].v);",
      "A Map overwrite policy retains the later record for each key.",
    ],
    build: [
      "Import deduplicator",
      "Keep the first customer record for each customer ID and count discarded duplicates.",
      ["Define key identity", "Preserve input order", "Report duplicate count"],
      "Add a mode that keeps the last record and compare the outcomes.",
    ],
  },
  {
    id: "partition-by-predicate",
    title: "Partition records into two groups",
    level: "intermediate",
    lesson: "arrays-and-objects/reduce",
    summary: "Produce accepted and rejected collections in one pass under one predicate.",
    tags: ["partition", "predicate", "reduce"],
    principle:
      "Partitioning applies one predicate to every item and places each item in exactly one of two output groups. It is useful when both passes and failures matter, because both outputs share the same rule.",
    pitfall:
      "Running separate filters is readable but calls the predicate twice per item and can disagree if the predicate is impure. A one-pass partition gives a single decision per item and preserves order within each group.",
    story:
      "A sorter sends each envelope to either the approved tray or the review tray after one inspection.",
    mapping: ["Predicate = inspection", "Two arrays = two trays"],
    boundary:
      "Some domain rules need more than two outcomes; a two-way partition cannot encode all reasons by itself.",
    code: "const values = [1, 2, 3, 4];\nconst result = values.reduce((groups, n) => { groups[n % 2 === 0 ? 0 : 1].push(n); return groups; }, [[], []]);\nconsole.log(result[0].join(','));\nconsole.log(result[1].join(','));",
    output: "2,4\n1,3",
    steps: [
      ["Inspect", "Each number is checked once for evenness."],
      ["Place", "Even values go to the first group."],
      ["Retain order", "Each tray keeps its input order."],
    ],
    question: [
      "How many output groups does a binary partition produce?",
      ["One", "Two", "One per item", "Always four"],
      1,
      "Each item goes to the pass group or the fail group.",
    ],
    bug: [
      "const kept = [1, 2, 3].filter(x => x > 1);\nconst rejected = [1, 2, 3].filter(x => x < 1);",
      "Why is this not a complete partition?",
      [
        "The two conditions omit x === 1",
        "filter cannot make arrays",
        "The data is numeric",
        "The arrays share references",
      ],
      0,
      "Use one predicate and its complement so every item belongs to exactly one group.",
    ],
    recall: [
      "What invariant should a two-way partition satisfy?",
      "Every input item appears in exactly one of the two output groups.",
    ],
    interview: [
      "How would you separate valid and invalid rows?",
      [
        "Use one validation decision per row",
        "Preserve both groups",
        "Check all inputs are accounted for",
      ],
      "How would you retain a reason for each invalid row?",
    ],
    compare: [
      "Two pure filters",
      "const xs = [1, 2, 3];\nconsole.log(xs.filter(x => x > 1).join(','));\nconsole.log(xs.filter(x => !(x > 1)).join(','));",
      "Separate filters are simple for a small pure predicate and still form complementary groups.",
    ],
    build: [
      "Order triage",
      "Partition orders by a documented ready-to-ship predicate.",
      ["Use one predicate", "Preserve original order", "Account for every order"],
      "Attach a reason to each rejected order in a separate review report.",
    ],
  },
  {
    id: "weighted-average-aggregation",
    title: "Aggregate weighted values correctly",
    level: "intermediate",
    lesson: "arrays-and-objects/reduce",
    summary: "Compute a weighted average from total weighted value and total weight.",
    tags: ["aggregation", "weighted average", "reduce"],
    principle:
      "A weighted average divides the sum of each value times its weight by the sum of weights. Keeping numerator and denominator in the same reduction makes the data flow clear and prevents accidentally averaging group averages equally.",
    pitfall:
      "The total weight must be positive. Decide how to reject zero, negative, or nonfinite weights before dividing, and consider precision requirements if the values represent exact money.",
    story:
      "A class with ten students should contribute more to a school average than a class with one student.",
    mapping: ["Weight = class size", "Weighted sum = combined score contribution"],
    boundary:
      "Weights must represent the intended contribution; a large weight is not automatically a better measurement.",
    code: "const rows = [{ value: 10, weight: 1 }, { value: 20, weight: 3 }];\nconst totals = rows.reduce((a, x) => ({ sum: a.sum + x.value * x.weight, weight: a.weight + x.weight }), { sum: 0, weight: 0 });\nconsole.log(totals.sum / totals.weight);",
    output: "17.5",
    steps: [
      ["Multiply", "Each value contributes in proportion to its weight."],
      ["Sum weights", "One plus three gives four total units."],
      ["Divide", "Seventy weighted units divided by four yields 17.5."],
    ],
    question: [
      "What denominator does a weighted average use?",
      ["Number of rows", "Sum of weights", "Largest value", "Sum of values"],
      1,
      "The total weight, not row count, is the denominator.",
    ],
    bug: [
      "const rows = [{ value: 10, weight: 1 }, { value: 20, weight: 3 }];\nconsole.log(rows.reduce((s, x) => s + x.value, 0) / rows.length);",
      "Why is this not the weighted result?",
      [
        "It ignores weights",
        "reduce reverses the rows",
        "Values are strings",
        "length is undefined",
      ],
      0,
      "Multiply by weight and divide by total weight.",
    ],
    recall: [
      "What are the two totals needed for a weighted mean?",
      "The sum of value times weight and the sum of all weights.",
    ],
    interview: [
      "How would you make this aggregation robust?",
      [
        "Validate finite values and weights",
        "Require positive total weight",
        "Test unequal weights",
      ],
      "How should an empty input be reported?",
    ],
    compare: [
      "Unweighted mean",
      "console.log((10 + 20) / 2);",
      "An ordinary mean gives both records equal influence regardless of weight.",
    ],
    build: [
      "Weighted rating report",
      "Compute a weighted rating from category ratings and response counts.",
      ["Multiply by counts", "Divide by total count", "Handle zero total"],
      "Show each category's contribution percentage alongside the final result.",
    ],
  },
  {
    id: "schema-validation-boundary",
    title: "Validate records before transforming them",
    level: "intermediate",
    lesson: "debugging-and-testing/validation-and-defensive-code",
    summary: "Treat external object shapes as unknown until required fields pass checks.",
    tags: ["validation", "schema", "data boundaries"],
    principle:
      "A transformation is reliable only if its assumptions about input fields hold. Validate required types and ranges at the boundary, then let later steps work with a known record shape.",
    pitfall:
      "Truthiness is not type validation: an empty string can be invalid while a zero count is valid. Return precise error information so a malformed row can be diagnosed without silently dropping it.",
    story:
      "A warehouse intake desk checks a shipment form before inventory workers use its fields.",
    mapping: ["Boundary validator = intake desk", "Trusted record = accepted shipment"],
    boundary:
      "Runtime checks prove only the rules actually implemented; they do not infer every business rule.",
    code: "const valid = x => x !== null && typeof x === 'object' && typeof x.id === 'string' && Number.isInteger(x.count) && x.count >= 0;\nconsole.log(valid({ id: 'A', count: 0 }));\nconsole.log(valid({ id: 'B', count: '2' }));",
    output: "true\nfalse",
    steps: [
      ["Check object", "The validator rejects null and nonobjects."],
      ["Check fields", "ID must be text and count an integer."],
      ["Preserve zero", "A zero count passes the nonnegative rule."],
    ],
    question: [
      "Why is Boolean(record.count) a poor count validator?",
      [
        "It rejects valid zero and accepts some wrong types",
        "It only works for arrays",
        "It rounds fractions",
        "It checks object identity",
      ],
      0,
      "Truthiness does not express integer type and range constraints.",
    ],
    bug: [
      "const valid = x => !!x.count;\nconsole.log(valid({ count: 0 }));",
      "Why is a valid zero rejected?",
      [
        "Zero is falsy",
        "Objects cannot have count",
        "The property is inherited",
        "Double negation throws",
      ],
      0,
      "Use explicit numeric type, integer, and range checks.",
    ],
    recall: [
      "Where should external record validation happen?",
      "At the input boundary before transformations rely on field types and ranges.",
    ],
    interview: [
      "How would you validate imported order rows?",
      ["Check object shape", "Check each required field", "Return actionable row errors"],
      "How would you handle a partially valid batch?",
    ],
    compare: [
      "Truthiness check",
      "console.log(Boolean({ count: 0 }.count));",
      "This answers whether zero is truthy, not whether it is a valid count.",
    ],
    build: [
      "Import row guard",
      "Validate ID, count, and unit price before computing totals.",
      ["Check field types", "Preserve valid zero", "Report row-specific errors"],
      "Return a validated result object instead of throwing for every malformed row.",
    ],
  },
  {
    id: "flatten-nested-records",
    title: "Flatten nested records with context",
    level: "intermediate",
    lesson: "arrays-and-objects/nested-data",
    summary: "Use flatMap to emit child rows while preserving their parent identifier.",
    tags: ["flatMap", "nested data", "transformation"],
    principle:
      "flatMap maps each parent to zero or more child values and flattens one array level. When extracting child records, explicitly carry the parent ID so each output row retains its provenance.",
    pitfall:
      "A plain map produces nested arrays, while flattening without adding parent context can discard information needed for joins or error reports. Validate that the child list is an array at an external-data boundary.",
    story:
      "A shipping manifest unfolds each box into item labels, with the box number printed on each label.",
    mapping: ["Parent = box", "Child = item label"],
    boundary: "flatMap flattens one level only; deeper nesting needs another deliberate step.",
    code: "const orders = [{ id: 'A', items: ['pen', 'pad'] }, { id: 'B', items: [] }];\nconst rows = orders.flatMap(order => order.items.map(item => ({ orderId: order.id, item })));\nconsole.log(rows.map(x => `${x.orderId}:${x.item}`).join(','));",
    output: "A:pen,A:pad",
    steps: [
      ["Visit parent", "Order A supplies two child items."],
      ["Attach context", "Each child receives orderId A."],
      ["Flatten", "The empty B list contributes no rows."],
    ],
    question: [
      "What does flatMap remove from this result?",
      [
        "All object fields",
        "One array nesting level",
        "Every duplicate item",
        "The parent identifier",
      ],
      1,
      "flatMap flattens one level of arrays returned by the mapping function.",
    ],
    bug: [
      "const orders = [{ id: 'A', items: ['pen'] }];\nconsole.log(orders.map(o => o.items.map(x => x)).length);",
      "What was missed when seeking one row per item?",
      [
        "map retains an outer array layer",
        "Items cannot be strings",
        "The ID is numeric",
        "length counts bytes",
      ],
      0,
      "Use flatMap to emit a flat row list and include parent context.",
    ],
    recall: [
      "How many nesting levels does flatMap flatten?",
      "It flattens one array level after applying the mapping callback.",
    ],
    interview: [
      "How would you produce a line-item export?",
      ["Visit each parent", "Carry parent ID into children", "Handle empty child lists"],
      "How would you report a parent with malformed items?",
    ],
    compare: [
      "Nested map",
      "const groups = [{ items: [1, 2] }].map(x => x.items.map(v => v * 2));\nconsole.log(groups.length, groups[0].length);",
      "map preserves the parent grouping when that structure is desired.",
    ],
    build: [
      "Line-item exporter",
      "Flatten orders into item rows that include the source order ID.",
      ["Use flatMap", "Retain parent context", "Handle empty orders"],
      "Add a line number within each parent order to the exported row.",
    ],
  },
  {
    id: "reconcile-snapshots-by-id",
    title: "Reconcile two snapshots",
    level: "intermediate",
    lesson: "arrays-and-objects/map-and-set",
    summary: "Classify added, removed, and changed records by stable ID.",
    tags: ["reconciliation", "Map", "diff"],
    principle:
      "A snapshot comparison indexes records by stable ID, then classifies IDs present only before, only after, or in both with changed fields. This separates identity from content and makes update reports predictable.",
    pitfall:
      "Comparing whole object references would report every separately parsed record as changed. Compare the fields that define meaningful change, and decide how duplicate IDs and order changes should be handled.",
    story:
      "A librarian compares yesterday's and today's inventory cards by catalog number, then notes arrivals, departures, and revised entries.",
    mapping: ["ID = catalog number", "Fields = card contents"],
    boundary:
      "A true audit may require timestamps and history, which two snapshots cannot recover.",
    code: "const before = [{ id: 1, v: 'old' }, { id: 2, v: 'same' }];\nconst after = [{ id: 2, v: 'same' }, { id: 3, v: 'new' }];\nconst old = new Map(before.map(x => [x.id, x]));\nconst next = new Map(after.map(x => [x.id, x]));\nconsole.log(after.filter(x => !old.has(x.id)).map(x => x.id).join(','));\nconsole.log(before.filter(x => !next.has(x.id)).map(x => x.id).join(','));",
    output: "3\n1",
    steps: [
      ["Index snapshots", "Each ID maps to its record."],
      ["Find additions", "ID three exists only after."],
      ["Find removals", "ID one exists only before."],
    ],
    question: [
      "What should identify the same record across snapshots?",
      ["Array position", "Stable ID", "Object reference", "Display order"],
      1,
      "A stable ID links the same logical record across separate snapshots.",
    ],
    bug: [
      "const before = [{ id: 1, value: 'same' }];\nconst after = [{ id: 1, value: 'same' }];\nconsole.log(before[0] !== after[0]);",
      "Why is this not a meaningful change test?",
      [
        "Separate parsed objects have different references",
        "The IDs are missing",
        "Strings cannot compare",
        "Arrays are sorted",
      ],
      0,
      "Match IDs and compare relevant fields instead of object references.",
    ],
    recall: [
      "Which three categories can a two-snapshot diff report?",
      "Records added, removed, and changed between the two snapshots.",
    ],
    interview: [
      "How would you compare two import snapshots?",
      ["Index by stable ID", "Check additions and removals", "Compare selected fields for changes"],
      "How would you handle duplicate IDs within one snapshot?",
    ],
    compare: [
      "Value comparison",
      "const a = { id: 1, v: 'same' }, b = { id: 1, v: 'same' };\nconsole.log(a.id === b.id && a.v === b.v);",
      "Field comparison recognizes equal content across distinct object references.",
    ],
    build: [
      "Inventory diff",
      "Report products added, removed, and price-changed between two lists.",
      ["Key by product ID", "Compare price fields", "Reject duplicate IDs"],
      "Include previous and new prices for every changed product.",
    ],
  },
]);
