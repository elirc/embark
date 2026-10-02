import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "http-request",
  title: "HTTP request",
  definition:
    "A message your program sends to a server over the web, naming an address and a method: GET asks for data, POST sends new data. The server replies with a response that has a [status code](/reference/http-status) and usually a body. In JavaScript you send one with [`fetch`](/reference/fetch).",
  example: {
    files: {
      "main.js":
        'import "hoist/api"; // switches on the practice data\n\nconst response = await fetch("/stations");\nconsole.log("Status:", response.status);\nconst stations = await response.json();\nconsole.log("First station:", stations[0].name);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Expecting the answer at once. A request takes time, so `fetch` gives back a promise.",
    "Sending a request to a typo'd address and reading the body without checking the status first.",
  ],
  lessons: ["async/fetching-data"],
});
