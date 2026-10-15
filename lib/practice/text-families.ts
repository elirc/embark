import { cases, type VariantSpec } from "./types";

export const textFamilies: Record<string, (variant: number) => VariantSpec> = {
  "long-words": (n) => {
    const length = n + 1;
    return {
      parameter: "text",
      statement: `Split ASCII text on any whitespace and return words with at least ${length} characters. Keep their original spelling and order. Punctuation counts toward a word's length. Empty or whitespace-only text returns [].`,
      body: `return text.split(/\\s+/).filter(word => word.length >= ${length});`,
      alternative: `const words = text.trim() ? text.trim().split(/\\s+/) : [];\n  const result = [];\n  for (const word of words) if (word.length >= ${length}) result.push(word);\n  return result;`,
      explanation:
        "A whitespace regular expression treats spaces, tabs, and newlines as separators. The minimum-length filter also removes the empty strings produced at the edges.",
      hint: "A single space is only one kind of whitespace. Use a whitespace pattern for splitting.",
      tests: cases<string>(
        [
          ["mixed lengths", `a ${"b".repeat(length)} ${"c".repeat(length + 1)}`],
          ["whitespace variety", `\t${"x".repeat(length)}\n${"y".repeat(length + 2)}  `],
          ["empty input", ""],
          ["whitespace only", " \t\n "],
          ["exact minimum", "z".repeat(length)],
          ["just too short", "a".repeat(length - 1)],
        ],
        (text) => (text.match(/\S+/g) ?? []).filter((word) => word.length >= length),
      ),
      wrong: `return text.split(/\\s+/).filter(word => word.length > ${length});`,
    };
  },
  truncate: (n) => {
    const limit = n + 3;
    return {
      parameter: "text",
      statement: `Fit ASCII text into at most ${limit} characters. If it already fits, return it unchanged. Otherwise return the first ${limit - 3} characters followed by "...". The three dots count toward the limit.`,
      body: `return text.length <= ${limit} ? text : text.slice(0, ${limit - 3}) + "...";`,
      alternative: `if (text.length <= ${limit}) return text;\n  const characters = [];\n  for (let index = 0; index < ${limit - 3}; index++) characters.push(text[index]);\n  return characters.join("") + "...";`,
      explanation:
        "Reserve three places for the suffix before taking the prefix. Testing the length first avoids adding dots to text that fits exactly.",
      hint: "The ellipsis uses three of the available characters.",
      tests: cases<string>(
        [
          ["text exceeds the limit", "abcdefghijklmnopqrstuvwxyz".repeat(3)],
          ["short text", "Hi"],
          ["empty input", ""],
          ["exact limit", "a".repeat(limit)],
          ["one beyond limit", "b".repeat(limit + 1)],
          ["spaces count too", " ".repeat(limit + 2)],
        ],
        (text) => (text.length <= limit ? text : `${text.substring(0, limit - 3)}...`),
      ),
      wrong: `return text.length <= ${limit} ? text : text.slice(0, ${limit}) + "...";`,
    };
  },
  "pad-label": (n) => {
    const width = n + 1;
    return {
      parameter: "text",
      statement: `Pad ASCII text on the right with dots until its length is at least ${width}. Text already ${width} or more characters long stays unchanged. An empty string becomes ${width} dots.`,
      body: `return text.padEnd(${width}, ".");`,
      alternative: `let result = text;\n  while (result.length < ${width}) result += ".";\n  return result;`,
      explanation:
        "Padding adds only the missing characters. padEnd does not shorten long strings, which is exactly what this contract requires.",
      hint: "Compute how many characters are missing, or append dots until the minimum is reached.",
      tests: cases<string>(
        [
          ["short label", "A"],
          ["text already long enough", "x".repeat(width + 3)],
          ["empty input", ""],
          ["exact width", "b".repeat(width)],
          ["one dot needed", "z".repeat(width - 1)],
          ["existing dots", "."],
        ],
        (text) => text + ".".repeat(Math.max(0, width - text.length)),
      ),
      wrong: `return text.padStart(${width}, ".");`,
    };
  },
  "text-groups": (n) => {
    const width = n + 1;
    return {
      parameter: "text",
      statement: `Split ASCII text into consecutive groups of ${width} characters and join the groups with "-". Keep the final shorter group. Do not add a trailing separator. Empty text returns an empty string.`,
      body: `const groups = [];\n  for (let index = 0; index < text.length; index += ${width}) groups.push(text.slice(index, index + ${width}));\n  return groups.join("-");`,
      alternative: `let result = "";\n  for (let index = 0; index < text.length; index++) {\n    if (index > 0 && index % ${width} === 0) result += "-";\n    result += text[index];\n  }\n  return result;`,
      explanation:
        "Separators belong between groups. Building an array and joining it avoids special handling for the last separator; the character loop inserts separators before each later group.",
      hint: "Joining a list of groups handles the no-trailing-separator rule for you.",
      tests: cases<string>(
        [
          ["partial last group", "x".repeat(width) + "abc"],
          ["short text", "A"],
          ["empty input", ""],
          ["exact group", "b".repeat(width)],
          ["two complete groups", "c".repeat(width * 2)],
          ["keep spaces", " ".repeat(width + 1)],
        ],
        (text) =>
          Array.from({ length: Math.ceil(text.length / width) }, (_, index) =>
            text.slice(index * width, (index + 1) * width),
          ).join("-"),
      ),
      wrong: `const groups = [];\n  for (let index = 0; index < text.length; index += ${width}) groups.push(text.slice(index, index + ${width}) + "-");\n  return groups.join("");`,
    };
  },
  "replace-token": (n) => {
    const token = `[${n}]`;
    return {
      parameter: "text",
      statement: `Replace every literal occurrence of "${token}" with "item". Matching is exact; the brackets are ordinary characters, not regular-expression syntax. Keep everything else unchanged.`,
      body: `return text.split(${JSON.stringify(token)}).join("item");`,
      alternative: `return text.replaceAll(${JSON.stringify(token)}, "item");`,
      explanation:
        "A string separator treats brackets literally. split and join replace every occurrence, while replace with a string would change only the first occurrence.",
      hint: "Use a literal string as the search token so brackets do not act as a character class.",
      tests: cases<string>(
        [
          ["multiple tokens", `A${token}B${token}C`],
          ["no exact token", `number ${n}`],
          ["empty input", ""],
          ["only token", token],
          ["adjacent tokens", token.repeat(3)],
          ["different token", `[${n + 1}]`],
        ],
        (text) => text.split(token).join("item"),
      ),
      wrong: `return text.replace(${JSON.stringify(token)}, "item");`,
    };
  },
  "count-token": (n) => {
    const token = `a${n}a`;
    return {
      parameter: "text",
      statement: `Count the non-overlapping, case-sensitive occurrences of "${token}" in text. After finding one occurrence, continue after the end of that token. Return 0 when no token occurs.`,
      body: `return text.split(${JSON.stringify(token)}).length - 1;`,
      alternative: `let count = 0;\n  let position = 0;\n  while ((position = text.indexOf(${JSON.stringify(token)}, position)) !== -1) {\n    count++;\n    position += ${token.length};\n  }\n  return count;`,
      explanation:
        "Each non-overlapping separator adds one extra part when splitting. The search-loop alternative advances by the token length, so shared characters are not counted twice.",
      hint: "After a match, move forward by the whole token length.",
      tests: cases<string>(
        [
          ["separated occurrences", `${token} hello ${token}`],
          ["adjacent occurrences", token.repeat(3)],
          ["empty input", ""],
          ["case matters", token.toUpperCase()],
          ["overlapping candidates", `${token}${token.slice(1)}`],
          ["partial token", token.slice(0, -1)],
        ],
        (text) => text.split(token).length - 1,
      ),
      wrong: `return text.includes(${JSON.stringify(token)}) ? 1 : 0;`,
    };
  },
};
