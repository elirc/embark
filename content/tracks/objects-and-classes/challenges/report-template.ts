import { defineChallenge } from "@/lib/content/define";

const BASE = `// Leave the Report class as it is.
class Report {
  constructor(title, items) {
    this.title = title;
    this.items = items;
  }

  // The template: the order of the parts never changes. Subclasses
  // change the parts by overriding header, lines and footer.
  render() {
    return [this.header(), ...this.lines(), this.footer()].join("\\n");
  }

  header() {
    return this.title;
  }

  lines() {
    return this.items.map((item) => \`- \${item}\`);
  }

  footer() {
    return \`\${this.items.length} items\`;
  }
}
`;

const DRIVER = `// The tests call renderAll. Leave it as it is.
function renderAll(kind, title, items) {
  const kinds = { plain: Report, numbered: NumberedReport, short: ShortReport };
  const report = new kinds[kind](title, items);
  return {
    text: report.render(),
    isReport: report instanceof Report,
    isNumbered: report instanceof NumberedReport,
  };
}
`;

export default defineChallenge({
  id: "report-template",
  track: "objects-and-classes",
  title: "Fill in the template",
  difficulty: "medium",
  access: "pro",
  concepts: ["inheritance", "method-overriding", "super-keyword", "classes", "this"],
  statement: `The \`Report\` class fixes the **order** of a report in its \`render\` method: a header, the lines, a footer. It leaves the **parts** to small methods that subclasses may override. A parent method that calls overridable steps like this is known as a **template method**.

\`\`\`text
Packing list
- tent
- stove
2 items
\`\`\`

Write two subclasses. Do not override \`render\`, and do not copy code from \`Report\`: call it with \`super\`.

1. **\`NumberedReport extends Report\`**
   - \`header()\` returns the parent's header in capitals.
   - \`lines()\` numbers the items from 1: \`"1. tent"\`.
2. **\`ShortReport extends NumberedReport\`**
   - \`lines()\` keeps only the first 3 of its parent's lines, then, if any were left out, adds \`"... and <n> more"\`.
   - \`footer()\` returns the parent's footer followed by \`" (short)"\`.

Both inherit the constructor. A \`ShortReport\` is a \`NumberedReport\` and a \`Report\`.

The starter includes \`renderAll(kind, title, items)\`, which renders a \`"plain"\`, \`"numbered"\` or \`"short"\` report and returns \`{ text, isReport, isNumbered }\`: the rendered text and what \`instanceof\` says. The tests call \`renderAll\`. Leave it as it is.

| Call | \`text\` returned |
| --- | --- |
| \`renderAll("numbered", "Packing list", ["tent", "stove"])\` | \`"PACKING LIST\\n1. tent\\n2. stove\\n2 items"\` |
| \`renderAll("short", "Tasks", ["a", "b", "c", "d", "e"])\` | \`"TASKS\\n1. a\\n2. b\\n3. c\\n... and 2 more\\n5 items (short)"\` |`,
  functionName: "renderAll",
  starter: `${BASE}
class NumberedReport extends Report {
  // 1. header(): super.header() in capitals.
  // 2. lines(): "1. item", "2. item", ...
}

class ShortReport extends NumberedReport {
  // 3. lines(): the first 3 of super.lines(), plus "... and <n> more" if needed.
  // 4. footer(): super.footer() + " (short)".
}

${DRIVER}`,
  visibleTests: [
    {
      args: ["numbered", "Packing list", ["tent", "stove"]],
      expected: {
        text: "PACKING LIST\n1. tent\n2. stove\n2 items",
        isReport: true,
        isNumbered: true,
      },
    },
    {
      args: ["short", "Tasks", ["a", "b", "c", "d", "e"]],
      expected: {
        text: "TASKS\n1. a\n2. b\n3. c\n... and 2 more\n5 items (short)",
        isReport: true,
        isNumbered: true,
      },
    },
  ],
  hiddenTests: [
    {
      args: ["plain", "Packing list", ["tent", "stove"]],
      expected: { text: "Packing list\n- tent\n- stove\n2 items", isReport: true, isNumbered: false },
      label: "the plain report is unchanged",
    },
    {
      args: ["short", "Tiny", ["x", "y", "z"]],
      expected: { text: "TINY\n1. x\n2. y\n3. z\n3 items (short)", isReport: true, isNumbered: true },
      label: "exactly 3 items: no 'and more' line",
    },
    {
      args: ["short", "Empty", []],
      expected: { text: "EMPTY\n0 items (short)", isReport: true, isNumbered: true },
      label: "a short report with no items",
    },
    {
      args: ["numbered", "Empty", []],
      expected: { text: "EMPTY\n0 items", isReport: true, isNumbered: true },
      label: "a numbered report with no items",
    },
    {
      args: ["short", "Four", ["w", "x", "y", "z"]],
      expected: {
        text: "FOUR\n1. w\n2. x\n3. y\n... and 1 more\n4 items (short)",
        isReport: true,
        isNumbered: true,
      },
      label: "one item left out",
    },
  ],
  solution: `${BASE}
class NumberedReport extends Report {
  header() {
    return super.header().toUpperCase();
  }

  lines() {
    return this.items.map((item, i) => \`\${i + 1}. \${item}\`);
  }
}

class ShortReport extends NumberedReport {
  lines() {
    const all = super.lines();
    const kept = all.slice(0, 3);
    if (all.length > 3) {
      kept.push(\`... and \${all.length - 3} more\`);
    }
    return kept;
  }

  footer() {
    return \`\${super.footer()} (short)\`;
  }
}

${DRIVER}`,
  explanation: `\`render\` is written once, in \`Report\`, and it calls \`this.header()\`, \`this.lines()\` and \`this.footer()\`. Which version runs depends on the object, not on where \`render\` was written: for a \`ShortReport\`, \`this.lines()\` finds \`ShortReport\`'s \`lines\` first on the prototype chain. That is the whole template method pattern: the parent owns the **order**, the children own the **steps**.

\`super.method()\` calls the version one level up, starting from the class the code is written in:

- \`ShortReport\`'s \`lines\` calls \`super.lines()\`, which is \`NumberedReport\`'s numbering, so the short list is already numbered.
- \`ShortReport\` does not override \`header\`, so it inherits \`NumberedReport\`'s capitals.
- \`ShortReport\`'s \`footer\` calls \`super.footer()\`. \`NumberedReport\` has none, so the search carries on up to \`Report\`.

Building on \`super\` instead of copying means a change to \`Report\`'s footer, such as "2 items packed", reaches every report at once. A classic mistake is calling \`this.lines()\` inside \`ShortReport\`'s \`lines\`: that calls the method itself, over and over, until the stack overflows.`,
  alternative: {
    code: `${BASE}
class NumberedReport extends Report {
  header() {
    return super.header().toUpperCase();
  }

  lines() {
    const numbered = [];
    for (let i = 0; i < this.items.length; i++) {
      numbered.push(\`\${i + 1}. \${this.items[i]}\`);
    }
    return numbered;
  }
}

class ShortReport extends NumberedReport {
  static LIMIT = 3;

  lines() {
    const all = super.lines();
    const hidden = all.length - ShortReport.LIMIT;
    return hidden > 0
      ? [...all.slice(0, ShortReport.LIMIT), \`... and \${hidden} more\`]
      : all;
  }

  footer() {
    return super.footer() + " (short)";
  }
}

${DRIVER}`,
    note: "The same overrides, with the limit of 3 as a static field so it has a name and lives in one place. Spread builds the shortened list and the extra line in one expression.",
  },
});
