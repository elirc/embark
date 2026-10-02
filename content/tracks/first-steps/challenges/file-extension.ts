import { defineChallenge } from "@/lib/content/define";

export default defineChallenge({
  id: "file-extension",
  track: "first-steps",
  title: "File extension",
  difficulty: "medium",
  access: "free",
  concepts: ["strings", "string-methods", "slicing", "indexes"],
  statement: `A file name usually ends with an **extension**: the letters after the last dot, which say what kind of file it is.

Finish the function \`extension(fileName)\` so it returns the extension, without the dot.

| Call | Returns |
| --- | --- |
| \`extension("photo.png")\` | \`"png"\` |
| \`extension("notes.txt")\` | \`"txt"\` |
| \`extension("backup.tar.gz")\` | \`"gz"\` |

Every file name has at least one dot. Keep the capitals as they are.

\`indexOf\` finds the first match. Strings also have \`lastIndexOf\`, which works the same way but finds the **last** match.`,
  functionName: "extension",
  starter:
    "function extension(fileName) {\n  // Find the last dot and return everything after it.\n  return fileName;\n}\n",
  visibleTests: [
    { args: ["photo.png"], expected: "png" },
    { args: ["notes.txt"], expected: "txt" },
    { args: ["backup.tar.gz"], expected: "gz" },
  ],
  hiddenTests: [
    { args: ["README.md"], expected: "md", label: "capitals before the dot" },
    {
      args: ["trip.to.the.coast.JPG"],
      expected: "JPG",
      label: "many dots and a capital extension",
    },
    { args: [".env"], expected: "env", label: "a name that starts with the dot" },
    { args: ["archive."], expected: "", label: "nothing after the dot" },
  ],
  solution:
    'function extension(fileName) {\n  const dot = fileName.lastIndexOf(".");\n  return fileName.slice(dot + 1);\n}\n',
  explanation: `\`fileName.lastIndexOf(".")\` gives the position of the last dot. The extension starts one character after it, so \`slice(dot + 1)\` cuts from there to the end.

\`indexOf\` would find the **first** dot, which gives the wrong answer for names such as \`"backup.tar.gz"\`. When nothing follows the dot, \`slice\` starts at the very end and gives back \`""\`.`,
  alternative: {
    code: 'function extension(fileName) {\n  return fileName.slice(fileName.lastIndexOf(".")).slice(1);\n}\n',
    note: 'Slicing from the dot keeps the dot, as in ".gz". A second slice(1) then drops the first character. It is the same idea in two cuts instead of adding 1 to the position.',
  },
});
