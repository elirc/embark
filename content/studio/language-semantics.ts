import { deepTrack } from "./deep-authoring";

export const languageSemantics = deepTrack("language-semantics", [
  {
    id: "nan-never-equals-itself",
    title: "Recognizing NaN without equality",
    level: "intermediate",
    lesson: "first-steps/values-and-types",
    summary:
      "Use Number.isNaN to identify an invalid numeric result without coercing other values.",
    tags: ["NaN", "equality", "numbers"],
    principle:
      "NaN is a number value representing an invalid numeric result, and it is unequal even to itself. Number.isNaN tests that exact value without converting strings or other inputs first.",
    pitfall:
      "The global isNaN converts its argument to a number, so a word can pass that test despite never having been a numeric result. Equality with NaN is always false; use the targeted predicate.",
    story:
      "A damaged measuring instrument reports an invalid reading rather than an ordinary measurement.",
    mapping: ["NaN = invalid reading", "Number.isNaN = inspect the reading itself"],
    boundary:
      "An invalid reading is still a JavaScript number value, so the analogy does not imply a separate type.",
    code: "const value = Number('oops');\nconsole.log(value === NaN);\nconsole.log(Number.isNaN(value));\nconsole.log(Number.isNaN('oops'));",
    output: "false\ntrue\nfalse",
    steps: [
      ["Convert", "Number cannot parse the word and produces NaN."],
      ["Compare", "NaN is unequal to every value, including itself."],
      ["Inspect", "Number.isNaN checks the value without coercion."],
    ],
    question: [
      "Which expression identifies a NaN value without coercion?",
      ["x === NaN", "Number.isNaN(x)", "isNaN(x)", "x == NaN"],
      1,
      "Number.isNaN examines the existing value; the global function converts first.",
    ],
    bug: [
      "const bad = Number('x');\nif (bad === NaN) console.log('invalid');",
      "Why is the invalid branch skipped?",
      [
        "Number returns null",
        "NaN is truthy",
        "NaN never equals itself",
        "=== converts NaN to text",
      ],
      2,
      "Even NaN === NaN is false, so use Number.isNaN(bad).",
    ],
    recall: [
      "What does Number.isNaN('x') return?",
      "False, because it does not coerce the string into a number.",
    ],
    interview: [
      "How would you reject an invalid numeric computation?",
      [
        "Compute before checking",
        "Use Number.isNaN on the result",
        "Keep strings separate from numbers",
      ],
      "When would a parsed value of Infinity need a separate check?",
    ],
    compare: [
      "Coercing global check",
      "console.log(isNaN('oops'));",
      "Global isNaN converts the word and therefore reports true.",
    ],
    build: [
      "Numeric input diagnostic",
      "Return distinct labels for a valid number, NaN, and a nonnumber input.",
      ["Check the original type", "Detect NaN specifically", "Keep zero as valid"],
      "Add a separate label for positive and negative Infinity.",
    ],
  },
  {
    id: "object-is-special-equality",
    title: "SameValue and signed zero",
    level: "intermediate",
    lesson: "decisions-and-loops/booleans-and-comparisons",
    summary: "Contrast Object.is with strict equality for NaN and signed zero.",
    tags: ["Object.is", "equality", "zero"],
    principle:
      "Object.is compares values using SameValue semantics. It considers NaN the same as NaN but distinguishes positive zero from negative zero, unlike strict equality.",
    pitfall:
      "Object.is does not compare object contents: two separately allocated objects remain different references. Choose the equality relation that matches the domain rule, rather than replacing every === mechanically.",
    story:
      "Two labels may name the same item while a signed measurement also preserves the direction from which zero was reached.",
    mapping: ["Object identity = same item", "Signed zero = direction retained at zero"],
    boundary:
      "Signed zero matters in some numeric operations but most ordinary UI comparisons should still use strict equality.",
    code: "console.log(Object.is(NaN, NaN));\nconsole.log(Object.is(0, -0));\nconsole.log(0 === -0);",
    output: "true\nfalse\ntrue",
    steps: [
      ["Test invalid numbers", "SameValue recognizes two NaN values as the same value."],
      ["Test signed zero", "Object.is preserves the sign distinction."],
      ["Compare strictness", "Strict equality treats both zeros as equal."],
    ],
    question: [
      "What differs between Object.is and ===?",
      [
        "Object.is compares object fields",
        "=== compares NaN equally",
        "Object.is distinguishes the two zeros",
        "=== ignores types",
      ],
      2,
      "Object.is distinguishes +0 and -0 and also equates NaN with itself.",
    ],
    bug: [
      "const a = { n: 1 };\nconst b = { n: 1 };\nconsole.log(Object.is(a, b));",
      "Why is the result false?",
      [
        "Objects are compared by reference",
        "Object.is only accepts numbers",
        "The property is nonenumerable",
        "The objects need freezing",
      ],
      0,
      "SameValue still compares object identity, not the shape or fields.",
    ],
    recall: [
      "What does Object.is(NaN, NaN) return?",
      "True, because SameValue treats NaN as the same value.",
    ],
    interview: [
      "When would Object.is be preferable to ===?",
      [
        "Explain NaN behavior",
        "Explain signed zero behavior",
        "Keep object identity semantics in mind",
      ],
      "How would you compare two records by selected fields?",
    ],
    compare: [
      "Strict equality",
      "console.log(NaN === NaN);\nconsole.log(0 === -0);",
      "Strict equality makes the opposite choices on these two numeric edge cases.",
    ],
    build: [
      "Equality behavior table",
      "Print outcomes for NaN, both zeros, and two separate equal-shaped records.",
      ["Use both comparison forms", "Label each test pair", "Explain object reference results"],
      "Add a comparison between an object and an alias to it.",
    ],
  },
  {
    id: "coercion-plus-operator",
    title: "The two jobs of plus",
    level: "intermediate",
    lesson: "first-steps/numbers",
    summary: "Predict when plus adds numeric values and when it concatenates text.",
    tags: ["coercion", "operators", "strings"],
    principle:
      "The plus operator first obtains primitive operands. If either primitive is a string, it concatenates their string forms; otherwise it performs numeric addition. This example uses Number operands; BigInt operands add within their own domain, and mixing Number with BigInt throws.",
    pitfall:
      "A string from a form or URL can silently change Number arithmetic into text concatenation. Convert the intended numeric input explicitly and validate the resulting Number before computing totals.",
    story:
      "A clerk may combine counts or glue label fragments depending on the kind of material handed over.",
    mapping: ["Numbers = counts to add", "String operand = label fragments to join"],
    boundary:
      "JavaScript determines this from conversion rules, not from a clerk's intent or variable names.",
    code: "console.log(2 + 3);\nconsole.log(2 + '3');\nconsole.log(2 + Number('3'));",
    output: "5\n23\n5",
    steps: [
      ["Add numbers", "Both operands are numeric, producing five."],
      ["Introduce text", "A string operand selects concatenation."],
      ["Convert deliberately", "Number restores numeric addition."],
    ],
    question: [
      "What is the value of 4 + '2'?",
      ["6", "42", "NaN", "TypeError"],
      1,
      "The string operand makes plus concatenate their text forms.",
    ],
    bug: [
      "const quantity = '2';\nconst total = 5 + quantity;\nconsole.log(total);",
      "Why does this print 52?",
      [
        "Number overflow",
        "The string selects concatenation",
        "The variable name changes conversion",
        "console.log combines arguments",
      ],
      1,
      "Explicitly convert and validate quantity before using numeric plus.",
    ],
    recall: [
      "When does binary plus concatenate?",
      "When either primitive operand is a string after primitive conversion.",
    ],
    interview: [
      "How should a checkout form compute quantity plus stock?",
      [
        "Convert incoming text explicitly",
        "Validate NaN or range",
        "Use numeric addition after validation",
      ],
      "What would subtraction do with a numeric string?",
    ],
    compare: [
      "Subtraction of a Number and numeric string",
      "console.log(5 - '2');",
      "Here minus converts the numeric string to a Number and subtracts; it does not concatenate text.",
    ],
    build: [
      "Quantity calculator",
      "Accept a text quantity and a numeric stock count, then compute their sum safely.",
      ["Convert the input", "Reject an invalid number", "Demonstrate the string pitfall"],
      "Require an integer quantity within a documented range.",
    ],
  },
  {
    id: "relational-string-order",
    title: "Lexical versus numeric comparisons",
    level: "intermediate",
    lesson: "decisions-and-loops/booleans-and-comparisons",
    summary: "Understand why two strings compare lexically even when they look like numbers.",
    tags: ["comparison", "coercion", "ordering"],
    principle:
      "When both operands of a relational comparison become strings, JavaScript compares their UTF-16 code units in order. When one is a number, numeric conversion may instead occur.",
    pitfall:
      "Text values such as '20' and '3' do not sort by numeric magnitude. A comparator for numeric data should convert and validate numbers before sorting, especially when strings came from external input.",
    story:
      "A dictionary shelves labels by their first differing character, while a scale compares quantities.",
    mapping: ["String comparison = dictionary order", "Numeric comparison = scale order"],
    boundary:
      "UTF-16 ordering is not locale-aware dictionary sorting; use Intl.Collator for human language ordering.",
    code: "console.log('20' < '3');\nconsole.log(20 < 3);\nconsole.log('20' < 3);",
    output: "true\nfalse\nfalse",
    steps: [
      ["Compare labels", "'2' precedes '3', so the first result is true."],
      ["Compare quantities", "Twenty is not less than three."],
      ["Mix types", "The string is converted numerically for this comparison."],
    ],
    question: [
      "Why is '12' < '2' true?",
      [
        "Twelve is smaller",
        "Strings are compared from the first differing code unit",
        "The operator rounds values",
        "The strings become booleans",
      ],
      1,
      "The first code unit '1' sorts before '2' in string comparison.",
    ],
    bug: [
      "const scores = ['9', '10'];\nconsole.log(scores.sort()[0]);",
      "Why does 10 come first?",
      [
        "The default sort uses text order",
        "sort reverses all arrays",
        "Nine became NaN",
        "The array lost an item",
      ],
      0,
      "Default sorting compares string forms; supply a numeric comparator after validation.",
    ],
    recall: [
      "What comparison is used when both relational operands are strings?",
      "Lexicographic comparison of their UTF-16 code units.",
    ],
    interview: [
      "How would you order numeric values received as text?",
      [
        "Parse and validate values",
        "Sort with numeric subtraction",
        "Preserve original text if needed",
      ],
      "How should names be sorted for a particular locale?",
    ],
    compare: [
      "Numeric sort",
      "console.log(['9', '10'].map(Number).sort((a, b) => a - b).join(','));",
      "Converting to numbers and supplying a comparator produces magnitude order.",
    ],
    build: [
      "Score ordering helper",
      "Sort a list of score strings numerically while rejecting malformed entries.",
      ["Convert every score", "Reject NaN", "Use a numeric comparator"],
      "Preserve each original label alongside its parsed score.",
    ],
  },
  {
    id: "in-operator-inheritance",
    title: "Property presence through the prototype chain",
    level: "intermediate",
    lesson: "arrays-and-objects/objects",
    summary: "Distinguish inherited property presence from own property presence.",
    tags: ["in", "prototype", "property"],
    principle:
      "The in operator asks whether a property exists anywhere on an object's prototype chain. Object.hasOwn asks whether that object itself owns the property, regardless of the property's value.",
    pitfall:
      "Checking obj.key !== undefined cannot distinguish an absent property from a present property whose value is undefined. For records with inherited behavior, in may include keys you did not intend to process.",
    story:
      "A person can own a book or borrow one through the household library; both are available, but only one is personally owned.",
    mapping: ["in = accessible in household", "Object.hasOwn = personally owned"],
    boundary:
      "Prototype lookup is a language mechanism, not an access-control or ownership permission system.",
    code: "const base = { role: 'reader' };\nconst user = Object.create(base);\nuser.name = 'Ada';\nconsole.log('role' in user);\nconsole.log(Object.hasOwn(user, 'role'));\nconsole.log(Object.hasOwn(user, 'name'));",
    output: "true\nfalse\ntrue",
    steps: [
      ["Create inheritance", "user delegates missing reads to base."],
      ["Ask availability", "in finds role along the prototype chain."],
      ["Ask ownership", "Object.hasOwn sees only user’s direct properties."],
    ],
    question: [
      "Which check excludes an inherited key?",
      ["key in obj", "obj[key] !== undefined", "Object.hasOwn(obj, key)", "Boolean(obj[key])"],
      2,
      "Object.hasOwn checks direct ownership even if the value is undefined.",
    ],
    bug: [
      "const base = { enabled: true };\nconst item = Object.create(base);\nif ('enabled' in item) console.log('own setting');",
      "What is wrong with the message?",
      [
        "in finds inherited properties too",
        "in checks values only",
        "Object.create copies properties",
        "The prototype is frozen",
      ],
      0,
      "The key is available through inheritance but is not owned by item.",
    ],
    recall: [
      "Does in include inherited properties?",
      "Yes; it searches the object and its prototype chain.",
    ],
    interview: [
      "How would you process only a record's direct keys?",
      [
        "Use Object.hasOwn or Object.keys",
        "Account for present undefined values",
        "Avoid prototype assumptions",
      ],
      "What would change for an object with a null prototype?",
    ],
    compare: [
      "Own key enumeration",
      "const value = Object.create({ inherited: 1 });\nvalue.direct = 2;\nconsole.log(Object.keys(value).join(','));",
      "Object.keys lists enumerable own string keys, unlike in presence checks.",
    ],
    build: [
      "Record provenance reporter",
      "Report whether a requested key is owned, inherited, or absent.",
      ["Check own property first", "Check prototype availability next", "Handle undefined values"],
      "Test a record created with Object.create(null).",
    ],
  },
  {
    id: "delete-versus-undefined",
    title: "Deleting a key versus clearing its value",
    level: "intermediate",
    lesson: "arrays-and-objects/objects",
    summary: "Model absent keys separately from keys that hold undefined.",
    tags: ["delete", "objects", "presence"],
    principle:
      "Assigning undefined changes a property's value but leaves the property present. The delete operator removes a configurable own property, which changes membership tests and own-key enumeration.",
    pitfall:
      "Deleting an array index leaves a hole rather than shifting later elements, so splice is usually the right operation for list removal. A nonconfigurable object property cannot be deleted successfully.",
    story:
      "An empty labeled drawer still occupies a slot; removing the drawer removes the slot itself.",
    mapping: ["undefined assignment = empty drawer", "delete = remove drawer label"],
    boundary:
      "Arrays have index and length behavior that a physical row of drawers does not model completely.",
    code: "const item = { note: 'draft' };\nitem.note = undefined;\nconsole.log(Object.hasOwn(item, 'note'));\ndelete item.note;\nconsole.log(Object.hasOwn(item, 'note'));",
    output: "true\nfalse",
    steps: [
      ["Clear value", "The property remains owned with value undefined."],
      ["Check presence", "Object.hasOwn reports true after assignment."],
      ["Delete key", "Removing the property changes presence to false."],
    ],
    question: [
      "Which operation makes Object.hasOwn(obj, 'x') false for a configurable own x?",
      ["obj.x = undefined", "obj.x = null", "delete obj.x", "Boolean(obj.x)"],
      2,
      "delete removes the own property; setting a value keeps its key.",
    ],
    bug: [
      "const letters = ['a', 'b', 'c'];\ndelete letters[1];\nconsole.log(letters.length);",
      "Why is length still three?",
      [
        "delete leaves an array hole",
        "delete was ignored",
        "length counts letters",
        "Arrays cannot be mutated",
      ],
      0,
      "Use splice(1, 1) to shift later entries and reduce length.",
    ],
    recall: [
      "What remains after obj.x = undefined?",
      "An own x property remains present with the value undefined.",
    ],
    interview: [
      "How would you represent an omitted optional field?",
      [
        "Distinguish absence from undefined",
        "Choose deletion when membership matters",
        "Treat arrays separately",
      ],
      "How does JSON serialization treat an undefined object value?",
    ],
    compare: [
      "List removal",
      "const values = ['a', 'b', 'c'];\nvalues.splice(1, 1);\nconsole.log(values.length);",
      "splice removes an array element and shifts later indices.",
    ],
    build: [
      "Optional-field updater",
      "Write a helper that sets a note when supplied and removes the note when omitted.",
      [
        "Test own-key presence",
        "Handle an empty string as a value",
        "Avoid deleting array indices",
      ],
      "Preserve the original record by returning a new object.",
    ],
  },
  {
    id: "logical-assignment-semantics",
    title: "Logical assignment and falsy values",
    level: "intermediate",
    lesson: "modern-javascript/optional-chaining-and-nullish",
    summary: "Choose between ||= and ??= based on which values should trigger a default.",
    tags: ["logical assignment", "nullish", "defaults"],
    principle:
      "Logical OR assignment writes a fallback when the current value is falsy, including zero and an empty string. Nullish assignment writes only when the current value is null or undefined.",
    pitfall:
      "Defaulting a valid zero quantity with ||= can change a user's explicit choice. Both operators short-circuit, so the right-hand expression runs only when assignment is needed.",
    story:
      "One clerk refills any empty-looking shelf; another refills only shelves marked missing.",
    mapping: ["||= = refill on falsy", "??= = refill on nullish"],
    boundary:
      "These operators act on writable JavaScript references, not physical shelves or general database defaults.",
    code: "const a = { count: 0 };\nconst b = { count: 0 };\na.count ||= 10;\nb.count ??= 10;\nconsole.log(a.count);\nconsole.log(b.count);",
    output: "10\n0",
    steps: [
      ["Start at zero", "Both objects carry a deliberate zero count."],
      ["Apply OR default", "Zero is falsy, so a becomes ten."],
      ["Apply nullish default", "Zero is present, so b stays zero."],
    ],
    question: [
      "Which operator preserves zero while filling undefined?",
      ["||=", "??=", "&&=", "==="],
      1,
      "Nullish assignment triggers only for null and undefined.",
    ],
    bug: [
      "const settings = { volume: 0 };\nsettings.volume ||= 50;",
      "Why is the mute setting lost?",
      [
        "Zero is falsy for ||=",
        "The property is inherited",
        "Assignment converts zero to null",
        "The object is immutable",
      ],
      0,
      "Use ??= when zero is a valid configured value.",
    ],
    recall: [
      "What values trigger ??= assignment?",
      "Only null and undefined trigger the fallback assignment.",
    ],
    interview: [
      "How would you default an optional count?",
      [
        "Define whether zero is valid",
        "Choose ??= for missing values",
        "Explain short-circuit evaluation",
      ],
      "When might ||= be the intended rule?",
    ],
    compare: [
      "Explicit missing check",
      "const settings = { volume: 0 };\nif (settings.volume == null) settings.volume = 50;\nconsole.log(settings.volume);",
      "An explicit nullish check expresses the same missing-value policy.",
    ],
    build: [
      "Configuration merger",
      "Fill missing count and label fields while preserving meaningful zero and empty text.",
      ["State the default policy", "Use ??= where appropriate", "Test null and undefined"],
      "Add a field where an empty string intentionally triggers a fallback.",
    ],
  },
  {
    id: "destructuring-default-undefined",
    title: "Defaults in destructuring",
    level: "intermediate",
    lesson: "arrays-and-objects/destructuring-and-spread",
    summary: "Understand why destructuring defaults apply to undefined but not null.",
    tags: ["destructuring", "defaults", "undefined"],
    principle:
      "A destructuring default runs when the extracted value is undefined, including when an object key is absent. It does not replace null, false, zero, or an empty string.",
    pitfall:
      "A caller who uses null to mean intentionally cleared will retain null after destructuring. Decide whether null belongs to the missing-value category before choosing destructuring or a separate nullish default.",
    story:
      "An order form supplies a standard size only when the size box was not filled; a deliberate 'none' mark remains.",
    mapping: ["undefined = unfilled box", "default expression = standard size"],
    boundary:
      "The exact meaning of null is an application contract; JavaScript only applies the defined trigger rule.",
    code: "const { size: a = 'M' } = {};\nconst { size: b = 'M' } = { size: undefined };\nconst { size: c = 'M' } = { size: null };\nconsole.log(a, b, c);",
    output: "M M null",
    steps: [
      ["Omit key", "An absent key reads as undefined and takes the default."],
      ["Supply undefined", "Explicit undefined also takes the default."],
      ["Supply null", "Null is retained as an intentional value."],
    ],
    question: [
      "Which value activates a destructuring default?",
      ["null", "false", "undefined", "0"],
      2,
      "Destructuring defaults are triggered by undefined, including missing properties.",
    ],
    bug: [
      "const { label = 'Untitled' } = { label: null };\nconsole.log(label.toUpperCase());",
      "Why does this throw?",
      [
        "The default does not replace null",
        "toUpperCase is asynchronous",
        "The key is inherited",
        "Destructuring turns strings into numbers",
      ],
      0,
      "Handle null explicitly if the application treats it as missing.",
    ],
    recall: [
      "Does a destructuring default replace null?",
      "No; it applies only when the extracted value is undefined.",
    ],
    interview: [
      "How would you normalize an optional nullable label?",
      [
        "Identify null versus undefined contract",
        "Apply destructuring default only for undefined",
        "Use ?? for both if required",
      ],
      "How would this differ for an array hole?",
    ],
    compare: [
      "Nullish fallback",
      "const value = { label: null }.label ?? 'Untitled';\nconsole.log(value);",
      "Nullish coalescing replaces both null and undefined.",
    ],
    build: [
      "Profile defaults",
      "Normalize optional name, score, and nickname fields with documented null rules.",
      ["Preserve score zero", "Handle omitted name", "Decide how null nickname behaves"],
      "Show a case where a default expression is evaluated lazily.",
    ],
  },
]);
