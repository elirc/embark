import { deepTrack } from "./deep-authoring";

export const objectProtocols = deepTrack("object-protocols", [
  {
    id: "property-descriptor-enumerability",
    title: "Enumerable and hidden properties",
    level: "intermediate",
    lesson: "objects-and-classes/methods-getters-setters",
    summary: "Distinguish property access from participation in Object.keys.",
    tags: ["descriptors", "enumerability", "Object.keys"],
    principle:
      "A property descriptor controls whether a property is enumerable. A nonenumerable own property can still be read directly and found by Object.hasOwn, while Object.keys omits it.",
    pitfall:
      "Object.defineProperty defaults omitted descriptor flags to false. If you intend a writable, configurable, enumerable field, state those flags rather than assuming an ordinary assignment's defaults.",
    story:
      "A cabinet has an accessible service drawer that is omitted from the public inventory list.",
    mapping: ["Direct access = open drawer", "Object.keys = inventory list"],
    boundary:
      "Nonenumerable is not private or secure; any code with the object can still inspect the field.",
    code: "const item = { name: 'Map' };\nObject.defineProperty(item, 'internal', { value: 7, enumerable: false });\nconsole.log(item.internal);\nconsole.log(Object.keys(item).join(','));",
    output: "7\nname",
    steps: [
      ["Define field", "internal exists as a nonenumerable own property."],
      ["Read directly", "The value remains accessible."],
      ["Enumerate", "Object.keys lists name but skips internal."],
    ],
    question: [
      "Does nonenumerable mean inaccessible?",
      ["Yes, always", "No; direct reads still work", "Only for arrays", "Only after freezing"],
      1,
      "Enumerability affects listing operations, not direct property access.",
    ],
    bug: [
      "const x = {};\nObject.defineProperty(x, 'id', { value: 3 });\nconsole.log(Object.keys(x));",
      "Why is id absent from Object.keys?",
      [
        "enumerable defaults to false",
        "The value is numeric",
        "Object.keys only lists inherited fields",
        "defineProperty failed",
      ],
      0,
      "Specify enumerable: true if the key should appear in Object.keys.",
    ],
    recall: [
      "What does enumerable control?",
      "Whether a property participates in enumerations such as Object.keys and object spread.",
    ],
    interview: [
      "How would you expose a value but omit it from key lists?",
      [
        "Define a nonenumerable property",
        "Confirm direct access",
        "Avoid treating it as a security boundary",
      ],
      "Which operation reveals all own property names regardless of enumerability?",
    ],
    compare: [
      "Ordinary assignment",
      "const x = {};\nx.id = 3;\nconsole.log(Object.keys(x).join(','));",
      "Ordinary assignment creates an enumerable own data property.",
    ],
    build: [
      "Metadata descriptor",
      "Attach an internal version number to a record without listing it as a public data key.",
      ["Define descriptor explicitly", "Check direct access", "Check Object.keys"],
      "Inspect the descriptor and explain its writable and configurable flags.",
    ],
  },
  {
    id: "writable-configurable-descriptors",
    title: "Two independent descriptor controls",
    level: "advanced",
    lesson: "objects-and-classes/immutability",
    summary: "Separate whether a property can be reassigned from whether it can be redefined.",
    tags: ["descriptors", "writable", "configurable"],
    principle:
      "A data property's writable flag controls assignment to its value. Its configurable flag controls deletion and descriptor redefinition; these are separate permissions even though both can make a field feel fixed.",
    pitfall:
      "Strict-mode assignment to a nonwritable property throws, while sloppy-mode assignment can fail silently. Use Object.getOwnPropertyDescriptor to inspect the actual contract instead of inferring it from one assignment attempt.",
    story:
      "A plaque's text can be locked against edits while the plaque itself may still be removable from the wall.",
    mapping: ["writable = edit text", "configurable = remove or redesign plaque"],
    boundary: "Descriptors govern JavaScript operations, not cross-process access control.",
    code: "const record = {};\nObject.defineProperty(record, 'id', { value: 4, writable: false, configurable: true });\nconsole.log(Object.getOwnPropertyDescriptor(record, 'id').writable);\nconsole.log(delete record.id);\nconsole.log(Object.hasOwn(record, 'id'));",
    output: "false\ntrue\nfalse",
    steps: [
      ["Lock value", "The id cannot be reassigned through ordinary assignment."],
      ["Allow removal", "configurable remains true."],
      ["Delete", "The property is removed successfully."],
    ],
    question: [
      "Which flag controls deleting a property?",
      ["writable", "enumerable", "configurable", "prototype"],
      2,
      "configurable governs deletion and most descriptor changes.",
    ],
    bug: [
      "const x = {};\nObject.defineProperty(x, 'id', { value: 1, writable: false, configurable: true });\nconsole.log(delete x.id);",
      "Why does deletion succeed despite writable: false?",
      [
        "configurable controls deletion",
        "writable applies only to strings",
        "defineProperty was ignored",
        "Deletion is always permitted",
      ],
      0,
      "The writable flag controls assignment, while configurable controls deletion.",
    ],
    recall: [
      "Does writable: false imply configurable: false?",
      "No; the descriptor flags are independent unless separately specified.",
    ],
    interview: [
      "How would you inspect an object's field contract?",
      [
        "Read its own descriptor",
        "Distinguish writable and configurable",
        "Account for strict-mode errors",
      ],
      "What additional restriction follows from configurable: false?",
    ],
    compare: [
      "Nonconfigurable field",
      "const x = {};\nObject.defineProperty(x, 'id', { value: 1, configurable: false });\nconsole.log(Reflect.deleteProperty(x, 'id'));",
      "Reflect.deleteProperty reports false when removal is forbidden.",
    ],
    build: [
      "Descriptor laboratory",
      "Create fields with different writable and configurable settings and inspect their behavior.",
      ["Define flags explicitly", "Use Reflect.deleteProperty", "Read descriptors"],
      "Add a strict-mode assignment test and capture its TypeError.",
    ],
  },
  {
    id: "getter-derived-value",
    title: "Getters as derived properties",
    level: "intermediate",
    lesson: "objects-and-classes/methods-getters-setters",
    summary: "Expose a computed value with property syntax without duplicating stored state.",
    tags: ["getters", "derived values", "objects"],
    principle:
      "A getter runs code when a property is read. It can derive a value from an object's current fields, avoiding a separately stored result that could become stale when those fields change.",
    pitfall:
      "Getters should avoid surprising side effects or costly hidden work because property access looks cheap. A getter that depends on mutable fields recomputes each time; cache only when you can invalidate it correctly.",
    story:
      "A dashboard needle shows a total calculated from current component readings each time it is inspected.",
    mapping: ["Stored fields = component readings", "Getter = calculated needle"],
    boundary:
      "A getter can execute arbitrary code, so it is not guaranteed to be pure or inexpensive.",
    code: "const box = { width: 3, height: 4, get area() { return this.width * this.height; } };\nconsole.log(box.area);\nbox.width = 5;\nconsole.log(box.area);",
    output: "12\n20",
    steps: [
      ["Read area", "The getter computes three times four."],
      ["Change width", "The stored source field becomes five."],
      ["Read again", "The getter recomputes to twenty."],
    ],
    question: [
      "When does a getter body run?",
      [
        "Only at object creation",
        "When the property is read",
        "Only when delete runs",
        "On every unrelated assignment",
      ],
      1,
      "Reading the accessor property invokes its getter function.",
    ],
    bug: [
      "const box = { width: 3, height: 4, area: 12 };\nbox.width = 5;\nconsole.log(box.area);",
      "Why is area stale?",
      [
        "It was stored independently instead of derived",
        "Getters cannot use this",
        "Multiplication failed",
        "The object is frozen",
      ],
      0,
      "Use a getter or recalculate the stored result whenever inputs change.",
    ],
    recall: [
      "What problem can a derived getter avoid?",
      "It avoids a stored duplicate value becoming stale after its source fields change.",
    ],
    interview: [
      "When is a getter suitable for a derived field?",
      ["Use current object state", "Keep work predictable", "Avoid hidden side effects"],
      "When would an explicit method communicate cost better?",
    ],
    compare: [
      "Explicit method",
      "const box = { width: 3, height: 4, area() { return this.width * this.height; } };\nconsole.log(box.area());",
      "A method makes computation visible at the call site.",
    ],
    build: [
      "Rectangle model",
      "Create a rectangle whose area and perimeter follow width and height changes.",
      ["Store only source dimensions", "Derive both values", "Test after mutation"],
      "Reject negative dimensions through a documented update method.",
    ],
  },
  {
    id: "setter-validation-boundary",
    title: "Setters can guard assignments",
    level: "intermediate",
    lesson: "objects-and-classes/methods-getters-setters",
    summary: "Validate an assigned value before storing it behind an accessor.",
    tags: ["setters", "validation", "invariants"],
    principle:
      "A setter is invoked by property assignment and can check a proposed value before changing backing state. A paired getter exposes the accepted value while keeping the backing field under a distinct name.",
    pitfall:
      "Assigning to the same accessor inside its setter recursively calls the setter again. Store the accepted value in a different field, and remember a public backing field can still be changed directly unless truly private storage is used.",
    story: "A gate attendant examines a ticket before adding it to the accepted-ticket drawer.",
    mapping: ["Setter = attendant", "Backing field = accepted drawer"],
    boundary: "A conventional underscore field is not private; callers can bypass it.",
    code: "const item = { _count: 0, get count() { return this._count; }, set count(value) { if (!Number.isInteger(value) || value < 0) throw new Error('invalid'); this._count = value; } };\nitem.count = 3;\nconsole.log(item.count);",
    output: "3",
    steps: [
      ["Assign", "The count setter receives three."],
      ["Validate", "Three is a nonnegative integer."],
      ["Store", "The backing field changes and the getter reads it."],
    ],
    question: [
      "Why use a different backing field inside a setter?",
      [
        "To avoid recursively assigning the same accessor",
        "To make objects arrays",
        "To enable async assignment",
        "To change property enumeration",
      ],
      0,
      "Assigning this.count inside the count setter would invoke it again.",
    ],
    bug: [
      "const x = { set value(v) { this.value = v; } };\nx.value = 2;",
      "What defect does this setter have?",
      [
        "It calls itself recursively",
        "Setters cannot accept numbers",
        "The property is inherited",
        "Two is not finite",
      ],
      0,
      "Write to a distinct backing field instead of the accessor name.",
    ],
    recall: [
      "What triggers a property setter?",
      "Assigning to its accessor property invokes the setter with the proposed value.",
    ],
    interview: [
      "How would you protect a numeric property invariant?",
      [
        "Validate in setter or update method",
        "Store in distinct backing state",
        "Consider private storage",
      ],
      "When is an explicit update method clearer than assignment syntax?",
    ],
    compare: [
      "Explicit update method",
      "const x = { count: 0, setCount(v) { if (v < 0) throw Error('negative'); this.count = v; } };\nx.setCount(2);\nconsole.log(x.count);",
      "A named method makes validation work visible at the call site.",
    ],
    build: [
      "Validated score object",
      "Accept integer scores from zero to one hundred through an accessor.",
      ["Use separate backing storage", "Reject out-of-range values", "Keep last valid score"],
      "Replace the public backing field with a class private field.",
    ],
  },
  {
    id: "prototype-shadowing-lookup",
    title: "Own fields shadow inherited fields",
    level: "intermediate",
    lesson: "objects-and-classes/prototypes",
    summary: "Trace property lookup when an object and its prototype share a key.",
    tags: ["prototypes", "shadowing", "lookup"],
    principle:
      "Property lookup checks an object's own properties before following its prototype chain. Adding an own property with an inherited name shadows the inherited value without changing the prototype.",
    pitfall:
      "Deleting the own shadow reveals the inherited value again. Code that equates deletion with absence can be surprised when a prototype still provides the same name; use own-property checks when provenance matters.",
    story: "A local notice overrides a building-wide notice until the local notice is taken down.",
    mapping: ["Own property = local notice", "Prototype = building notice"],
    boundary: "Unlike notices, prototype properties may include getters whose reads execute code.",
    code: "const base = { color: 'blue' };\nconst item = Object.create(base);\nitem.color = 'red';\nconsole.log(item.color);\ndelete item.color;\nconsole.log(item.color);",
    output: "red\nblue",
    steps: [
      ["Inherit", "item initially finds blue on base."],
      ["Shadow", "An own red property takes precedence."],
      ["Delete shadow", "Lookup reaches base again and returns blue."],
    ],
    question: [
      "What happens after deleting an own key that shadows a prototype key?",
      [
        "The prototype key may become visible",
        "The prototype is deleted",
        "The object becomes null",
        "Lookup always returns undefined",
      ],
      0,
      "Removing the own property lets lookup continue to the prototype.",
    ],
    bug: [
      "const base = { status: 'old' };\nconst x = Object.create(base);\nx.status = 'new';\ndelete x.status;\nconsole.log(x.status);",
      "Why is status still readable?",
      [
        "The prototype still has status",
        "delete failed on strings",
        "Assignment froze x",
        "Object.create copied status",
      ],
      0,
      "The own shadow disappeared, revealing the inherited value.",
    ],
    recall: [
      "Which property wins when own and inherited keys match?",
      "The object's own property wins during ordinary lookup.",
    ],
    interview: [
      "How would you identify whether a displayed value is inherited?",
      ["Check Object.hasOwn", "Inspect the prototype chain", "Account for shadowing"],
      "How would you deliberately remove inherited lookup?",
    ],
    compare: [
      "Own presence",
      "const x = Object.create({ color: 'blue' });\nconsole.log(Object.hasOwn(x, 'color'));\nconsole.log('color' in x);",
      "Own presence and chain-wide presence answer different questions.",
    ],
    build: [
      "Theme inheritance model",
      "Make a base theme and an overriding item theme, then remove the override.",
      ["Show inherited default", "Add an own override", "Reveal default after deletion"],
      "Add a helper that reports whether the current value is inherited.",
    ],
  },
  {
    id: "symbol-key-noncollision",
    title: "Symbol keys avoid name collisions",
    level: "intermediate",
    lesson: "modern-javascript/symbols-and-protocols",
    summary: "Use unique symbols for object metadata keys that cannot collide with strings.",
    tags: ["Symbol", "property keys", "metadata"],
    principle:
      "Each Symbol call creates a unique primitive, even when descriptions match. A symbol can be an object property key distinct from string keys and other symbols, which avoids accidental key-name collisions.",
    pitfall:
      "A symbol key is not secret: Object.getOwnPropertySymbols and Reflect.ownKeys can discover it. JSON serialization and Object.keys omit symbol-keyed fields, so do not rely on them for persistence.",
    story:
      "Two keys can carry the same printed label while having different unique cuts that fit different locks.",
    mapping: ["Description = printed label", "Symbol identity = key cut"],
    boundary: "Symbol keys prevent accidental collisions but do not implement access control.",
    code: "const a = Symbol('id');\nconst b = Symbol('id');\nconst item = { id: 'public', [a]: 'internal' };\nconsole.log(a === b);\nconsole.log(item.id);\nconsole.log(item[a]);",
    output: "false\npublic\ninternal",
    steps: [
      ["Create keys", "Matching descriptions do not make symbols equal."],
      ["Store values", "The string and symbol keys coexist."],
      ["Read", "Each key retrieves its own value."],
    ],
    question: [
      "Are Symbol('x') and Symbol('x') equal?",
      [
        "Yes, by description",
        "No, each call creates a unique symbol",
        "Only after Object.freeze",
        "Only inside arrays",
      ],
      1,
      "Descriptions aid debugging; they do not determine symbol identity.",
    ],
    bug: [
      "const first = Symbol('token');\nconst item = { [first]: 7 };\nconsole.log(item[Symbol('token')]);",
      "Why is the value undefined?",
      [
        "A new symbol is a different key",
        "Symbols cannot index objects",
        "The value was deleted",
        "Descriptions are case sensitive",
      ],
      0,
      "Reuse the original symbol reference to read the property.",
    ],
    recall: [
      "Does a Symbol description determine equality?",
      "No; separately created symbols remain unique even with identical descriptions.",
    ],
    interview: [
      "When would a symbol property key be useful?",
      [
        "Avoid accidental string-key collisions",
        "Retain the original symbol reference",
        "Do not treat it as private",
      ],
      "How would you enumerate symbol keys for debugging?",
    ],
    compare: [
      "String collision",
      "const item = { id: 'public' };\nitem.id = 'internal';\nconsole.log(item.id);",
      "Reusing the same string key overwrites the earlier value.",
    ],
    build: [
      "Metadata key registry",
      "Attach two independent metadata fields to the same object with symbols.",
      ["Keep symbol references", "Show string keys unchanged", "Inspect with Reflect.ownKeys"],
      "Explain what JSON.stringify retains from the object.",
    ],
  },
  {
    id: "custom-iterable-protocol",
    title: "Implement Symbol.iterator",
    level: "advanced",
    lesson: "modern-javascript/symbols-and-protocols",
    summary: "Make a value usable by for...of and spread through the iterable protocol.",
    tags: ["iteration", "Symbol.iterator", "protocols"],
    principle:
      "An iterable exposes a Symbol.iterator method that returns an iterator. The iterator's next method yields objects with value and done fields, allowing generic language features such as spread to consume it.",
    pitfall:
      "Return a fresh iterator for repeatable iteration. If Symbol.iterator returns one shared exhausted iterator, later spreads produce no values; an infinite iterator can also make spread never finish.",
    story:
      "A catalog hands each reader a fresh bookmark so both can walk the same shelf sequence independently.",
    mapping: ["Symbol.iterator = hand out bookmark", "next = advance one shelf"],
    boundary: "Not every iterable is repeatable; generator iterator objects are commonly one-shot.",
    code: "const pair = { first: 'A', second: 'B', *[Symbol.iterator]() { yield this.first; yield this.second; } };\nconsole.log([...pair].join(','));\nconsole.log([...pair].join(','));",
    output: "A,B\nA,B",
    steps: [
      ["Expose protocol", "The symbol-named method supplies an iterator."],
      ["Yield pair", "The generator produces first and second."],
      ["Restart", "Each spread gets a fresh generator iterator."],
    ],
    question: [
      "What must an iterable provide?",
      [
        "A length property",
        "A Symbol.iterator method returning an iterator",
        "A JSON method",
        "A numeric index zero",
      ],
      1,
      "The iterable protocol begins with a Symbol.iterator method.",
    ],
    bug: [
      "const x = { value: 1 };\nconsole.log([...x]);",
      "Why does spreading x throw?",
      [
        "x lacks Symbol.iterator",
        "Objects cannot hold numbers",
        "Spread only accepts arrays",
        "The value must be a string",
      ],
      0,
      "Supply an iterator protocol implementation if object iteration is intended.",
    ],
    recall: [
      "What does Symbol.iterator return?",
      "An iterator object whose next method produces successive iteration results.",
    ],
    interview: [
      "How would you make a custom collection repeatably iterable?",
      ["Implement Symbol.iterator", "Return a fresh iterator", "Provide a finite done condition"],
      "What would happen if spread consumed an infinite iterator?",
    ],
    compare: [
      "Plain object keys",
      "const x = { first: 'A', second: 'B' };\nconsole.log(Object.values(x).join(','));",
      "Object.values enumerates own values without making the object iterable.",
    ],
    build: [
      "Range collection",
      "Create an iterable that yields integer values from start through end.",
      ["Return a fresh iterator", "Stop at the bound", "Support repeated spreads"],
      "Add validation for a reversed range and a configurable step.",
    ],
  },
  {
    id: "to-primitive-hook",
    title: "Control primitive conversion",
    level: "advanced",
    lesson: "modern-javascript/symbols-and-protocols",
    summary: "Use Symbol.toPrimitive to define a value object's numeric and string behavior.",
    tags: ["Symbol.toPrimitive", "coercion", "protocols"],
    principle:
      "JavaScript asks an object for a primitive value when operators or String conversion need one. Symbol.toPrimitive can inspect a hint and return a primitive suited to numeric or string contexts.",
    pitfall:
      "A conversion hook must return a primitive; returning another object throws. Implicit conversion can surprise readers, so reserve custom hooks for value objects with a clear, documented meaning.",
    story:
      "A bilingual badge provides a readable label when displayed and a numeric ID when a numeric system asks for it.",
    mapping: ["String hint = display label", "Number hint = numeric ID"],
    boundary: "Operator hints are language protocol details, not a general-purpose formatting API.",
    code: "const score = { [Symbol.toPrimitive](hint) { return hint === 'string' ? 'score:7' : 7; } };\nconsole.log(String(score));\nconsole.log(score * 2);",
    output: "score:7\n14",
    steps: [
      ["String request", "String calls the hook with a string hint."],
      ["Numeric request", "Multiplication requests numeric conversion."],
      ["Use primitive", "The returned seven participates in multiplication."],
    ],
    question: [
      "What must Symbol.toPrimitive return?",
      ["An object", "A primitive value", "A Promise", "An iterator"],
      1,
      "The conversion hook must return a primitive such as a string or number.",
    ],
    bug: [
      "const x = { [Symbol.toPrimitive]() { return { value: 2 }; } };\nconsole.log(Number(x));",
      "Why does conversion throw?",
      [
        "The hook returns an object instead of a primitive",
        "Number cannot call methods",
        "The value is even",
        "Symbol keys are private",
      ],
      0,
      "Return a primitive value from Symbol.toPrimitive.",
    ],
    recall: [
      "What is the purpose of a conversion hint?",
      "It tells the hook whether JavaScript is requesting a string, number, or default primitive context.",
    ],
    interview: [
      "How would you design a safe value object conversion?",
      ["Document each hint result", "Return only primitives", "Avoid surprising implicit behavior"],
      "When is an explicit toString method preferable?",
    ],
    compare: [
      "Explicit method",
      "const score = { value: 7, label() { return 'score:' + this.value; } };\nconsole.log(score.label());",
      "An explicit method makes the desired representation visible at the call site.",
    ],
    build: [
      "Measurement value object",
      "Create an object that prints a labeled amount and converts numerically to its base unit.",
      ["Handle string and number hints", "Return primitives", "Test both contexts"],
      "Compare implicit conversion with an explicit display method for readability.",
    ],
  },
]);
