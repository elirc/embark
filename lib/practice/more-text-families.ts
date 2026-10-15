import { cases, type VariantSpec } from "./types";

export const moreTextFamilies: Record<string, (variant: number) => VariantSpec> = {
  "trim-lines": (n) => ({
    parameter: "text",
    statement: `Split text on newline characters and trim whitespace from both ends of each line. Return at most the first ${n} nonempty trimmed lines. Preserve order. An empty string returns [].`,
    body: `return text.split("\\n").map(line => line.trim()).filter(Boolean).slice(0, ${n});`,
    alternative: `const result = []; for (const line of text.split("\\n")) { const clean = line.trim(); if (clean && result.length < ${n}) result.push(clean); } return result;`,
    explanation:
      "Trim before checking whether a line is empty, then apply the line limit after filtering.",
    hint: "Blank lines must not consume one of the allowed output positions.",
    tests: cases<string>(
      [
        [
          "blank lines",
          ` \n a \n  \n b \n${Array(n + 1)
            .fill(" c ")
            .join("\n")}`,
        ],
        [
          "many lines",
          Array(n + 2)
            .fill("word")
            .join("\n"),
        ],
        ["empty", ""],
        ["only whitespace", " \n  "],
        ["one line", "  hi  "],
      ],
      (text) =>
        text
          .split("\n")
          .map((line) => line.trim())
          .filter(Boolean)
          .slice(0, n),
    ),
    wrong: `return text.split("\\n").slice(0, ${n}).map(line => line.trim()).filter(Boolean);`,
  }),
  "vowels-before": (n) => ({
    parameter: "text",
    statement: `Count ASCII vowels (a, e, i, o, u; either case) among the first ${n} characters of text. The boundary character at index ${n} is excluded.`,
    body: `return (text.slice(0, ${n}).match(/[aeiou]/gi) ?? []).length;`,
    alternative: `let count = 0; for (let i = 0; i < Math.min(text.length, ${n}); i++) if ("aeiou".includes(text[i].toLowerCase())) count++; return count;`,
    explanation:
      "Slice the requested prefix first, then count both lowercase and uppercase vowels in it.",
    hint: "The first n characters have indexes zero through n minus one.",
    tests: cases<string>(
      [
        ["boundary vowel", "b".repeat(n) + "a"],
        ["vowels in prefix", "A".repeat(n) + "b"],
        ["empty", ""],
        ["short text", "u"],
        ["mixed", "xE".repeat(n + 1)],
      ],
      (text) => [...text.slice(0, n)].filter((char) => "aeiou".includes(char.toLowerCase())).length,
    ),
    wrong: `return (text.slice(0, ${n + 1}).match(/[aeiou]/gi) ?? []).length;`,
  }),
  "join-repeated": (n) => ({
    parameter: "text",
    statement: `Return ${n} copies of ASCII text joined with a single hyphen between copies. Do not add a leading or trailing hyphen. Empty text returns an empty string.`,
    body: `return Array(${n}).fill(text).join("-");`,
    alternative: `let result = ""; for (let i = 0; i < ${n}; i++) result += (i ? "-" : "") + text; return result;`,
    explanation:
      "Joining a fixed number of copies inserts separators only between adjacent copies.",
    hint: "Use the separator as join's argument, not as part of each copy.",
    tests: cases<string>(
      [
        ["word", "go"],
        ["letter", "x"],
        ["empty", ""],
        ["spaces", "a b"],
        ["punctuation", "!"],
      ],
      (text) => Array(n).fill(text).join("-"),
    ),
    wrong: `return Array(${n}).fill(text + "-").join("");`,
  }),
  "prefix-match": (n) => {
    const prefix = "ab".repeat(n);
    return {
      parameter: "text",
      statement: `Return true if text starts with the exact, case-sensitive prefix ${JSON.stringify(prefix)}; otherwise return false. Empty text does not match.`,
      body: `return text.startsWith(${JSON.stringify(prefix)});`,
      alternative: `return text.slice(0, ${prefix.length}) === ${JSON.stringify(prefix)};`,
      explanation:
        "A prefix match begins at index zero and requires the entire pattern, including its case.",
      hint: "A substring appearing later does not count as a prefix.",
      tests: cases<string>(
        [
          ["match", prefix + "!"],
          ["appears later", "x" + prefix],
          ["empty", ""],
          ["exact", prefix],
          ["too short", prefix.slice(0, -1)],
          ["case", "A" + prefix.slice(1)],
        ],
        (text) => text.startsWith(prefix),
      ),
      wrong: `return text.includes(${JSON.stringify(prefix)});`,
    };
  },
  "capitalize-words": (n) => ({
    parameter: "text",
    statement: `Split ASCII text on whitespace. Capitalize the first character and lowercase the rest of each of the first ${n} words; leave later words unchanged. Join all words with single spaces. Empty or whitespace-only text returns "".`,
    body: `return text.trim().split(/\\s+/).filter(Boolean).map((word, i) => i < ${n} ? word[0].toUpperCase() + word.slice(1).toLowerCase() : word).join(" ");`,
    alternative: `const words = text.match(/\\S+/g) ?? []; for (let i = 0; i < Math.min(words.length, ${n}); i++) words[i] = words[i][0].toUpperCase() + words[i].slice(1).toLowerCase(); return words.join(" ");`,
    explanation:
      "Normalize whitespace while changing only the selected leading words. Keep later spelling exactly as supplied.",
    hint: "Use the word index to decide when capitalization stops.",
    tests: cases<string>(
      [
        [
          "beyond limit",
          Array(n + 2)
            .fill("hELLO")
            .join(" "),
        ],
        ["mixed whitespace", "  hI\tTHERE  "],
        ["empty", ""],
        ["one", "wORLD"],
        ["punctuation", "HI! bye"],
      ],
      (text) =>
        (text.match(/\S+/g) ?? [])
          .map((word, i) => (i < n ? word[0]!.toUpperCase() + word.slice(1).toLowerCase() : word))
          .join(" "),
    ),
    wrong: `return text.trim().split(/\\s+/).filter(Boolean).map(word => word[0].toUpperCase() + word.slice(1).toLowerCase()).join(" ");`,
  }),
  "mask-prefix": (n) => ({
    parameter: "text",
    statement: `Replace the first ${n} characters of ASCII text with asterisks. Keep later characters unchanged. If text is shorter, mask all of it. Empty input returns "".`,
    body: `return "*".repeat(Math.min(text.length, ${n})) + text.slice(${n});`,
    alternative: `return [...text].map((char, index) => index < ${n} ? "*" : char).join("");`,
    explanation:
      "Only positions before the boundary change. The result must retain the input length.",
    hint: "Clamp the number of asterisks to the actual text length.",
    tests: cases<string>(
      [
        ["long", "abcdef".repeat(n + 1)],
        ["exact", "x".repeat(n)],
        ["empty", ""],
        ["short", "ab"],
        ["spaces", " ".repeat(n + 1)],
      ],
      (text) => [...text].map((char, index) => (index < n ? "*" : char)).join(""),
    ),
    wrong: `return "*".repeat(${n}) + text.slice(${n});`,
  }),
  "remove-after": (n) => ({
    parameter: "text",
    statement: `Remove every ASCII digit (0–9) at zero-based indexes ${n} and greater. Preserve digits before that index and all nondigits. Empty text returns "".`,
    body: `return [...text].filter((char, index) => index < ${n} || !/[0-9]/.test(char)).join("");`,
    alternative: `let result = text.slice(0, ${n}); for (const char of text.slice(${n})) if (char < "0" || char > "9") result += char; return result;`,
    explanation:
      "The index threshold applies to the original text positions. Filter characters without changing their order.",
    hint: "Keep the initial prefix as it is, including any digits there.",
    tests: cases<string>(
      [
        ["digits on both sides", "1".repeat(n) + "2a3"],
        ["late digits", "x".repeat(n) + "9z8"],
        ["empty", ""],
        ["no digits", "hello"],
        ["all digits", "7".repeat(n + 2)],
      ],
      (text) => [...text].filter((char, i) => i < n || !/[0-9]/.test(char)).join(""),
    ),
    wrong: `return text.replace(/[0-9]/g, "");`,
  }),
  "longest-limited-word": (n) => ({
    parameter: "text",
    statement: `Among whitespace-separated words with at most ${n} characters, return the longest word. On a length tie, return the first. If none qualify, return "". Punctuation counts as characters.`,
    body: `return (text.match(/\\S+/g) ?? []).reduce((best, word) => word.length <= ${n} && word.length > best.length ? word : best, "");`,
    alternative: `let best = ""; for (const word of text.trim().split(/\\s+/)) if (word.length <= ${n} && word.length > best.length) best = word; return best;`,
    explanation:
      "Track only eligible words and replace the best only on a strictly longer candidate to preserve the first tie.",
    hint: "Check the upper length limit before comparing with the current best.",
    tests: cases<string>(
      [
        ["eligible and long", `${"x".repeat(n + 1)} ${"b".repeat(n)} a`],
        ["tie", `${"a".repeat(n)} ${"b".repeat(n)}`],
        ["empty", ""],
        ["none", "z".repeat(n + 1)],
        ["short", "hi"],
      ],
      (text) =>
        (text.match(/\S+/g) ?? []).reduce(
          (best, word) => (word.length <= n && word.length > best.length ? word : best),
          "",
        ),
    ),
    wrong: `return (text.match(/\\S+/g) ?? []).reduce((best, word) => word.length >= best.length ? word : best, "");`,
  }),
  "bracket-depth": (n) => ({
    parameter: "text",
    statement: `Read only '(' and ')' in text, ignoring other characters. Return true exactly when parentheses are balanced and nesting never exceeds ${n}. Empty text is valid.`,
    body: `let depth = 0; for (const char of text) { if (char === "(") depth++; else if (char === ")") depth--; if (depth < 0 || depth > ${n}) return false; } return depth === 0;`,
    alternative: `let depth = 0, valid = true; for (const char of text) { depth += Number(char === "(") - Number(char === ")"); valid = valid && depth >= 0 && depth <= ${n}; } return valid && depth === 0;`,
    explanation:
      "Track current nesting, reject a closing bracket without an opener, and enforce the maximum at every point.",
    hint: "A final depth of zero alone does not prove the sequence stayed valid along the way.",
    tests: cases<string>(
      [
        ["at limit", "(".repeat(n) + ")".repeat(n)],
        ["over limit", "(".repeat(n + 1) + ")".repeat(n + 1)],
        ["empty", ""],
        ["early close", ")("],
        ["unclosed", "("],
        ["ignored text", "a(b)c"],
      ],
      (text) => {
        let depth = 0;
        for (const char of text) {
          depth += Number(char === "(") - Number(char === ")");
          if (depth < 0 || depth > n) return false;
        }
        return depth === 0;
      },
    ),
    wrong: `let depth = 0; for (const char of text) depth += Number(char === "(") - Number(char === ")"); return depth === 0;`,
  }),
  "compress-runs": (n) => ({
    parameter: "text",
    statement: `Compress each consecutive run of the same ASCII character by keeping at most its first ${n} copies. Runs are case-sensitive. Empty input returns "".`,
    body: `let result = "", run = 0, previous = ""; for (const char of text) { run = char === previous ? run + 1 : 1; if (run <= ${n}) result += char; previous = char; } return result;`,
    alternative: `return text.replace(/([\\s\\S])\\1*/g, match => match.slice(0, ${n}));`,
    explanation:
      "Count repeated adjacent characters, resetting at each change. Later runs of the same character are independent.",
    hint: "Compare with the previous source character, even when a copy was omitted.",
    tests: cases<string>(
      [
        ["long run", "a".repeat(n + 2) + "b"],
        ["separate runs", "a".repeat(n + 1) + "b" + "a".repeat(n + 1)],
        ["empty", ""],
        ["exact", "x".repeat(n)],
        ["case", "A".repeat(n + 1) + "a".repeat(n + 1)],
        ["newlines", "\n".repeat(n + 1)],
      ],
      (text) => text.replace(/([\s\S])\1*/g, (match) => match.slice(0, n)),
    ),
    wrong: `return [...new Set(text)].join("");`,
  }),
};
