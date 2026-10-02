import { defineProject, files, mdx } from "@/lib/content/define";

/** Every practice step keeps the title comments, the import, `months` and `rainfall` locked. */
const header = [{ file: "main.js", fromLine: 1, toLine: 11 }];

/** A call check: calling `fn` with `args` returns `expected`. */
const call = (fn: string, args: unknown[], expected: unknown, message: string) => ({
  type: "call" as const,
  fn,
  args,
  expected,
  tolerance: 1e-9,
  message,
});

/** A value check on a top-level variable or a path into it. */
const value = (name: string, expected: unknown, message: string) => ({
  type: "value" as const,
  name,
  expected,
  message,
});

/** An output check: the console shows `expected` somewhere. */
const prints = (expected: string, message: string) => ({
  type: "output" as const,
  mode: "contains" as const,
  expected,
  message,
});

/** A hoist/chart check: `fn` ("bar" or "line") was called with exactly these arguments. */
const drew = (fn: "bar" | "line", args: unknown[], message: string) => ({
  type: "helperCalls" as const,
  helper: "hoist/chart" as const,
  sequence: [{ fn, args }],
  message,
});

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];
const NORTH = [98, 76, 81, 60, 55, 48, 52, 61, 74, 102, 118, 110];
const SOUTH = [40, 38, 45, 52, 60, 30, 18, 22, 35, 50, 58, 47];
/** Westmere's inches, converted with Math.round(inches * 25.4). */
const WEST_MM = [79, 66, 61, 48, 38, 30, 25, 36, 51, 74, 86, 89];

const sum = (numbers: number[]) => numbers.reduce((total, n) => total + n, 0);
const NORTHPORT_BARS = MONTHS.map((month, i) => ({ label: month, value: NORTH[i] }));
const TOTALS = [
  { label: "Northport", value: sum(NORTH) },
  { label: "Southvale", value: sum(SOUTH) },
  { label: "Westmere", value: sum(WEST_MM) },
];
const DIFFERENCE = MONTHS.map((month, i) => ({ label: month, value: NORTH[i]! - SOUTH[i]! }));
const quarters = (monthly: number[]) => [0, 3, 6, 9].map((s) => sum(monthly.slice(s, s + 3)));
const GROUPED = [0, 1, 2, 3].flatMap((q) => [
  { label: `Q${q + 1} N`, value: quarters(NORTH)[q] },
  { label: `Q${q + 1} S`, value: quarters(SOUTH)[q] },
]);
const GROUPED_OPTIONS = {
  title: "Rain per quarter: Northport and Southvale",
  xLabel: "N = Northport, S = Southvale",
  yLabel: "mm",
};

