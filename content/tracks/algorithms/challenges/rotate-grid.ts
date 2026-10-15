import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "rotate-grid",
  track: "algorithms",
  title: "Rotate a picture",
  difficulty: "medium",
  access: "pro",
  concepts: ["grids", "nested-loops", "index-arithmetic", "strings"],
  statement: `A tiny pixel editor stores a picture as an array of rows, each row a string with one character per pixel. Write \`rotateGrid(grid)\` that returns the picture turned **90 degrees clockwise**, in the same format.

The picture does not have to be square. A picture with 2 rows of 3 pixels becomes 3 rows of 2 pixels:

\`\`\`text
abc        da
def   ->   eb
           fc
\`\`\`

The first new row is the old **first column**, read from the **bottom up**.

| Call | Returns |
| --- | --- |
| \`rotateGrid(["abc", "def"])\` | \`["da", "eb", "fc"]\` |
| \`rotateGrid(["12", "34"])\` | \`["31", "42"]\` |
| \`rotateGrid(["#..", "#..", "###"])\` | \`["###", "#..", "#.."]\` |

Constraints: up to 300 rows of up to 300 characters; every row has the same length. An empty picture (\`[]\`) gives \`[]\`. Return new strings; do not change \`grid\`.`,
  functionName: "rotateGrid",
  starter: `function rotateGrid(grid) {
  const rotated = [];
  for (let col = 0; col < grid[0].length; col += 1) {
    let row = "";
    for (let r = 0; r < grid.length; r += 1) {
      row += grid[r][col];
    }
    rotated.push(row);
  }
  return rotated;
}
`,
  visibleTests: [
    { args: [["abc", "def"]], expected: ["da", "eb", "fc"] },
    { args: [["12", "34"]], expected: ["31", "42"] },
    { args: [["#..", "#..", "###"]], expected: ["###", "#..", "#.."] },
  ],
  hiddenTests: [
    { args: [[]], expected: [], label: "an empty picture" },
    { args: [["x"]], expected: ["x"], label: "a single pixel" },
    { args: [["abcd"]], expected: ["a", "b", "c", "d"], label: "a single row" },
    { args: [["a", "b", "c"]], expected: ["cba"], label: "a single column" },
    {
      args: [["#...", "##..", "###.", "####"]],
      expected: ["####", "###.", "##..", "#..."],
      label: "a 4 by 4 staircase",
    },
  ],
  solution: `function rotateGrid(grid) {
  if (grid.length === 0) {
    return [];
  }
  const rotated = [];
  for (let col = 0; col < grid[0].length; col += 1) {
    let row = "";
    for (let r = grid.length - 1; r >= 0; r -= 1) {
      row += grid[r][col];
    }
    rotated.push(row);
  }
  return rotated;
}
`,
  explanation: `Work out where each pixel goes before writing loops. Turning clockwise, the **left column** becomes the **top row**, and the bottom-left pixel ends up at the top-left. So new row number \`col\` is old column \`col\`, read from the last row up to the first.

The starter read each column from the **top** down. That is a **transpose**: it flips the picture over its diagonal, a mirror image of the right answer. Changing the inner loop to count \`r\` down from \`grid.length - 1\` to \`0\` turns the mirror into a rotation.

Two edge cases come from the shape:

- An empty picture has no \`grid[0]\`, so it needs its own early return (the starter crashed with a TypeError there).
- A picture with R rows and C columns gives C rows of R characters, which the loops handle without any special case.

**Complexity:** every pixel is copied once, so O(R × C) time and O(R × C) memory for the new picture. You cannot do better: each pixel must move.`,
  alternative: {
    code: `function rotateGrid(grid) {
  if (grid.length === 0) {
    return [];
  }
  const columns = [...grid[0]].map((_, col) => grid.map((row) => row[col]));
  return columns.map((column) => column.reverse().join(""));
}
`,
    note: "Rotation = transpose, then reverse each new row. The map builds every column as an array of characters (the transpose); reversing each one and joining it gives the rotated rows. A common two-step recipe, also O(R × C).",
  },
});
