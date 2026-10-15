import { engineeringTrack, type EngineeringEntry } from "./engineering-authoring";

const entries: EngineeringEntry[] = [
  {
    id: "extract-named-predicate",
    bugDistractors: [
      "Predicate needs the whole array",
      "Positive-total check must come first",
      "filter cannot call named helpers",
    ],
    title: "Extract a named predicate",
    lesson: "debugging-and-testing/refactoring",
    summary: "Give a repeated decision one clear name.",
    mechanism:
      "A named predicate turns a repeated boolean expression into a function that states the rule. Call sites become easier to scan, and one change to the rule applies consistently wherever the decision is used.",
    limit:
      "Extract only a coherent rule, not every one-line expression. If callers need subtly different meanings, an overgeneralized predicate can hide those differences and make future edits risky.",
    analogy: [
      "A shop posts one written return policy at every counter.",
      "Policy = predicate",
      "Counter checks = call sites",
      "A written policy still needs an accurate definition and may have explicit exceptions.",
    ],
    code: "const orders = [{ paid: true, total: 30 }, { paid: false, total: 40 }];\nconst canShip = order => order.paid && order.total > 0;\nconsole.log(orders.filter(canShip).length);\nconsole.log(canShip(orders[1]));",
    output: "1\nfalse",
    steps: [
      "Shipping requires paid and positive total.",
      "The same predicate filters and checks one order.",
      "Decide explicitly how a zero-total paid order behaves.",
    ],
    question: [
      "What should the predicate name express?",
      "The business decision it returns",
      "The number of characters in its body",
      "Its source file length",
      "The name of the array method calling it",
    ],
    bug: [
      "const canShip = order => order.paid || order.total > 0;\nconsole.log(canShip({ paid: false, total: 40 }));",
      "What changed the shipping rule?",
      "OR admits unpaid positive orders instead of requiring both conditions",
      "Preserve the original boolean relation when extracting a predicate.",
    ],
    compare: [
      "Repeated condition",
      "const orders = [{paid:true,total:30}];\nconsole.log(orders.filter(o => o.paid && o.total > 0).length);\nconsole.log(orders[0].paid && orders[0].total > 0);",
      "The repeated rule can diverge when only one call site is later edited.",
    ],
    build: [
      "Eligibility predicate",
      "Extract one named eligibility rule used by both a list filter and a single-item check.",
      "Keep the existing truth table",
      "Add an exception as a separate, named rule if the two call sites diverge.",
    ],
  },
  {
    id: "extract-calculation",
    bugDistractors: [
      "Helper should accept dollars",
      "Format each item separately",
      "reduce should omit its initial value",
    ],
    title: "Extract a calculation",
    lesson: "debugging-and-testing/refactoring",
    summary: "Separate a computed value from presentation code.",
    mechanism:
      "Moving a calculation into a pure helper gives its inputs and output a visible contract. The caller can focus on formatting, while the helper can be checked with normal and boundary inputs independently.",
    limit:
      "Keep units explicit in names and arguments. A helper that silently mixes dollars and cents or reads hidden state can appear reusable while producing incorrect values elsewhere.",
    analogy: [
      "A restaurant computes the bill in the kitchen before printing a receipt.",
      "Kitchen calculation = helper",
      "Receipt = presentation",
      "The kitchen still needs the correct prices and tax rule.",
    ],
    code: "function totalCents(items) { return items.reduce((sum, item) => sum + item.cents, 0); }\nconst items = [{ cents: 125 }, { cents: 75 }];\nconsole.log('$' + (totalCents(items) / 100).toFixed(2));",
    output: "$2.00",
    steps: [
      "The helper accepts items and returns cents.",
      "The caller formats that numeric result as dollars.",
      "Empty items should yield zero cents.",
    ],
    question: [
      "What belongs in totalCents?",
      "The arithmetic over item cents",
      "A DOM query for a receipt element",
      "A hidden global total",
      "The currency symbol chosen by the page",
    ],
    bug: [
      "function totalCents(items) { return items.reduce((sum, item) => sum + item.cents / 100, 0); }\nconsole.log(totalCents([{ cents: 125 }]));",
      "Why is this helper misleading?",
      "Its name promises cents but its result is dollars",
      "Keep the return unit in cents or rename and document the conversion.",
    ],
    compare: [
      "Calculation in presentation",
      "const items = [{cents:125},{cents:75}];\nconsole.log('$' + (items.reduce((s,x)=>s+x.cents,0)/100).toFixed(2));",
      "The combined expression makes arithmetic and display changes harder to inspect separately.",
    ],
    build: [
      "Cart subtotal helper",
      "Extract a cents-based subtotal from a receipt string builder.",
      "Test empty and multi-item carts",
      "Add quantity multiplication while keeping all intermediate values in cents.",
    ],
  },
  {
    id: "replace-flag-argument",
    bugDistractors: [
      "False branch should welcome",
      "Name needs normalization",
      "Store boolean in a variable",
    ],
    title: "Replace a flag argument",
    lesson: "debugging-and-testing/refactoring",
    summary: "Give distinct operations distinct names.",
    mechanism:
      "A boolean flag often asks one function to perform two different actions. Separate named functions make each call explain its intent and let the shared part stay in a smaller common helper.",
    limit:
      "A flag is fine when it genuinely represents data, such as a stored enabled setting. Split it when callers choose different operations and the true or false literal obscures what will happen.",
    analogy: [
      "A service desk has separate signs for pickup and returns.",
      "Signs = named operations",
      "Back office = shared helper",
      "A customer's active membership flag is still ordinary data.",
    ],
    code: "const format = (name, prefix) => prefix + ': ' + name;\nconst welcome = name => format(name, 'Welcome');\nconst farewell = name => format(name, 'Goodbye');\nconsole.log(welcome('Ada'));\nconsole.log(farewell('Ada'));",
    output: "Welcome: Ada\nGoodbye: Ada",
    steps: [
      "Welcome and farewell are separate caller intentions.",
      "Each wrapper supplies the shared formatting prefix.",
      "A third operation can get its own name without changing the existing calls.",
    ],
    question: [
      "Which call communicates intent best?",
      "welcome('Ada')",
      "message('Ada', true)",
      "message('Ada', 1)",
      "message('Ada', undefined)",
    ],
    bug: [
      "function message(name, isWelcome) { return (isWelcome ? 'Welcome' : 'Goodbye') + ': ' + name; }\nconsole.log(message('Ada', false));",
      "What makes this call hard to read?",
      "The false literal does not name the farewell operation",
      "Expose welcome and farewell as named functions at the call sites.",
    ],
    compare: [
      "Boolean switch",
      "function message(name, flag) { return (flag ? 'Welcome' : 'Goodbye') + ': ' + name; }\nconsole.log(message('Ada', true));",
      "The caller must remember which branch true selects.",
    ],
    build: [
      "Notification helpers",
      "Split one notification function with an urgent flag into named sendNormal and sendUrgent operations.",
      "Retain a shared formatting helper",
      "Add a scheduled notification operation with a clear separate name.",
    ],
  },
  {
    id: "replace-conditional-with-map",
    bugDistractors: [
      "Map keys require sorting",
      "Unknown keys should use first label",
      "Label needs uppercasing",
    ],
    title: "Replace lookup branches with a map",
    lesson: "debugging-and-testing/refactoring",
    summary: "Use data for a fixed key-to-value translation.",
    mechanism:
      "A fixed mapping from keys to values can be stored as data instead of a chain of equality checks. The lookup makes supported cases visible together and leaves fallback behavior explicit.",
    limit:
      "A table is a poor replacement for branches that run different algorithms or depend on several changing conditions. Choose Map when keys need more than plain string property semantics.",
    analogy: [
      "A museum uses a room-number directory instead of asking a guide to recite every route.",
      "Room number = key",
      "Directory entry = mapped value",
      "A directory cannot replace a guide's judgment for an unusual access problem.",
    ],
    code: "const labels = new Map([['new', 'New'], ['done', 'Complete']]);\nconsole.log(labels.get('done'));\nconsole.log(labels.get('lost') ?? 'Unknown');",
    output: "Complete\nUnknown",
    steps: [
      "Each status has one display label.",
      "A Map returns the matching label directly.",
      "The fallback handles an unsupported status.",
    ],
    question: [
      "When is a lookup map appropriate?",
      "When fixed keys select fixed values",
      "When every branch has different side effects",
      "When order of operations matters",
      "When an input needs recursive parsing",
    ],
    bug: [
      "const labels = new Map([['new', 'New']]);\nconsole.log(labels.get('lost').toUpperCase());",
      "Why does the missing key fail?",
      "Map.get returns undefined for an absent key",
      "Provide and test an explicit fallback before using the returned value.",
    ],
    compare: [
      "Repeated equality branches",
      "function label(s) { if (s === 'new') return 'New'; if (s === 'done') return 'Complete'; return 'Unknown'; }\nconsole.log(label('done'));",
      "A lookup table keeps a fixed translation together and makes additions easy to review.",
    ],
    build: [
      "Status label directory",
      "Refactor a series of status-to-label branches into one Map.",
      "Retain an unknown-status fallback",
      "Add a translated label set without changing lookup behavior.",
    ],
  },
  {
    id: "introduce-parameter-object",
    bugDistractors: [
      "Property order changes operands",
      "Area needs addition",
      "Destructuring rejects numeric fields",
    ],
    title: "Introduce a parameter object",
    lesson: "debugging-and-testing/refactoring",
    summary: "Name related options at the call site.",
    mechanism:
      "A parameter object groups related values under property names. It makes calls with several same-type arguments easier to read and reduces mistakes caused by swapping their positions.",
    limit:
      "Document which fields are required and validate them if callers are untrusted. An options object can become a dumping ground if unrelated settings are added without a coherent purpose.",
    analogy: [
      "An order form labels quantity, size, and address fields.",
      "Field labels = property names",
      "Completed form = parameter object",
      "A labeled form still needs validation and cannot make unrelated requests into one operation.",
    ],
    code: "function describe({ width, height }) { return width + 'x' + height; }\nconsole.log(describe({ height: 20, width: 10 }));",
    output: "10x20",
    steps: [
      "Width and height are named options.",
      "Property order at the call site does not change meaning.",
      "Missing width should have a documented failure or default.",
    ],
    question: [
      "What mistake does the object reduce?",
      "Swapping same-type positional arguments",
      "Every arithmetic error",
      "Invalid JavaScript syntax",
      "All missing-field errors automatically",
    ],
    bug: [
      "function area({ width, height }) { return width * height; }\nconsole.log(area({ widht: 10, height: 20 }));",
      "What still needs checking?",
      "A misspelled property becomes undefined and corrupts the calculation",
      "Validate required fields or use type checking and meaningful tests.",
    ],
    compare: [
      "Positional call",
      "function describe(width, height) { return width + 'x' + height; }\nconsole.log(describe(20, 10));",
      "The unlabeled call makes the intended width and height less obvious.",
    ],
    build: [
      "Crop options object",
      "Refactor crop(width, height, left, top) to accept a named options object.",
      "Keep the computed crop bounds unchanged",
      "Add validation for a missing or negative dimension.",
    ],
  },
  {
    id: "separate-query-from-command",
    bugDistractors: [
      "Audit item should precede counting",
      "Count excludes first item",
      "Clone cart before reading",
    ],
    title: "Separate query from command",
    lesson: "debugging-and-testing/refactoring",
    summary: "Keep a read operation free of surprising writes.",
    mechanism:
      "A query reports information; a command changes state. Separating them makes it easier for callers to predict whether asking for a value will also alter the system.",
    limit:
      "Some operations inherently return results while changing state, such as removing an item. The useful design question is whether the side effect is explicit in the operation's name and contract.",
    analogy: [
      "Reading a bank balance should not transfer funds.",
      "Balance inquiry = query",
      "Transfer = command",
      "A withdrawal receipt may reasonably report the amount while recording a withdrawal.",
    ],
    code: "const cart = { items: ['book'] };\nconst countItems = state => state.items.length;\nconst addItem = (state, item) => { state.items.push(item); };\nconsole.log(countItems(cart));\naddItem(cart, 'pen');\nconsole.log(countItems(cart));",
    output: "1\n2",
    steps: [
      "countItems only observes the cart.",
      "addItem names the write explicitly.",
      "Repeated queries should not add or remove items.",
    ],
    question: [
      "What should countItems do?",
      "Return the count without modifying the cart",
      "Add a placeholder item",
      "Clear the cart after reading",
      "Open a network connection",
    ],
    bug: [
      "const cart = { items: ['book'] };\nfunction countItems() { cart.items.push('audit'); return cart.items.length; }\nconsole.log(countItems());",
      "Why is this query surprising?",
      "Reading the count also adds an item",
      "Move the write into a named command and keep the query observational.",
    ],
    compare: [
      "Combined read and write",
      "const cart = ['book'];\nfunction size() { cart.push('audit'); return cart.length; }\nconsole.log(size());",
      "The return value hides a mutation that future callers may trigger accidentally.",
    ],
    build: [
      "Inventory reader and updater",
      "Split a stock-checking function that also increments a view counter.",
      "Name the state-changing operation separately",
      "Add a read-only report function for all items.",
    ],
  },
  {
    id: "strangler-adapter",
    bugDistractors: [
      "Legacy lookup should return undefined",
      "ID needs string conversion",
      "Call old lookup twice",
    ],
    title: "Wrap a legacy interface",
    lesson: "debugging-and-testing/refactoring",
    summary: "Introduce a small adapter before changing callers.",
    mechanism:
      "An adapter translates an awkward old interface into a clearer contract. Callers migrate to the adapter while the old implementation remains behind one boundary, making a later replacement smaller.",
    limit:
      "The adapter should translate behavior, not duplicate it. Verify error and missing-value semantics before migrating callers or a seemingly harmless wrapper can change what the application does.",
    analogy: [
      "A plug adapter lets a familiar appliance use a different socket.",
      "Old socket = legacy API",
      "Adapter = translation layer",
      "The adapter does not increase the appliance's supported voltage or repair a faulty socket.",
    ],
    code: "function oldLookup(code) { return code === 7 ? 'Ada' : ''; }\nfunction findName(id) { const name = oldLookup(id); return name || null; }\nconsole.log(findName(7));\nconsole.log(findName(9));",
    output: "Ada\nnull",
    steps: [
      "The old API uses empty string for missing data.",
      "The adapter exposes a null-or-name contract.",
      "Test valid and missing IDs before replacing oldLookup.",
    ],
    question: [
      "What does the adapter own?",
      "Translation between the old and new contracts",
      "All unrelated business rules",
      "The browser event loop",
      "The source code of every caller",
    ],
    bug: [
      "function oldLookup(code) { return code === 7 ? 'Ada' : ''; }\nfunction findName(id) { return oldLookup(id) || 'Ada'; }\nconsole.log(findName(9));",
      "What contract error did the wrapper add?",
      "A missing ID is falsely reported as Ada",
      "Translate the missing sentinel to an explicit missing result.",
    ],
    compare: [
      "Direct legacy use",
      "function oldLookup(code) { return code === 7 ? 'Ada' : ''; }\nconsole.log(oldLookup(9) === '');",
      "Direct callers must each understand and repeat the legacy empty-string convention.",
    ],
    build: [
      "Legacy price adapter",
      "Wrap a price lookup that returns -1 for unknown products with a null-or-cents API.",
      "Test a valid and missing product ID",
      "Add an adapter for a replacement source while preserving the public result.",
    ],
  },
  {
    id: "expand-migrate-contract",
    title: "Migrate an API in three stages",
    lesson: "debugging-and-testing/refactoring",
    summary: "Keep old callers working while moving them onto a new function contract.",
    mechanism:
      "A staged API migration first adds a new interface while preserving the old one, then moves callers, and finally removes the old interface after its callers are gone. A temporary adapter translates old arguments into the new contract so both can coexist.",
    limit:
      "The adapter must preserve the old observable behavior, including errors and units. This local example demonstrates two calling conventions; deploying multiple application versions requires an explicit compatibility window and evidence that old callers have stopped.",
    analogy: [
      "A station opens a new ticket entrance before directing travelers there and closing the old entrance.",
      "Both entrances open = expanded API surface",
      "Redirected travelers = migrated callers",
      "You cannot close the old entrance while travelers still depend on it.",
    ],
    code: "function total({ cents, quantity }) { return cents * quantity; }\nfunction legacyTotal(cents, quantity) { return total({ cents, quantity }); }\nconsole.log(legacyTotal(125, 2));\nconsole.log(total({ cents: 125, quantity: 2 }));",
    output: "250\n250",
    steps: [
      "Add the object-argument API alongside the positional one.",
      "Translate legacy arguments through an adapter so both return 250.",
      "Remove the legacy adapter only after all supported callers migrate.",
    ],
    question: [
      "When can the old interface be removed?",
      "After supported callers no longer depend on it",
      "As soon as the new function compiles",
      "Before adding the replacement",
      "Whenever a single new caller passes",
    ],
    bug: [
      "function total({ cents, quantity }) { return cents * quantity; }\nconsole.log(total(125, 2));",
      "What breaks when the replacement is exposed without an adapter?",
      "An old positional caller does not supply the required object fields",
      "Keep a positional adapter until the callers use the new object shape.",
    ],
    bugDistractors: [
      "The new interface forbids multiplication",
      "Destructuring always throws on numbers",
      "The second argument becomes quantity automatically",
    ],
    compare: [
      "Migrate one caller",
      "const total = ({ cents, quantity }) => cents * quantity;\nconsole.log(total({ cents: 125, quantity: 2 }));",
      "A migrated caller supplies the new shape explicitly; other callers may still need the adapter.",
    ],
    build: [
      "Staged formatter migration",
      "Replace a positional label(name, count) API with an object argument while preserving a legacy adapter.",
      "Demonstrate both call shapes returning the same label",
      "Track remaining callers and state the condition for deleting the adapter.",
    ],
  },
];

export const refactoringPatterns = engineeringTrack("refactoring-patterns", entries);
