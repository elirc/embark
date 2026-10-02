import { defineProject, files, mdx } from "@/lib/content/define";

/** Every practice step keeps the title comments, the import and the race course locked. */
const header = [{ file: "main.js", fromLine: 1, toLine: 8 }];

/**
 * `seed` fixes Math.random, so every run (preview and checks) rolls the same dice.
 * With seed 8 and `Math.floor(Math.random() * 6) + 1`, rolled in the order the steps teach:
 * Red alone rolls 1, 4, 2, 5, 4. With Blue rolling after Red each round, Red rolls 1, 2, 4,
 * 5, 4 and Blue rolls 4, 5, 3, 2 (and 1, when nothing stops the last round).
 */
const SEED = 8;

/** Lane colours as letters for `gridHasPattern`; `.` is an empty cell. */
const LEGEND = { C: "crimson", B: "royalblue", K: "black", G: "gold" };

const EMPTY_BLUE_LANE = "................K.....";
const FIRST_ROLL = [".C..............K.....", EMPTY_BLUE_LANE];
const RED_ALONE = [".C...C.C....C...C.....", EMPTY_BLUE_LANE];
const TWO_RUNNERS = [".C.C...C....C...C.....", "....B....B..B.BBK....."];
const RED_FIRST = [".C.C...C....C...C.....", "....B....B..B.B.K....."];
const CROWNED = [".C.C...C....C...G.....", "....B....B..B.B.K....."];

const RED_ALONE_LOG = [
  "Round 1: Red rolls 1 and moves to 1",
  "Round 2: Red rolls 4 and moves to 5",
  "Round 3: Red rolls 2 and moves to 7",
  "Round 4: Red rolls 5 and moves to 12",
  "Round 5: Red rolls 4 and moves to 16",
].join("\n");

const RACE_LOG = [
  "Round 1: Red rolls 1 and moves to 1",
  "Round 1: Blue rolls 4 and moves to 4",
  "Round 2: Red rolls 2 and moves to 3",
  "Round 2: Blue rolls 5 and moves to 9",
  "Round 3: Red rolls 4 and moves to 7",
  "Round 3: Blue rolls 3 and moves to 12",
  "Round 4: Red rolls 5 and moves to 12",
  "Round 4: Blue rolls 2 and moves to 14",
  "Round 5: Red rolls 4 and moves to 16",
].join("\n");

/** A helperCalls check: the lanes look like `rows`. */
const lanesShow = (rows: string[], message: string) => ({
  type: "helperCalls" as const,
  helper: "hoist/grid" as const,
  predicate: "gridHasPattern",
  args: [rows, LEGEND],
  message,
});

