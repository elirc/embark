import { defineProject, files, mdx } from "@/lib/content/define";

/**
 * The page (index.html) only lays the card and the chart side by side, so it is locked whole.
 * In main.js the title comments, the imports and the stock sheet are locked.
 */
const scaffold = [
  { file: "index.html", fromLine: 1, toLine: 14 },
  { file: "main.js", fromLine: 1, toLine: 21 },
];

/** A hoist/card check: the last card shows these fields (other fields are ignored). */
const cardShows = (fields: Record<string, unknown>, message: string) => ({
  type: "helperCalls" as const,
  helper: "hoist/card" as const,
  predicate: "cardShows",
  args: [fields],
  message,
});

/** A structure check: the code calls the array method `name` somewhere. */
const uses = (name: string, message: string) => ({
  type: "structure" as const,
  rule: "contains" as const,
  construct: { is: "methodCall" as const, name },
  message,
});

/** The category totals, in the order the records first mention each category. */
const TOTALS = { Tools: 307, Fixings: 336, Paint: 356, Garden: 207 };

/** The categories ranked by stock value, most valuable first. */
const RANKED = [
  { category: "Paint", value: 356 },
  { category: "Fixings", value: 336 },
  { category: "Tools", value: 307 },
  { category: "Garden", value: 207 },
];

const CHART_DATA = RANKED.map((row) => ({ label: row.category, value: row.value }));

