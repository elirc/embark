import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call tryCsv. Leave it as it is.
function tryCsv(text) {
  try {
    return parseCsv(text);
  } catch (error) {
    return \`\${error.name}: \${error.message}\`;
  }
}
`;

export default defineChallenge({
  id: "parse-csv",
  track: "modern-javascript",
  title: "Parse CSV properly",
  difficulty: "hard",
  access: "pro",
  concepts: ["syntax-error", "while-loop", "index", "edge-case"],
  statement: `**CSV** (comma-separated values) is the plain-text format spreadsheets export. \`text.split("\\n").map((line) => line.split(","))\` works until a field contains a comma, a quote or a line break, and then it falls apart. Write \`parseCsv(text)\` that follows the real rules and returns an array of rows, each an array of field texts.

1. Rows end with \`"\\n"\` or \`"\\r\\n"\`. Fields are separated by \`,\`.
2. A field that **starts** with \`"\` is **quoted**. It runs until the next \`"\` that is not doubled. Inside it, \`""\` stands for one \`"\`, and commas and line breaks are ordinary characters.
3. After a closing quote, the next character must be \`,\`, a line break, or the end of the text. Anything else throws a \`SyntaxError\`: \`"Unexpected character after a quote on row <n>"\`.
4. A quoted field that is never closed throws a \`SyntaxError\`: \`"Unclosed quote on row <n>"\`.
5. A \`"\` in the middle of an unquoted field is just a character.
6. The empty text gives \`[]\`. A line break at the very end does not start another row, but an empty line in the middle is a row with one empty field.

Rows are counted from 1, as they appear in the result; line breaks inside a quoted field do not start a new row.

The starter includes \`tryCsv(text)\`, which returns your rows, or \`"<name>: <message>"\` for an error. The tests call \`tryCsv\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`tryCsv("name,age\\nAda,36")\` | \`[["name", "age"], ["Ada", "36"]]\` |
| \`tryCsv('"Smith, J",42\\n"say ""hi""",7')\` | \`[["Smith, J", "42"], ['say "hi"', "7"]]\` |
| \`tryCsv('a,"b\\nc"\\r\\nd,e\\n')\` | \`[["a", "b\\nc"], ["d", "e"]]\` |

Reading the text one character at a time, with a position you move forward, is the most reliable approach.`,
  functionName: "tryCsv",
  starter: `function parseCsv(text) {
  // 1. Walk the text with an index i. Read one field at a time:
  //    - if it starts with ", read until a closing " (treat "" as one "),
  //      then check what follows;
  //    - otherwise read until a comma or a line break.
  // 2. After each field: a comma means another field in this row; a line
  //    break (\\n or \\r\\n) ends the row; the end of the text ends everything.
  // 3. Remember which row a quoted field started on, for the error messages.
  // This breaks as soon as a field holds a comma, a quote or a line break.
  if (text === "") {
    return [];
  }
  return text.split("\\n").map((line) => line.split(","));
}

${DRIVER}`,
  visibleTests: [
    { args: ["name,age\nAda,36"], expected: [["name", "age"], ["Ada", "36"]] },
    { args: ['"Smith, J",42\n"say ""hi""",7'], expected: [["Smith, J", "42"], ['say "hi"', "7"]] },
    { args: ['a,"b\nc"\r\nd,e\n'], expected: [["a", "b\nc"], ["d", "e"]] },
  ],
  hiddenTests: [
    { args: [""], expected: [], label: "an empty text" },
    { args: ["a,,b\n,\n"], expected: [["a", "", "b"], ["", ""]], label: "empty fields" },
    { args: ["x\n\ny"], expected: [["x"], [""], ["y"]], label: "an empty line in the middle" },
    { args: ['"open,1\n2'], expected: "SyntaxError: Unclosed quote on row 1", label: "a quote that is never closed" },
    { args: ['ok\n"bad'], expected: "SyntaxError: Unclosed quote on row 2", label: "the row number of an unclosed quote" },
    { args: ['a,"b"c'], expected: "SyntaxError: Unexpected character after a quote on row 1", label: "text after a closing quote" },
    { args: ['He said "no",1'], expected: [['He said "no"', "1"]], label: "quotes inside an unquoted field" },
    { args: ['"","",x\r\n"multi\nline\nfield",end'], expected: [["", "", "x"], ["multi\nline\nfield", "end"]], label: "empty quoted fields, and a field across lines" },
  ],
  solution: `function parseCsv(text) {
  const rows = [];
  if (text === "") {
    return rows;
  }
  const n = text.length;
  const atLineBreak = (i) => text[i] === "\\n" || (text[i] === "\\r" && text[i + 1] === "\\n");
  let row = [];
  let i = 0;
  while (true) {
    let field = "";
    if (text[i] === '"') {
      const startRow = rows.length + 1;
      i++;
      while (true) {
        if (i >= n) {
          throw new SyntaxError(\`Unclosed quote on row \${startRow}\`);
        }
        if (text[i] === '"' && text[i + 1] === '"') {
          field += '"';
          i += 2;
        } else if (text[i] === '"') {
          i++;
          break;
        } else {
          field += text[i];
          i++;
        }
      }
      if (i < n && text[i] !== "," && !atLineBreak(i)) {
        throw new SyntaxError(\`Unexpected character after a quote on row \${startRow}\`);
      }
    } else {
      while (i < n && text[i] !== "," && !atLineBreak(i)) {
        field += text[i];
        i++;
      }
    }
    row.push(field);

    if (i >= n) {
      rows.push(row);
      return rows;
    }
    if (text[i] === ",") {
      i++;
    } else {
      i += text[i] === "\\r" ? 2 : 1;
      rows.push(row);
      row = [];
      if (i >= n) {
        return rows;
      }
    }
  }
}

${DRIVER}`,
  explanation: `CSV cannot be split with \`split\`, because whether a comma or a line break **separates** anything depends on whether you are inside quotes. The solution reads the text left to right with one index, \`i\`, and always knows where it is.

Each pass of the outer loop reads **one field**:

- A field starting with \`"\` is quoted. The inner loop copies characters until it meets a quote. A quote followed by another quote is an escaped \`"\`; a single quote closes the field. Running out of text first means the quote was never closed. The row number is taken when the field **starts**, which is where a person would look for the mistake.
- After the closing quote, only a comma, a line break or the end may follow; anything else is reported, instead of being silently glued to the field.
- An unquoted field runs to the next comma or line break. Quotes inside it are copied like any other character.

Then the character after the field decides what happens next: a comma means another field in the same row, a line break finishes the row, and the end of the text finishes the result. Ending right after a line break returns without adding an empty row, which is rule 6; ending right after a comma still reads one more (empty) field, so \`"a,"\` gives \`[["a", ""]]\`.

This "read a token, then decide by the next character" shape is how most parsers work, including the one your browser uses for JavaScript.`,
  alternative: {
    code: `function parseCsv(text) {
  const rows = [];
  if (text === "") {
    return rows;
  }
  let row = [];
  let field = "";
  let state = "start"; // start, plain, quoted, afterQuote
  let quoteRow = 0;
  const endField = () => {
    row.push(field);
    field = "";
    state = "start";
  };
  const endRow = () => {
    endField();
    rows.push(row);
    row = [];
  };
  for (let i = 0; i < text.length; i++) {
    const ch = text[i];
    const lineBreak = ch === "\\n" || (ch === "\\r" && text[i + 1] === "\\n");
    if (state === "quoted") {
      if (ch === '"' && text[i + 1] === '"') {
        field += '"';
        i++;
      } else if (ch === '"') {
        state = "afterQuote";
      } else {
        field += ch;
      }
    } else if (ch === ",") {
      endField();
    } else if (lineBreak) {
      endRow();
      if (ch === "\\r") {
        i++;
      }
    } else if (state === "afterQuote") {
      throw new SyntaxError(\`Unexpected character after a quote on row \${quoteRow}\`);
    } else if (state === "start" && ch === '"') {
      state = "quoted";
      quoteRow = rows.length + 1;
    } else {
      field += ch;
      state = "plain";
    }
  }
  if (state === "quoted") {
    throw new SyntaxError(\`Unclosed quote on row \${quoteRow}\`);
  }
  const endsWithBreak = text.endsWith("\\n");
  if (!endsWithBreak) {
    endRow();
  }
  return rows;
}

${DRIVER}`,
    note: "The same rules as a state machine: one loop over the characters, and a state saying whether you are at the start of a field, in a plain field, inside quotes, or just after a closing quote. Each character's meaning depends only on the current state.",
  },
});