export default defineProject({
  slug: "dice-race",
  track: "decisions-and-loops",
  title: "Dice race",
  pitch:
    "Run a race between two runners, Red and Blue, who move by rolling a die. Nobody knows in advance how many rounds the race will take, so a while loop keeps it going until someone reaches the finish. You will roll random numbers, join two conditions with &&, leave the loop the moment the race is won with break, and announce the winner with if and else. Each runner leaves a footprint in its lane at every roll, so you can replay the whole race at a glance.",
  minutes: 150,
  access: "pro",
  concepts: ["while-loops", "random-numbers", "logical-operators", "break", "if-else", "counters"],
  prerequisites: [
    "first-steps/numbers",
    "decisions-and-loops/booleans-and-comparisons",
    "decisions-and-loops/if-else",
    "decisions-and-loops/logical-operators",
    "decisions-and-loops/while-loops",
    "decisions-and-loops/break-and-continue",
    "decisions-and-loops/tracing-loops",
  ],
  mode: "canvas",
  helpers: ["hoist/grid"],
  seed: SEED,
  initialFiles: files("files"),
  solutionFiles: files("solution"),
  steps: [
    {
      id: "welcome",
      title: "Welcome",
      summary: "Meet the project: a race decided by dice, run by a while loop.",
      kind: "intro",
      body: mdx("steps/01-welcome.mdx"),
    },
    {
      id: "what-you-will-learn",
      title: "What you will learn",
      summary: "Random numbers, while with two conditions, break, and if and else.",
      kind: "intro",
      body: mdx("steps/02-what-you-will-learn.mdx"),
    },
    {
      id: "what-you-are-building",
      title: "What you are building",
      summary: "Run the finished race and learn to read the lanes.",
      kind: "concept",
      body: mdx("steps/03-what-you-are-building.mdx"),
      example: { files: files("solution"), mode: "canvas" },
    },
    {
      id: "rolling-a-die",
      title: "Rolling a die",
      summary: "Turn Math.random into a whole number from 1 to 6.",
      kind: "concept",
      body: mdx("steps/04-rolling-a-die.mdx"),
      example: {
        files: {
          "main.js":
            "const raw = Math.random();\nconsole.log(raw);\nconsole.log(raw * 6);\nconsole.log(Math.floor(raw * 6));\nconsole.log(Math.floor(raw * 6) + 1);\n\nconst roll = Math.floor(Math.random() * 6) + 1;\nconsole.log(`A fresh roll: ${roll}`);\n",
        },
        mode: "console",
      },
    },
    {
      id: "first-roll",
      title: "The first roll",
      summary: "Roll once for Red, move Red forward and leave a footprint.",
      kind: "practice",
      body: mdx("steps/05-first-roll.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "roll-for-red",
          text: 'Declare `let redPos = 0;`. Roll a die into `const roll`, add it to `redPos`, colour cell `(redPos, 0)` `"crimson"` and print a line like `Red rolls 3 and moves to 3`.',
          checks: [
            lanesShow(
              FIRST_ROLL,
              "Red's lane should have one crimson footprint, in the cell Red moved to.",
            ),
            {
              type: "value",
              name: "redPos",
              expected: 1,
              message: "`redPos` should be 0 plus the number on the die.",
            },
            {
              type: "output",
              mode: "equals",
              expected: "Red rolls 1 and moves to 1",
              message: "The console should show the roll and Red's new position, as in the task.",
            },
          ],
          hints: [
            "Four lines: the roll, the move, the footprint and the message.",
            "Math.floor(Math.random() * 6) + 1 gives a whole number from 1 to 6. Add it to redPos with redPos = redPos + roll, a [reassignment](/reference/reassignment), which is why redPos needs let. See the Rolling a die step.",
            'let redPos = _;\n\nconst roll = Math.floor(Math.random() * _) + _;\nredPos = ______ + ____;\nsetCell(______, _, "crimson");\nconsole.log(`Red rolls ${____} and moves to ${______}`);',
          ],
        },
      ],
      filesAfter: files("after/first-roll"),
    },
    {
      id: "until-someone-arrives",
      title: "Until someone arrives",
      summary: "Use while when you do not know how many times a loop will run.",
      kind: "concept",
      body: mdx("steps/06-until-someone-arrives.mdx"),
      example: {
        files: {
          "main.js":
            "let total = 0;\nlet throws = 0;\n\nwhile (total < 20) {\n  throws++;\n  const roll = Math.floor(Math.random() * 6) + 1;\n  total = total + roll;\n  console.log(`Throw ${throws}: rolled ${roll}, total ${total}`);\n}\n\nconsole.log(`It took ${throws} throws to reach 20 or more.`);\n",
        },
        mode: "console",
      },
    },
    {
      id: "red-runs-alone",
      title: "Red runs alone",
      summary: "Keep rolling until Red reaches the finish, and count the rounds.",
      kind: "practice",
      body: mdx("steps/07-red-runs-alone.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "run-to-the-finish",
          text: "Put the roll, the move, the footprint and the message inside a `while` loop that keeps going while `redPos` is less than `finish`.",
          checks: [
            lanesShow(
              RED_ALONE,
              "Red's lane should show a footprint for every roll, from the start until Red reaches or passes the finish.",
            ),
            {
              type: "value",
              name: "redPos",
              expected: 16,
              message: "After the loop, `redPos` should be at or past the finish.",
            },
            {
              type: "structure",
              rule: "contains",
              construct: { is: "loop", kind: "while" },
              message: "Keep the race going with a while loop.",
            },
          ],
          hints: [
            "The four lines you wrote already make one round. Wrap them in a loop.",
            "A [while loop](/reference/while-loop) checks its condition before every pass, so it stops as soon as redPos is no longer less than finish. Here the roll itself moves Red on, so the loop always ends. See the Until someone arrives step.",
            "let redPos = 0;\n\nwhile (______ < ______) {\n  const roll = Math.floor(Math.random() * 6) + 1;\n  // ... move, footprint and message\n}",
          ],
        },
        {
          id: "count-the-rounds",
          text: "Declare `let round = 0;` before the loop, add one to it at the start of each pass, and start each message with the round, like `Round 1: Red rolls 3 and moves to 3`.",
          checks: [
            {
              type: "value",
              name: "round",
              expected: 5,
              message: "`round` should end up as the number of times the loop ran.",
            },
            {
              type: "output",
              mode: "equals",
              expected: RED_ALONE_LOG,
              message:
                "Every round should print one line that starts with the round number, in the format the task shows.",
            },
          ],
          hints: [
            "A counter needs three things: a start value before the loop, a ++ inside it, and somewhere to show it.",
            "Declare round with let before the loop, so it keeps its value from one pass to the next. Add one at the top of the block with the [increment](/reference/increment) operator, so the first round is round 1.",
            "let round = _;\n\nwhile (redPos < finish) {\n  round__;\n  // ...\n  console.log(`Round ${_____}: Red rolls ${roll} and moves to ${redPos}`);\n}",
          ],
        },
      ],
      filesAfter: files("after/red-runs-alone"),
    },
    {
      id: "two-conditions",
      title: "Two conditions",
      summary: "Join two tests with && so a loop stops when either one fails.",
      kind: "concept",
      body: mdx("steps/08-two-conditions.mdx"),
      example: {
        files: {
          "main.js":
            'let water = 10;\nlet sand = 9;\nlet scoops = 0;\n\nwhile (water > 0 && sand > 0) {\n  scoops++;\n  water = water - 3;\n  sand = sand - 2;\n  console.log(`Scoop ${scoops}: water ${water}, sand ${sand}`);\n}\n\nconsole.log(water > 0 ? "The sand ran out first." : "The water ran out first.");\n',
        },
        mode: "console",
      },
    },
    {
      id: "a-rival",
      title: "A rival",
      summary:
        "Add Blue, who rolls after Red every round, and stop when either reaches the finish.",
      kind: "practice",
      body: mdx("steps/09-a-rival.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "add-blue",
          text: 'Rename `roll` to `redRoll`. Add `let bluePos = 0;` and, after Red\'s turn in each round, give Blue the same four lines with `blueRoll`, row `1` and `"royalblue"`. Change the condition to `redPos < finish && bluePos < finish`.',
          checks: [
            lanesShow(
              TWO_RUNNERS,
              "Both lanes should have footprints, Red's in row 0 and Blue's in row 1, and the race should stop after the round in which a runner reaches the finish.",
            ),
            {
              type: "value",
              name: "bluePos",
              expected: 15,
              message: "`bluePos` should be where Blue ends up after the last round.",
            },
            {
              type: "output",
              mode: "contains",
              expected: "Round 5: Blue rolls 1 and moves to 15",
              message:
                "Blue's turns should print lines in the same format as Red's, with the name Blue.",
            },
          ],
          hints: [
            "Copy Red's four lines, paste them under Red's turn and change every red name and number to Blue's.",
            "Two const declarations with the same name in one block are not allowed, so each runner needs its own roll name. The [logical operator](/reference/logical-operator) && is true only when both sides are true, so the loop stops as soon as either runner reaches the finish. See the Two conditions step.",
            'while (______ < finish && _______ < finish) {\n  round++;\n  // ... Red\'s turn with redRoll\n  const blueRoll = Math.floor(Math.random() * 6) + 1;\n  bluePos = _______ + ________;\n  setCell(_______, _, "royalblue");\n  console.log(`Round ${round}: Blue rolls ${________} and moves to ${_______}`);\n}',
          ],
        },
      ],
      filesAfter: files("after/a-rival"),
    },
    {
      id: "leaving-early",
      title: "Leaving early",
      summary: "Stop a loop in the middle of a pass with break.",
      kind: "concept",
      body: mdx("steps/10-leaving-early.mdx"),
      example: {
        files: {
          "main.js":
            'let floor = 0;\n\nwhile (floor < 10) {\n  floor++;\n  console.log(`The lift reaches floor ${floor}`);\n  if (floor === 4) {\n    console.log("Someone is waiting here. Doors open.");\n    break;\n  }\n  console.log("Nobody here. Going up.");\n}\n\nconsole.log(`The lift stopped at floor ${floor}`);\n',
        },
        mode: "console",
      },
    },
    {
      id: "photo-finish",
      title: "Photo finish",
      summary: "End the race the moment Red crosses, so Blue does not take an extra turn.",
      kind: "practice",
      body: mdx("steps/11-photo-finish.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "stop-at-the-line",
          text: "Right after Red's message, add an `if` that runs `break` when `redPos` has reached `finish`.",
          checks: [
            lanesShow(
              RED_FIRST,
              "Blue should not move in the round in which Red reaches the finish, so Blue's last footprint is from the round before.",
            ),
            {
              type: "value",
              name: "bluePos",
              expected: 14,
              message: "`bluePos` should stay where Blue was before Red crossed the finish.",
            },
            {
              type: "output",
              mode: "equals",
              expected: RACE_LOG,
              message:
                "The console should end with Red's last move, with no line for Blue after Red reaches the finish.",
            },
          ],
          hints: [
            "The new if goes between Red's turn and Blue's turn, inside the loop.",
            "[break](/reference/break) leaves the loop straight away, skipping the rest of the block and the condition check. Reached means at or past, so compare with >=. See the Leaving early step.",
            "console.log(`Round ${round}: Red rolls ${redRoll} and moves to ${redPos}`);\nif (______ >= ______) {\n  _____;\n}",
          ],
        },
      ],
      filesAfter: files("after/photo-finish"),
    },
    {
      id: "after-the-loop",
      title: "After the loop",
      summary: "Find out why a loop ended with if and else.",
      kind: "concept",
      body: mdx("steps/12-after-the-loop.mdx"),
      example: {
        files: {
          "main.js":
            "let fuel = 9;\nlet distance = 0;\n\nwhile (fuel > 0 && distance < 50) {\n  fuel = fuel - 1;\n  distance = distance + 7;\n}\n\nif (distance >= 50) {\n  console.log(`Arrived with ${fuel} fuel left.`);\n} else {\n  console.log(`Out of fuel after ${distance} km.`);\n}\n",
        },
        mode: "console",
      },
    },
    {
      id: "announce-the-winner",
      title: "Announce the winner",
      summary: "Name the winner after the loop and crown their finish cell in gold.",
      kind: "practice",
      body: mdx("steps/13-announce-the-winner.mdx"),
      readOnly: header,
      tasks: [
        {
          id: "name-the-winner",
          text: 'After the loop, declare `let winner = "";`. Use `if` and `else` to set it to `"Red"` when `redPos` has reached `finish` and to `"Blue"` otherwise, then print a line like `Blue wins after 7 rounds!`.',
          checks: [
            {
              type: "value",
              name: "winner",
              expected: "Red",
              message: "`winner` should hold the name of the runner who reached the finish.",
            },
            {
              type: "output",
              mode: "contains",
              expected: "Red wins after 5 rounds!",
              message:
                "The last line should name the winner and the number of rounds, in the format the task shows.",
            },
          ],
          hints: [
            "The if goes after the loop's closing curly bracket, not inside the loop.",
            "When the loop ends, at most one runner can have reached the finish, so testing one of them with an [if statement](/reference/if-statement) is enough: if not Red, then Blue. See the After the loop step.",
            'let winner = "";\nif (______ >= ______) {\n  winner = "___";\n} else {\n  winner = "____";\n}\nconsole.log(`${______} wins after ${_____} rounds!`);',
          ],
        },
        {
          id: "crown-the-winner",
          text: 'In the same `if` and `else`, colour the winner\'s finish cell `"gold"`: cell `(finish, 0)` for Red, or `(finish, 1)` for Blue.',
          checks: [
            lanesShow(
              CROWNED,
              "The finish cell in the winner's lane should be gold, and the loser's finish cell should stay black.",
            ),
          ],
          hints: [
            "Each branch of the if needs one more line.",
            "setCell paints over whatever colour a cell already has, so the black finish cell can become gold. The row decides the lane: 0 for Red and 1 for Blue, with one setCell in each [branch](/reference/branch).",
            'if (redPos >= finish) {\n  winner = "Red";\n  setCell(______, _, "____");\n} else {\n  winner = "Blue";\n  setCell(______, _, "____");\n}',
          ],
        },
      ],
      filesAfter: files("after/announce-the-winner"),
    },
    {
      id: "what-you-learned",
      title: "What you learned",
      summary: "Random rolls, while with two conditions, break, and a winner.",
      kind: "recap",
      body: mdx("steps/14-what-you-learned.mdx"),
    },
    {
      id: "next-steps",
      title: "Next steps",
      summary: "Ideas for taking your race further.",
      kind: "recap",
      body: mdx("steps/15-next-steps.mdx"),
    },
  ],
  extensions: [
    "Add a third runner, Green, in a third lane, and let the winner check cover all three with else if.",
    "Give every runner a bonus: rolling a 6 means rolling again in the same turn, which needs a loop inside the loop.",
    "Count how many sixes were rolled in the whole race and print the total at the end.",
  ],
});
