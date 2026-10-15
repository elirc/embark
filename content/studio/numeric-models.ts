import { deepTrack } from "./deep-authoring";

export const numericModels = deepTrack("numeric-models", [
  {
    id: "binary-floating-sums",
    title: "Binary fractions and decimal sums",
    level: "intermediate",
    lesson: "first-steps/numbers",
    summary: "Explain why familiar decimal fractions may not add to an exact decimal result.",
    tags: ["floating point", "precision", "fractions"],
    principle:
      "JavaScript Number uses binary floating-point values. Many decimal fractions have no finite binary representation, so the stored operands are nearby approximations and their sum can expose a tiny difference.",
    pitfall:
      "Rounding the display may be enough for measurement, but it is not a universal fix for financial calculations. Use integer minor units or a decimal model when exact decimal accounting is required.",
    story:
      "Measuring a length with a ruler whose marks cannot land exactly on one tenth produces a nearby mark.",
    mapping: ["Binary representation = ruler marks", "Decimal input = desired length"],
    boundary:
      "Floating-point arithmetic is deterministic for these values; the issue is representation, not randomness.",
    code: "console.log(0.1 + 0.2);\nconsole.log((0.1 + 0.2) === 0.3);",
    output: "0.30000000000000004\nfalse",
    steps: [
      ["Store fractions", "Each decimal operand is approximated in binary."],
      ["Add", "The sum follows floating-point arithmetic."],
      ["Compare", "The stored sum differs from the stored 0.3 value."],
    ],
    question: [
      "Why can 0.1 + 0.2 differ from 0.3?",
      [
        "JavaScript randomizes addition",
        "The operands are binary approximations",
        "The plus operator concatenates numbers",
        "The console rounds integers",
      ],
      1,
      "These decimal fractions cannot be represented exactly in binary floating point.",
    ],
    bug: [
      "const total = 0.1 + 0.2;\nif (total === 0.3) console.log('paid');",
      "Why may the branch be skipped?",
      [
        "The binary sum differs slightly",
        "Strict equality is asynchronous",
        "0.3 is a string",
        "Addition returns undefined",
      ],
      0,
      "Choose an exact unit model or a documented tolerance for the domain.",
    ],
    recall: [
      "What causes the 0.1 + 0.2 surprise?",
      "Binary floating point stores nearby approximations of those decimal fractions.",
    ],
    interview: [
      "How would you store an exact small currency amount?",
      ["Represent minor units as integers", "Check safe range", "Convert only for display"],
      "When would a numeric tolerance be appropriate instead?",
    ],
    compare: [
      "Integer tenths",
      "console.log((1 + 2) / 10);",
      "Adding integer tenths first avoids the troublesome fractional addition in this case.",
    ],
    build: [
      "Measurement comparer",
      "Compare two measured totals under an explicit tolerance.",
      ["Document tolerance units", "Compare absolute difference", "Test equal and near values"],
      "Add a separate exact-cent calculation to show a different policy.",
    ],
  },
  {
    id: "rounding-ties-negative",
    title: "Math.round at negative half values",
    level: "intermediate",
    lesson: "first-steps/numbers",
    summary: "Predict JavaScript rounding at half increments, including negative values.",
    tags: ["rounding", "Math.round", "negative numbers"],
    principle:
      "Math.round chooses the nearest integer, and an exact halfway case goes toward positive Infinity. Thus a negative half may round toward zero rather than away from zero.",
    pitfall:
      "Rounding policy is a domain decision. Tax, statistics, and grading may require different tie rules; do not assume Math.round implements banker’s rounding or symmetric away-from-zero behavior.",
    story:
      "At the midpoint between numbered floors, the elevator's tie rule always chooses the higher-numbered floor.",
    mapping: ["Integers = floors", "Halfway tie = higher numbered floor"],
    boundary: "Floating-point input may be only approximately halfway after earlier calculations.",
    code: "console.log(Math.round(1.5));\nconsole.log(Math.round(-1.5));\nconsole.log(Math.round(-1.6));",
    output: "2\n-1\n-2",
    steps: [
      ["Positive tie", "One and a half chooses two."],
      ["Negative tie", "Negative one and a half chooses negative one."],
      ["Past midpoint", "Negative 1.6 is closer to negative two."],
    ],
    question: [
      "What is Math.round(-2.5)?",
      ["-3", "-2", "2", "NaN"],
      1,
      "The exact tie goes toward positive Infinity, yielding negative two.",
    ],
    bug: [
      "const rounded = Math.round(-1.5);\nconsole.log(rounded === -2);",
      "Why does the expected-away-from-zero test fail?",
      [
        "Ties go toward positive Infinity",
        "round only supports positives",
        "The value is a string",
        "=== rounds again",
      ],
      0,
      "Choose a custom policy if the domain requires symmetric away-from-zero ties.",
    ],
    recall: [
      "Which direction does Math.round take an exact half tie?",
      "Toward positive Infinity, including for negative numbers.",
    ],
    interview: [
      "How would you implement a documented rounding policy?",
      ["State tie behavior", "Test negative halves", "Consider binary approximation"],
      "How would you test a value just to either side of a tie?",
    ],
    compare: [
      "Truncation",
      "console.log(Math.trunc(-1.6));",
      "Truncation discards the fractional part and follows a different rule.",
    ],
    build: [
      "Rounding explorer",
      "Display round, floor, ceil, and trunc results for user-chosen values.",
      ["Include negative fractions", "Label tie behavior", "Test exact halves"],
      "Add a custom away-from-zero tie rule and compare it.",
    ],
  },
  {
    id: "remainder-versus-modulo",
    title: "Remainders with negative operands",
    level: "intermediate",
    lesson: "first-steps/numbers",
    summary: "Distinguish JavaScript remainder from nonnegative modular wrapping.",
    tags: ["remainder", "modulo", "wrapping"],
    principle:
      "The % operator returns a remainder whose sign follows the dividend. This differs from the nonnegative modulo often wanted when wrapping a negative index into a positive cycle.",
    pitfall:
      "The normalization formula ((n % size) + size) % size assumes a positive size. Validate that size is a positive integer before using it as a ring length or array count.",
    story:
      "Walking backward three steps from zero leaves a signed displacement; mapping it onto a circular track gives a positive lane position.",
    mapping: ["Remainder = signed displacement", "Normalized modulo = track position"],
    boundary: "The track model assumes a positive number of positions and integer steps.",
    code: "const n = -1;\nconst size = 5;\nconsole.log(n % size);\nconsole.log(((n % size) + size) % size);",
    output: "-1\n4",
    steps: [
      ["Take remainder", "Negative one remains negative one under %."],
      ["Shift", "Adding the cycle size moves it into range."],
      ["Wrap", "The final remainder produces index four."],
    ],
    question: [
      "What is -1 % 5 in JavaScript?",
      ["4", "-1", "0", "NaN"],
      1,
      "JavaScript remainder preserves the dividend's negative sign.",
    ],
    bug: [
      "const previous = (0 - 1) % 5;\nconsole.log(previous);",
      "Why is this not the last valid array index?",
      [
        "Remainder can be negative",
        "Arrays begin at one",
        "The size is too large",
        "Subtraction is string concatenation",
      ],
      0,
      "Normalize the remainder into the nonnegative range for circular indexes.",
    ],
    recall: [
      "What sign can the % result have?",
      "The remainder can be negative when the dividend is negative.",
    ],
    interview: [
      "How would you wrap an index around a five-item list?",
      ["Require positive size", "Normalize negative remainder", "Test crossing both ends"],
      "What should happen when the list is empty?",
    ],
    compare: [
      "Positive remainder",
      "console.log(6 % 5);",
      "Positive dividends already produce the expected nonnegative cycle position.",
    ],
    build: [
      "Circular navigator",
      "Return a valid next index after positive or negative step counts.",
      ["Reject empty lists", "Normalize negative steps", "Test large jumps"],
      "Support navigation by a configurable stride.",
    ],
  },
  {
    id: "finite-number-validation",
    title: "Finite values as an input contract",
    level: "intermediate",
    lesson: "first-steps/values-and-types",
    summary: "Reject NaN and Infinity when an algorithm requires a finite number.",
    tags: ["Number.isFinite", "validation", "Infinity"],
    principle:
      "Number.isFinite returns true only for number values that are neither NaN nor positive or negative Infinity. It does not coerce strings, making it useful after an explicit parsing step.",
    pitfall:
      "A finite number can still be fractional, negative, or outside a useful range. Add integer and range checks according to the algorithm's contract rather than treating finite as complete validation.",
    story:
      "A scale reports an actual bounded reading, while invalid or unbounded symbols are not usable measurements.",
    mapping: ["Finite number = usable reading", "NaN/Infinity = unusable report"],
    boundary: "Finite does not imply safe integer precision or domain suitability.",
    code: "console.log(Number.isFinite(12));\nconsole.log(Number.isFinite(Infinity));\nconsole.log(Number.isFinite('12'));",
    output: "true\nfalse\nfalse",
    steps: [
      ["Check number", "Twelve is a finite numeric value."],
      ["Check infinity", "Infinity is excluded."],
      ["Check text", "The string is not silently converted."],
    ],
    question: [
      "Which value passes Number.isFinite?",
      ["'4'", "NaN", "Infinity", "4"],
      3,
      "Only the numeric four is a finite number without coercion.",
    ],
    bug: [
      "const amount = Number('Infinity');\nif (!Number.isNaN(amount)) console.log('valid');",
      "Why is this validation too weak?",
      [
        "Infinity is not NaN",
        "Number returns a string",
        "isNaN always returns false",
        "Infinity is an integer",
      ],
      0,
      "Use Number.isFinite when the contract excludes infinite results too.",
    ],
    recall: [
      "Does Number.isFinite convert numeric strings?",
      "No; numeric strings return false until explicitly converted.",
    ],
    interview: [
      "How would you validate a quantity from text?",
      ["Parse explicitly", "Require a finite number", "Check integer and allowed range"],
      "Why is NaN-only checking insufficient?",
    ],
    compare: [
      "Coercing global check",
      "console.log(isFinite('12'));",
      "Global isFinite converts the string first, which may hide an input-type mismatch.",
    ],
    build: [
      "Quantity guard",
      "Accept text quantities only when they parse to finite nonnegative integers.",
      ["Parse once", "Check finiteness", "Check integer and range"],
      "Return distinct feedback for malformed, fractional, and excessive values.",
    ],
  },
  {
    id: "bigint-number-boundary",
    title: "BigInt and Number are different arithmetic domains",
    level: "advanced",
    lesson: "modern-javascript/dates-numbers-intl",
    summary: "Use BigInt for exact large integers while converting deliberately at boundaries.",
    tags: ["BigInt", "Number", "precision"],
    principle:
      "BigInt represents integers with arbitrary precision, while Number uses floating point. Arithmetic operators generally require operands from the same domain, so mixing 1n and 1 throws a TypeError.",
    pitfall:
      "Converting a large BigInt to Number can lose precision, and JSON.stringify does not serialize BigInt directly. Keep values in one domain through a calculation and define a string or custom serialization boundary.",
    story:
      "Two ledgers use different units; entries must be converted deliberately before arithmetic can combine them.",
    mapping: ["BigInt = exact integer ledger", "Number = floating-point ledger"],
    boundary: "BigInt does not support fractions, so it is not a general replacement for Number.",
    code: "const large = 9007199254740993n;\nconsole.log(String(large + 2n));\nconsole.log(typeof large);",
    output: "9007199254740995\nbigint",
    steps: [
      ["Create exact integer", "The n suffix selects BigInt."],
      ["Add within domain", "Both operands are BigInt values."],
      ["Display", "String conversion preserves the exact digits."],
    ],
    question: [
      "What does 1n + 1 do?",
      ["Returns 2n", "Returns 2", "Throws a TypeError", "Returns NaN"],
      2,
      "BigInt and Number cannot be mixed in arithmetic without explicit conversion.",
    ],
    bug: [
      "const total = 9007199254740993n + 1;",
      "Why does this expression fail?",
      [
        "The operands mix BigInt and Number",
        "The integer is negative",
        "BigInt cannot add",
        "The value is a string",
      ],
      0,
      "Use 1n or convert intentionally, while considering precision loss.",
    ],
    recall: [
      "What is the risk of Number(largeBigInt)?",
      "A large exact integer may lose precision when converted to Number.",
    ],
    interview: [
      "How would you send a large integer through JSON?",
      [
        "Keep arithmetic in BigInt",
        "Serialize as a decimal string",
        "Parse with BigInt at the receiver",
      ],
      "What validation is needed before parsing untrusted decimal text?",
    ],
    compare: [
      "Number precision boundary",
      "console.log(Number(9007199254740993n));",
      "Converting this BigInt to Number loses the last integer's exact identity.",
    ],
    build: [
      "Large-counter serializer",
      "Increment a BigInt counter and round-trip it through a JSON string field.",
      ["Use BigInt arithmetic", "Serialize decimal digits", "Parse deliberately"],
      "Reject fractional and signed formats outside your documented contract.",
    ],
  },
  {
    id: "unit-conversion-contract",
    title: "Units belong in numeric contracts",
    level: "intermediate",
    lesson: "functions/parameters-and-return",
    summary: "Prevent arithmetic mistakes by naming and converting physical units explicitly.",
    tags: ["units", "conversion", "contracts"],
    principle:
      "A bare number does not communicate whether it measures milliseconds, seconds, meters, or pixels. Naming units in variables and conversion functions makes arithmetic and comparison rules visible.",
    pitfall:
      "Adding measurements in different units can produce plausible but wrong results. Convert to one common unit before combining, and verify that conversion factors are applied in the correct direction.",
    story:
      "A recipe cannot add three cups to two grams until both are interpreted under a meaningful conversion.",
    mapping: ["Unit name = recipe measure", "Conversion = common measuring system"],
    boundary:
      "Some units require context or nonlinear conversion, so a simple multiplier is not always enough.",
    code: "const seconds = 2;\nconst milliseconds = 250;\nconst totalMilliseconds = seconds * 1000 + milliseconds;\nconsole.log(totalMilliseconds);",
    output: "2250",
    steps: [
      ["Name units", "Each input states its measurement unit."],
      ["Convert", "Seconds become milliseconds by multiplying by one thousand."],
      ["Combine", "Both terms now share a unit."],
    ],
    question: [
      "Before adding seconds and milliseconds, what should you do?",
      ["Round both", "Convert to a common unit", "Concatenate labels", "Use modulo"],
      1,
      "Arithmetic addition needs quantities expressed in compatible units.",
    ],
    bug: [
      "const seconds = 2;\nconst milliseconds = 250;\nconsole.log(seconds + milliseconds);",
      "What is the defect?",
      [
        "The values use different units",
        "Numbers cannot be added",
        "Milliseconds are strings",
        "The result overflows",
      ],
      0,
      "Convert one quantity before summing them.",
    ],
    recall: [
      "Why put units in numeric variable names?",
      "They reveal the measurement contract and help prevent mixing incompatible quantities.",
    ],
    interview: [
      "How would you design a duration API?",
      [
        "Choose a canonical internal unit",
        "Name public units explicitly",
        "Validate conversion and range",
      ],
      "How would you expose a formatted value without confusing it with the stored unit?",
    ],
    compare: [
      "Seconds as common unit",
      "console.log(2 + 250 / 1000);",
      "Converting milliseconds to seconds also works when the output unit is explicit.",
    ],
    build: [
      "Duration adder",
      "Combine durations supplied as seconds and milliseconds into a single millisecond total.",
      ["Document input units", "Convert before addition", "Test zero and fractional seconds"],
      "Add a display formatter that returns whole seconds and leftover milliseconds.",
    ],
  },
  {
    id: "epsilon-scale-comparison",
    title: "Tolerance depends on scale",
    level: "advanced",
    lesson: "first-steps/numbers",
    summary: "Use an absolute or relative tolerance that matches the values being compared.",
    tags: ["epsilon", "tolerance", "floating point"],
    principle:
      "A fixed absolute tolerance measures a maximum permitted difference in the same unit as the values. A relative tolerance scales with magnitude, which can be useful when comparing values across wide ranges.",
    pitfall:
      "Number.EPSILON is the spacing near one, not a universal equality threshold. Near zero, a pure relative test can be too strict; practical comparers often combine a domain-specific absolute and relative bound.",
    story:
      "A one-cent error is large for a one-cent bill but tiny for a million-dollar total; acceptable error depends on scale and purpose.",
    mapping: ["Absolute tolerance = fixed cent limit", "Relative tolerance = percentage limit"],
    boundary:
      "Financial accounting often demands exact decimal units rather than tolerance-based equality.",
    code: "const close = (a, b, abs, rel) => Math.abs(a - b) <= Math.max(abs, rel * Math.max(Math.abs(a), Math.abs(b)));\nconsole.log(close(1000, 1000.001, 0.0001, 0.00001));\nconsole.log(close(0, 0.001, 0.0001, 0.00001));",
    output: "true\nfalse",
    steps: [
      ["Measure difference", "Both pairs differ by roughly one thousandth."],
      ["Scale bound", "A large value permits a larger relative difference."],
      ["Near zero", "The fixed absolute bound controls the zero comparison."],
    ],
    question: [
      "Why is Number.EPSILON not a universal tolerance?",
      [
        "It is a string",
        "It describes spacing near one",
        "It only works with BigInt",
        "It always equals zero",
      ],
      1,
      "The suitable bound depends on magnitude, units, and domain requirements.",
    ],
    bug: [
      "const equal = (a, b) => Math.abs(a - b) < Number.EPSILON;\nconsole.log(equal(1e9, 1e9 + 0.001));",
      "What is wrong with treating this as universal equality?",
      [
        "The fixed threshold ignores scale",
        "EPSILON is negative",
        "Math.abs cannot read numbers",
        "Addition concatenates",
      ],
      0,
      "Choose an absolute and/or relative tolerance for the actual measurement domain.",
    ],
    recall: [
      "What does Number.EPSILON describe?",
      "The distance between one and the next representable Number greater than one.",
    ],
    interview: [
      "How would you compare approximate sensor readings?",
      [
        "State measurement units",
        "Choose absolute and relative bounds",
        "Test near zero and large values",
      ],
      "When would exact integer readings remove the need for tolerance?",
    ],
    compare: [
      "Absolute-only bound",
      "console.log(Math.abs(0 - 0.001) <= 0.01);",
      "An absolute bound can be appropriate when the domain has a fixed error unit.",
    ],
    build: [
      "Sensor comparator",
      "Implement a documented combined absolute and relative comparison.",
      ["Reject invalid tolerances", "Test near zero", "Test large magnitudes"],
      "Report the measured difference and allowed bound for debugging.",
    ],
  },
  {
    id: "range-clamping-contract",
    title: "Clamp values to an allowed range",
    level: "intermediate",
    lesson: "first-steps/numbers",
    summary: "Apply inclusive lower and upper bounds while checking the bound order.",
    tags: ["clamp", "range", "validation"],
    principle:
      "Clamping projects a finite value into an inclusive interval: values below the lower bound become the lower bound, values above the upper bound become the upper bound, and interior values remain unchanged.",
    pitfall:
      "Math.min and Math.max do not validate a contract by themselves. NaN propagates, and reversed bounds create surprising results; check finite inputs and require lower <= upper before clamping.",
    story: "A movable slider has end stops: pushing beyond an end leaves its handle at that end.",
    mapping: ["Lower/upper = end stops", "Input = proposed handle position"],
    boundary:
      "Clamping hides out-of-range intent, so some domains should reject instead of silently adjusting.",
    code: "const clamp = (value, lower, upper) => Math.min(upper, Math.max(lower, value));\nconsole.log(clamp(-2, 0, 10));\nconsole.log(clamp(6, 0, 10));\nconsole.log(clamp(12, 0, 10));",
    output: "0\n6\n10",
    steps: [
      ["Apply lower stop", "Math.max raises values below zero."],
      ["Apply upper stop", "Math.min lowers values above ten."],
      ["Keep interior", "Six passes through unchanged."],
    ],
    question: [
      "What should clamp(12, 0, 10) return?",
      ["0", "10", "12", "NaN"],
      1,
      "Twelve exceeds the inclusive upper bound, so it becomes ten.",
    ],
    bug: [
      "const clamp = (x, low, high) => Math.min(high, Math.max(low, x));\nconsole.log(clamp(5, 10, 0));",
      "Why is this call ill-defined?",
      [
        "The bounds are reversed",
        "Five is not finite",
        "Math.min needs arrays",
        "The value must be a string",
      ],
      0,
      "Require low <= high before using the standard clamp expression.",
    ],
    recall: [
      "When does a clamp leave a value unchanged?",
      "When the value lies within the inclusive lower and upper bounds.",
    ],
    interview: [
      "How would you make a robust clamp helper?",
      ["Validate finite numbers", "Check bound order", "Test below, within, and above"],
      "When should an API reject out-of-range input instead of clamping it?",
    ],
    compare: [
      "Reject policy",
      "const x = 12;\nconsole.log(x >= 0 && x <= 10 ? x : 'invalid');",
      "Validation reports an out-of-range request instead of silently moving it.",
    ],
    build: [
      "Volume control",
      "Clamp a proposed volume to the inclusive range from zero to one hundred.",
      ["Validate the input", "Test both limits", "Keep valid values"],
      "Add an alternative strict mode that returns an error for out-of-range values.",
    ],
  },
]);
