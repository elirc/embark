import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "retry",
  title: "Retry (request)",
  definition:
    "Sending a failed request again, in the hope that the problem was temporary. Retry network errors and server statuses such as 503 or 429, never mistakes in the request itself such as 400 or 404. Wait between attempts (see [exponential backoff](/reference/exponential-backoff)) and stop after a fixed number of tries.",
  example: {
    files: {
      "main.js":
        'import { getStations, simulate } from "hoist/api";\n\nsimulate({ status: 503, times: 1 }); // the first answer is 503\nfor (let attempt = 1; attempt <= 3; attempt++) {\n  try {\n    const stations = await getStations();\n    console.log(`Attempt ${attempt} worked: ${stations.length} stations`);\n    break;\n  } catch (error) {\n    console.log(`Attempt ${attempt} failed with ${error.status}`);\n  }\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Retrying forever. Always cap the number of attempts and report the last error.",
    "Retrying without waiting, which hammers a server that is already struggling.",
    "Retrying a 404, which will fail the same way every time.",
  ],
  lessons: ["async/loading-retries-cancellation"],
});
