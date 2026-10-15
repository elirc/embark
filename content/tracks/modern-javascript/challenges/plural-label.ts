import { defineChallenge } from "@/lib/content/define";

const PL = { one: "plik", few: "pliki", many: "plików", other: "pliku" };
const EN = { one: "file", other: "files" };
const FR = { one: "fichier", other: "fichiers" };

export default defineChallenge({
  id: "plural-label",
  track: "modern-javascript",
  title: "One file, two files, five plików",
  difficulty: "easy",
  access: "pro",
  concepts: ["intl", "locale", "lookup-object", "nullish-coalescing"],
  statement: `"1 file, 2 files" is an English rule. Other languages have different rules: Polish says \`1 plik\`, \`2 pliki\`, \`5 plików\`, and French uses the singular for \`0\` too. \`Intl.PluralRules\` knows each language's rule and tells you which **category** a number falls in:

\`\`\`js
new Intl.PluralRules("pl").select(5); // "many"
new Intl.PluralRules("en").select(1); // "one"
\`\`\`

The categories are \`"zero"\`, \`"one"\`, \`"two"\`, \`"few"\`, \`"many"\` and \`"other"\`; each language uses some of them.

Write \`countLabel(count, locale, forms)\`. \`forms\` maps categories to words, such as \`{ one: "file", other: "files" }\`. Return the count written for the locale (use \`Intl.NumberFormat\`, so \`1000\` becomes \`"1.000"\` in German), a space, then the word for its category. If \`forms\` has no word for that category, use \`forms.other\`.

| Call | Returns |
| --- | --- |
| \`countLabel(1, "en", { one: "file", other: "files" })\` | \`"1 file"\` |
| \`countLabel(0, "en", { one: "file", other: "files" })\` | \`"0 files"\` |
| \`countLabel(5, "pl", { one: "plik", few: "pliki", many: "plików", other: "pliku" })\` | \`"5 plików"\` |`,
  functionName: "countLabel",
  starter: `function countLabel(count, locale, forms) {
  // 1. Ask new Intl.PluralRules(locale) which category count is in.
  // 2. Pick forms[category], or forms.other when that is missing (??).
  // 3. Write the number with new Intl.NumberFormat(locale).format(count).
  // This is the English rule, and it writes numbers the English way.
  return \`\${count} \${count === 1 ? forms.one : forms.other}\`;
}
`,
  visibleTests: [
    { args: [1, "en", EN], expected: "1 file" },
    { args: [0, "en", EN], expected: "0 files" },
    { args: [5, "pl", PL], expected: "5 plików" },
  ],
  hiddenTests: [
    { args: [22, "pl", PL], expected: "22 pliki", label: "Polish: 22 is 'few'" },
    { args: [12, "pl", PL], expected: "12 plików", label: "Polish: 12 is 'many', unlike 2" },
    { args: [1.5, "pl", PL], expected: "1,5 pliku", label: "a decimal, with a decimal comma" },
    { args: [0, "fr", FR], expected: "0 fichier", label: "French: 0 takes the singular" },
    {
      args: [1000, "de", { one: "Datei", other: "Dateien" }],
      expected: "1.000 Dateien",
      label: "German groups thousands with a dot",
    },
    {
      args: [1, "en", { other: "sheep" }],
      expected: "1 sheep",
      label: "a missing category falls back to other",
    },
    { args: [2, "en", EN], expected: "2 files", label: "English: 2" },
  ],
  solution: `function countLabel(count, locale, forms) {
  const category = new Intl.PluralRules(locale).select(count);
  const word = forms[category] ?? forms.other;
  return \`\${new Intl.NumberFormat(locale).format(count)} \${word}\`;
}
`,
  explanation: `Plural rules are data, not logic you should write yourself. \`Intl.PluralRules\` carries the rules of hundreds of languages, so the code only has to ask "which category?" and look the word up.

- \`select(count)\` returns a category name. English only ever answers \`"one"\` or \`"other"\`. Polish also uses \`"few"\` (2 to 4, 22 to 24, ...) and \`"many"\` (5 to 21, 25 to 31, ...), and decimals fall into \`"other"\`.
- \`forms[category] ?? forms.other\` uses the nullish coalescing operator: the fallback is used only when the word is \`undefined\`. A translator who only knows one word for every count can then pass just \`{ other: "sheep" }\`.
- \`Intl.NumberFormat\` writes the number with the locale's separators: \`1,5\` in Polish and \`1.000\` in German.

The starter's \`count === 1\` test is the classic mistake. It happens to be right for English, which is why it survives until the first translation.`,
  alternative: {
    code: `const ruleCache = new Map();

function countLabel(count, locale, forms) {
  if (!ruleCache.has(locale)) {
    ruleCache.set(locale, {
      plural: new Intl.PluralRules(locale),
      number: new Intl.NumberFormat(locale),
    });
  }
  const { plural, number } = ruleCache.get(locale);
  const category = plural.select(count);
  const word = category in forms ? forms[category] : forms.other;
  return \`\${number.format(count)} \${word}\`;
}
`,
    note: "Building Intl objects takes a little work, so this version keeps one pair per locale in a Map and reuses it. The in operator checks whether forms has the category at all.",
  },
});
