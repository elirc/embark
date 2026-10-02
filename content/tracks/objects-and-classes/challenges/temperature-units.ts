import { defineChallenge } from "@/lib/content/define";

const DRIVER = `
// The tests call thermometer. Leave it as it is.
function thermometer(celsius, changes) {
  const round = (n) => Math.round(n * 100) / 100;
  const read = (t) => [round(t.celsius), round(t.fahrenheit), round(t.kelvin)];
  let temp;
  try {
    temp = new Temperature(celsius);
  } catch (error) {
    return [error.name];
  }
  const readings = [read(temp)];
  for (const [unit, value] of changes) {
    try {
      temp[unit] = value;
      readings.push(read(temp));
    } catch (error) {
      readings.push(error.name);
    }
  }
  return readings;
}
`;

export default defineChallenge({
  id: "temperature-units",
  track: "objects-and-classes",
  title: "One temperature, three units",
  difficulty: "medium",
  access: "pro",
  concepts: ["classes", "getters", "setters", "private-fields", "errors"],
  statement: `A \`Temperature\` stores one number, the temperature in degrees Celsius, in a private field \`#celsius\`. Every unit is a **getter and setter pair** on top of that one number:

| Unit | Read it | Set it |
| --- | --- | --- |
| \`celsius\` | \`#celsius\` | store the value |
| \`fahrenheit\` | \`celsius * 9 / 5 + 32\` | \`celsius = (value - 32) * 5 / 9\` |
| \`kelvin\` | \`celsius + 273.15\` | \`celsius = value - 273.15\` |

Nothing can be colder than **absolute zero**, \`-273.15\` °C. If the constructor or any setter would make the temperature lower than that, throw a \`RangeError\` and leave the stored value as it was. Exactly \`-273.15\` °C is allowed.

\`\`\`js
const temp = new Temperature(0);
temp.fahrenheit = 50;
console.log(temp.celsius); // 10
temp.kelvin = -5;          // RangeError: nothing is colder than 0 kelvin
console.log(temp.celsius); // 10: unchanged
\`\`\`

The starter has \`celsius\` and the \`fahrenheit\` getter. Add the rule, the \`fahrenheit\` setter and both halves of \`kelvin\`.

The starter also includes \`thermometer(celsius, changes)\`. It makes a temperature and records \`[celsius, fahrenheit, kelvin]\`, rounded to 2 decimal places. Then for each change, such as \`["kelvin", 300]\`, it sets that unit and records the three readings again, or records the error's name if one was thrown. The tests call \`thermometer\`. Leave it as it is.

| Call | Returns |
| --- | --- |
| \`thermometer(100, [])\` | \`[[100, 212, 373.15]]\` |
| \`thermometer(0, [["fahrenheit", 50], ["kelvin", 300]])\` | \`[[0, 32, 273.15], [10, 50, 283.15], [26.85, 80.33, 300]]\` |`,
  functionName: "thermometer",
  starter: `class Temperature {
  #celsius;

  constructor(celsius) {
    this.celsius = celsius;
  }

  get celsius() {
    return this.#celsius;
  }

  set celsius(value) {
    // Refuse anything colder than absolute zero.
    this.#celsius = value;
  }

  get fahrenheit() {
    return (this.#celsius * 9) / 5 + 32;
  }

  // Add a fahrenheit setter, and a kelvin getter and setter.
}
${DRIVER}`,
  visibleTests: [
    { args: [100, []], expected: [[100, 212, 373.15]] },
    {
      args: [
        0,
        [
          ["fahrenheit", 50],
          ["kelvin", 300],
        ],
      ],
      expected: [
        [0, 32, 273.15],
        [10, 50, 283.15],
        [26.85, 80.33, 300],
      ],
    },
  ],
  hiddenTests: [
    {
      args: [20, [["celsius", -40]]],
      expected: [
        [20, 68, 293.15],
        [-40, -40, 233.15],
      ],
      label: "celsius can be set too",
    },
    {
      args: [
        10,
        [
          ["kelvin", -5],
          ["fahrenheit", 32],
        ],
      ],
      expected: [[10, 50, 283.15], "RangeError", [0, 32, 273.15]],
      label: "a kelvin setting below zero is refused",
    },
    {
      args: [5, [["fahrenheit", -500]]],
      expected: [[5, 41, 278.15], "RangeError"],
      label: "a fahrenheit setting that is too cold",
    },
    {
      args: [1, [["celsius", -274]]],
      expected: [[1, 33.8, 274.15], "RangeError"],
      label: "a celsius setting that is too cold",
    },
    {
      args: [0, [["kelvin", 0]]],
      expected: [
        [0, 32, 273.15],
        [-273.15, -459.67, 0],
      ],
      label: "exactly absolute zero is allowed",
    },
    { args: [-300, []], expected: ["RangeError"], label: "the constructor checks too" },
  ],
  solution: `class Temperature {
  #celsius;

  constructor(celsius) {
    this.celsius = celsius;
  }

  get celsius() {
    return this.#celsius;
  }

  set celsius(value) {
    if (value < -273.15) {
      throw new RangeError("Nothing is colder than absolute zero");
    }
    this.#celsius = value;
  }

  get fahrenheit() {
    return (this.#celsius * 9) / 5 + 32;
  }

  set fahrenheit(value) {
    this.celsius = ((value - 32) * 5) / 9;
  }

  get kelvin() {
    return this.#celsius + 273.15;
  }

  set kelvin(value) {
    this.celsius = value - 273.15;
  }
}
${DRIVER}`,
  explanation: `Only one number is stored, \`#celsius\`. The other units are **computed** by getters, so they can never disagree with each other. A setter does the conversion the other way and stores Celsius.

The key move is that the \`fahrenheit\` and \`kelvin\` setters do not write \`#celsius\` directly. They assign \`this.celsius = ...\`, which runs the \`celsius\` **setter**, so the absolute-zero rule lives in one place and every way in passes through it. The constructor does the same: \`this.celsius = celsius\` goes through the setter too, which is why \`new Temperature(-300)\` throws.

\`throw\` stops the setter before the assignment line, so a refused value leaves the old one in place.

In the starter, \`temp.fahrenheit = 50\` failed because a property with a getter but no setter cannot be assigned: in strict mode that is a TypeError. And \`kelvin\` did not exist, so reading it gave \`undefined\`.`,
  alternative: {
    code: `const ABSOLUTE_ZERO = -273.15;

class Temperature {
  #celsius;

  constructor(celsius) {
    this.#store(celsius);
  }

  #store(value) {
    if (value < ABSOLUTE_ZERO) {
      throw new RangeError(\`\${value} °C is below absolute zero\`);
    }
    this.#celsius = value;
  }

  get celsius() {
    return this.#celsius;
  }

  set celsius(value) {
    this.#store(value);
  }

  get fahrenheit() {
    return (this.#celsius * 9) / 5 + 32;
  }

  set fahrenheit(value) {
    this.#store(((value - 32) * 5) / 9);
  }

  get kelvin() {
    return this.#celsius - ABSOLUTE_ZERO;
  }

  set kelvin(value) {
    this.#store(value + ABSOLUTE_ZERO);
  }
}
${DRIVER}`,
    note: "A private method, `#store`, holds the check, and every setter calls it. It reads the same as routing through the celsius setter, but makes the shared step explicit. Naming the constant once avoids typing -273.15 in three places.",
  },
});
