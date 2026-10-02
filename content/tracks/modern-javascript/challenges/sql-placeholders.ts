import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call buildQueries. Leave it as it is.
function buildQueries(name, ids, minAge) {
  const byName = sql\`SELECT * FROM users WHERE name = \${name}\`;
  const byIds = sql\`SELECT * FROM users WHERE id IN (\${ids}) AND age >= \${minAge}\`;
  const adults = sql\`age >= \${minAge}\`;
  const combined = sql\`SELECT name FROM users WHERE name = \${name} AND \${adults}\`;
  return { byName, byIds, combined };
}
`;

export default defineChallenge({
  id: "sql-placeholders",
  track: "modern-javascript",
  title: "Safe queries with a tag",
  difficulty: "hard",
  access: "pro",
  concepts: ["tagged-templates", "rest-parameters", "array-is-array", "replace", "security"],
  statement:
    "Programs talk to databases in a language called SQL. Gluing user input straight into the query text is dangerous: a name like `x' OR '1'='1` can change what the query means. The safe way is to send the text with numbered **placeholders** (`$1`, `$2`, ...) and the values in a separate list, so the database never reads a value as part of the query.\n\n" +
    "Write a tag function `sql(strings, ...values)` that builds that pair, `{ text, values }`, from a template such as `` sql`SELECT * FROM users WHERE name = ${name}` ``." +
    `

\`\`\`js
const name = "Ada";
sql\`SELECT * FROM users WHERE name = \${name}\`;
// { text: "SELECT * FROM users WHERE name = $1", values: ["Ada"] }
\`\`\`

The rules, for each \`\${...}\` value in turn:

1. **A plain value** (text, number, boolean, \`null\`) is added to the end of \`values\`, and the text gets a placeholder with its position: \`$1\` for the first value in the list, \`$2\` for the second, and so on.
2. **An array** adds **each item** as its own value, and the text gets their placeholders joined by \`", "\`: \`[3, 7]\` becomes \`$1, $2\`. An empty array becomes the text \`NULL\` and adds no values.
3. **A query object** made by \`sql\` itself (an object with a \`text\` string and a \`values\` array) is a piece of query. Its values are added to the list, and its text goes in with its placeholders **renumbered** to their new positions.

The starter includes \`buildQueries(name, ids, minAge)\`, which builds three queries with your tag and returns them. The tests call \`buildQueries\`. Leave it as it is.

\`\`\`js
buildQueries("Ada", [3, 7], 18);
// {
//   byName: { text: "SELECT * FROM users WHERE name = $1", values: ["Ada"] },
//   byIds: { text: "SELECT * FROM users WHERE id IN ($1, $2) AND age >= $3", values: [3, 7, 18] },
//   combined: { text: "SELECT name FROM users WHERE name = $1 AND age >= $2", values: ["Ada", 18] },
// }
\`\`\`

In \`combined\`, the piece \`adults\` was \`{ text: "age >= $1", values: [18] }\` on its own. Inside \`combined\`, \`"Ada"\` already holds \`$1\`, so the piece's \`$1\` becomes \`$2\`.`,
  functionName: "buildQueries",
  starter: `function sql(strings, ...values) {
  let text = strings[0];
  for (let i = 0; i < values.length; i++) {
    text += "$" + (i + 1) + strings[i + 1];
  }
  return { text, values };
}
${DRIVER}`,
  visibleTests: [
    {
      args: ["Ada", [3, 7], 18],
      expected: {
        byName: { text: "SELECT * FROM users WHERE name = $1", values: ["Ada"] },
        byIds: {
          text: "SELECT * FROM users WHERE id IN ($1, $2) AND age >= $3",
          values: [3, 7, 18],
        },
        combined: {
          text: "SELECT name FROM users WHERE name = $1 AND age >= $2",
          values: ["Ada", 18],
        },
      },
    },
    {
      args: ["Bo", [], 21],
      expected: {
        byName: { text: "SELECT * FROM users WHERE name = $1", values: ["Bo"] },
        byIds: { text: "SELECT * FROM users WHERE id IN (NULL) AND age >= $1", values: [21] },
        combined: {
          text: "SELECT name FROM users WHERE name = $1 AND age >= $2",
          values: ["Bo", 21],
        },
      },
    },
  ],
  hiddenTests: [
    {
      args: ["x' OR '1'='1", [1], 30],
      expected: {
        byName: { text: "SELECT * FROM users WHERE name = $1", values: ["x' OR '1'='1"] },
        byIds: { text: "SELECT * FROM users WHERE id IN ($1) AND age >= $2", values: [1, 30] },
        combined: {
          text: "SELECT name FROM users WHERE name = $1 AND age >= $2",
          values: ["x' OR '1'='1", 30],
        },
      },
      label: "quotes in a value never reach the text",
    },
    {
      args: ["Kim", [4, 5, 6, 7, 8, 9, 10, 11, 12, 13], 0],
      expected: {
        byName: { text: "SELECT * FROM users WHERE name = $1", values: ["Kim"] },
        byIds: {
          text: "SELECT * FROM users WHERE id IN ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10) AND age >= $11",
          values: [4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 0],
        },
        combined: {
          text: "SELECT name FROM users WHERE name = $1 AND age >= $2",
          values: ["Kim", 0],
        },
      },
      label: "ten ids: placeholders with two digits",
    },
    {
      args: ["Lee", [2, 2], 40],
      expected: {
        byName: { text: "SELECT * FROM users WHERE name = $1", values: ["Lee"] },
        byIds: {
          text: "SELECT * FROM users WHERE id IN ($1, $2) AND age >= $3",
          values: [2, 2, 40],
        },
        combined: {
          text: "SELECT name FROM users WHERE name = $1 AND age >= $2",
          values: ["Lee", 40],
        },
      },
      label: "repeated ids still get their own placeholders",
    },
    {
      args: [null, ["a", "b", "c"], 65],
      expected: {
        byName: { text: "SELECT * FROM users WHERE name = $1", values: [null] },
        byIds: {
          text: "SELECT * FROM users WHERE id IN ($1, $2, $3) AND age >= $4",
          values: ["a", "b", "c", 65],
        },
        combined: {
          text: "SELECT name FROM users WHERE name = $1 AND age >= $2",
          values: [null, 65],
        },
      },
      label: "null is a value like any other",
    },
  ],
  solution: `function isQuery(value) {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof value.text === "string" &&
    Array.isArray(value.values)
  );
}

function sql(strings, ...inputs) {
  const values = [];
  const placeholder = (value) => {
    values.push(value);
    return "$" + values.length;
  };

  let text = strings[0];
  inputs.forEach((input, i) => {
    let part;
    if (Array.isArray(input)) {
      part = input.length === 0 ? "NULL" : input.map((item) => placeholder(item)).join(", ");
    } else if (isQuery(input)) {
      const offset = values.length;
      values.push(...input.values);
      part = input.text.replace(/\\$(\\d+)/g, (match, digits) => "$" + (Number(digits) + offset));
    } else {
      part = placeholder(input);
    }
    text += part + strings[i + 1];
  });
  return { text, values };
}
${DRIVER}`,
  explanation: `The tag walks the template the usual way: start with \`strings[0]\`, then for each input add its piece of text and the fixed text after it, \`strings[i + 1]\`.

What is new is that the placeholder number is **not** the input's position. One input can add many values (an array) or none (an empty array), so the numbering follows the \`values\` list instead. The small \`placeholder\` helper pushes a value and returns \`"$" + values.length\`, which is always that value's position, counting from 1.

- **Arrays** map every item through \`placeholder\` and join the results. An empty \`IN ()\` is not valid SQL, so it becomes \`IN (NULL)\`, which matches no rows.
- **Query objects** are recognised by their shape. Their values join the list after the ones already there, so each of their numbers moves up by \`offset\`, the list length before they were added. The replacer function in \`replace(/\\$(\\d+)/g, ...)\` receives the digits after each \`$\` and returns the new number. \`\\$\` is needed because a bare \`$\` means "end of text" in a regular expression.

The starter numbered placeholders by input position and put an array in as one value, so \`IN ($1)\` would have been sent the whole array \`[3, 7]\`.

Because every value travels in \`values\`, the quotes in \`x' OR '1'='1\` never reach the query text: the database treats it as an odd name, not as SQL.`,
  alternative: {
    code: `function sql(strings, ...inputs) {
  const values = [];
  const pieces = [strings[0]];
  for (const [i, input] of inputs.entries()) {
    if (Array.isArray(input)) {
      const marks = input.map((item) => {
        values.push(item);
        return \`$\${values.length}\`;
      });
      pieces.push(marks.length > 0 ? marks.join(", ") : "NULL");
    } else if (input !== null && typeof input === "object" && "text" in input && "values" in input) {
      const start = values.length;
      values.push(...input.values);
      pieces.push(input.text.replace(/\\$(\\d+)/g, (match, digits) => \`$\${start + Number(digits)}\`));
    } else {
      values.push(input);
      pieces.push(\`$\${values.length}\`);
    }
    pieces.push(strings[i + 1]);
  }
  return { text: pieces.join(""), values };
}
${DRIVER}`,
    note: "The same rules with the text collected as a list of pieces and joined once at the end, and placeholders written with template literals. The in operator checks that an object has text and values properties.",
  },
});
