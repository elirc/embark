import { defineTrack } from "@/lib/content/define";

export default defineTrack({
  slug: "algorithms",
  title: "Algorithms and data structures",
  order: 10,
  summary:
    "Learn the patterns behind interview and real-world problems, from two pointers to trees and graphs.",
  outcomes: [
    "Break a problem down with a repeatable method before writing code",
    "Apply two pointers, sliding windows and hash maps to array and string problems",
    "Build and use stacks, queues, linked lists, trees and graphs",
    "Implement and compare sorting algorithms, binary search and backtracking",
  ],
  lessons: [
    "problem-solving-method",
    "string-and-array-patterns",
    "two-pointers-and-sliding-windows",
    "hash-maps",
    "stacks-and-queues",
    "linked-lists",
    "backtracking",
    "sorting-algorithms",
    "binary-search",
    "trees-and-graphs",
  ],
  projects: ["sorting-visualizer", "maze-solver"],
  draft: true,
});
