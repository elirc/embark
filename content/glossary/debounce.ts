import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "debounce",
  title: "Debounce",
  definition:
    "Waiting until a burst of events has stopped before reacting, so that one action runs instead of many. A debounced search box restarts a short [timer](/reference/timer) on every key press and only searches when the typing pauses.",
  example: {
    files: {
      "main.js":
        "// Key presses at these times (ms). A search runs 300 ms after the last press of a burst.\nconst presses = [0, 100, 250, 900, 950];\nconst wait = 300;\nconst searches = [];\nfor (let i = 0; i < presses.length; i++) {\n  const next = presses[i + 1];\n  if (next === undefined || next - presses[i] >= wait) {\n    searches.push(presses[i] + wait);\n  }\n}\nconsole.log(searches); // [550, 1250]: two searches instead of five\n",
    },
    mode: "console",
  },
  mistakes: [
    "Starting a new timer on every event without clearing the old one, so every event still runs the action, only later.",
    "Debouncing something that must happen at least every so often: someone who never stops typing never gets results unless there is also a maximum wait.",
  ],
  lessons: [],
});
