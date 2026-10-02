import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "fetch",
  title: "fetch",
  definition:
    "The built-in function that sends an [HTTP request](/reference/http-request): `fetch(url)` returns a promise of a [Response object](/reference/response-object). It fulfils whenever the server answers, even with a 404 or 500, and rejects only when no answer arrives, for example when the network is down. In Hoist, paths that start with `/` go to the practice API.",
  example: {
    files: {
      "main.js":
        'import "hoist/api"; // switches on the practice data\n\nconst response = await fetch("/cities?q=li");\nconsole.log(response.ok, response.status);\nconsole.log(await response.json());\n',
    },
    mode: "console",
  },
  mistakes: [
    "Forgetting `await`, so `response` is a promise and `response.json` is undefined.",
    "Expecting a 404 to land in `catch`. Check `response.ok` and throw yourself.",
    "Forgetting the second await: the body needs `await response.json()`.",
  ],
  lessons: ["async/fetching-data"],
});
