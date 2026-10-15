import { engineeringTrack, type EngineeringEntry } from "./engineering-authoring";

const entries: EngineeringEntry[] = [
  {
    id: "table-driven-cases",
    bugDistractors: [
      "Too few case rows for boundary coverage",
      "Expected labels use the wrong type",
      "Loop checks only the first sample",
    ],
    title: "Table driven test cases",
    lesson: "debugging-and-testing/first-tests",
    summary: "Run one behavior contract against several named inputs.",
    mechanism:
      "A case table separates test data from the assertion loop. Each row names an input and expected result, while the same check runs for every row so a missing branch is easier to spot.",
    limit:
      "A table is useful when cases share one contract; different behaviors deserve separate tests with meaningful names. Include boundary rows deliberately, since a long table alone does not imply useful coverage.",
    analogy: [
      "A lab uses one measurement procedure for several labeled samples.",
      "Sample label = case name",
      "Measurement rule = shared assertion",
      "A mislabeled sample still gives a misleading result even when the procedure is consistent.",
    ],
    code: "const cases = [[0, 'zero'], [1, 'positive'], [-1, 'negative']];\nfunction sign(n) { return n === 0 ? 'zero' : n > 0 ? 'positive' : 'negative'; }\nfor (const [input, expected] of cases) { if (sign(input) !== expected) throw Error('case ' + input); }\nconsole.log(cases.length + ' cases pass');",
    output: "3 cases pass",
    steps: [
      "All rows exercise sign with the same assertion.",
      "Zero, positive, and negative take three branches.",
      "Add a row at the edge of any new numeric rule.",
    ],
    question: [
      "Why put related cases in a table?",
      "To apply one assertion consistently to named inputs",
      "To make all functions asynchronous",
      "To avoid expected results",
      "To test only the first row",
    ],
    bug: [
      "const cases = [[0, 'zero'], [1, 'positive']];\nfor (const [n, expected] of cases) console.log(n, expected);",
      "Why is this table not a test?",
      "It never compares the actual function result with the expected value",
      "Add an assertion inside the loop so every row can fail.",
    ],
    compare: [
      "Duplicated checks",
      "console.log(0 === 0);\nconsole.log(1 > 0);",
      "Separate ad hoc expressions hide which contract is being checked and make new cases harder to add consistently.",
    ],
    build: [
      "Shipping fee case table",
      "Specify shipping fees for free, regular, and threshold orders.",
      "Name each input and expected fee",
      "Add a threshold minus one case that distinguishes the two price bands.",
    ],
  },
  {
    id: "equivalence-class-tests",
    bugDistractors: [
      "Adult sample is outside its class",
      "Senior boundary is represented twice",
      "Ages need sorting first",
    ],
    title: "Equivalence class tests",
    lesson: "debugging-and-testing/first-tests",
    summary: "Choose representative inputs from behaviorally distinct groups.",
    mechanism:
      "An equivalence class is a set of inputs expected to follow the same rule. Testing a representative from each class gives more information than repeatedly testing values from only one class.",
    limit:
      "The grouping is a hypothesis about the specification, not a proof that every value behaves identically. Probe class boundaries separately because off by one defects often live there.",
    analogy: [
      "A transit inspector checks one ticket from each fare category.",
      "Fare category = input class",
      "Ticket check = representative test",
      "One valid ticket does not prove every ticket in its category is valid.",
    ],
    code: "function fare(age) { return age < 12 ? 5 : age < 65 ? 10 : 6; }\nconst samples = [[8, 5], [30, 10], [70, 6]];\nconsole.log(samples.every(([age, price]) => fare(age) === price));",
    output: "true",
    steps: [
      "Child, adult, and senior each have a distinct fare rule.",
      "A representative from each group confirms the branch.",
      "Test ages 11, 12, 64, and 65 to inspect transitions.",
    ],
    question: [
      "Which set best represents the fare classes?",
      "A child, an adult, and a senior",
      "Three adults",
      "Three ages below twelve",
      "Only age zero",
    ],
    bug: [
      "function fare(age) { return age < 12 ? 5 : age < 65 ? 10 : 6; }\nconst ages = [20, 30, 40];\nconsole.log(ages.every(age => fare(age) === 10));",
      "What coverage gap remains?",
      "No child or senior class is checked",
      "Choose at least one representative from each behaviorally distinct class.",
    ],
    compare: [
      "Repeated same class",
      "const ages = [21, 35, 44];\nconsole.log(ages.every(age => age >= 12 && age < 65));",
      "Three adult samples offer less branch information than one sample from each fare class.",
    ],
    build: [
      "Library loan classes",
      "Test loan lengths for child, standard, and premium memberships.",
      "List each distinct rule before choosing samples",
      "Add tests for the exact age or membership thresholds.",
    ],
  },
  {
    id: "shrink-failing-property-case",
    title: "Shrink a failing property example",
    lesson: "debugging-and-testing/first-tests",
    summary: "Reduce a failing input while preserving the same property failure.",
    mechanism:
      "After a property check finds a failing input, shrinking searches simpler inputs that still fail the same rule. Removing irrelevant elements can expose the essential counterexample and make a regression test easier to understand.",
    limit:
      "A shrink candidate is useful only if it remains in the input domain and reproduces the same failure. This example selects from a hand-written reduction sequence; it does not implement a complete shrinking algorithm or prove a globally smallest counterexample.",
    analogy: [
      "A mechanic removes optional attachments until the engine still exhibits the same rattle.",
      "Removed attachments = simpler input candidates",
      "Persistent rattle = preserved failure",
      "Removing the engine itself would leave the valid test domain.",
    ],
    code: "const brokenSum = xs => xs.reduce((sum, x) => sum + Math.max(0, x), 0);\nconst sum = xs => xs.reduce((a, b) => a + b, 0);\nconst candidates = [[4, -1, 8], [-1, 8], [-1], []];\nconst failures = candidates.filter(xs => brokenSum(xs) !== sum(xs));\nconsole.log(JSON.stringify(failures[failures.length - 1]));",
    output: "[-1]",
    steps: [
      "The original input fails because negative values are ignored.",
      "Remove unrelated positive values while comparing against the same sum rule.",
      "The empty array passes, so retain the smaller failing input [-1].",
    ],
    question: [
      "What must each accepted shrink preserve?",
      "The same failure on an input inside the supported domain",
      "The original array length",
      "Every original positive value",
      "A passing result",
    ],
    bug: [
      "const candidate = [];\nconsole.log(candidate.reduce((a, b) => a + Math.max(0, b), 0) !== 0);",
      "Why is the empty array not a useful counterexample here?",
      "It no longer reproduces the incorrect sum",
      "Reject reductions that stop triggering the property failure.",
    ],
    bugDistractors: [
      "Empty arrays cannot be reduced with an initial value",
      "Zero is always an invalid sum",
      "An empty array contains a negative value",
    ],
    compare: [
      "Unreduced failure",
      "const xs = [4, -1, 8];\nconsole.log(xs.reduce((a, b) => a + Math.max(0, b), 0));\nconsole.log(xs.reduce((a, b) => a + b, 0));",
      "The larger example exposes the mismatch but includes positive values that are unnecessary to reproduce it.",
    ],
    build: [
      "Counterexample reducer",
      "Start with a failing array and try removing one element at a time while preserving a documented failure.",
      "Accept only valid candidates that still fail",
      "Try smaller element magnitudes after reducing the array length.",
    ],
  },
  {
    id: "fake-adapter-contract-parity",
    title: "Keep a fake aligned with its adapter",
    lesson: "debugging-and-testing/first-tests",
    summary: "Run a shared boundary contract against a fake and an adapter implementation.",
    mechanism:
      "A controlled fake can make unit tests pass while disagreeing with the real dependency about missing values, types, or errors. A shared contract probe applies the same expectations to both implementations so those disagreements become visible.",
    limit:
      "The example uses a local adapter model, not a live service. Passing this small probe establishes only the tested behaviors; real integration tests must exercise the actual adapter and its documented failure paths.",
    analogy: [
      "A rehearsal prop and the stage device are checked against the same operating instructions.",
      "Operating instructions = shared dependency contract",
      "Prop and device = fake and adapter",
      "A rehearsal cannot verify wiring that is absent from the prop.",
    ],
    code: "const fake = key => key === 'name' ? 'Mira' : null;\nconst adapter = key => ({ name: 'Mira' })[key] ?? null;\nconst contract = read => read('name') === 'Mira' && read('missing') === null;\nconsole.log(contract(fake));\nconsole.log(contract(adapter));",
    output: "true\ntrue",
    steps: [
      "State that an existing key returns text and a missing key returns null.",
      "Run the same two probes against the fake and local adapter.",
      "Add error and asynchronous expectations when they belong to the real contract.",
    ],
    question: [
      "Why apply the same contract probes to the fake and adapter?",
      "To expose disagreements in their promised behavior",
      "To prove every network condition is covered",
      "To avoid running any integration tests",
      "To force identical private implementations",
    ],
    bug: [
      "const fake = key => key === 'name' ? 'Mira' : undefined;\nconsole.log(fake('missing') === null);",
      "Which contract drift does this fake introduce?",
      "It returns undefined where missing values are specified as null",
      "Align the missing-value behavior and run that expectation against both implementations.",
    ],
    bugDistractors: [
      "It calls the network twice",
      "It converts text to a number",
      "It must contain the same source code as the adapter",
    ],
    compare: [
      "Happy-path-only probe",
      "const fake = key => key === 'name' ? 'Mira' : undefined;\nconsole.log(fake('name') === 'Mira');",
      "An existing-key check passes even though the fake disagrees about missing keys.",
    ],
    build: [
      "Shared lookup contract",
      "Write one probe for present and missing keys and run it against a fake and a local storage adapter.",
      "Use the same expectations for both implementations",
      "Add one documented failure case and exercise it through the real adapter in an integration test.",
    ],
  },
  {
    id: "mutation-sensitivity-check",
    bugDistractors: [
      "Mutant changes return type",
      "Test checks an invalid age",
      "Threshold is noninteger",
    ],
    title: "Mutation sensitivity checks",
    lesson: "debugging-and-testing/first-tests",
    summary: "Confirm a test fails when behavior is deliberately changed.",
    mechanism:
      "A test that passes against correct code should fail against a plausible incorrect version. Deliberately changing a comparison or arithmetic operation is a quick way to inspect whether the assertion detects that defect.",
    limit:
      "One killed mutation does not guarantee complete coverage. Choose mutations that reflect real failure modes, and restore production code after the experiment.",
    analogy: [
      "A smoke alarm is checked with a small controlled puff of smoke.",
      "Smoke puff = deliberate defect",
      "Alarm response = failing test",
      "One alarm check cannot prove detection of every kind of fire.",
    ],
    code: "function eligible(age) { return age >= 18; }\nfunction check(fn) { return fn(18) === true; }\nconsole.log(check(eligible));\nconsole.log(check(age => age > 18));",
    output: "true\nfalse",
    steps: [
      "The test states that age eighteen is eligible.",
      "Changing >= to > makes the check fail.",
      "Try a second mutation to find another missing scenario.",
    ],
    question: [
      "What does a failed mutant show?",
      "The assertion detects that specific incorrect behavior",
      "The whole program is proven correct",
      "The mutant should be shipped",
      "The test was never run",
    ],
    bug: [
      "function eligible(age) { return age >= 18; }\nfunction check(fn) { return fn(25) === true; }\nconsole.log(check(age => age > 18));",
      "Why does this check miss a >= to > mutation?",
      "Age twenty-five behaves identically for both comparisons",
      "Use the exact boundary value eighteen to distinguish the two conditions.",
    ],
    compare: [
      "Nonboundary probe",
      "console.log((25 >= 18) === (25 > 18));",
      "A nonboundary probe cannot distinguish these two implementations.",
    ],
    build: [
      "Discount rule mutation probe",
      "Write a boundary test, then temporarily alter >= to > in a discount rule.",
      "Show the check failing under the mutation",
      "Try a second wrong threshold and add a catching case.",
    ],
  },
  {
    id: "deterministic-test-data",
    bugDistractors: [
      "Threshold is outside draw range",
      "Assertion compares different types",
      "Boundary values are forbidden",
    ],
    title: "Deterministic test data",
    lesson: "debugging-and-testing/first-tests",
    summary: "Supply variable inputs explicitly so repeated tests agree.",
    mechanism:
      "A test should control inputs that otherwise vary, such as a random draw or current time. Passing a value provider into a function makes the outcome repeatable and makes rare branches straightforward to exercise.",
    limit:
      "Determinism does not replace testing the provider itself. The injected value must still obey the provider's documented range and shape, or the test may describe an impossible situation.",
    analogy: [
      "A cooking class measures ingredients before comparing recipes.",
      "Measured amount = controlled input",
      "Same dish = repeatable result",
      "A recipe can behave differently with real ingredients even if a classroom sample was consistent.",
    ],
    code: "function prize(draw) { return draw() < 0.2 ? 'win' : 'try'; }\nconsole.log(prize(() => 0.1));\nconsole.log(prize(() => 0.9));",
    output: "win\ntry",
    steps: [
      "The draw function is supplied by the caller.",
      "Values 0.1 and 0.9 force opposite branches.",
      "Keep injected draws inside the documented 0 to 1 range.",
    ],
    question: [
      "Why inject a draw function in this test?",
      "To choose repeatable values for each branch",
      "To make Math.random return strings",
      "To avoid checking the result",
      "To change synchronous code into timers",
    ],
    bug: [
      "function prize() { return Math.random() < 0.2 ? 'win' : 'try'; }\nconsole.log(prize() === 'win');",
      "Why is this assertion unreliable?",
      "A random draw can produce either outcome on different runs",
      "Inject a controlled draw or assert a property that holds for every possible draw.",
    ],
    compare: [
      "Uncontrolled draw",
      "const prize = () => Math.random() < 0.2 ? 'win' : 'try';\nconsole.log(prize());",
      "An uncontrolled random draw makes a single exact-output assertion flaky.",
    ],
    build: [
      "Dice outcome tests",
      "Pass a roll provider to a simple game rule and exercise a win and loss.",
      "Use fixed provider values within the legal range",
      "Add a boundary roll that distinguishes adjacent outcomes.",
    ],
  },
  {
    id: "contract-versus-implementation-tests",
    bugDistractors: [
      "Addition cannot double numbers",
      "Return value should be text",
      "Argument name must be inspected",
    ],
    title: "Test observable contracts",
    lesson: "debugging-and-testing/first-tests",
    summary: "Assert results rather than private implementation details.",
    mechanism:
      "A contract test checks what a caller can observe from valid input: returned values, errors, or intended side effects. Equivalent implementations can then be refactored without rewriting a test for incidental internals.",
    limit:
      "Observable behavior includes promised ordering, mutation, and error shape when callers rely on them. Do not label a meaningful public guarantee as an implementation detail just to make a test easier.",
    analogy: [
      "A customer checks that a vending machine delivers the chosen drink.",
      "Drink delivered = public contract",
      "Internal motor path = implementation",
      "If the machine promises change, returned coins are part of the contract too.",
    ],
    code: "const implementations = [n => n * 2, n => n + n];\nconsole.log(implementations.every(double => double(4) === 8));",
    output: "true",
    steps: [
      "The contract is that doubling four yields eight.",
      "Both multiplication and addition satisfy that observable result.",
      "Specify overflow or input-type behavior if callers depend on it.",
    ],
    question: [
      "Which assertion survives an equivalent refactor?",
      "The returned value equals the promised result",
      "The function source contains an asterisk",
      "The function uses exactly one local variable",
      "The body has exactly one line",
    ],
    bug: [
      "function double(n) { return n + n; }\nconsole.log(double.toString().includes('*'));",
      "What is wrong with this check?",
      "It inspects source text rather than the doubling result",
      "Assert the public result for representative inputs instead of an internal operator.",
    ],
    compare: [
      "Source text check",
      "const double = n => n + n;\nconsole.log(double.toString().includes('*'));",
      "Source inspection rejects a correct implementation for an irrelevant reason.",
    ],
    build: [
      "Slug contract suite",
      "Specify public slug output for spaces and case before trying two implementations.",
      "Assert returned slugs for named inputs",
      "Refactor the implementation while keeping the same contract checks.",
    ],
  },
  {
    id: "error-path-assertions",
    bugDistractors: [
      "Division by zero always throws",
      "Catch should return quotient",
      "Check only the message",
    ],
    title: "Error path assertions",
    lesson: "debugging-and-testing/validation-and-defensive-code",
    summary: "Check failures as carefully as successful results.",
    mechanism:
      "When invalid input is specified to throw, a useful test first verifies an error occurred and then checks a meaningful part of its type or message. Merely invoking the function can pass even when no error is raised.",
    limit:
      "Avoid asserting incidental wording if the message is not part of the public contract. A test that catches every error without inspecting it may hide a different bug in the setup or assertion.",
    analogy: [
      "An emergency drill checks that an alarm sounds for the right trigger.",
      "Invalid input = trigger",
      "Expected error = alarm",
      "Any noise is not necessarily the correct alarm.",
    ],
    code: "function divide(a, b) { if (b === 0) throw new RangeError('zero divisor'); return a / b; }\nlet caught = false;\ntry { divide(4, 0); } catch (error) { caught = error instanceof RangeError; }\nconsole.log(caught);",
    output: "true",
    steps: [
      "Zero divisor is the specified invalid case.",
      "The catch checks for RangeError explicitly.",
      "Also assert that a nonzero divisor returns the quotient.",
    ],
    question: [
      "What must a throw assertion verify?",
      "That the expected error actually occurred",
      "That the function printed any text",
      "That every catch block returns undefined",
      "That an unrelated error is also accepted",
    ],
    bug: [
      "function divide(a, b) { return a / b; }\ntry { divide(4, 0); } catch (error) { console.log('passed'); }",
      "Why can this test silently pass?",
      "It has no failure when the call does not throw",
      "Track whether the expected error was caught and fail if it was not.",
    ],
    compare: [
      "Silent catch",
      "try { JSON.parse('{'); } catch (_) {}\nconsole.log('done');",
      "An empty catch loses the evidence needed to distinguish expected and unrelated failures.",
    ],
    build: [
      "Quantity validator error suite",
      "Specify the error for negative quantities and verify valid zero and positive values.",
      "Assert an actual throw with the expected error type",
      "Add a malformed input case and decide its contract explicitly.",
    ],
  },
];

export const testingStrategies = engineeringTrack("testing-strategies", entries);
