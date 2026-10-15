import { defineProject, files, mdx } from "@/lib/content/define";

/** Every practice step keeps the title comments, the import and the given data locked. */
const header = [{ file: "main.js", fromLine: 1, toLine: 19 }];

interface Stop {
  name: string;
  x: number;
  y: number;
  kind: string;
  altitude: number;
}

/** The starting file's stops, and the ones the learner adds. */
const STOPS: Stop[] = [
  { name: "Car park", x: -170, y: -150, kind: "start", altitude: 120 },
  { name: "Old bridge", x: -120, y: -95, kind: "water", altitude: 180 },
  { name: "Pine wood", x: -60, y: -130, kind: "view", altitude: 260 },
  { name: "Grey Tor", x: -20, y: -40, kind: "peak", altitude: 540 },
  { name: "Spring", x: 50, y: -70, kind: "water", altitude: 410 },
  { name: "High ridge", x: 80, y: 40, kind: "peak", altitude: 610 },
  { name: "Lake hut", x: 140, y: 100, kind: "camp", altitude: 380 },
];
const FALLS: Stop = { name: "Falls", x: 170, y: 165, kind: "water", altitude: 450 };
const LOOKOUT: Stop = { name: "Lookout", x: 100, y: 175, kind: "view", altitude: 520 };
const KIND_COLORS: Record<string, string> = {
  start: "black",
  water: "dodgerblue",
  view: "orchid",
  peak: "sienna",
  camp: "seagreen",
};

/** The stops after the learner's changes: Falls added, Pine wood removed, then Lookout added. */
const CHANGED = [...STOPS.slice(0, 2), ...STOPS.slice(3), FALLS];
const FINAL = [...CHANGED, LOOKOUT];

const at = (s: Stop) => [s.x, s.y];
const byName = (name: string) => STOPS.find((s) => s.name === name) ?? FALLS;
const WATER = CHANGED.filter((s) => s.kind === "water");
const HIGHEST = byName("High ridge");

/** The guide lines for a list of stops: highest first. */
const guide = (stops: Stop[]) =>
  [...stops]
    .sort((a, b) => b.altitude - a.altitude)
    .map((s) => `${s.name}: ${s.altitude} m`)
    .join("\n");

/** A helperCalls check with a pen predicate. */
const pen = (predicate: string, args: unknown[], message: string) => ({
  type: "helperCalls" as const,
  helper: "hoist/pen" as const,
  predicate,
  args,
  message,
});

/** A value check on a top-level name or path. */
const value = (name: string, expected: unknown, message: string) => ({
  type: "value" as const,
  name,
  expected,
  message,
});

