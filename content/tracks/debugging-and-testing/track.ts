import { defineTrack } from "@/lib/content/define";

export default defineTrack({
  slug: "debugging-and-testing",
  title: "Debugging, testing and clean code",
  order: 9,
  summary:
    "Find bugs with a method, prove code works with tests, and leave every file clearer than you found it.",
  outcomes: [
    "Debug with a repeatable method and read stack traces quickly",
    "Write tests first and let them guide a design",
    "Refactor safely with tests as a safety net",
    "Validate inputs, defend against bad data and reason about performance",
  ],
  lessons: [
    "debugging-method",
    "stack-traces",
    "first-tests",
    "test-driven-development",
    "naming-and-readability",
    "refactoring",
    "validation-and-defensive-code",
    "performance-and-big-o",
  ],
  projects: ["test-the-cart", "rescue-the-script", "car-park-bugs"],
});
