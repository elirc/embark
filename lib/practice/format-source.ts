/**
 * A small, dependency-free pretty printer for the generated practice solutions.
 *
 * Many practice families author their reference and alternative bodies as one minified line
 * (`const out=[];for(const x of input){if(!x)continue;out.push(x);}return out;`). Shown in the
 * "study the approach" panel and pasted into the editor, that line cannot teach anything, so the
 * catalogue builder passes single-line bodies through `formatSolutionBody`: one statement per line,
 * blocks indented, spaces around operators. It only changes whitespace. As a guard, the result is
 * re-tokenized and must match the input token for token, or the input is returned unchanged. The
 * practice catalogue test then runs every formatted solution against its cases.
 */

type Kind = "word" | "num" | "str" | "tmpl" | "re" | "punc" | "comment";
interface Token {
  kind: Kind;
  value: string;
}

const PUNCTUATORS = [
  ">>>=",
  "...",
  "===",
  "!==",
  "**=",
  "<<=",
  ">>=",
  ">>>",
  "&&=",
  "||=",
  "??=",
  "=>",
  "==",
  "!=",
  "<=",
  ">=",
  "&&",
  "||",
  "??",
  "?.",
  "++",
  "--",
  "+=",
  "-=",
  "*=",
  "/=",
  "%=",
  "&=",
  "|=",
  "^=",
  "**",
  "<<",
  ">>",
];

/** Keywords after which a `/` starts a regular expression, not a division. */
const REGEX_AFTER_WORD = new Set([
  "return",
  "typeof",
  "case",
  "do",
  "else",
  "in",
  "of",
  "new",
  "delete",
  "void",
  "throw",
  "instanceof",
  "yield",
  "await",
]);

/** Keywords followed by a space ("if (", "return [", "typeof x"). */
const SPACED_KEYWORDS = new Set([
  "if",
  "for",
  "while",
  "switch",
  "catch",
  "return",
  "typeof",
  "instanceof",
  "of",
  "in",
  "new",
  "else",
  "do",
  "throw",
  "const",
  "let",
  "var",
  "await",
  "yield",
  "case",
  "delete",
  "void",
  "async",
  "function",
  "class",
  "extends",
  "try",
  "finally",
]);

const BINARY = new Set([
  "=",
  "+=",
  "-=",
  "*=",
  "/=",
  "%=",
  "**=",
  "<<=",
  ">>=",
  ">>>=",
  "&=",
  "|=",
  "^=",
  "&&=",
  "||=",
  "??=",
  "==",
  "===",
  "!=",
  "!==",
  "<",
  ">",
  "<=",
  ">=",
  "&&",
  "||",
  "??",
  "*",
  "/",
  "%",
  "**",
  "&",
  "|",
  "^",
  "<<",
  ">>",
  ">>>",
  "=>",
]);

const isIdentStart = (c: string) => /[A-Za-z_$]/.test(c);
const isIdentPart = (c: string) => /[\w$]/.test(c);