export default defineProject({
  slug: "trail-map",
  track: "arrays-and-objects",
  title: "Trail map",
  pitch:
    "Draw the map of a day's walk in the hills from a list of stops, where each stop is an object with a name, a position, a kind and an altitude. You will walk the list with for...of to draw the path, colour each stop by looking up its kind, add and remove stops as the plans change, ring the water stops with filter, crown the highest point with reduce, print a guide sorted from the top down without spoiling the original list, count the kinds of stop with a Map and add a friend's stops sent to you as JSON. Every change to the data shows up on the map or in the guide.",
  minutes: 180,
  access: "pro",
  concepts: [
    "arrays",
    "objects",
    "for-of-loops",
    "array-methods",
    "filter",
    "reduce",
    "sorting",
    "destructuring",
    "map-collection",
    "json",
  ],
  prerequisites: [
    "arrays-and-objects/creating-arrays",
    "arrays-and-objects/changing-arrays",
    "arrays-and-objects/for-of",
    "arrays-and-objects/map-filter-find",
    "arrays-and-objects/reduce",
    "arrays-and-objects/sorting-and-searching",
    "arrays-and-objects/objects",
    "arrays-and-objects/nested-data",
    "arrays-and-objects/destructuring-and-spread",
    "arrays-and-objects/map-and-set",
    "arrays-and-objects/json",
    "functions/function-expressions-and-arrows",
  ],
  mode: "canvas",
  helpers: ["hoist/pen"],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a walker's map drawn straight from a list of stops.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "Arrays of objects, array methods, sorting, a Map and JSON.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished map and guide, and see which data drew each part.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "canvas" },
    },
    {
      id: "objects-in-a-list",
      title: "Objects in a list",
      summary: "Walk an array of objects with for...of and read each object's properties.",
      kind: "concept",
      body: mdx("steps/04-objects-in-a-list.mdx"),
      example: {
        files: {
          "main.js":
            'import { penUp, penDown, goto } from "hoist/pen";\n\nconst corners = [\n  { label: "A", x: -100, y: -60 },\n  { label: "B", x: 100, y: -60 },\n  { label: "C", x: 0, y: 90 },\n];\n\npenUp();\ngoto(corners[0].x, corners[0].y);\npenDown();\nfor (const corner of corners) {\n  goto(corner.x, corner.y);\n  console.log(`Visited ${corner.label} at (${corner.x}, ${corner.y})`);\n}\n',
        },
        mode: "canvas",
      },
    },
    {
      id: "draw-the-route",
      title: "Draw the route",
      summary: "Walk the list of stops with for...of and draw the path between them.",
      kind: "practice",
      body: mdx("steps/05-draw-the-route.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "walk-the-stops",
          text: 'Under the map comment, call `color("saddlebrown")` and `width(3)`, lift the pen and go to the first stop, put the pen down, then use a `for...of` loop over `stops` to `goto` each stop in turn.',
          checks: [
            pen(
              "linesConnect",
              [STOPS.map(at)],
              "A path should join the stops in the order they appear in the list, from the car park to the lake hut.",
            ),
            pen(
              "travelsWithPenUp",
              at(STOPS[0]!),
              "Lift the pen on the way to the first stop, so the path does not start from the middle of the map.",
            ),
            {
              type: "structure",
              rule: "contains",
              construct: { is: "loop", kind: "for-of" },
              message: "Visit the stops with a for...of loop over `stops`.",
            },
          ],
          hints: [
            "Read the first stop's position with `stops[0].x` and `stops[0].y`. Inside the loop, each `stop` is one object.",
            "A [for...of loop](/reference/for-of-loop) gives you each item of the array in turn. Each item is an [object](/reference/object), and [dot notation](/reference/dot-notation) reads a property: `stop.x`. See the Objects in a list step.",
            'color("__________");\nwidth(_);\npenUp();\ngoto(stops[_].x, stops[_].y);\npenDown();\nfor (const stop of _____) {\n  goto(____._, ____._);\n}',
          ],
        },
      ],
      filesAfter: files("after/draw-the-route"),
    },
    {
      id: "looking-up-by-name",
      title: "Looking up by name",
      summary: "Use one object as a table, and read it with a key held in a variable.",
      kind: "concept",
      body: mdx("steps/06-looking-up-by-name.mdx"),
      example: {
        files: {
          "main.js":
            'const prices = { tea: 2, cake: 3.5, soup: 5 };\nconst order = ["soup", "tea", "tea"];\n\nfor (const item of order) {\n  console.log(item, prices[item]);\n}\n\nconsole.log(prices.item);\n',
        },
        mode: "console",
      },
    },
    {
      id: "mark-the-stops",
      title: "Mark the stops",
      summary: "Put a circle on every stop, coloured by its kind.",
      kind: "practice",
      body: mdx("steps/07-mark-the-stops.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "colour-by-kind",
          text: "After the path, call `width(2)` and loop over `stops` again. For each stop, go there with the pen lifted, set the colour to `kindColors[stop.kind]` and draw a `circle(6)`.",
          checks: [
            pen(
              "circlesAt",
              [STOPS.map(at), 6],
              "Every stop in the list should have a circle of radius 6 on it.",
            ),
            {
              type: "helperCalls",
              helper: "hoist/pen",
              sequence: STOPS.map((s) => ({ fn: "color", args: [KIND_COLORS[s.kind]] })),
              message:
                "Each stop's circle should have the colour `kindColors` gives its kind: black for the start, dodgerblue for water, orchid for a view, sienna for a peak and seagreen for a camp.",
            },
          ],
          hints: [
            "Set the colour inside the loop, just before the circle, because it changes from stop to stop.",
            "With [bracket notation](/reference/bracket-notation), `kindColors[stop.kind]` reads the property whose name is the value of `stop.kind`, such as `kindColors.water` for a water stop. See the Looking up by name step.",
            "width(2);\nfor (const stop of stops) {\n  penUp();\n  goto(stop._, stop._);\n  penDown();\n  color(__________[____.____]);\n  circle(_);\n}",
          ],
        },
      ],
      filesAfter: files("after/mark-the-stops"),
    },
    {
      id: "changing-the-list",
      title: "Changing the list",
      summary: "Add an item to the end with push, and take one out of the middle with splice.",
      kind: "concept",
      body: mdx("steps/08-changing-the-list.mdx"),
      example: {
        files: {
          "main.js":
            'const queue = ["Ana", "Ben", "Cleo", "Dev"];\n\nqueue.push("Eli");\nconsole.log(queue);\n\nconst removed = queue.splice(1, 1);\nconsole.log(removed, queue);\n\nconsole.log(queue.length, queue[1]);\n',
        },
        mode: "console",
      },
    },
    {
      id: "changes-to-the-route",
      title: "Changes to the route",
      summary:
        "Add the falls to the end of the walk and take out the closed path through the wood.",
      kind: "practice",
      body: mdx("steps/09-changes-to-the-route.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "add-the-falls",
          text: 'Under the changes comment, `push` a new stop onto `stops`: `{ name: "Falls", x: 170, y: 165, kind: "water", altitude: 450 }`.',
          checks: [
            pen(
              "linesConnect",
              [[at(byName("Lake hut")), at(FALLS)]],
              "The path should carry on from the lake hut to the falls, at the end of the walk.",
            ),
            pen(
              "circlesAt",
              [[at(FALLS)], 6],
              "The falls should get a circle of their own, like every other stop.",
            ),
          ],
          hints: [
            "One line, above the map code, so the map already sees the new stop.",
            "`push` adds an item to the end of an array and changes the array itself. `stops` is a `const`, but that only means the name always points to the same array: its items can still change.",
            'stops.____({ name: "Falls", x: ___, y: ___, kind: "_____", altitude: ___ });',
          ],
        },
        {
          id: "close-the-wood",
          text: "On the next line, remove the Pine wood stop, the third item, with `splice`.",
          checks: [
            value(
              "stops.length",
              7,
              "`stops` should hold seven stops: one added and one taken out.",
            ),
            value(
              "stops[2].name",
              "Grey Tor",
              "After the old bridge, the next stop should now be Grey Tor.",
            ),
            pen(
              "linesConnect",
              [[at(byName("Old bridge")), at(byName("Grey Tor"))]],
              "The path should go straight from the old bridge to Grey Tor.",
            ),
          ],
          hints: [
            "The third item is at index 2, because indexes count from 0.",
            "`splice(start, count)` removes `count` items starting at index `start`, and closes the gap. See the Changing the list step.",
            "stops.______(_, _);",
          ],
        },
      ],
      filesAfter: files("after/changes-to-the-route"),
    },
    {
      id: "filter-and-reduce",
      title: "filter and reduce",
      summary: "Keep only some items with filter, and boil a list down to one item with reduce.",
      kind: "concept",
      body: mdx("steps/10-filter-and-reduce.mdx"),
      example: {
        files: {
          "main.js":
            'const fruit = [\n  { name: "plum", grams: 60, colour: "purple" },\n  { name: "melon", grams: 900, colour: "green" },\n  { name: "fig", grams: 50, colour: "purple" },\n];\n\nconst purple = fruit.filter((f) => f.colour === "purple");\nconsole.log(purple.length, purple[1].name);\n\nconst heaviest = fruit.reduce((best, f) => (f.grams > best.grams ? f : best));\nconsole.log(heaviest.name);\n',
        },
        mode: "console",
      },
    },
    {
      id: "water-and-summit",
      title: "Water and summit",
      summary: "Ring every water stop in blue, and crown the highest stop in gold.",
      kind: "practice",
      body: mdx("steps/11-water-and-summit.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "ring-the-water",
          text: 'After the markers, declare `waterStops` with `filter`, keeping the stops whose kind is `"water"`. Then set the colour to `"dodgerblue"` and draw a `circle(11)` around each of them.',
          checks: [
            value(
              "waterStops.length",
              WATER.length,
              "`waterStops` should hold every stop whose kind is water, and nothing else.",
            ),
            pen(
              "circlesAt",
              [WATER.map(at), 11],
              "Every water stop should have a ring of radius 11 around its marker.",
            ),
          ],
          hints: [
            "`filter` takes a function that answers true or false for one stop.",
            "`stops.filter((stop) => ...)` returns a new array holding the stops for which the function returned true. Then loop over the new array, the same way you loop over `stops`. See the filter and reduce step.",
            'const waterStops = stops.______((stop) => stop.____ === "_____");\ncolor("dodgerblue");\nfor (const stop of __________) {\n  penUp();\n  goto(stop.x, stop.y);\n  penDown();\n  circle(__);\n}',
          ],
        },
        {
          id: "crown-the-summit",
          text: 'Declare `highest` with `reduce`, keeping whichever stop has the greater altitude. Then draw a `"gold"` `circle(15)` around it with `width(3)`.',
          checks: [
            value(
              "highest.name",
              HIGHEST.name,
              "`highest` should be the stop with the greatest altitude.",
            ),
            pen(
              "circlesAt",
              [[at(HIGHEST)], 15],
              "A ring of radius 15 should crown the highest stop on the map.",
            ),
            {
              type: "helperCalls",
              helper: "hoist/pen",
              sequence: [
                { fn: "color", args: ["gold"] },
                { fn: "circle", args: [15] },
              ],
              message: 'Call color("gold") before you draw the crown.',
            },
          ],
          hints: [
            "Without a starting value, `reduce` starts with the first stop as `best` and compares it with each stop after it.",
            "The function you give [reduce](/reference/array-reduce) returns the item to carry on with: the new stop if it is higher, or `best` if not. The [conditional operator](/reference/conditional-operator) fits on one line. See the filter and reduce step.",
            "const highest = stops.______((best, stop) => (stop.altitude > best.________ ? ____ : ____));",
          ],
        },
      ],
      filesAfter: files("after/water-and-summit"),
    },
    {
      id: "sorted-copies",
      title: "Sorted copies",
      summary:
        "Sort a copy of a list with a compare function, and pull properties out with destructuring.",
      kind: "concept",
      body: mdx("steps/12-sorted-copies.mdx"),
      example: {
        files: {
          "main.js":
            'const hills = [\n  { name: "Low Fell", metres: 310 },\n  { name: "Crag Top", metres: 720 },\n  { name: "Moor End", metres: 455 },\n];\n\nconst tallestFirst = [...hills].sort((a, b) => b.metres - a.metres);\n\nfor (const { name, metres } of tallestFirst) {\n  console.log(`${name}: ${metres} m`);\n}\n\nconsole.log("The original still starts with", hills[0].name);\n',
        },
        mode: "console",
      },
    },
    {
      id: "trail-guide",
      title: "Trail guide",
      summary: "Print every stop from the highest to the lowest, without reordering the walk.",
      kind: "practice",
      body: mdx("steps/13-trail-guide.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "sort-a-copy",
          text: "Under the guide comment, declare `byHeight`: a copy of `stops` made with spread, sorted from the highest altitude to the lowest.",
          checks: [
            value(
              "byHeight[0].name",
              "High ridge",
              "`byHeight` should start with the highest stop.",
            ),
            value("byHeight[6].name", "Car park", "`byHeight` should end with the lowest stop."),
            value(
              "stops[0].name",
              "Car park",
              "`stops` itself should keep the order of the walk: copy it with spread before you sort.",
            ),
            pen(
              "linesConnect",
              [CHANGED.map(at)],
              "The path on the map should still follow the walk in its own order.",
            ),
          ],
          hints: [
            "`sort` changes the array it is called on, so make the copy first and sort the copy.",
            "`[...stops]` is a new array with the same items, made with [spread syntax](/reference/spread-syntax). A [compare function](/reference/compare-function) `(a, b) => b.altitude - a.altitude` puts higher altitudes first. See the Sorted copies step.",
            "const byHeight = [..._____].____((a, b) => _.altitude - _.altitude);",
          ],
        },
        {
          id: "print-the-guide",
          text: "Loop over `byHeight` with `for...of`, destructure `name` and `altitude` from each stop, and print a line such as `High ridge: 610 m`.",
          checks: [
            {
              type: "output",
              mode: "equals",
              expected: guide(CHANGED),
              message:
                "The console should list every stop on its own line, highest first, as the name, a colon, a space, the altitude and m.",
            },
          ],
          hints: [
            "Destructuring goes where the loop variable usually goes: `for (const { name, altitude } of byHeight)`.",
            "[Destructuring](/reference/destructuring) makes variables from an object's properties in one go. Build the line with a [template literal](/reference/template-literal).",
            "for (const { ____, ________ } of ________) {\n  console.log(`${____}: ${________} m`);\n}",
          ],
        },
      ],
      filesAfter: files("after/trail-guide"),
    },
    {
      id: "counting-with-a-map",
      title: "Counting with a Map",
      summary: "Keep a count for every different value with a Map.",
      kind: "concept",
      body: mdx("steps/14-counting-with-a-map.mdx"),
      example: {
        files: {
          "main.js":
            'const votes = ["tea", "coffee", "tea", "juice", "tea", "coffee"];\nconst counts = new Map();\n\nfor (const drink of votes) {\n  counts.set(drink, (counts.get(drink) || 0) + 1);\n}\n\nfor (const [drink, count] of counts) {\n  console.log(`${drink}: ${count}`);\n}\nconsole.log("Different drinks:", counts.size);\n',
        },
        mode: "console",
      },
    },
    {
      id: "kinds-of-stop",
      title: "Kinds of stop",
      summary: "Count how many stops there are of each kind and add the counts to the guide.",
      kind: "practice",
      body: mdx("steps/15-kinds-of-stop.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "count-the-kinds",
          text: "After the guide lines, make a `Map` called `kindCounts` that holds how many stops there are of each kind, then loop over it and print one line per kind, such as `water: 3`.",
          checks: [
            value(
              "kindCounts.size",
              4,
              "`kindCounts` should hold one entry for each different kind of stop on the walk.",
            ),
            {
              type: "output",
              mode: "contains",
              expected: "start: 1\nwater: 3\npeak: 2\ncamp: 1",
              message:
                "After the guide, the console should show one line per kind, in the order each kind first appears on the walk, with its count.",
            },
          ],
          hints: [
            "Loop over `stops`. For each kind, read the count so far, add one and store it back.",
            "A [Map](/reference/map-collection) keeps a value for each key: `set(key, value)` stores and `get(key)` reads, giving `undefined` for a key it has not seen, so `|| 0` starts each count at 0. A `for...of` over a Map gives `[key, value]` pairs. See the Counting with a Map step.",
            "const kindCounts = new ___();\nfor (const { kind } of stops) {\n  kindCounts.___(kind, (kindCounts.___(kind) || _) + 1);\n}\nfor (const [kind, count] of __________) {\n  console.log(`${____}: ${_____}`);\n}",
          ],
        },
      ],
      filesAfter: files("after/kinds-of-stop"),
    },
    {
      id: "reading-json",
      title: "Reading JSON",
      summary: "Turn JSON text back into arrays and objects with JSON.parse.",
      kind: "concept",
      body: mdx("steps/16-reading-json.mdx"),
      example: {
        files: {
          "main.js":
            'const message = \'[{"town":"Ash","miles":4},{"town":"Bray","miles":9}]\';\n\nconsole.log(message.length, typeof message);\n\nconst towns = JSON.parse(message);\nconsole.log(towns.length, towns[1].town);\n\nconst list = ["Cove"];\nlist.push(...towns.map((t) => t.town));\nconsole.log(list);\n',
        },
        mode: "console",
      },
    },
    {
      id: "a-friends-stops",
      title: "A friend's stops",
      summary: "Read the stops your friend sent as JSON and add them to the walk.",
      kind: "practice",
      body: mdx("steps/17-a-friends-stops.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "add-the-lookout",
          text: "At the end of the changes, parse `friendStops` with `JSON.parse` and push every stop it holds onto `stops` with spread.",
          checks: [
            value(
              "stops.length",
              8,
              "`stops` should hold eight stops once your friend's are added.",
            ),
            value(
              "stops[7].name",
              "Lookout",
              "Your friend's stop should come last in `stops`, after the falls.",
            ),
            pen(
              "linesConnect",
              [[at(FALLS), at(LOOKOUT)]],
              "The path should carry on from the falls to your friend's lookout.",
            ),
            pen(
              "circlesAt",
              [[at(LOOKOUT)], 6],
              "The lookout should get its own marker on the map.",
            ),
            {
              type: "output",
              mode: "contains",
              expected: guide(FINAL),
              message: "The guide should list the lookout in its place by height.",
            },
            {
              type: "output",
              mode: "contains",
              expected: "view: 1",
              message: "The kind counts should now include the view at the lookout.",
            },
          ],
          hints: [
            "`friendStops` is text. Turn it into an array first, then push its items.",
            "`JSON.parse(text)` turns [JSON](/reference/json) text into the arrays and objects it describes. `push(...list)` pushes every item of `list`, thanks to [spread syntax](/reference/spread-syntax). See the Reading JSON step.",
            "stops.push(...JSON._____(___________));",
          ],
        },
      ],
      filesAfter: files("after/a-friends-stops"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "Arrays, objects and their methods, all on one map.",
      kind: "recap",
      body: mdx("steps/18-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your trail map further.",
      kind: "recap",
      body: mdx("steps/19-next-steps.mdx"),
    },
  ],
  extensions: [
    "Use `find` to get the camp and draw a small triangle tent above its marker.",
    "Give every stop a `minutes` property for how long you rest there, and print the total rest time with `reduce`.",
    "Save the changed walk with `JSON.stringify(stops)` and print it, then paste the text into a new program and draw it from there.",
  ],
});