export default defineProject({
  slug: "rainfall-chart",
  track: "arrays-and-objects",
  title: "Rainfall chart",
  pitch:
    "A friend is choosing between two cities and wants to know which one is drier. You have a year of monthly rainfall for three cities, stored as nested objects and arrays, and one rain gauge that measures in inches. You will reach into the nested data, convert every city to millimetres, add up and average each year, find each city's wettest month, compare two cities month by month on a line chart, and finish with a labelled chart that sets them side by side, quarter by quarter. Every step reshapes the data into something hoist/chart can draw.",
  minutes: 180,
  access: "pro",
  concepts: [
    "nested-data",
    "objects",
    "arrays",
    "map",
    "filter",
    "reduce",
    "spread",
    "for-of",
    "charts",
  ],
  prerequisites: [
    "arrays-and-objects/creating-arrays",
    "arrays-and-objects/for-of",
    "arrays-and-objects/map-filter-find",
    "arrays-and-objects/reduce",
    "arrays-and-objects/objects",
    "arrays-and-objects/nested-data",
    "arrays-and-objects/destructuring-and-spread",
    "decisions-and-loops/nested-loops",
    "functions/function-expressions-and-arrows",
    "first-steps/numbers",
  ],
  mode: "canvas",
  helpers: ["hoist/chart"],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a year of rain in three cities, turned into charts.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "Nested data, reshaping with map, sums and averages, spread and two kinds of chart.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished program and see the charts and lines it produces.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "canvas" },
    },
    {
      id: "reading-nested-data",
      title: "Reading nested data",
      summary: "Follow a path of keys and indexes into objects inside objects and arrays.",
      kind: "concept",
      body: mdx("steps/04-reading-nested-data.mdx"),
      example: {
        files: {
          "main.js":
            'const days = ["Mon", "Tue", "Wed"];\nconst sunshine = {\n  Hilltop: { units: "hours", daily: [6, 2, 9] },\n  Riverside: { units: "hours", daily: [4, 3, 7] },\n};\n\nconsole.log(sunshine.Hilltop.daily[2]);\nconsole.log(Object.keys(sunshine));\n\nconst place = "Riverside";\nconsole.log(sunshine[place].daily);\n\nconst hilltopBars = days.map((day, i) => ({ label: day, value: sunshine.Hilltop.daily[i] }));\nconsole.log(hilltopBars);\n',
        },
        mode: "console",
      },
    },
    {
      id: "first-chart",
      title: "The first chart",
      summary: "List the cities, then reshape Northport's year into bars and draw it.",
      kind: "practice",
      body: mdx("steps/05-first-chart.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "list-the-cities",
          text: "In section 1, set `cities` to the names of the cities in `rainfall` with `Object.keys`, and print `Cities: ` followed by the names joined with a comma and a space.",
          checks: [
            value(
              "cities",
              ["Northport", "Southvale", "Westmere"],
              "`cities` should be an array of the keys of `rainfall`, in order.",
            ),
            prints(
              "Cities: Northport, Southvale, Westmere",
              "The console should show the word Cities, a colon and a space, then the names joined with a comma and a space.",
            ),
          ],
          hints: [
            "The city names are the keys of the `rainfall` object.",
            '`Object.keys(object)` returns an [array](/reference/array) of an [object](/reference/object)\'s [keys](/reference/key). `join(", ")` turns an array into one string with a comma and a space between the items. See the Reading nested data step.',
            'const cities = Object.____(rainfall);\nconsole.log(`Cities: ${cities.____(", ")}`);',
          ],
        },
        {
          id: "northport-bars",
          text: "Set `northportBars` to one `{ label, value }` object per month, with the month name as the label and Northport's rainfall that month as the value, and draw it with `bar(northportBars)`.",
          checks: [
            value(
              "northportBars.length",
              12,
              "`northportBars` should have one object for each of the 12 months.",
            ),
            value(
              "northportBars[10]",
              { label: "Nov", value: 118 },
              "Each object should have the month name as its `label` and Northport's rain in that month as its `value`.",
            ),
            value(
              "northportBars",
              NORTHPORT_BARS,
              "Every month should be paired with the rain from the same position in Northport's `monthly` array.",
            ),
            drew(
              "bar",
              [NORTHPORT_BARS],
              "Draw the bars with `bar(northportBars)`, with no options yet.",
            ),
          ],
          hints: [
            "Map over `months`, and use the index to read the matching number from Northport's monthly array.",
            "The `map` [callback](/reference/callback) gets the item and its [index](/reference/index). The [nested data](/reference/nested-data) path to Northport's numbers is `rainfall.Northport.monthly`. Wrap the new [object](/reference/object) in round brackets so the arrow returns it. See the Reading nested data step.",
            "const northportBars = months.map((month, i) => ({\n  label: _____,\n  value: rainfall.Northport._______[_],\n}));\nbar(_____________);",
          ],
        },
      ],
      filesAfter: files("after/first-chart"),
    },
    {
      id: "converting-units",
      title: "Converting units",
      summary: "Map numbers through a function, and build new records from an object's entries.",
      kind: "concept",
      body: mdx("steps/06-converting-units.mdx"),
      example: {
        files: {
          "main.js":
            'const sunshine = {\n  Hilltop: { units: "hours", daily: [6, 2, 9] },\n  Riverside: { units: "minutes", daily: [240, 180, 420] },\n};\n\nfunction toHours(minutes) {\n  return Math.round(minutes / 60);\n}\n\nconsole.log([90, 150, 30].map(toHours));\n\nconst byPlace = Object.entries(sunshine).map(([placeName, data]) => ({\n  name: placeName,\n  daily: data.units === "minutes" ? data.daily.map(toHours) : data.daily,\n}));\nconsole.log(byPlace[1].name, byPlace[1].daily);\n',
        },
        mode: "console",
      },
    },
    {
      id: "same-units",
      title: "Everything in millimetres",
      summary: "Convert the Westmere gauge to millimetres and build one record per city.",
      kind: "practice",
      body: mdx("steps/07-same-units.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "to-mm",
          text: "Write `toMm(inches)` that returns `inches` times 25.4, rounded to a whole number. In section 2, use it to print `Westmere in January: 79 mm`.",
          checks: [
            call("toMm", [2], 51, "`toMm(2)` should return 2 inches in millimetres, rounded."),
            call(
              "toMm",
              [0.5],
              13,
              "`toMm` should round to the nearest whole millimetre, so half an inch is 13.",
            ),
            prints(
              "Westmere in January: 79 mm",
              "The console should show Westmere's January rain in millimetres, worded as in the task.",
            ),
          ],
          hints: [
            "One inch is 25.4 millimetres. Multiply, then round.",
            "`Math.round` rounds to the nearest whole number. The [return value](/reference/return-value) of `toMm` can go straight into a [template literal](/reference/template-literal). Westmere's January is the first number of its `monthly` array.",
            "function toMm(inches) {\n  return Math.round(______ * ____);\n}\n\nconsole.log(`Westmere in January: ${toMm(rainfall.Westmere.monthly[_])} mm`);",
          ],
        },
        {
          id: "by-city",
          text: "Set `byCity` to one `{ name, monthly }` object per city, made from `Object.entries(rainfall)`, with `monthly` always in millimetres. Then draw Westmere's months with `bar(byCity[2].monthly, { labels: months })`.",
          checks: [
            value("byCity.length", 3, "`byCity` should have one object for each city."),
            value(
              "byCity[0].name",
              "Northport",
              "Each object in `byCity` should have the city's name as its `name`.",
            ),
            value(
              "byCity[2].monthly",
              WEST_MM,
              "Westmere's `monthly` numbers should be converted from inches to whole millimetres.",
            ),
            value(
              "byCity[0].monthly",
              NORTH,
              "Cities measured in millimetres should keep their numbers as they are.",
            ),
            drew(
              "bar",
              [WEST_MM, { labels: MONTHS }],
              "Draw Westmere's millimetres with `bar`, passing `months` as the `labels` option.",
            ),
          ],
          hints: [
            "Each entry is a pair: the city's name and its data. Only convert when the data's `units` is `\"in\"`.",
            "[Destructure](/reference/destructuring) each pair in the `map` callback's [parameter](/reference/parameter), as `([cityName, data])`. The [conditional operator](/reference/conditional-operator) picks between `data.monthly.map(toMm)` and `data.monthly`. See the Converting units step.",
            'const byCity = Object.entries(rainfall).map(([cityName, data]) => ({\n  name: ________,\n  monthly: data.units === "__" ? data.monthly.map(____) : data._______,\n}));\nbar(byCity[_].monthly, { labels: ______ });',
          ],
        },
      ],
      filesAfter: files("after/same-units"),
    },
    {
      id: "totals-and-averages",
      title: "Totals and averages",
      summary:
        "Add numbers up with reduce, divide by the count, and loop over records with for...of.",
      kind: "concept",
      body: mdx("steps/08-totals-and-averages.mdx"),
      example: {
        files: {
          "main.js":
            'const byPlace = [\n  { name: "Hilltop", daily: [6, 2, 9] },\n  { name: "Riverside", daily: [4, 3, 8] },\n];\n\nfunction total(numbers) {\n  return numbers.reduce((sum, n) => sum + n, 0);\n}\n\nfor (const place of byPlace) {\n  const mean = total(place.daily) / place.daily.length;\n  console.log(`${place.name}: ${total(place.daily)} hours, ${mean.toFixed(1)} a day`);\n}\n\nconsole.log(total([]));\n',
        },
        mode: "console",
      },
    },
    {
      id: "yearly-totals",
      title: "Yearly totals",
      summary: "Write sum and average, print a line per city, and chart the yearly totals.",
      kind: "practice",
      body: mdx("steps/09-yearly-totals.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "sum-and-average",
          text: "Write `sum(numbers)` with `reduce` and `average(numbers)` that uses `sum`. In section 3, loop over `byCity` with `for...of` and print one line per city, such as `Southvale: 495 mm in the year, 41.3 mm a month on average`.",
          checks: [
            call("sum", [[3, 4, 5]], 12, "`sum` should add up every number in the array."),
            call("sum", [[]], 0, "`sum([])` should return 0, because there is nothing to add."),
            call(
              "average",
              [[2, 4, 9]],
              5,
              "`average` should divide the sum by how many numbers there are.",
            ),
            call(
              "average",
              [[1, 2]],
              1.5,
              "`average` should work for arrays of any length, not only 12 months.",
            ),
            prints(
              "Northport: 935 mm in the year, 77.9 mm a month on average\nSouthvale: 495 mm in the year, 41.3 mm a month on average\nWestmere: 683 mm in the year, 56.9 mm a month on average",
              "The console should show one line per city, in order, worded like the example, with the average to one decimal place.",
            ),
          ],
          hints: [
            "An average is the total divided by how many numbers there are. Print the average with one decimal place.",
            "Give `reduce` a starting value of 0 so an empty array works. `numbers.length` is the count. `toFixed(1)` rounds to one decimal place. A [for...of loop](/reference/for-of-loop) gives you each city record in turn. See the Totals and averages step.",
            "function sum(numbers) {\n  return numbers.reduce((total, n) => _____ + _, _);\n}\n\nfunction average(numbers) {\n  return ___(numbers) / numbers.______;\n}\n\nfor (const city of ______) {\n  console.log(`${city.name}: ${sum(city.monthly)} mm in the year, ${average(city.monthly).toFixed(_)} mm a month on average`);\n}",
          ],
        },
        {
          id: "totals-chart",
          text: 'Set `totals` to one `{ label, value }` object per city, with its name and its yearly total, and draw it with `bar(totals, { title: "Rain in a year (mm)" })`.',
          checks: [
            value("totals.length", 3, "`totals` should have one object for each city."),
            value(
              "totals",
              TOTALS,
              "Each object in `totals` should have the city's name as its `label` and its yearly rain as its `value`.",
            ),
            drew(
              "bar",
              [TOTALS, { title: "Rain in a year (mm)" }],
              "Draw `totals` with `bar` and the title from the task, and no other options.",
            ),
          ],
          hints: [
            "Map over `byCity`. Your `sum` function does the adding.",
            "`map` builds a new [array](/reference/array) with one new [object](/reference/object) per city. The options object is the second argument to `bar`.",
            'const totals = byCity.map((city) => ({ label: city.____, value: ___(city.monthly) }));\nbar(______, { title: "Rain in a year (mm)" });',
          ],
        },
      ],
      filesAfter: files("after/yearly-totals"),
    },
    {
      id: "finding-the-peak",
      title: "Finding the peak",
      summary: "Find the biggest number with Math.max and spread, and its position with indexOf.",
      kind: "concept",
      body: mdx("steps/10-finding-the-peak.mdx"),
      example: {
        files: {
          "main.js":
            'const days = ["Mon", "Tue", "Wed", "Thu"];\nconst hours = [4, 9, 2, 9];\n\nconsole.log(Math.max(4, 9, 2, 9));\nconsole.log(Math.max(hours));\nconsole.log(Math.max(...hours));\n\nconst most = Math.max(...hours);\nconst where = hours.indexOf(most);\nconsole.log(where, days[where]);\n',
        },
        mode: "console",
      },
    },
    {
      id: "wettest-month",
      title: "The wettest month",
      summary: "Write wettestMonth and print each city's wettest month.",
      kind: "practice",
      body: mdx("steps/11-wettest-month.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "wettest",
          text: "Write `wettestMonth(monthly)` that returns the name of the month with the most rain. In section 4, print one line per city, such as `Wettest month in Southvale: May (60 mm)`.",
          checks: [
            call(
              "wettestMonth",
              [[1, 9, 3, 4, 5, 6, 7, 8, 2, 0, 1, 2]],
              "Feb",
              "`wettestMonth` should return the name of the month with the biggest number, as text.",
            ),
            call(
              "wettestMonth",
              [[5, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 30]],
              "Dec",
              "`wettestMonth` should also find a peak in the last month.",
            ),
            prints(
              "Wettest month in Northport: Nov (118 mm)\nWettest month in Southvale: May (60 mm)\nWettest month in Westmere: Dec (89 mm)",
              "The console should show one line per city, in order, with the month name and that month's rain in brackets.",
            ),
          ],
          hints: [
            "Find the biggest number first, then where it is, then the month name at that position.",
            "`Math.max` takes separate numbers, so spread the array into it with the [spread syntax](/reference/spread-syntax), `...`. `indexOf` gives the [index](/reference/index) of a value, and `months` has the names in the same order. See the Finding the peak step.",
            "function wettestMonth(monthly) {\n  const most = Math.max(___monthly);\n  return months[monthly._______(most)];\n}",
          ],
        },
      ],
      filesAfter: files("after/wettest-month"),
    },
    {
      id: "comparing-series",
      title: "Comparing two series",
      summary: "Line up two arrays by index, take the difference, and draw it as a line.",
      kind: "concept",
      body: mdx("steps/12-comparing-series.mdx"),
      example: {
        files: {
          "main.js":
            'import { line } from "hoist/chart";\n\nconst days = ["Mon", "Tue", "Wed", "Thu", "Fri"];\nconst hilltop = [6, 2, 9, 5, 7];\nconst riverside = [4, 3, 7, 5, 2];\n\nconst gap = days.map((day, i) => ({ label: day, value: hilltop[i] - riverside[i] }));\nconsole.log(gap.filter((point) => point.value > 0).length);\nline(gap, { title: "Hilltop minus Riverside (hours)" });\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "compare",
      title: "Northport against Southvale",
      summary: "Chart the monthly difference between the two cities and count the wetter months.",
      kind: "practice",
      body: mdx("steps/13-compare.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "difference",
          text: "In section 5, set `north` and `south` to the monthly rain of Northport and Southvale from `byCity`. Set `difference` to one `{ label, value }` object per month, with Northport's rain minus Southvale's as the value, and draw it with `line(difference, { title: \"Northport minus Southvale (mm)\" })`.",
          checks: [
            value("difference.length", 12, "`difference` should have one object for each month."),
            value(
              "difference[4]",
              { label: "May", value: -5 },
              "Each value should be Northport's rain minus Southvale's in the same month, so a month where Southvale is wetter gives a negative number.",
            ),
            value(
              "difference",
              DIFFERENCE,
              "Every month should hold Northport's rain minus Southvale's, labelled with the month name.",
            ),
            drew(
              "line",
              [DIFFERENCE, { title: "Northport minus Southvale (mm)" }],
              "Draw `difference` with `line` and the title from the task, and no other options.",
            ),
          ],
          hints: [
            "Read both arrays at the same index inside one `map` over `months`.",
            "`byCity[0].monthly` is Northport's array and `byCity[1].monthly` is Southvale's. The `map` [callback](/reference/callback) gets the index as its second [parameter](/reference/parameter). `line` takes the same data as `bar`. See the Comparing two series step.",
            'const north = byCity[_].monthly;\nconst south = byCity[_].monthly;\nconst difference = months.map((month, i) => ({ label: _____, value: north[_] - south[_] }));\nline(__________, { title: "Northport minus Southvale (mm)" });',
          ],
        },
        {
          id: "wetter-months",
          text: "Set `wetterMonths` to the number of months in which Northport had more rain than Southvale, using `filter` on `difference`, and use it to print `Northport is wetter in 11 of 12 months`.",
          checks: [
            value(
              "wetterMonths",
              11,
              "`wetterMonths` should count the months whose difference is above 0.",
            ),
            prints(
              "Northport is wetter in 11 of 12 months",
              "The console should show the sentence from the task, with the count worked out by your code.",
            ),
          ],
          hints: [
            "Keep the points whose value is above 0, then count what is left.",
            "`filter` returns a new [array](/reference/array) of the items for which the [callback](/reference/callback) returns true, and every array has a [length](/reference/length).",
            "const wetterMonths = difference.______((point) => point.value _ 0).______;\nconsole.log(`Northport is wetter in ${____________} of 12 months`);",
          ],
        },
      ],
      filesAfter: files("after/compare"),
    },
    {
      id: "grouping-by-quarter",
      title: "Grouping by quarter",
      summary: "Cut an array into groups with slice, and interleave two series for one chart.",
      kind: "concept",
      body: mdx("steps/14-grouping-by-quarter.mdx"),
      example: {
        files: {
          "main.js":
            'const hilltop = [6, 2, 9, 5, 7, 3];\nconst riverside = [4, 3, 7, 5, 2, 8];\n\nfunction pairTotals(numbers) {\n  const pairs = [];\n  for (let start = 0; start < numbers.length; start += 2) {\n    const part = numbers.slice(start, start + 2);\n    pairs.push(part[0] + part[1]);\n  }\n  return pairs;\n}\n\nconsole.log(pairTotals(hilltop), pairTotals(riverside));\n\nconst places = [\n  { code: "H", hours: pairTotals(hilltop) },\n  { code: "R", hours: pairTotals(riverside) },\n];\nconst side = [];\nfor (let p = 0; p < 3; p++) {\n  for (const place of places) {\n    side.push({ label: `P${p + 1} ${place.code}`, value: place.hours[p] });\n  }\n}\nconsole.log(side.map((bar) => `${bar.label}=${bar.value}`).join(", "));\n',
        },
        mode: "console",
      },
    },
    {
      id: "side-by-side",
      title: "Side by side",
      summary: "Total each quarter, interleave the two cities, and draw the final labelled chart.",
      kind: "practice",
      body: mdx("steps/15-side-by-side.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "quarter-totals",
          text: "Write `quarterTotals(monthly)` that returns an array of four totals, one for each group of three months. In section 6, print `Northport by quarter: ` followed by Northport's four totals joined with a comma and a space.",
          checks: [
            call(
              "quarterTotals",
              [[1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12]],
              [6, 15, 24, 33],
              "`quarterTotals` should return four numbers: the totals of months 1 to 3, 4 to 6, 7 to 9 and 10 to 12.",
            ),
            prints(
              "Northport by quarter: 255, 163, 187, 330",
              "The console should show Northport's four quarter totals after the label, joined with a comma and a space.",
            ),
          ],
          hints: [
            "Step through the months three at a time, and add up each slice of three.",
            "`slice(start, start + 3)` copies three items starting at `start`. Your `sum` function adds them up, and `push` adds each total to a new [array](/reference/array). A [for loop](/reference/for-loop) can count up in steps of 3. See the Grouping by quarter step.",
            "function quarterTotals(monthly) {\n  const quarters = [];\n  for (let start = 0; start < 12; start += _) {\n    quarters.push(sum(monthly.slice(_____, _____ + 3)));\n  }\n  return ________;\n}",
          ],
        },
        {
          id: "grouped",
          text: "Set `grouped` to eight `{ label, value }` objects: for each quarter, Northport's total and then Southvale's, labelled `Q1 N`, `Q1 S`, `Q2 N` and so on. Draw it with `bar(grouped)`.",
          checks: [
            value(
              "grouped.length",
              8,
              "`grouped` should have two bars for each of the four quarters.",
            ),
            value(
              "grouped[0]",
              { label: "Q1 N", value: 255 },
              "The first bar should be Northport's first quarter, labelled with the quarter and the first letter of the city.",
            ),
            value(
              "grouped[1]",
              { label: "Q1 S", value: 123 },
              "The second bar should be Southvale's first quarter, so the two cities sit side by side.",
            ),
            value(
              "grouped",
              GROUPED,
              "Every quarter should have Northport's bar followed by Southvale's, in quarter order.",
            ),
          ],
          hints: [
            "Loop over the quarters on the outside, and over the two cities on the inside.",
            "In [nested loops](/reference/nested-loop), the inner loop runs completely for each turn of the outer one, which gives N, S, N, S. `city.name[0]` is the first letter of a name. See the Grouping by quarter step.",
            "const grouped = [];\nfor (let q = 0; q < _; q++) {\n  for (const city of [byCity[0], byCity[1]]) {\n    grouped.push({ label: `Q${_____} ${city.name[_]}`, value: quarterTotals(city.monthly)[_] });\n  }\n}\nbar(_______);",
          ],
        },
        {
          id: "label-the-chart",
          text: 'Label the final chart: `bar(grouped, { title: "Rain per quarter: Northport and Southvale", xLabel: "N = Northport, S = Southvale", yLabel: "mm" })`.',
          checks: [
            drew(
              "bar",
              [GROUPED, GROUPED_OPTIONS],
              "`bar` should be called with `grouped` and an options object holding exactly the title, x label and y label from the task.",
            ),
          ],
          hints: [
            "Add an options object as the second argument of your last `bar` call.",
            "The options are [properties](/reference/property) of one [object](/reference/object): `title`, `xLabel` and `yLabel`, each with a capital L.",
            'bar(grouped, {\n  _____: "Rain per quarter: Northport and Southvale",\n  ______: "N = Northport, S = Southvale",\n  ______: "mm",\n});',
          ],
        },
      ],
      filesAfter: files("after/side-by-side"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "Nested data, reshaping for charts, sums, averages, peaks and comparisons.",
      kind: "recap",
      body: mdx("steps/16-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your rainfall charts further.",
      kind: "recap",
      body: mdx("steps/17-next-steps.mdx"),
    },
  ],
  extensions: [
    "Add Westmere to the side-by-side chart as a third bar in every quarter, labelled W.",
    "Write driestMonth(monthly) and print each city's driest month next to its wettest.",
    "Chart each city's running total through the year with a line: January, then January plus February, and so on.",
  ],
});
