import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "nested-loop",
  title: "Nested loop",
  definition:
    "A loop inside the block of another loop. The inner loop runs all of its iterations for every single iteration of the outer loop, so 3 outer times 4 inner iterations make 12 in total. Nested loops visit every row and column of a grid.",
  example: {
    files: {
      "main.js":
        'for (let row = 1; row <= 3; row++) {\n  let line = "";\n  for (let col = 1; col <= 4; col++) {\n    line += "#";\n  }\n  console.log(line);\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Giving the inner and outer counters the same name, which makes the code hard to read.",
    "Declaring a row's accumulator outside the outer loop, so it is never reset for the next row.",
  ],
  lessons: ["decisions-and-loops/nested-loops"],
});