function tokenize(source: string): Token[] | null {
  const tokens: Token[] = [];
  let i = 0;
  const last = () => tokens.at(-1);
  const regexAllowed = () => {
    const prev = last();
    if (!prev) return true;
    if (prev.kind === "word") return REGEX_AFTER_WORD.has(prev.value);
    if (prev.kind === "punc") return ![")", "]", "}", "++", "--"].includes(prev.value);
    return false;
  };
  /** Index just past a quoted string starting at `start`. */
  const skipString = (start: number): number => {
    const quote = source[start];
    let j = start + 1;
    while (j < source.length && source[j] !== quote) {
      if (source[j] === "\\") j++;
      if (source[j] === "\n") return -1;
      j++;
    }
    return j < source.length ? j + 1 : -1;
  };
  /** Index just past a template literal starting at `start`, including `${ }` expressions. */
  const skipTemplate = (start: number): number => {
    let j = start + 1;
    while (j < source.length) {
      const c = source[j];
      if (c === "\\") j += 2;
      else if (c === "`") return j + 1;
      else if (c === "$" && source[j + 1] === "{") {
        j += 2;
        let depth = 1;
        while (j < source.length && depth > 0) {
          const d = source[j];
          if (d === "{") depth++;
          else if (d === "}") depth--;
          else if (d === '"' || d === "'") {
            const end = skipString(j);
            if (end < 0) return -1;
            j = end;
            continue;
          } else if (d === "`") {
            const end = skipTemplate(j);
            if (end < 0) return -1;
            j = end;
            continue;
          }
          j++;
        }
        if (depth > 0) return -1;
      } else j++;
    }
    return -1;
  };
  while (i < source.length) {
    const c = source[i]!;
    if (/\s/.test(c)) {
      i++;
      continue;
    }
    if (c === "/" && source[i + 1] === "/") {
      const end = source.indexOf("\n", i);
      const stop = end < 0 ? source.length : end;
      tokens.push({ kind: "comment", value: source.slice(i, stop) });
      i = stop;
      continue;
    }
    if (c === "/" && source[i + 1] === "*") {
      const end = source.indexOf("*/", i + 2);
      if (end < 0) return null;
      tokens.push({ kind: "comment", value: source.slice(i, end + 2) });
      i = end + 2;
      continue;
    }
    if (c === '"' || c === "'") {
      const end = skipString(i);
      if (end < 0) return null;
      tokens.push({ kind: "str", value: source.slice(i, end) });
      i = end;
      continue;
    }
    if (c === "`") {
      const end = skipTemplate(i);
      if (end < 0) return null;
      tokens.push({ kind: "tmpl", value: source.slice(i, end) });
      i = end;
      continue;
    }
    if (c === "/" && regexAllowed()) {
      let j = i + 1;
      let inClass = false;
      while (j < source.length) {
        const d = source[j];
        if (d === "\\") j++;
        else if (d === "[") inClass = true;
        else if (d === "]") inClass = false;
        else if (d === "/" && !inClass) break;
        else if (d === "\n") return null;
        j++;
      }
      if (j >= source.length) return null;
      j++;
      while (j < source.length && /[a-z]/i.test(source[j]!)) j++;
      tokens.push({ kind: "re", value: source.slice(i, j) });
      i = j;
      continue;
    }
    if (/\d/.test(c) || (c === "." && /\d/.test(source[i + 1] ?? ""))) {
      let j = i + 1;
      const hex = /^0[xob]/i.test(source.slice(i, i + 2));
      while (j < source.length) {
        const d = source[j]!;
        // An exponent sign belongs to the number: `1e-5` is one token, not `1e - 5`.
        const exponentSign = (d === "+" || d === "-") && !hex && /[eE]/.test(source[j - 1]!);
        if (!/[\w.]/.test(d) && !exponentSign) break;
        // Stop before a member access on an integer literal such as `1..toString()`.
        if (d === "." && source[j + 1] === ".") break;
        j++;
      }
      tokens.push({ kind: "num", value: source.slice(i, j) });
      i = j;
      continue;
    }
    if (isIdentStart(c)) {
      let j = i + 1;
      while (j < source.length && isIdentPart(source[j]!)) j++;
      tokens.push({ kind: "word", value: source.slice(i, j) });
      i = j;
      continue;
    }
    let punc = PUNCTUATORS.find((p) => source.startsWith(p, i)) ?? c;
    // `a?.5:1` is a ternary with a number, not optional chaining.
    if (punc === "?." && /\d/.test(source[i + 2] ?? "")) punc = "?";
    tokens.push({ kind: "punc", value: punc });
    i += punc.length;
  }
  return tokens;
}

interface Frame {
  kind: "block" | "expr" | "paren" | "bracket";
  ternary: number;
}

const BLOCK_AFTER = new Set([")", "=>", ";", "{", "}"]);
const BLOCK_AFTER_WORD = new Set(["else", "try", "finally", "do"]);
const STAY_AFTER_BLOCK = new Set([")", ",", ".", ";", "]", "?.", ":"]);

