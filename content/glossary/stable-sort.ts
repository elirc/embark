import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "stable-sort",
  title: "Stable sort",
  definition:
    "A sort that keeps items which compare as equal in the order they had before. Sorting people by age with a stable sort keeps people of the same age in their original order. JavaScript's built-in `sort` is guaranteed to be stable.",
  example: {
    files: {
      "main.js":
        'const people = [\n  { name: "Ines", age: 31 },\n  { name: "Tom", age: 25 },\n  { name: "Ravi", age: 31 },\n];\npeople.sort((a, b) => a.age - b.age);\nconsole.log(people.map((p) => p.name).join(" "));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Assuming every sorting method is stable; selection sort and a simple quicksort are not.",
    "Sorting by a second field first and the main field second with an unstable sort, which loses the first ordering.",
  ],
  lessons: ["algorithms/sorting-algorithms"],
});
