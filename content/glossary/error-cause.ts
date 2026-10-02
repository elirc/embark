import { defineTerm } from "@/lib/content/define";

export default defineTerm({
  slug: "error-cause",
  title: "Error cause",
  definition:
    'The original error kept inside a clearer one. Pass it as an option when you throw the new error, `new Error("Could not load the profile", { cause: error })`, and read it back later as `error.cause`. The message says what failed in your program\'s words; the cause says why.',
  example: {
    files: {
      "main.js":
        'function readProfile(text) {\n  try {\n    return JSON.parse(text);\n  } catch (error) {\n    throw new Error("The profile is not valid JSON", { cause: error });\n  }\n}\n\ntry {\n  readProfile("{ name: Ada }");\n} catch (error) {\n  console.log(error.message);\n  console.log("Because of a", error.cause.name);\n}\n',
    },
    mode: "console",
  },
  mistakes: [
    "Throwing a new error without the cause, so the details of the original problem are lost.",
    "Writing `cause` as a second plain argument, as in `new Error(message, error)`. It must sit inside an object: `{ cause: error }`.",
  ],
  lessons: ["modern-javascript/error-types"],
});
