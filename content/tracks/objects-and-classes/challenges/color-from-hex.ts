import { defineChallenge } from "@/lib/content/define";

const DRIVER = `// The tests call colorInfo. Leave it as it is.
function colorInfo(hex) {
  const color = Color.fromHex(hex);
  return {
    isColor: color instanceof Color,
    rgb: [color.red, color.green, color.blue],
    hex: color.toHex(),
    gray: color.isGray,
  };
}
`;

export default defineChallenge({
  id: "color-from-hex",
  track: "objects-and-classes",
  title: "A colour from hex",
  difficulty: "easy",
  access: "pro",
  concepts: ["classes", "static-methods", "factory-method", "getters", "string-methods"],
  statement: `Web pages write colours as **hex codes** such as \`"#ff8800"\`: three pairs of hexadecimal digits for red, green and blue, each from \`00\` (0) to \`ff\` (255). A short form uses one digit per colour, which is doubled: \`"#f80"\` means \`"#ff8800"\`.

Finish the \`Color\` class. Its constructor takes three numbers, \`new Color(255, 136, 0)\`. Add:

- a **static** method \`Color.fromHex(hex)\` that reads a code and returns a new \`Color\`. The code starts with \`#\`, has 3 or 6 digits, and may use capital letters. A static method that builds instances like this is called a **factory method**.
- \`toHex()\`, which returns the 6-digit code in lowercase, such as \`"#ff8800"\`.
- \`isGray\`, a getter that is \`true\` when red, green and blue are all equal.

Two helpers: \`parseInt("f8", 16)\` reads hexadecimal text and gives \`248\`; \`(248).toString(16)\` goes the other way and gives \`"f8"\`. \`"5".padStart(2, "0")\` gives \`"05"\`.

The starter includes \`colorInfo(hex)\`, which uses each part of the class. The tests call \`colorInfo\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`colorInfo("#ff8800")\` | \`{ isColor: true, rgb: [255, 136, 0], hex: "#ff8800", gray: false }\` |
| \`colorInfo("#F80")\` | \`{ isColor: true, rgb: [255, 136, 0], hex: "#ff8800", gray: false }\` |
| \`colorInfo("#777777")\` | \`{ isColor: true, rgb: [119, 119, 119], hex: "#777777", gray: true }\` |`,
  functionName: "colorInfo",
  starter: `class Color {
  constructor(red, green, blue) {
    this.red = red;
    this.green = green;
    this.blue = blue;
  }

  // 1. static fromHex(hex): drop the "#"; if 3 digits are left, double each one;
  //    read each pair with parseInt(pair, 16); return a new Color.
  // 2. toHex(): turn each number back into 2 hex digits (padStart) and join them after "#".
  // 3. get isGray: true when all three numbers are equal.
}

${DRIVER}`,
  visibleTests: [
    {
      args: ["#ff8800"],
      expected: { isColor: true, rgb: [255, 136, 0], hex: "#ff8800", gray: false },
    },
    { args: ["#F80"], expected: { isColor: true, rgb: [255, 136, 0], hex: "#ff8800", gray: false } },
    {
      args: ["#777777"],
      expected: { isColor: true, rgb: [119, 119, 119], hex: "#777777", gray: true },
    },
  ],
  hiddenTests: [
    {
      args: ["#000000"],
      expected: { isColor: true, rgb: [0, 0, 0], hex: "#000000", gray: true },
      label: "black: every part needs its leading zero",
    },
    {
      args: ["#0a0B0c"],
      expected: { isColor: true, rgb: [10, 11, 12], hex: "#0a0b0c", gray: false },
      label: "small numbers and mixed capitals",
    },
    {
      args: ["#FFF"],
      expected: { isColor: true, rgb: [255, 255, 255], hex: "#ffffff", gray: true },
      label: "short white",
    },
    {
      args: ["#123"],
      expected: { isColor: true, rgb: [17, 34, 51], hex: "#112233", gray: false },
      label: "short form doubles each digit",
    },
    {
      args: ["#808081"],
      expected: { isColor: true, rgb: [128, 128, 129], hex: "#808081", gray: false },
      label: "almost gray is not gray",
    },
  ],
  solution: `class Color {
  constructor(red, green, blue) {
    this.red = red;
    this.green = green;
    this.blue = blue;
  }

  static fromHex(hex) {
    let digits = hex.slice(1);
    if (digits.length === 3) {
      digits = digits[0] + digits[0] + digits[1] + digits[1] + digits[2] + digits[2];
    }
    return new Color(
      parseInt(digits.slice(0, 2), 16),
      parseInt(digits.slice(2, 4), 16),
      parseInt(digits.slice(4, 6), 16),
    );
  }

  toHex() {
    const pair = (n) => n.toString(16).padStart(2, "0");
    return \`#\${pair(this.red)}\${pair(this.green)}\${pair(this.blue)}\`;
  }

  get isGray() {
    return this.red === this.green && this.green === this.blue;
  }
}

${DRIVER}`,
  explanation: `\`fromHex\` is **static**: it belongs to the class itself and is called as \`Color.fromHex(...)\`, not on a colour. That fits, because there is no colour yet when you call it; making one is its whole job. Factory methods like this give a class a second, clearer way to be built, while the constructor keeps the simple form.

Inside \`fromHex\`:

1. \`hex.slice(1)\` drops the \`#\`.
2. For the short form, each digit is written twice, so \`"f80"\` becomes \`"ff8800"\`.
3. Each pair is read as base 16. \`parseInt\` accepts capitals, so \`"F8"\` and \`"f8"\` both give \`248\`.

\`toHex\` reverses it. \`toString(16)\` gives lowercase digits, but small numbers come out with one digit: \`(10).toString(16)\` is \`"a"\`. Without \`padStart(2, "0")\`, black would come out as \`"#000"\` and \`#0a0b0c\` as \`"#abc"\`, which is a different colour.

\`isGray\` compares red with green and green with blue. \`a === b === c\` would be a bug: it compares \`a === b\` first, then compares that \`true\` or \`false\` with \`c\`.`,
  alternative: {
    code: `class Color {
  constructor(red, green, blue) {
    this.red = red;
    this.green = green;
    this.blue = blue;
  }

  static fromHex(hex) {
    const digits = hex.slice(1).toLowerCase();
    const size = digits.length === 3 ? 1 : 2;
    const parts = [];
    for (let i = 0; i < 3; i++) {
      const piece = digits.slice(i * size, i * size + size);
      parts.push(parseInt(size === 1 ? piece + piece : piece, 16));
    }
    return new Color(parts[0], parts[1], parts[2]);
  }

  toHex() {
    return "#" + [this.red, this.green, this.blue]
      .map((n) => (n < 16 ? "0" : "") + n.toString(16))
      .join("");
  }

  get isGray() {
    return new Set([this.red, this.green, this.blue]).size === 1;
  }
}

${DRIVER}`,
    note: "One loop handles both lengths by working out how many digits each colour uses. A Set keeps only different values, so three equal numbers leave a Set of size 1.",
  },
});
