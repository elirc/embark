import { defineTrack } from "@/lib/content/define";

export default defineTrack({
  slug: "the-dom",
  title: "The DOM",
  order: 5,
  summary:
    "Make web pages react: select elements, change them, listen for events and render from state.",
  outcomes: [
    "Find elements on a page and change their text, attributes and classes",
    "Create and remove elements and respond to clicks, input and form submission",
    "Use bubbling, timers and animation frames to build smooth interactions",
    "Keep state in one place, save it with localStorage and render the page from it",
  ],
  lessons: [
    "page-as-a-tree",
    "selecting-elements",
    "text-attributes-classes",
    "creating-and-removing",
    "events",
    "forms-and-validation",
    "bubbling-and-delegation",
    "timers-and-animation",
    "local-storage",
    "rendering-from-state",
  ],
  projects: ["colour-mixer", "todo-list", "flashcard-quiz", "memory-match", "seat-picker"],
});
