import { defineProject, files, mdx } from "@/lib/content/define";

/** Every practice step keeps the title comments, the import and the starting playlist locked. */
const header = [{ file: "main.js", fromLine: 1, toLine: 12 }];

/** A hoist/card check: the last card shows these fields (other fields are ignored). */
const cardShows = (fields: Record<string, unknown>, message: string) => ({
  type: "helperCalls" as const,
  helper: "hoist/card" as const,
  predicate: "cardShows",
  args: [fields],
  message,
});

/** A call check: calling `fn` with `args` returns `expected`. */
const call = (fn: string, args: unknown[], expected: unknown, message: string) => ({
  type: "call" as const,
  fn,
  args,
  expected,
  message,
});

/** A structure check: the code calls the array method `name` somewhere. */
const uses = (name: string, message: string) => ({
  type: "structure" as const,
  rule: "contains" as const,
  construct: { is: "methodCall" as const, name },
  message,
});

/** Small made-up tracks for call checks, so a function must work on any list. */
const A = { title: "Amber", artist: "Kilo", seconds: 100 };
const B = { title: "Birch", artist: "Lumen", seconds: 300 };
const C = { title: "Cinder", artist: "Kilo", seconds: 200 };

export default defineProject({
  slug: "playlist-manager",
  track: "arrays-and-objects",
  title: "Playlist manager",
  pitch:
    "A friend has a six-hour train ride tomorrow and a playlist that needs sorting out. The tracks are objects in an array, and you will write the code that manages them: read the first and next track, number the queue, remove one track and add another, move tracks up and down, add up the running time with reduce, write it as minutes and seconds, find the longest track and pick out one artist's songs with filter. Every task fills in or changes a row of the playlist card.",
  minutes: 180,
  access: "free",
  concepts: [
    "arrays",
    "objects",
    "array-methods",
    "map",
    "filter",
    "reduce",
    "splice",
    "destructuring",
  ],
  prerequisites: [
    "arrays-and-objects/creating-arrays",
    "arrays-and-objects/changing-arrays",
    "arrays-and-objects/map-filter-find",
    "arrays-and-objects/reduce",
    "arrays-and-objects/sorting-and-searching",
    "arrays-and-objects/objects",
    "arrays-and-objects/destructuring-and-spread",
    "functions/parameters-and-return",
    "functions/function-expressions-and-arrows",
    "first-steps/strings",
  ],
  mode: "canvas",
  helpers: ["hoist/card"],
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a train ride playlist that your code manages.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "Arrays of objects, push and splice, swapping, map, filter and reduce.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished playlist manager and see how its parts fit together.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "canvas" },
    },
    {
      id: "lists-of-objects",
      title: "Lists of objects",
      summary: "Read an item of an array by its index, and a property of that item by its name.",
      kind: "concept",
      body: mdx("steps/04-lists-of-objects.mdx"),
      example: {
        files: {
          "main.js":
            'const shelf = [\n  { title: "Sea Glass", pages: 212 },\n  { title: "The Long Thaw", pages: 348 },\n  { title: "Kite Weather", pages: 190 },\n];\n\nconsole.log(shelf.length);\nconsole.log(shelf[0].title);\nconsole.log(shelf[2].pages);\nconsole.log(shelf[shelf.length - 1].title);\nconsole.log(shelf[0]);\n',
        },
        mode: "console",
      },
    },
    {
      id: "read-the-queue",
      title: "Read the queue",
      summary: "Count the tracks and show the one playing now and the one up next.",
      kind: "practice",
      body: mdx("steps/05-read-the-queue.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "count-the-tracks",
          text: "Set `trackCount` to the number of tracks in `playlist`, using the array's `length`.",
          checks: [
            {
              type: "value",
              name: "trackCount",
              expected: 6,
              message: "`trackCount` should be the number of tracks in the playlist.",
            },
            cardShows(
              { tracks: 6 },
              "The tracks row on the card should show how many tracks there are, as a number.",
            ),
          ],
          hints: [
            "Every array knows how many items it holds. You do not need to count them yourself.",
            "An [array](/reference/array) has a [length](/reference/length) property, read with a dot after the array's name. See the Lists of objects step.",
            "const trackCount = playlist.______;",
          ],
        },
        {
          id: "now-and-next",
          text: "Set `nowPlaying` to the title of the first track and `upNext` to the title of the second track.",
          checks: [
            cardShows(
              { nowPlaying: "Paper Lanterns" },
              "The now playing row should show the title of the first track in the playlist, as text.",
            ),
            cardShows(
              { upNext: "Slow Orbit" },
              "The up next row should show the title of the second track in the playlist, as text.",
            ),
          ],
          hints: [
            "First pick the track by its position, then pick its title from that track.",
            "The first item of an [array](/reference/array) is at [index](/reference/index) 0, not 1. Each item is an [object](/reference/object), so a dot and a [property](/reference/property) name read one of its values. See the Lists of objects step.",
            "const nowPlaying = playlist[_].title;\nconst upNext = playlist[_].______;",
          ],
        },
      ],
      filesAfter: files("after/read-the-queue"),
    },
    {
      id: "lines-of-text",
      title: "Lines of text",
      summary: "Turn every item into a line of text with map, then join the lines.",
      kind: "concept",
      body: mdx("steps/06-lines-of-text.mdx"),
      example: {
        files: {
          "main.js":
            'const shelf = [\n  { title: "Sea Glass", pages: 212 },\n  { title: "The Long Thaw", pages: 348 },\n  { title: "Kite Weather", pages: 190 },\n];\n\nconst lines = shelf.map((book, i) => `${i + 1}. ${book.title}`);\nconsole.log(lines);\nconsole.log(lines.join(" | "));\nconsole.log(lines.join("\\n"));\nconsole.log(shelf.length, lines.length);\n',
        },
        mode: "console",
      },
    },
    {
      id: "show-the-queue",
      title: "Show the queue",
      summary: "Number every track in the queue row with map and join.",
      kind: "practice",
      body: mdx("steps/07-show-the-queue.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "number-the-queue",
          text: 'Set `queue` to one numbered line per track, such as `1. Paper Lanterns`: map `playlist` to lines of text, then join them with `"\\n"`.',
          checks: [
            cardShows(
              {
                queue:
                  "1. Paper Lanterns\n2. Slow Orbit\n3. Copper Sky\n4. Night Ferry\n5. Static Bloom\n6. Low Tide",
              },
              "The queue row should show every track on its own line, numbered from 1, in playlist order.",
            ),
            uses("map", "Build the lines with `map`, so one function writes every line."),
          ],
          hints: [
            "The callback you pass to map can take a second parameter: the index of the item. The numbers on the card start at 1, and indexes start at 0.",
            "[map](/reference/array-map) calls your [callback](/reference/callback) once per item and collects what it returns into a new [array](/reference/array). `join` glues the items of an array into one string, with the text you pass between them. See the Lines of text step.",
            'const queue = playlist.map((track, i) => `${_____}. ${track._____}`).join("__");',
          ],
        },
      ],
      filesAfter: files("after/show-the-queue"),
    },
    {
      id: "adding-and-removing",
      title: "Adding and removing",
      summary:
        "Add to the end with push, find a position with findIndex and cut it out with splice.",
      kind: "concept",
      body: mdx("steps/08-adding-and-removing.mdx"),
      example: {
        files: {
          "main.js":
            'const shelf = [\n  { title: "Sea Glass", pages: 212 },\n  { title: "The Long Thaw", pages: 348 },\n  { title: "Kite Weather", pages: 190 },\n];\n\nshelf.push({ title: "Salt Roads", pages: 276 });\nconsole.log(shelf.length);\n\nconst where = shelf.findIndex((book) => book.title === "The Long Thaw");\nconsole.log(where);\nshelf.splice(where, 1);\nconsole.log(shelf.map((book) => book.title));\n\nconst missing = shelf.findIndex((book) => book.title === "Moon Garden");\nconsole.log(missing);\n',
        },
        mode: "console",
      },
    },
    {
      id: "change-the-queue",
      title: "Change the queue",
      summary: "Write removeTrack, take one track out, and push a new one onto the end.",
      kind: "practice",
      body: mdx("steps/09-change-the-queue.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "remove-a-track",
          text: "Write `removeTrack(list, title)` that finds the track with that title with `findIndex`, removes it with `splice` and returns `list`. Then call it to remove `Static Bloom` from `playlist`.",
          checks: [
            call(
              "removeTrack",
              [[A, B, C], "Birch"],
              [A, C],
              "`removeTrack` should remove the track whose title matches and return the list.",
            ),
            call(
              "removeTrack",
              [[A, B, C], "Nowhere"],
              [A, B, C],
              "When no track has that title, `removeTrack` should leave the list exactly as it was.",
            ),
            {
              type: "value",
              name: "playlist[4].title",
              expected: "Low Tide",
              message:
                "Static Bloom should be gone from `playlist`, so the track after it moves up one place.",
            },
          ],
          hints: [
            "Two steps: find the position of the track, then remove one item at that position. Think about what happens when the title is not there.",
            "`findIndex` returns the [index](/reference/index) of the first item for which your [callback](/reference/callback) returns true, or -1 when there is none. `splice(index, 1)` removes one item, but `splice(-1, 1)` would remove the last one, so check for -1 with an [if statement](/reference/if-statement) first. See the Adding and removing step.",
            'function removeTrack(list, title) {\n  const index = list.findIndex((track) => track.title === _____);\n  if (index !== __) {\n    list.splice(_____, _);\n  }\n  return list;\n}\n\nremoveTrack(playlist, "____________");',
          ],
        },
        {
          id: "add-a-track",
          text: "After the removal, push a new track onto the end of `playlist`: `Harbour Lights` by `Mira Vance`, 231 seconds long.",
          checks: [
            {
              type: "value",
              name: "playlist[5]",
              expected: { title: "Harbour Lights", artist: "Mira Vance", seconds: 231 },
              message:
                "The last track of `playlist` should be an object with the new title, artist and seconds, written like the others.",
            },
            cardShows({ tracks: 6 }, "The tracks row should count the new track too."),
          ],
          hints: [
            "Write the new track the same way as the tracks at the top of the file, with the same three property names.",
            "`push` adds an item to the end of an [array](/reference/array) and changes the array itself. The item here is an [object](/reference/object) literal with `title`, `artist` and `seconds`. See the Adding and removing step.",
            'playlist.____({ title: "______________", artist: "__________", seconds: ___ });',
          ],
        },
      ],
      filesAfter: files("after/change-the-queue"),
    },
    {
      id: "swapping-places",
      title: "Swapping places",
      summary: "Swap two items of an array, and guard against moving past either end.",
      kind: "concept",
      body: mdx("steps/10-swapping-places.mdx"),
      example: {
        files: {
          "main.js":
            'const colours = ["red", "green", "blue", "gold"];\n\nconst spare = colours[0];\ncolours[0] = colours[1];\ncolours[1] = spare;\nconsole.log(colours);\n\n[colours[2], colours[3]] = [colours[3], colours[2]];\nconsole.log(colours);\n\nfunction swapWithNext(list, index) {\n  if (index < list.length - 1) {\n    [list[index], list[index + 1]] = [list[index + 1], list[index]];\n  }\n  return list;\n}\n\nconsole.log(swapWithNext(colours, 1));\nconsole.log(swapWithNext(colours, 3));\n',
        },
        mode: "console",
      },
    },
    {
      id: "reorder",
      title: "Reorder the queue",
      summary: "Write moveUp and moveDown, then bring one track forward and send another back.",
      kind: "practice",
      body: mdx("steps/11-reorder.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "move-up",
          text: "Write `moveUp(list, index)` that swaps the track at `index` with the one before it and returns `list`, changing nothing when `index` is 0. Then use it twice to bring `Night Ferry` up to second place.",
          checks: [
            call(
              "moveUp",
              [[A, B, C], 2],
              [A, C, B],
              "`moveUp(list, 2)` should swap the third track with the second.",
            ),
            call(
              "moveUp",
              [[A, B, C], 0],
              [A, B, C],
              "`moveUp(list, 0)` should leave the list as it is, because the first track has nowhere to go.",
            ),
            cardShows(
              { nowPlaying: "Paper Lanterns", upNext: "Night Ferry" },
              "Night Ferry should be up next, with Paper Lanterns still playing now.",
            ),
          ],
          hints: [
            "Night Ferry starts at index 3. Each call moves it one place towards the front.",
            "Swap `list[index - 1]` and `list[index]`, either with a spare [variable](/reference/variable) or with one [destructuring](/reference/destructuring) line. Guard the swap with an [if statement](/reference/if-statement) so index 0 changes nothing. See the Swapping places step.",
            "function moveUp(list, index) {\n  if (index > _ && index < list.______) {\n    [list[index - 1], list[index]] = [list[_____], list[_________]];\n  }\n  return list;\n}\n\nmoveUp(playlist, _);\nmoveUp(playlist, _);",
          ],
        },
        {
          id: "move-down",
          text: "Write `moveDown(list, index)` that swaps the track at `index` with the one after it and returns `list`, changing nothing for the last track. Then use it to send `Copper Sky` to the end of the queue.",
          checks: [
            call(
              "moveDown",
              [[A, B, C], 0],
              [B, A, C],
              "`moveDown(list, 0)` should swap the first track with the second.",
            ),
            call(
              "moveDown",
              [[A, B, C], 2],
              [A, B, C],
              "`moveDown` on the last track should leave the list as it is, with no extra items.",
            ),
            cardShows(
              {
                queue:
                  "1. Paper Lanterns\n2. Night Ferry\n3. Slow Orbit\n4. Low Tide\n5. Harbour Lights\n6. Copper Sky",
              },
              "Copper Sky should be the last line of the queue, with the other tracks in the same order as before.",
            ),
          ],
          hints: [
            "Look at the queue on the card to find where Copper Sky is now. Each call moves it one place towards the end.",
            "It is `moveUp` the other way round: swap `list[index]` with `list[index + 1]`. The last [index](/reference/index) of a list is `list.length - 1`, and that track has nothing after it. See the Swapping places step.",
            "function moveDown(list, index) {\n  if (index >= 0 && index < list.length - _) {\n    [list[index], list[index + 1]] = [list[_________], list[_____]];\n  }\n  return list;\n}\n\nmoveDown(playlist, _);\nmoveDown(playlist, _);",
          ],
        },
      ],
      filesAfter: files("after/reorder"),
    },
    {
      id: "adding-up",
      title: "Adding up",
      summary: "Add up a property of every item with reduce, and write seconds as minutes.",
      kind: "concept",
      body: mdx("steps/12-adding-up.mdx"),
      example: {
        files: {
          "main.js":
            'const shelf = [\n  { title: "Sea Glass", pages: 212 },\n  { title: "The Long Thaw", pages: 348 },\n  { title: "Kite Weather", pages: 190 },\n];\n\nconst pages = shelf.reduce((sum, book) => sum + book.pages, 0);\nconsole.log(pages);\nconsole.log([].reduce((sum, book) => sum + book.pages, 0));\n\nconst minutes = 500;\nconst hours = Math.floor(minutes / 60);\nconst left = minutes % 60;\nconsole.log(hours, left);\nconsole.log(`${hours}h ${String(left).padStart(2, "0")}m`);\nconsole.log(String(7).padStart(2, "0"));\n',
        },
        mode: "console",
      },
    },
    {
      id: "total-time",
      title: "Total time",
      summary: "Add up the running time with reduce and show it as minutes and seconds.",
      kind: "practice",
      body: mdx("steps/13-total-time.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "total-seconds",
          text: "Write `totalSeconds(list)` that adds up the `seconds` of every track with `reduce`, and set `totalTime` to `totalSeconds(playlist)`.",
          checks: [
            call(
              "totalSeconds",
              [[A, B, C]],
              600,
              "`totalSeconds` should add up the seconds of every track in the list it is given.",
            ),
            call(
              "totalSeconds",
              [[]],
              0,
              "`totalSeconds([])` should return 0, because an empty list has no time in it.",
            ),
            uses("reduce", "Add the seconds up with `reduce`."),
          ],
          hints: [
            "Keep a running sum that starts at 0, and add one track's seconds to it at a time.",
            "[reduce](/reference/array-reduce) calls your [callback](/reference/callback) with the [accumulator](/reference/accumulator) so far and the next item, and keeps whatever it returns. The second argument to `reduce` is where the sum starts, and without it an empty list throws an error. See the Adding up step.",
            "function totalSeconds(list) {\n  return list.reduce((sum, track) => ___ + track._______, _);\n}\n\nconst totalTime = totalSeconds(________);",
          ],
        },
        {
          id: "format-time",
          text: "Write `formatTime(seconds)` that returns the time as minutes, a colon and two digits of seconds, such as `3:05`, and show `formatTime(totalSeconds(playlist))` in the total time row.",
          checks: [
            call(
              "formatTime",
              [185],
              "3:05",
              "`formatTime(185)` should return the minutes, a colon and the seconds left over.",
            ),
            call(
              "formatTime",
              [1378],
              "22:58",
              "`formatTime` should work for long times too, such as 1378 seconds.",
            ),
            call(
              "formatTime",
              [60],
              "1:00",
              "`formatTime` should always show two digits of seconds, even when there are none left over.",
            ),
            cardShows(
              { totalTime: "22:58" },
              "The total time row should show the formatted total.",
            ),
          ],
          hints: [
            "Whole minutes come from dividing by 60 and rounding down. The seconds left over come from the remainder.",
            '`Math.floor` rounds down and the [remainder](/reference/remainder) operator `%` gives what is left after dividing. `padStart(2, "0")` adds a 0 in front of a one-digit string. Build the answer with a [template literal](/reference/template-literal). See the Adding up step.',
            'function formatTime(seconds) {\n  const minutes = Math.floor(seconds / __);\n  const rest = seconds _ 60;\n  return `${minutes}:${String(____).padStart(_, "0")}`;\n}',
          ],
        },
      ],
      filesAfter: files("after/total-time"),
    },
    {
      id: "finding-the-longest",
      title: "Finding the longest",
      summary: "Keep the best item so far with reduce, and why sort changes the array it sorts.",
      kind: "concept",
      body: mdx("steps/14-finding-the-longest.mdx"),
      example: {
        files: {
          "main.js":
            'const shelf = [\n  { title: "Sea Glass", pages: 212 },\n  { title: "The Long Thaw", pages: 348 },\n  { title: "Kite Weather", pages: 190 },\n];\n\nconst thickest = shelf.reduce((best, book) => (book.pages > best.pages ? book : best));\nconsole.log(thickest.title);\n\nconst sorted = [...shelf].sort((a, b) => b.pages - a.pages);\nconsole.log(sorted[0].title, shelf[0].title);\n\nshelf.sort((a, b) => b.pages - a.pages);\nconsole.log(shelf[0].title);\n',
        },
        mode: "console",
      },
    },
    {
      id: "longest-track",
      title: "The longest track",
      summary: "Find the longest track without reordering the queue, and add times to the queue.",
      kind: "practice",
      body: mdx("steps/15-longest-track.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "find-the-longest",
          text: "Write `longestTrack(list)` that returns the track object with the most seconds, and show it in the longest row as the title followed by its time in brackets, such as `Night Ferry (5:05)`.",
          checks: [
            call(
              "longestTrack",
              [[A, B, C]],
              B,
              "`longestTrack` should return the whole track object with the most seconds.",
            ),
            call(
              "longestTrack",
              [[C, A]],
              C,
              "`longestTrack` should also work when the longest track comes first.",
            ),
            cardShows(
              { longest: "Night Ferry (5:05)" },
              "The longest row should show the title of the longest track, a space, then its time in round brackets.",
            ),
            {
              type: "value",
              name: "playlist[0].title",
              expected: "Paper Lanterns",
              message:
                "Finding the longest track should not change the order of the queue: Paper Lanterns should still play first.",
            },
          ],
          hints: [
            "Walk through the list once, keeping whichever track is longest so far.",
            "Call `reduce` with no start value, so the first track is the best so far. The [callback](/reference/callback) returns the longer of `best` and `track`. If you sort instead, sort a copy made with the [spread syntax](/reference/spread-syntax), `[...list]`, because `sort` changes the [array](/reference/array) it is called on. See the Finding the longest step.",
            "function longestTrack(list) {\n  return list.reduce((best, track) => (track.seconds > best._______ ? _____ : ____));\n}\n\nconst longestOne = longestTrack(playlist);\nconst longest = `${longestOne._____} (${formatTime(longestOne._______)})`;",
          ],
        },
        {
          id: "times-in-the-queue",
          text: "Add each track's time to its line in the queue, in brackets after the title, such as `1. Paper Lanterns (3:34)`.",
          checks: [
            cardShows(
              {
                queue:
                  "1. Paper Lanterns (3:34)\n2. Night Ferry (5:05)\n3. Slow Orbit (3:07)\n4. Low Tide (3:19)\n5. Harbour Lights (3:51)\n6. Copper Sky (4:02)",
              },
              "Every line of the queue should end with a space and the track's time in round brackets.",
            ),
          ],
          hints: [
            "Only the text that the map callback returns changes.",
            "Inside the [template literal](/reference/template-literal), call `formatTime` on the track's `seconds`. You can call a function inside `${...}`. See the Lines of text step.",
            "(track, i) => `${i + 1}. ${track.title} (${__________(track._______)})`",
          ],
        },
      ],
      filesAfter: files("after/longest-track"),
    },
    {
      id: "keeping-some",
      title: "Keeping some",
      summary: "Keep only the items that pass a test with filter, and chain it with map.",
      kind: "concept",
      body: mdx("steps/16-keeping-some.mdx"),
      example: {
        files: {
          "main.js":
            'const shelf = [\n  { title: "Sea Glass", pages: 212, genre: "fiction" },\n  { title: "The Long Thaw", pages: 348, genre: "history" },\n  { title: "Kite Weather", pages: 190, genre: "fiction" },\n];\n\nconst fiction = shelf.filter((book) => book.genre === "fiction");\nconsole.log(fiction.length, shelf.length);\nconsole.log(fiction.map((book) => book.title));\n\nconst poetry = shelf.filter((book) => book.genre === "poetry");\nconsole.log(poetry);\n',
        },
        mode: "console",
      },
    },
    {
      id: "spotlight",
      title: "Artist spotlight",
      summary: "Pick out one artist's tracks with filter and add two new rows to the card.",
      kind: "practice",
      body: mdx("steps/17-spotlight.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "tracks-by",
          text: "Write `tracksBy(list, artist)` that returns a new array of that artist's tracks with `filter`. Then add a `spotlight` row to the card: an array of the titles of Mira Vance's tracks.",
          checks: [
            call(
              "tracksBy",
              [[A, B, C], "Kilo"],
              [A, C],
              "`tracksBy` should return every track by the artist it is given, in order.",
            ),
            call(
              "tracksBy",
              [[A, B, C], "Nobody"],
              [],
              "`tracksBy` should return an empty array when no track is by that artist.",
            ),
            cardShows(
              { spotlight: ["Slow Orbit", "Harbour Lights"] },
              "The card should have a spotlight row holding an array of the titles of Mira Vance's tracks.",
            ),
          ],
          hints: [
            "Keep the tracks whose artist matches, then turn the tracks you kept into titles.",
            "[filter](/reference/array-filter) keeps the items for which the [callback](/reference/callback) returns true. Chain `map` after it to turn each track into its title. A new row is a new [property](/reference/property) in the object you pass to `render`. See the Keeping some step.",
            'function tracksBy(list, artist) {\n  return list.filter((track) => track.______ === ______);\n}\n\n  spotlight: tracksBy(playlist, "Mira Vance").map((track) => track._____),',
          ],
        },
        {
          id: "spotlight-time",
          text: "Add a `spotlightTime` row with the total time of Mira Vance's tracks, written like the total time row.",
          checks: [
            cardShows(
              { spotlightTime: "6:58" },
              "The spotlight time row should show the total time of Mira Vance's tracks, as minutes and seconds.",
            ),
          ],
          hints: [
            "You already have a function that adds up seconds and one that formats them.",
            "Pass the result of `tracksBy` straight into `totalSeconds`, and that result into `formatTime`. Each [return value](/reference/return-value) becomes the next call's argument.",
            'spotlightTime: __________(____________(tracksBy(playlist, "Mira Vance"))),',
          ],
        },
      ],
      filesAfter: files("after/spotlight"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "Arrays of objects, changing them in place, and map, filter and reduce.",
      kind: "recap",
      body: mdx("steps/18-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your playlist manager further.",
      kind: "recap",
      body: mdx("steps/19-next-steps.mdx"),
    },
  ],
  extensions: [
    "Write moveTo(list, from, to) that moves a track to any position with two splice calls, and use it instead of several moveUp calls.",
    "Add a short tracks row: the titles of every track under 3:30, longest first, without changing the queue.",
    "Count the tracks per artist into an object with reduce, and show the artist with the most tracks on the card.",
  ],
});
