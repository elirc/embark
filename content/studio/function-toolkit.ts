import { deepTrack } from "./deep-authoring";

export const functionToolkit = deepTrack("function-toolkit", [
  {
    id: "partial-application-prefix",
    title: "Partial application fixes known arguments",
    level: "intermediate",
    lesson: "functions/closures",
    summary: "Create a specialized function by capturing a prefix of arguments.",
    tags: ["partial application", "closures", "functions"],
    principle:
      "Partial application supplies some arguments now and returns a function that accepts the rest later. A closure remembers the fixed arguments, allowing one general operation to serve several named use cases.",
    pitfall:
      "A wrapper's call signature and this behavior matter. A simple arrow wrapper is appropriate for plain functions, but a method needing a dynamic receiver requires an explicit strategy for preserving or binding this.",
    story:
      "A stamp is preloaded with a department name; each later use adds only the document number.",
    mapping: ["Fixed argument = preloaded department", "Later argument = document number"],
    boundary:
      "Functions can have defaults, rest arguments, and receivers that make a generic stamp metaphor incomplete.",
    code: "const prefix = (start, value) => `${start}${value}`;\nconst ticket = value => prefix('T-', value);\nconsole.log(ticket(7));\nconsole.log(ticket(8));",
    output: "T-7\nT-8",
    steps: [
      ["Choose general operation", "prefix joins an initial label and a value."],
      ["Fix one input", "ticket closes over T-."],
      ["Reuse", "Each call supplies only its changing number."],
    ],
    question: [
      "What does partial application produce?",
      [
        "A specialized function with some arguments fixed",
        "An immediately resolved Promise",
        "A copy of the function source",
        "A frozen object",
      ],
      0,
      "The returned function reuses known arguments while taking remaining ones later.",
    ],
    bug: [
      "const make = prefix => value => prefix + value;\nconst ids = make('ID-');\nconsole.log(ids);",
      "Why is this not the formatted ID?",
      [
        "ids is the returned function, which still needs a value",
        "The prefix was not captured",
        "Strings cannot be closed over",
        "The arrow is asynchronous",
      ],
      0,
      "Call ids with the remaining argument to obtain a formatted value.",
    ],
    recall: [
      "Where are fixed partial-application arguments kept?",
      "They are retained by the returned function's lexical closure.",
    ],
    interview: [
      "When would you partially apply a formatter?",
      ["Identify stable configuration", "Capture it once", "Pass variable input later"],
      "How would a method receiver affect your wrapper?",
    ],
    compare: [
      "Repeated full call",
      "const format = (prefix, id) => prefix + id;\nconsole.log(format('T-', 7));",
      "A direct call is simpler when the same configuration is not reused.",
    ],
    build: [
      "Department ID makers",
      "Create separate ticket formatters for two department prefixes.",
      ["Keep one general formatter", "Capture each prefix", "Test distinct IDs"],
      "Add a configurable numeric padding width to the specialized function.",
    ],
  },
  {
    id: "currying-one-argument-at-time",
    title: "Currying into one-argument functions",
    level: "intermediate",
    lesson: "functions/closures",
    summary: "Transform a two-argument operation into nested single-argument calls.",
    tags: ["currying", "higher-order functions", "closures"],
    principle:
      "Currying transforms a function of several arguments into a chain of functions that each receive one argument. Each layer remembers its argument and returns the next stage until the result can be computed.",
    pitfall:
      "Currying and partial application are related but not identical: currying changes the calling shape, while partial application fixes any subset of arguments. Too many nested calls can reduce readability when reuse is absent.",
    story: "A two-step order form first asks for tax rate and later asks for a price.",
    mapping: ["First call = choose tax rate", "Second call = supply price"],
    boundary:
      "A real form can be filled in any order; a curried function fixes the argument order.",
    code: "const addTax = rate => price => price * (1 + rate);\nconst withTenPercent = addTax(0.1);\nconsole.log(withTenPercent(50));\nconsole.log(addTax(0.2)(50));",
    output: "55.00000000000001\n60",
    steps: [
      ["Capture rate", "The outer call stores a rate."],
      ["Supply price", "The inner call receives the varying price."],
      ["Compute", "Both captured and current values determine the result."],
    ],
    question: [
      "What is addTax(0.1) in this example?",
      ["A number", "A function awaiting a price", "A Promise", "An array of rates"],
      1,
      "The first call returns the inner function with rate captured.",
    ],
    bug: [
      "const add = a => b => a + b;\nconsole.log(add(2) + 3);",
      "Why does this not compute five?",
      [
        "add(2) is still a function",
        "Arrow functions cannot add",
        "Two is converted to null",
        "The second call is automatic",
      ],
      0,
      "Call the returned function with the second argument: add(2)(3).",
    ],
    recall: [
      "How is a curried two-input function called?",
      "Call the returned function in stages, such as f(first)(second).",
    ],
    interview: [
      "Why curry a reusable configuration function?",
      [
        "Capture stable input",
        "Return a one-argument function",
        "Check whether the call style helps readability",
      ],
      "How would you convert a curried function back to a two-argument wrapper?",
    ],
    compare: [
      "Uncurried operation",
      "const addTax = (rate, price) => price * (1 + rate);\nconsole.log(addTax(0.2, 50));",
      "The ordinary function receives both inputs in one call.",
    ],
    build: [
      "Curried price rule",
      "Create a curried multiplier that can generate reusable category pricing functions.",
      ["Capture the multiplier", "Use the later price", "Test two categories"],
      "Write an uncurried adapter and compare call sites.",
    ],
  },
  {
    id: "function-composition-order",
    title: "Read composition from inside out",
    level: "intermediate",
    lesson: "functions/callbacks",
    summary: "Trace output-to-input function composition and its order.",
    tags: ["composition", "functions", "transformation"],
    principle:
      "Function composition connects the output of one function to the input of another. In compose(f, g)(x), g runs first and f receives its result, so order changes meaning when operations do not commute.",
    pitfall:
      "A generic compose helper assumes compatible input and output types. Name small transformations and test a representative value so a reversed order or unexpected type is visible before a larger pipeline uses it.",
    story:
      "A package is wrapped first and labeled afterward; labeling before wrapping can hide the label.",
    mapping: ["Inner function = wrap first", "Outer function = label result"],
    boundary:
      "Pure function composition has no physical side effects, while package operations may change materials.",
    code: "const compose = (f, g) => x => f(g(x));\nconst double = x => x * 2;\nconst plusOne = x => x + 1;\nconsole.log(compose(double, plusOne)(3));\nconsole.log(compose(plusOne, double)(3));",
    output: "8\n7",
    steps: [
      ["Read inner call", "plusOne receives three and returns four."],
      ["Read outer call", "double turns four into eight."],
      ["Reverse", "Doubling first yields six, then seven."],
    ],
    question: [
      "In f(g(x)), which function runs first?",
      ["f", "g", "Both simultaneously", "Neither until a timer"],
      1,
      "The inner expression g(x) must produce the argument for f.",
    ],
    bug: [
      "const compose = (f, g) => x => g(f(x));\nconsole.log(compose(x => x * 2, x => x + 1)(3));",
      "What is wrong if the contract says f(g(x))?",
      [
        "The implementation reversed the order",
        "The arrows are invalid",
        "Functions cannot be arguments",
        "The result must be a string",
      ],
      0,
      "Implement f(g(x)) to match the documented compose order.",
    ],
    recall: [
      "What does compose(f, g)(x) compute?",
      "It computes f(g(x)), running g first and then f.",
    ],
    interview: [
      "How would you diagnose a reversed transformation pipeline?",
      ["State each function's input and output", "Trace a concrete value", "Compare both orders"],
      "When is a left-to-right pipe helper clearer?",
    ],
    compare: [
      "Left-to-right pipeline",
      "const pipe = (f, g) => x => g(f(x));\nconsole.log(pipe(x => x + 1, x => x * 2)(3));",
      "Pipe names an opposite calling convention that can read in processing order.",
    ],
    build: [
      "Text formatter chain",
      "Compose trim, uppercase, and prefix functions in a documented order.",
      ["Define each small function", "Trace an example", "Test reversed order"],
      "Add a pipe helper and compare which call site is easier to read.",
    ],
  },
  {
    id: "decorator-preserves-result",
    title: "Decorate a function without losing its result",
    level: "intermediate",
    lesson: "functions/callbacks",
    summary: "Wrap behavior around a function while returning its original output.",
    tags: ["decorator", "wrapper", "return value"],
    principle:
      "A function decorator accepts a function and returns another function that adds behavior before or after the original call. The wrapper must forward arguments and return the original result if callers rely on its contract.",
    pitfall:
      "An arrow wrapper does not preserve a dynamic this receiver. For methods, use a normal function and original.apply(this, args), or bind a receiver deliberately; document any errors or side effects the decorator adds.",
    story:
      "A ticket clerk stamps a ticket, hands it to the original agent, and returns the agent's answer to the customer.",
    mapping: ["Wrapper = clerk", "Original result = agent's answer"],
    boundary: "A wrapper can change timing, errors, or identity, so it is not always transparent.",
    code: "const traced = fn => (...args) => {\n  const result = fn(...args);\n  console.log('called');\n  return result;\n};\nconst add = traced((a, b) => a + b);\nconsole.log(add(2, 3));",
    output: "called\n5",
    steps: [
      ["Wrap", "traced returns a new callable function."],
      ["Forward", "The wrapper passes both arguments to the original."],
      ["Return", "It logs and then preserves the computed result."],
    ],
    question: [
      "What must a transparent calculation wrapper return?",
      [
        "Its own argument list",
        "The original result",
        "Always undefined",
        "The original function's name",
      ],
      1,
      "Callers need the original result unless the decorator explicitly changes the contract.",
    ],
    bug: [
      "const logCall = fn => (...args) => { console.log('call'); fn(...args); };\nconst sum = logCall((a, b) => a + b);\nconsole.log(sum(2, 3));",
      "Why is the final output undefined?",
      [
        "The wrapper forgot to return the result",
        "The callback is async",
        "Numbers cannot be logged",
        "Rest arguments are empty",
      ],
      0,
      "Return fn(...args) or save and return its result.",
    ],
    recall: [
      "What does a decorator return?",
      "A new function that wraps the original behavior and can preserve its contract.",
    ],
    interview: [
      "How would you decorate a method that uses this?",
      ["Use a normal function wrapper", "Forward this with apply", "Return the original result"],
      "How should the decorator behave when the original throws?",
    ],
    compare: [
      "Method-aware wrapper",
      "function wrap(fn) { return function (...args) { return fn.apply(this, args); }; }\nconsole.log(wrap(function () { return this.value; }).call({ value: 7 }));",
      "A normal function can forward a dynamic receiver with apply.",
    ],
    build: [
      "Call-count decorator",
      "Wrap a calculation and report how many times it has been called.",
      ["Forward every argument", "Preserve return values", "Keep count private"],
      "Support a method receiver without changing the method's result.",
    ],
  },
  {
    id: "once-wrapper-success-policy",
    title: "Run a function once",
    level: "intermediate",
    lesson: "functions/closures",
    summary: "Cache the first result and define what later calls mean.",
    tags: ["once", "closures", "idempotence"],
    principle:
      "A once wrapper remembers whether its target has run and stores the first result. Later calls return the stored result without invoking the target again, making the first call's arguments decisive.",
    pitfall:
      "A once wrapper must define what happens when the target throws: should a failed attempt consume the one chance? The example marks success only after a return, so a thrown call can be retried.",
    story:
      "A ceremony bell rings once; later requests can be answered with the record of that first ring.",
    mapping: ["Closed-over flag = ringing record", "Cached result = first outcome"],
    boundary:
      "Real side effects may occur before a function throws, so retrying is not automatically safe.",
    code: "function once(fn) { let done = false, result; return (...args) => { if (!done) { result = fn(...args); done = true; } return result; }; }\nlet calls = 0;\nconst start = once(x => { calls++; return x * 2; });\nconsole.log(start(3), start(9), calls);",
    output: "6 6 1",
    steps: [
      ["First call", "The target runs with three and caches six."],
      ["Later call", "The target is skipped despite a new argument."],
      ["Count", "The underlying call count remains one."],
    ],
    question: [
      "In this once wrapper, which arguments determine the returned result?",
      [
        "Every call's arguments",
        "Only the first successful call's arguments",
        "Only the latest call's arguments",
        "No arguments",
      ],
      1,
      "The first successful result is cached and returned afterward.",
    ],
    bug: [
      "function once(fn) { let result; return (...args) => result || (result = fn(...args)); }",
      "What is wrong when the first result is zero?",
      [
        "Zero is falsy, so fn runs again",
        "Zero cannot be cached",
        "Rest arguments are strings",
        "Closures reset every call",
      ],
      0,
      "Track whether a call completed with a separate boolean flag.",
    ],
    recall: [
      "Why use a separate done flag in once?",
      "A valid cached result can be falsy, including zero or an empty string.",
    ],
    interview: [
      "How would you define a once wrapper's failure policy?",
      [
        "Choose whether throws consume the call",
        "Track completion separately from result",
        "Consider side effects before errors",
      ],
      "How would an asynchronous function change the contract?",
    ],
    compare: [
      "Always recompute",
      "let calls = 0;\nconst work = x => { calls++; return x * 2; };\nconsole.log(work(3), work(9), calls);",
      "A direct function uses each call's arguments and runs twice.",
    ],
    build: [
      "One-time initializer",
      "Wrap a synchronous initializer so it returns its first successful value thereafter.",
      ["Cache falsy results", "Document throw behavior", "Test changed later arguments"],
      "Add a reset method when the surrounding application explicitly needs reinitialization.",
    ],
  },
  {
    id: "trampoline-recursion",
    title: "Trampolines avoid deep call stacks",
    level: "advanced",
    lesson: "functions/recursion",
    summary: "Represent a recursive next step as a thunk and run it in a loop.",
    tags: ["trampoline", "recursion", "stack"],
    principle:
      "A trampoline repeatedly calls returned zero-argument functions until it gets a final value. Recursive work becomes a sequence of thunks, so each step returns before the next step begins on the call stack.",
    pitfall:
      "The thunk must describe future work rather than invoking it immediately. This technique trades some allocation and looping overhead for bounded call depth; a direct loop may be simpler when recursion adds no clarity.",
    story:
      "A relay runner hands off a written next instruction and leaves the track before the next runner starts.",
    mapping: ["Thunk = next instruction", "Trampoline loop = relay coordinator"],
    boundary: "The technique does not make an infinite computation terminate or remove total work.",
    code: "const trampoline = step => { while (typeof step === 'function') step = step(); return step; };\nconst sum = (n, acc = 0) => n === 0 ? acc : () => sum(n - 1, acc + n);\nconsole.log(trampoline(() => sum(4)));",
    output: "10",
    steps: [
      ["Return next step", "sum returns a function instead of making a nested call."],
      ["Loop", "The trampoline calls one thunk at a time."],
      ["Finish", "The final number ends the loop."],
    ],
    question: [
      "What should a recursive trampoline step return before completion?",
      [
        "A Promise",
        "A zero-argument function describing the next step",
        "A nested immediate call",
        "A DOM element",
      ],
      1,
      "A thunk defers the next recursive step until the trampoline invokes it.",
    ],
    bug: [
      "const sum = (n, acc = 0) => n === 0 ? acc : sum(n - 1, acc + n);",
      "Why does a trampoline not protect this version?",
      [
        "The recursive call happens immediately",
        "The accumulator is numeric",
        "The base case returns zero",
        "Arrow functions cannot recurse",
      ],
      0,
      "Return () => sum(...) so the trampoline controls call depth.",
    ],
    recall: [
      "What is a thunk in a trampoline?",
      "A zero-argument function that defers one next computation step.",
    ],
    interview: [
      "When would you use a trampoline?",
      [
        "Identify deep recursive call risk",
        "Return deferred steps",
        "Compare complexity with an ordinary loop",
      ],
      "What happens if the step never reaches a final value?",
    ],
    compare: [
      "Direct loop",
      "let total = 0;\nfor (let n = 4; n > 0; n--) total += n;\nconsole.log(total);",
      "A loop uses constant call depth and is clearer for a simple sum.",
    ],
    build: [
      "Deep sum trampoline",
      "Sum integers down from a large positive limit using deferred steps.",
      ["Return thunks", "Loop until a value", "Test a large input"],
      "Compare runtime and allocation against a direct loop.",
    ],
  },
  {
    id: "predicate-negation-adapter",
    title: "Build predicates from predicates",
    level: "intermediate",
    lesson: "functions/callbacks",
    summary: "Use a small adapter to reuse a predicate's opposite consistently.",
    tags: ["predicates", "higher-order functions", "filter"],
    principle:
      "A predicate returns a boolean for an input. A negation adapter returns a new predicate that flips the original result while forwarding the same arguments, making complementary filters easier to name and reuse.",
    pitfall:
      "Negation changes only the boolean result, not the meaning of incomplete validation. If a predicate returns nonboolean truthy values, ! coerces them; document whether strict booleans are required.",
    story:
      "A checkpoint list says who is admitted; the complementary list says who is not admitted under the same rule.",
    mapping: ["Predicate = admission rule", "Negation = complementary rule"],
    boundary: "Complementing a flawed rule does not create a correct policy.",
    code: "const not = predicate => (...args) => !predicate(...args);\nconst isEven = n => n % 2 === 0;\nconsole.log([1, 2, 3, 4].filter(not(isEven)).join(','));",
    output: "1,3",
    steps: [
      ["Define rule", "isEven identifies divisible-by-two values."],
      ["Adapt", "not returns a predicate with the opposite boolean result."],
      ["Filter", "Only odd values remain."],
    ],
    question: [
      "What does filter(not(isEven)) keep?",
      ["Even values", "Odd values", "All values", "Only zero"],
      1,
      "The adapter flips the even predicate, so the filter keeps odd numbers.",
    ],
    bug: [
      "const not = predicate => value => !predicate;\nconsole.log([1, 2].filter(not(x => x === 2)));",
      "Why does this filter remove everything?",
      [
        "It negates the function object without calling it",
        "filter ignores callbacks",
        "Arrow syntax is invalid",
        "The numbers are strings",
      ],
      0,
      "Invoke predicate(value) before applying ! to its result.",
    ],
    recall: [
      "What must a predicate adapter forward?",
      "It should pass the input arguments to the wrapped predicate before transforming its result.",
    ],
    interview: [
      "How would you reuse complementary selection rules?",
      ["Write one source predicate", "Derive a negated adapter", "Test both partitions"],
      "How would you handle a predicate that throws on invalid input?",
    ],
    compare: [
      "Inline opposite",
      "console.log([1, 2, 3].filter(n => n % 2 !== 0).join(','));",
      "An inline condition is simpler for one use; the adapter helps reuse a named rule.",
    ],
    build: [
      "Eligibility filters",
      "Define one eligibility predicate and derive a complementary rejected-items filter.",
      ["Forward arguments", "Return a boolean", "Test both partitions"],
      "Add an adapter that combines two predicates with logical AND.",
    ],
  },
  {
    id: "argument-arity-adapter",
    title: "Adapt callback argument count",
    level: "intermediate",
    lesson: "functions/callbacks",
    summary: "Prevent APIs from accidentally passing extra callback arguments into a function.",
    tags: ["callbacks", "arity", "map"],
    principle:
      "Array.map calls its callback with value, index, and array. Passing a function that interprets its second argument differently can produce surprising behavior, so an adapter can deliberately forward only the value.",
    pitfall:
      "The famous parseInt case uses the map index as a radix; its output is not a simple numeric conversion. Prefer Number for decimal conversion or a wrapper that supplies radix ten explicitly.",
    story:
      "A courier delivers three envelopes, but the recipient expects the second envelope to be a special instruction rather than an index.",
    mapping: ["map extras = extra envelopes", "Adapter = delivery filter"],
    boundary:
      "Extra arguments are not always harmful; many callbacks intentionally use the index or array.",
    code: "console.log(['10', '11', '12'].map(parseInt).join(','));\nconsole.log(['10', '11', '12'].map(text => parseInt(text, 10)).join(','));",
    output: "10,NaN,1\n10,11,12",
    steps: [
      ["Map calls", "Each call receives text and its index."],
      ["Radix surprise", "parseInt reads that index as its radix."],
      ["Adapt", "The arrow supplies radix ten explicitly."],
    ],
    question: [
      "Why is ['10','11'].map(parseInt) surprising?",
      [
        "map sorts the strings",
        "parseInt uses the index as radix",
        "parseInt is asynchronous",
        "map removes zeroes",
      ],
      1,
      "map's second callback argument becomes parseInt's radix parameter.",
    ],
    bug: [
      "const numbers = ['10', '11', '12'].map(parseInt);\nconsole.log(numbers[1]);",
      "Why is the second result NaN?",
      [
        "Its radix is the index one, which is invalid",
        "Eleven is not numeric",
        "map skips index one",
        "The array is sparse",
      ],
      0,
      "Wrap parseInt to supply radix ten, or use Number for full numeric conversion.",
    ],
    recall: [
      "Which three values does map pass to its callback?",
      "The current element, its index, and the source array.",
    ],
    interview: [
      "How would you pass a multiargument function into map safely?",
      [
        "Inspect its parameter meanings",
        "Wrap to forward intended arguments",
        "Test more than the first item",
      ],
      "When is Number preferable to parseInt for numeric input?",
    ],
    compare: [
      "Number conversion",
      "console.log(['10', '11', '12'].map(Number).join(','));",
      "Number accepts the full string value and ignores map's extra arguments for this conversion.",
    ],
    build: [
      "Callback adapter library",
      "Create a unary adapter and use it while converting text tokens.",
      ["Forward only one value", "Test multiple indexes", "Document radix policy"],
      "Compare Number and parseInt behavior for a token with trailing text.",
    ],
  },
]);
