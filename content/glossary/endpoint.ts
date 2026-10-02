import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "endpoint",
  title: "API endpoint",
  definition:
    "One address of an API (a server that hands out data to programs), such as `https://api.hoist.test/tides`. Each endpoint answers one kind of request. Extra details go in the query string after `?`, as in `/tides?station=harbor`.",
  example: {
    files: {
      "main.js":
        'import "hoist/api"; // switches on the practice data\n\nconst response = await fetch("/tides?station=north-point");\nconst table = await response.json();\nconsole.log(table.name, table.date);\n',
    },
    mode: "console",
  },
  mistakes: [
    "Forgetting the `?` before the query string, or using a second `?` instead of `&` to add another detail.",
    "Building the address by hand with stray spaces, so the endpoint does not match.",
  ],
  lessons: ["async/fetching-data"],
});
