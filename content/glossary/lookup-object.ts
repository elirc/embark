import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "lookup-object",
  title: "Lookup object",
  definition:
    "An object (or a Map) that pairs each possible input with its answer, so one property read replaces a long `if...else` or `switch` chain. Adding a case means adding a line of data instead of another branch.",
  example: {
    files: {
      "main.js":
        'const SOUND_BY_ANIMAL = {\n  cat: "meow",\n  cow: "moo",\n  duck: "quack",\n};\n\nfunction soundOf(animal) {\n  return SOUND_BY_ANIMAL[animal] ?? "...";\n}\n\nconsole.log(soundOf("cow"), soundOf("fish"));\n',
    },
    mode: "console",
  },
  mistakes: [
    "Forgetting the fallback for an input that is not in the object, so the function returns `undefined`.",
    "Using dot notation with a variable (`SOUND_BY_ANIMAL.animal`) instead of brackets (`SOUND_BY_ANIMAL[animal]`).",
  ],
  lessons: ["debugging-and-testing/refactoring"],
});