function print(tokens: Token[], indentUnit: string): string {
  const lines: string[] = [];
  let line = "";
  let depth = 0;
  const stack: Frame[] = [{ kind: "block", ternary: 0 }];
  const frame = () => stack.at(-1)!;
  let prev: Token | undefined;
  let prevIsProperty = false;
  let prevUnary = false;

  const newline = () => {
    if (line.trim()) lines.push(indentUnit.repeat(depth) + line.trimEnd());
    line = "";
  };
  const keyword = (token: Token | undefined, isProperty: boolean) =>
    !!token && token.kind === "word" && !isProperty && SPACED_KEYWORDS.has(token.value);
  const valueLike = (token: Token | undefined) =>
    !!token && ["word", "num", "str", "tmpl", "re"].includes(token.kind);
  const endsOperand = (token: Token | undefined) =>
    !!token &&
    ((valueLike(token) && !(token.kind === "word" && REGEX_AFTER_WORD.has(token.value))) ||
      (token.kind === "punc" && [")", "]", "}", "++", "--"].includes(token.value)));
  const write = (text: string, spaceBefore: boolean) => {
    if (spaceBefore && line && !line.endsWith(" ")) line += " ";
    line += text;
  };

  for (let index = 0; index < tokens.length; index++) {
    const token = tokens[index]!;
    const next = tokens[index + 1];
    const v = token.value;
    const isProperty = prev?.kind === "punc" && (prev.value === "." || prev.value === "?.");
    let unary = false;

    if (token.kind === "comment") {
      write(v, true);
      if (v.startsWith("//")) newline();
    } else if (token.kind === "punc") {
      if (v === "{") {
        const block =
          !prev ||
          (prev.kind === "punc" && BLOCK_AFTER.has(prev.value) && frame().kind !== "expr") ||
          (prev.kind === "punc" && (prev.value === ")" || prev.value === "=>")) ||
          (prev.kind === "word" && !prevIsProperty && BLOCK_AFTER_WORD.has(prev.value));
        if (block) {
          write("{", true);
          stack.push({ kind: "block", ternary: 0 });
          newline();
          depth++;
        } else {
          const empty = next?.kind === "punc" && next.value === "}";
          write(
            empty ? "{" : "{ ",
            !!prev && !(prev.kind === "punc" && ["(", "[", "...", "!"].includes(prev.value)),
          );
          stack.push({ kind: "expr", ternary: 0 });
        }
      } else if (v === "}") {
        const closing = stack.length > 1 ? stack.pop()! : frame();
        if (closing.kind === "block") {
          newline();
          depth = Math.max(0, depth - 1);
          write("}", false);
          const stays =
            next &&
            ((next.kind === "punc" && STAY_AFTER_BLOCK.has(next.value)) ||
              (next.kind === "word" && ["else", "catch", "finally", "while"].includes(next.value)));
          if (!stays) newline();
        } else {
          write(line.endsWith("{") ? "}" : " }", false);
        }
      } else if (v === "(" || v === "[") {
        const spaced =
          keyword(prev, prevIsProperty) ||
          (prev?.kind === "punc" &&
            (BINARY.has(prev.value) || [",", "?", ":", "+", "-"].includes(prev.value)) &&
            !prevUnary);
        write(v, spaced);
        stack.push({ kind: v === "(" ? "paren" : "bracket", ternary: 0 });
      } else if (v === ")" || v === "]") {
        if (stack.length > 1) stack.pop();
        write(v, false);
      } else if (v === ";") {
        write(";", false);
        if (frame().kind === "block") newline();
        else line += " ";
      } else if (v === ",") {
        write(", ", false);
      } else if (v === "." || v === "?.") {
        write(v, false);
      } else if (v === "...") {
        write(v, !!prev && prev.kind === "punc" && BINARY.has(prev.value));
      } else if (v === "!" || v === "~") {
        write(
          v,
          !!prev && !(prev.kind === "punc" && ["(", "[", "!", "~", "..."].includes(prev.value)),
        );
        unary = true;
      } else if (v === "++" || v === "--") {
        write(
          v,
          !endsOperand(prev) &&
            !!prev &&
            !(prev.kind === "punc" && ["(", "["].includes(prev.value)),
        );
        unary = !endsOperand(prev);
      } else if (v === "+" || v === "-") {
        if (endsOperand(prev)) {
          write(v, true);
          line += " ";
        } else {
          write(v, !!prev && !(prev.kind === "punc" && ["(", "[", "!"].includes(prev.value)));
          unary = true;
        }
      } else if (v === "?") {
        frame().ternary++;
        write("? ", true);
      } else if (v === ":") {
        if (frame().ternary > 0) {
          frame().ternary--;
          write(": ", true);
        } else write(": ", false);
      } else if (BINARY.has(v)) {
        write(v, true);
        line += " ";
      } else {
        write(v, false);
      }
    } else {
      // Words, numbers, strings, templates and regular expressions.
      const afterValue = valueLike(prev) && !(token.kind === "tmpl" && prev?.kind === "word");
      const afterClose = prev?.kind === "punc" && [")", "]"].includes(prev.value);
      const afterBlockClose = prev?.kind === "punc" && prev.value === "}";
      write(
        v,
        afterValue ||
          keyword(prev, prevIsProperty) ||
          (afterClose && token.kind === "word") ||
          (afterBlockClose && !!line),
      );
    }
    prevIsProperty = isProperty;
    prevUnary = unary;
    prev = token;
  }
  newline();
  return lines.join("\n");
}

const sameTokens = (a: Token[], b: Token[]) =>
  a.length === b.length && a.every((token, index) => token.value === b[index]!.value);

/**
 * Statements on one line of source: `;` outside strings, regular expressions and `for (...)`
 * headers. A rough count, used only to decide whether a hand-laid-out body needs reflowing.
 */
export function statementsOnLine(line: string): number {
  const bare = line
    .replace(/"(?:[^"\\]|\\.)*"|'(?:[^'\\]|\\.)*'|`(?:[^`\\]|\\.)*`/g, '""')
    .replace(/\/(?:[^/\\\n]|\\.)+\/[a-z]*/g, "/re/")
    .replace(/for \((?:[^()]|\([^()]*\))*\)/g, "for ()");
  return (bare.match(/;/g) ?? []).length;
}

/**
 * Lay out a solution body as indented, one-statement-per-line code. A body that already has line
 * breaks and one statement per line was laid out by hand and is returned unchanged, as is anything
 * the tokenizer cannot read or would not reproduce token for token.
 */
export function formatSolutionBody(body: string, indentUnit = "  "): string {
  if (body.includes("\n") && body.split("\n").every((line) => statementsOnLine(line) <= 1))
    return body;
  const tokens = tokenize(body);
  if (!tokens) return body;
  const formatted = print(tokens, indentUnit);
  const check = tokenize(formatted);
  return check && sameTokens(tokens, check) ? formatted : body;
}