export default defineProject({
  slug: "stock-room-report",
  track: "arrays-and-objects",
  title: "Stock room report",
  pitch:
    "It is Friday at a small hardware shop, and the stock sheet is a long list of records: item, category, how many are left and the price of one. Turn it into the report the owner actually wants. You will filter out what needs reordering, work out what the stock is worth with reduce, find the most valuable line, group the records into category totals, sort the categories from most to least valuable, and finish with a labelled bar chart drawn by hoist/chart next to the report card.",
  minutes: 150,
  access: "pro",
  concepts: ["arrays", "objects", "filter", "map", "reduce", "grouping", "sorting", "charts"],
  prerequisites: [
    "arrays-and-objects/creating-arrays",
    "arrays-and-objects/map-filter-find",
    "arrays-and-objects/reduce",
    "arrays-and-objects/sorting-and-searching",
    "arrays-and-objects/objects",
    "arrays-and-objects/destructuring-and-spread",
    "functions/function-expressions-and-arrows",
    "functions/callbacks",
    "decisions-and-loops/logical-operators",
  ],
  mode: "dom",
  helpers: ["hoist/card", "hoist/chart"],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a stock sheet that becomes a report and a chart.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "filter, map and reduce on records, grouping into an object, sorting and charts.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished report and see how the records become rows and bars.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "dom" },
    },
    {
      id: "picking-records",
      title: "Picking records",
      summary: "Keep the records that pass a test with filter, and pick one field with map.",
      kind: "concept",
      body: mdx("steps/04-picking-records.mdx"),
      example: {
        files: {
          "main.js":
            'const pantry = [\n  { food: "Rice", shelf: "dry", tins: 0, bags: 6 },\n  { food: "Lentils", shelf: "dry", tins: 0, bags: 1 },\n  { food: "Tomatoes", shelf: "tins", tins: 2, bags: 0 },\n  { food: "Oats", shelf: "dry", tins: 0, bags: 2 },\n];\nconst fewBags = 3;\n\nconst runningLow = pantry.filter((row) => row.bags < fewBags && row.shelf === "dry");\nconsole.log(runningLow.length);\nconsole.log(runningLow.map((row) => row.food));\nconsole.log(pantry.length);\n',
        },
        mode: "console",
      },
    },
    {
      id: "low-stock",
      title: "Low stock",
      summary: "List the items that need reordering on the report card.",
      kind: "practice",
      body: mdx("steps/05-low-stock.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "reorder-list",
          text: "Set `lowStock` to the records whose `qty` is below `lowStockLimit`, using `filter`, and set `reorderList` to an array of their item names.",
          checks: [
            {
              type: "value",
              name: "lowStock.length",
              expected: 4,
              message: "`lowStock` should hold every record with fewer items than `lowStockLimit`.",
            },
            {
              type: "noHardcode",
              name: "lowStock",
              mustDeriveFrom: ["lowStockLimit"],
              message:
                "Compare each record's `qty` with `lowStockLimit`, so the list follows if the limit changes.",
            },
            cardShows(
              { reorder: ["Tape measure", "Wall plugs (bag)", "Gloss red 1L", "Garden hose 15m"] },
              "The reorder row should hold an array of the names of the low-stock items, in the order of the stock sheet.",
            ),
          ],
          hints: [
            "Two steps: keep the low records, then turn each record you kept into its item name.",
            "[filter](/reference/array-filter) keeps the items for which your [callback](/reference/callback) returns true; `map` turns each item into something else, here a [property](/reference/property) of the record. See the Picking records step.",
            "const lowStock = stock.filter((record) => record.___ < _____________);\n\nconst reorderList = lowStock.map((record) => record.____);",
          ],
        },
      ],
      filesAfter: files("after/low-stock"),
    },
    {
      id: "value-of-a-record",
      title: "The value of a record",
      summary: "Write a function that works out one record's value, and add values up with reduce.",
      kind: "concept",
      body: mdx("steps/06-value-of-a-record.mdx"),
      example: {
        files: {
          "main.js":
            'const pantry = [\n  { food: "Rice", bags: 6, pricePerBag: 2.5 },\n  { food: "Lentils", bags: 1, pricePerBag: 3 },\n  { food: "Oats", bags: 2, pricePerBag: 1.5 },\n];\n\nfunction rowCost(row) {\n  return row.bags * row.pricePerBag;\n}\n\nconsole.log(rowCost(pantry[0]));\nconsole.log(pantry.map(rowCost));\n\nconst spent = pantry.reduce((sum, row) => sum + rowCost(row), 0);\nconsole.log(`Spent: $${spent}`);\n',
        },
        mode: "console",
      },
    },
    {
      id: "stock-value",
      title: "What the stock is worth",
      summary: "Write stockValue and add up the value of the whole stock room.",
      kind: "practice",
      body: mdx("steps/07-stock-value.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "total-value",
          text: "Write `stockValue(record)` that returns `qty` times `unitPrice`. Then add up the value of every record with `reduce` into `stockTotal`, and show it in the total value row as a dollar sign followed by the number, such as `$25`.",
          checks: [
            {
              type: "call",
              fn: "stockValue",
              args: [{ item: "Drill bits", category: "Tools", qty: 3, unitPrice: 2.5 }],
              expected: 7.5,
              message: "`stockValue` should return how many there are times the price of one.",
            },
            {
              type: "value",
              name: "stockTotal",
              expected: 1206,
              message:
                "`stockTotal` should be the value of every record in the stock sheet added together.",
            },
            uses("reduce", "Add the values up with `reduce`."),
            cardShows(
              { totalValue: "$1206" },
              "The total value row should show a dollar sign and then the total, as text.",
            ),
          ],
          hints: [
            "The value of one record is a multiplication. The value of the stock room is a sum of those.",
            "[reduce](/reference/array-reduce) keeps an [accumulator](/reference/accumulator) that starts at the second argument you pass, here 0. Call your own function inside the callback. A dollar sign just before `${` in a [template literal](/reference/template-literal) is an ordinary character. See The value of a record step.",
            "function stockValue(record) {\n  return record.___ * record._________;\n}\n\nconst stockTotal = stock.reduce((sum, record) => sum + __________(record), _);\n\nconst totalValue = `$${__________}`;",
          ],
        },
      ],
      filesAfter: files("after/stock-value"),
    },
    {
      id: "the-best-record",
      title: "The best record",
      summary: "Keep the record with the biggest computed value as reduce walks the list.",
      kind: "concept",
      body: mdx("steps/08-the-best-record.mdx"),
      example: {
        files: {
          "main.js":
            'const pantry = [\n  { food: "Rice", bags: 6, pricePerBag: 2.5 },\n  { food: "Lentils", bags: 1, pricePerBag: 3 },\n  { food: "Oats", bags: 2, pricePerBag: 1.5 },\n];\n\nfunction rowCost(row) {\n  return row.bags * row.pricePerBag;\n}\n\nconst dearest = pantry.reduce((best, row) => {\n  return rowCost(row) > rowCost(best) ? row : best;\n});\nconsole.log(dearest.food, rowCost(dearest));\nconsole.log(pantry[0].food);\n',
        },
        mode: "console",
      },
    },
    {
      id: "most-valuable",
      title: "The most valuable line",
      summary: "Find the record worth the most and name it on the card.",
      kind: "practice",
      body: mdx("steps/09-most-valuable.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "most-valuable-item",
          text: "Set `topRecord` to the record with the highest `stockValue`, and show it in the most valuable row as the item name followed by its value in brackets, such as `Hand saw ($108)`.",
          checks: [
            {
              type: "value",
              name: "topRecord.item",
              expected: "White emulsion 5L",
              message: "`topRecord` should be the whole record whose stock is worth the most.",
            },
            cardShows(
              { mostValuable: "White emulsion 5L ($198)" },
              "The most valuable row should show the item name, a space, then its value with a dollar sign in round brackets.",
            ),
            {
              type: "value",
              name: "stock[0].item",
              expected: "Claw hammer",
              message:
                "Finding the most valuable record should not change the order of the stock sheet: the claw hammer should still come first.",
            },
          ],
          hints: [
            "Walk through the records once, keeping whichever one is worth more so far.",
            "Call `reduce` with no start value, so the first record is the best so far, and compare the [return values](/reference/return-value) of `stockValue`. If you sort instead, sort a copy, because [sort](/reference/array-sort) changes the [array](/reference/array) it is called on. See The best record step.",
            "const topRecord = stock.reduce((best, record) => {\n  return __________(record) > __________(best) ? ______ : ____;\n});\n\nconst topItem = `${topRecord.____} ($${stockValue(_________)})`;",
          ],
        },
      ],
      filesAfter: files("after/most-valuable"),
    },
    {
      id: "grouping",
      title: "Grouping into an object",
      summary: "Use reduce to build an object with one running total per category.",
      kind: "concept",
      body: mdx("steps/10-grouping.mdx"),
      example: {
        files: {
          "main.js":
            'const pantry = [\n  { food: "Rice", shelf: "dry", bags: 6 },\n  { food: "Tomatoes", shelf: "tins", bags: 4 },\n  { food: "Lentils", shelf: "dry", bags: 1 },\n  { food: "Beans", shelf: "tins", bags: 3 },\n];\n\nconst perShelf = pantry.reduce((totals, row) => {\n  totals[row.shelf] = (totals[row.shelf] || 0) + row.bags;\n  return totals;\n}, {});\nconsole.log(perShelf);\n\nconst key = "dry";\nconsole.log(perShelf[key], perShelf.dry);\n',
        },
        mode: "console",
      },
    },
    {
      id: "category-totals",
      title: "Category totals",
      summary: "Group the stock value by category into one object.",
      kind: "practice",
      body: mdx("steps/11-category-totals.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "group-by-category",
          text: "Set `categoryTotals` to an object with one property per category, holding the total `stockValue` of that category's records, and show it in the categories row.",
          checks: [
            {
              type: "value",
              name: "categoryTotals",
              expected: TOTALS,
              message:
                "`categoryTotals` should be an object whose keys are the four categories and whose values are their total stock values.",
            },
            cardShows(
              { categories: TOTALS },
              "The categories row should show the `categoryTotals` object.",
            ),
          ],
          hints: [
            "Start from an empty object. For each record, add its value to the property named after its category.",
            "The property name comes from a variable, so use [bracket notation](/reference/bracket-notation): `totals[record.category]`. The first time a category comes up, its property is `undefined`, so start it from 0. Return the [accumulator](/reference/accumulator) from the callback every time. See the Grouping into an object step.",
            "const categoryTotals = stock.reduce((totals, record) => {\n  totals[record.________] = (totals[record.________] || _) + __________(record);\n  return ______;\n}, __);",
          ],
        },
      ],
      filesAfter: files("after/category-totals"),
    },
    {
      id: "entries-and-sorting",
      title: "Entries and sorting",
      summary: "Turn an object into an array of pairs, reshape them, and sort them by value.",
      kind: "concept",
      body: mdx("steps/12-entries-and-sorting.mdx"),
      example: {
        files: {
          "main.js":
            'const perShelf = { dry: 7, tins: 7, fridge: 12 };\n\nconst pairs = Object.entries(perShelf);\nconsole.log(pairs);\n\nconst rows = pairs.map(([shelf, bags]) => ({ shelf, bags }));\nconsole.log(rows[0]);\n\nrows.sort((a, b) => b.bags - a.bags);\nconsole.log(rows.map((row) => `${row.shelf}: ${row.bags}`).join("\\n"));\n',
        },
        mode: "console",
      },
    },
    {
      id: "rank-the-categories",
      title: "Rank the categories",
      summary: "Sort the categories from most to least valuable and list them on the card.",
      kind: "practice",
      body: mdx("steps/13-rank-the-categories.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "rank",
          text: "Set `ranked` to an array of `{ category, value }` objects made from `categoryTotals`, sorted from the highest value to the lowest.",
          checks: [
            {
              type: "value",
              name: "ranked.length",
              expected: 4,
              message: "`ranked` should hold one object for each category.",
            },
            {
              type: "value",
              name: "ranked[0]",
              expected: RANKED[0],
              message:
                "Each item of `ranked` should be an object with a `category` and a `value`, and the most valuable category should come first.",
            },
            {
              type: "value",
              name: "ranked",
              expected: RANKED,
              message: "`ranked` should go from the highest value down to the lowest.",
            },
          ],
          hints: [
            "Three steps in a chain: get the pairs out of the object, turn each pair into an object, then sort.",
            "`Object.entries` gives an [array](/reference/array) of `[key, value]` pairs. Destructure each pair in the `map` callback's [parameter](/reference/parameter), and wrap the new object in round brackets so the arrow returns it. A [compare function](/reference/compare-function) that returns `b.value - a.value` puts the biggest first. See the Entries and sorting step.",
            "const ranked = Object.entries(______________)\n  .map(([category, value]) => ({ ________, _____ }))\n  .sort((a, b) => _.value - _.value);",
          ],
        },
        {
          id: "category-lines",
          text: "Show the ranked categories in the categories row, one per line, such as `Tools: $307`.",
          checks: [
            cardShows(
              { categories: "Paint: $356\nFixings: $336\nTools: $307\nGarden: $207" },
              "The categories row should list every category on its own line, most valuable first, with a colon, a space and the value in dollars.",
            ),
          ],
          hints: [
            "Map each row of `ranked` to a line of text, then join the lines with a line break.",
            'Inside a [template literal](/reference/template-literal), `$${row.value}` gives a dollar sign followed by the value. `join("\\n")` puts each line on its own row of the card.',
            'const byCategory = ranked.map((row) => `${row.________}: $${row._____}`).join("__");',
          ],
        },
      ],
      filesAfter: files("after/rank-the-categories"),
    },
    {
      id: "bar-charts",
      title: "Bar charts",
      summary:
        "Draw a bar chart with hoist/chart from labelled values, with a title and an axis label.",
      kind: "concept",
      body: mdx("steps/14-bar-charts.mdx"),
      example: {
        files: {
          "main.js":
            'import { bar } from "hoist/chart";\n\nconst rows = [\n  { shelf: "fridge", bags: 12 },\n  { shelf: "dry", bags: 7 },\n  { shelf: "tins", bags: 5 },\n];\n\nconst bars = rows.map((row) => ({ label: row.shelf, value: row.bags }));\nconsole.log(bars);\nbar(bars, { title: "Bags per shelf", yLabel: "Bags" });\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "chart",
      title: "Chart the categories",
      summary: "Reshape the ranked categories for hoist/chart and draw a labelled bar chart.",
      kind: "practice",
      body: mdx("steps/15-chart.mdx"),
      readOnly: scaffold,
      tasks: [
        {
          id: "chart-data",
          text: "At the bottom of the file, set `chartData` to `ranked` reshaped into `{ label, value }` objects, and draw it with `bar(chartData)`.",
          checks: [
            {
              type: "value",
              name: "chartData",
              expected: CHART_DATA,
              message:
                "`chartData` should have one `{ label, value }` object per category, with the category name as the label, in ranked order.",
            },
            {
              type: "helperCalls",
              helper: "hoist/chart",
              countOf: "bar",
              min: 1,
              message: "Draw the chart with `bar` from hoist/chart.",
            },
          ],
          hints: [
            "The chart reads a `label` and a `value` from each object, so rename `category` to `label`.",
            "`map` builds a new [array](/reference/array) of new [objects](/reference/object), one per row. `bar` is already imported at the top of the file. See the Bar charts step.",
            "const chartData = ranked.map((row) => ({ label: row.________, value: row._____ }));\nbar(_________);",
          ],
        },
        {
          id: "label-the-chart",
          text: 'Give the chart a title and a label for its value axis: `bar(chartData, { title: "Stock value by category", yLabel: "Dollars" })`.',
          checks: [
            {
              type: "helperCalls",
              helper: "hoist/chart",
              sequence: [
                {
                  fn: "bar",
                  args: [CHART_DATA, { title: "Stock value by category", yLabel: "Dollars" }],
                },
              ],
              message:
                "`bar` should be called with `chartData` and an options object holding exactly the title and the y label from the task.",
            },
          ],
          hints: [
            "`bar` takes a second argument: an object of options.",
            "Each option is a [property](/reference/property) of that [object](/reference/object). The names are `title` and `yLabel`, spelled with a capital L. See the Bar charts step.",
            'bar(chartData, { _____: "Stock value by category", ______: "Dollars" });',
          ],
        },
      ],
      filesAfter: files("after/chart"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "Filtering, summing, grouping, sorting and charting a table of records.",
      kind: "recap",
      body: mdx("steps/16-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your stock report further.",
      kind: "recap",
      body: mdx("steps/17-next-steps.mdx"),
    },
  ],
  extensions: [
    "Add a reorder cost row: how much it would cost to bring every low-stock item back up to 10, using filter and reduce.",
    "Group the records into a Map instead of an object, and turn it back into rows with Array.from(map.entries()).",
    "Chart the number of items per category instead of their value, and compare the order of the two charts.",
  ],
});
