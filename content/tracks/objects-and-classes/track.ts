import { defineTrack } from "@/lib/content/define";

export default defineTrack({
  slug: "objects-and-classes",
  title: "Objects in depth and classes",
  order: 7,
  summary:
    "See how this and prototypes really work, then model things with classes, inheritance and composition.",
  outcomes: [
    "Predict what this refers to in any call",
    "Explain the prototype chain and how classes build on it",
    "Write classes with methods, getters, setters, private fields and statics",
    "Choose between inheritance and composition, and copy data without surprises",
  ],
  lessons: [
    "this",
    "prototypes",
    "classes",
    "methods-getters-setters",
    "inheritance",
    "private-and-static",
    "composition",
    "immutability",
  ],
  projects: ["library-desk", "particle-fountain"],
  draft: true,
});
