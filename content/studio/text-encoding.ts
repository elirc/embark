import { deepTrack } from "./deep-authoring";

export const textEncoding = deepTrack("text-encoding", [
  {
    id: "unicode-normalization-equivalence",
    title: "Visually equal text with different encoding",
    level: "intermediate",
    lesson: "first-steps/strings",
    summary: "Normalize canonically equivalent strings before exact comparisons.",
    tags: ["Unicode", "normalization", "equality"],
    principle:
      "A visible character can be represented by one precomposed code point or by a base character followed by a combining mark. String equality compares the underlying sequence, so canonical normalization can align equivalent forms.",
    pitfall:
      "Normalization does not solve every human-language equality rule: case, locale, punctuation, and visually confusable characters are separate concerns. Choose a normalization form and apply it consistently at a boundary.",
    story: "Two recipes can produce the same finished dish from differently packaged ingredients.",
    mapping: ["Code points = ingredients", "NFC = standard packaging"],
    boundary:
      "Normalizing text does not prove two strings are semantically identical or safe as account identifiers.",
    code: "const a = '\u00e9';\nconst b = 'e\u0301';\nconsole.log(a === b);\nconsole.log(a.normalize('NFC') === b.normalize('NFC'));",
    output: "false\ntrue",
    steps: [
      ["Represent", "The first string has one code point; the second has two."],
      ["Compare raw", "Their code-unit sequences differ."],
      ["Normalize", "NFC makes the canonical forms compare equally."],
    ],
    question: [
      "What can NFC normalization make equal?",
      [
        "Any two visually similar words",
        "Canonically equivalent sequences",
        "All uppercase and lowercase words",
        "Every confusable symbol",
      ],
      1,
      "NFC aligns canonical equivalents such as composed and decomposed accented letters.",
    ],
    bug: [
      "const saved = '\u00e9';\nconst typed = 'e\u0301';\nconsole.log(saved === typed);",
      "Why is exact equality false?",
      [
        "Different underlying Unicode sequences",
        "One string is a number",
        "The accent is invisible to JavaScript",
        "Equality ignores combining marks",
      ],
      0,
      "Normalize both sides with the same form before comparison.",
    ],
    recall: [
      "What does NFC normalization address?",
      "It canonicalizes equivalent Unicode sequences into a common composed form where possible.",
    ],
    interview: [
      "How would you compare accented labels imported from two systems?",
      [
        "Normalize both sides consistently",
        "Separate case and locale policy",
        "Keep original display text if needed",
      ],
      "When would case folding require a separate decision?",
    ],
    compare: [
      "Raw representation",
      "console.log('\u00e9'.length, 'e\u0301'.length);",
      "The two visible forms have different UTF-16 lengths before normalization.",
    ],
    build: [
      "Canonical tag matcher",
      "Match imported tags that use composed and decomposed accents.",
      ["Normalize both inputs", "Keep original labels for display", "Test a nonmatching word"],
      "Add an explicit case policy without changing the stored display spelling.",
    ],
  },
  {
    id: "utf16-indexing-boundaries",
    title: "UTF-16 indexes are not characters",
    level: "intermediate",
    lesson: "first-steps/strings",
    summary: "Trace why one supplementary symbol occupies two string indexes.",
    tags: ["UTF-16", "indexing", "surrogates"],
    principle:
      "JavaScript string length and numeric indexing count UTF-16 code units. A code point outside the basic multilingual plane is represented by a surrogate pair and therefore occupies two indexes.",
    pitfall:
      "Slicing at an arbitrary code-unit index can split a surrogate pair and create a lone surrogate. Iteration with for...of or Array.from follows code points, though even code points are not always user-perceived characters.",
    story:
      "One oversized parcel requires two shelf slots, so shelf slots and parcels have different counts.",
    mapping: ["Code unit = shelf slot", "Supplementary code point = oversized parcel"],
    boundary:
      "A grapheme such as an emoji sequence may combine several parcels, beyond what this analogy covers.",
    code: "const symbol = '😀';\nconsole.log(symbol.length);\nconsole.log(Array.from(symbol).length);\nconsole.log(symbol.codePointAt(0).toString(16));",
    output: "2\n1\n1f600",
    steps: [
      ["Count units", "length reports two UTF-16 units."],
      ["Iterate points", "Array.from yields one code point."],
      ["Read point", "codePointAt combines the surrogate pair."],
    ],
    question: [
      "What does '😀'.length report?",
      ["1", "2", "4", "Undefined"],
      1,
      "The supplementary code point is encoded as two UTF-16 code units.",
    ],
    bug: [
      "const first = '😀'.slice(0, 1);\nconsole.log(first.length);",
      "What is wrong with this attempted one-character slice?",
      [
        "It keeps only half a surrogate pair",
        "slice cannot read strings",
        "The emoji has zero length",
        "slice converts the symbol to ASCII",
      ],
      0,
      "Use code-point iteration when the unit of work is a code point.",
    ],
    recall: [
      "What does string.length count in JavaScript?",
      "UTF-16 code units, which can differ from code points and grapheme clusters.",
    ],
    interview: [
      "How would you take the first Unicode code point from a string?",
      ["Use iteration or Array.from", "Avoid half-surrogate slices", "State grapheme limitation"],
      "What API would you use for a whole user-perceived character?",
    ],
    compare: [
      "Code-unit slice",
      "console.log('😀A'.slice(2));",
      "Index two begins after the emoji's two code units.",
    ],
    build: [
      "Code-point preview",
      "Preview the first two code points of a string without splitting surrogate pairs.",
      ["Iterate by code point", "Handle an empty string", "Show the difference from slice"],
      "Explore how a combining mark changes the visible result.",
    ],
  },
  {
    id: "grapheme-cluster-segmentation",
    title: "Count user-perceived characters",
    level: "advanced",
    lesson: "modern-javascript/dates-numbers-intl",
    summary: "Use Intl.Segmenter when a text operation needs grapheme clusters.",
    tags: ["graphemes", "Intl.Segmenter", "Unicode"],
    principle:
      "A grapheme cluster is a user-perceived character that may contain several code points, such as a base letter plus an accent. Intl.Segmenter can split text at grapheme boundaries instead of UTF-16 indexes.",
    pitfall:
      "Array.from handles code points, not complete grapheme clusters. Cluster boundaries follow Unicode rules that can evolve, so persist the text itself rather than assuming a fixed character count for all environments.",
    story:
      "A written letter with an accent is seen as one glyph even when assembled from two printing pieces.",
    mapping: ["Code points = printing pieces", "Grapheme = perceived glyph"],
    boundary:
      "Grapheme counting is not display-width measurement; fonts can render clusters at different widths.",
    code: "const text = 'e\u0301!';\nconst segmenter = new Intl.Segmenter('en', { granularity: 'grapheme' });\nconsole.log(Array.from(text).length);\nconsole.log([...segmenter.segment(text)].length);",
    output: "3\n2",
    steps: [
      ["Count points", "The letter, mark, and exclamation are three code points."],
      ["Segment", "The letter and mark form one grapheme."],
      ["Count clusters", "The text contains two perceived characters."],
    ],
    question: [
      "Which API provides grapheme boundaries?",
      ["String.length", "String.charAt", "Intl.Segmenter", "Number.parseInt"],
      2,
      "Intl.Segmenter with grapheme granularity groups code points into perceived characters.",
    ],
    bug: [
      "const text = 'e\u0301';\nconsole.log(Array.from(text).length === 1);",
      "Why does this single visible letter fail the test?",
      [
        "Array.from counts code points, not graphemes",
        "The accent is a number",
        "Array.from removes accents",
        "The string is empty",
      ],
      0,
      "Use grapheme segmentation for user-perceived character counts.",
    ],
    recall: [
      "How can one grapheme contain multiple code points?",
      "Combining marks or joined emoji sequences can belong to a single perceived character.",
    ],
    interview: [
      "How would you limit a display name by perceived characters?",
      ["Segment graphemes", "Count the segments", "Keep a separate storage-size policy"],
      "Why might a 20-grapheme name still use many bytes?",
    ],
    compare: [
      "Code-point count",
      "console.log(Array.from('e\u0301').length);",
      "Code-point iteration still separates a combining mark from its base letter.",
    ],
    build: [
      "Grapheme-limited label",
      "Write a helper that accepts at most five perceived characters.",
      ["Use Intl.Segmenter", "Test a combining accent", "Test plain ASCII"],
      "Return the first five clusters as a safe preview when input is too long.",
    ],
  },
  {
    id: "locale-aware-text-sorting",
    title: "Human sorting with a collator",
    level: "intermediate",
    lesson: "modern-javascript/dates-numbers-intl",
    summary: "Use a locale-aware comparator for human-readable names.",
    tags: ["Intl.Collator", "sorting", "locale"],
    principle:
      "Default JavaScript sorting compares string representations by UTF-16 code units. Intl.Collator provides comparison rules for a chosen locale and options such as case or accent sensitivity.",
    pitfall:
      "A collator's behavior depends on locale data and selected options. Specify the intended locale for reproducible product behavior, and avoid claiming a single alphabetical order works for every language.",
    story:
      "A library catalog files titles according to its language's alphabet rules rather than numeric code labels.",
    mapping: ["Collator = catalog rulebook", "compare = decide shelf order"],
    boundary: "A collator is for linguistic order, not numeric parsing or identity checks.",
    code: "const names = ['z', 'ä', 'a'];\nconst collator = new Intl.Collator('de', { sensitivity: 'base' });\nconsole.log([...names].sort(collator.compare).join(','));",
    output: "ä,a,z",
    steps: [
      ["Choose locale", "German collation rules are requested explicitly."],
      ["Choose sensitivity", "Base sensitivity treats accent variants as peers."],
      ["Sort copy", "A copied array is sorted with the collator comparator."],
    ],
    question: [
      "What is Intl.Collator designed to compare?",
      [
        "String byte lengths",
        "Human-language strings under locale rules",
        "Object references",
        "JSON documents",
      ],
      1,
      "Collator compares strings under locale-aware ordering rules.",
    ],
    bug: [
      "const names = ['Zoe', 'anna'];\nconsole.log(names.sort().join(','));",
      "Why is this a poor general name sorter?",
      [
        "Default sort follows code-unit order",
        "sort cannot accept strings",
        "Case is ignored",
        "The array is frozen",
      ],
      0,
      "Use a collator configured for the application's language and sensitivity rules.",
    ],
    recall: [
      "Why is default string sort not a language-aware alphabet?",
      "It orders UTF-16 code units rather than applying locale collation rules.",
    ],
    interview: [
      "How would you sort names for a multilingual interface?",
      [
        "Choose an explicit locale policy",
        "Use Intl.Collator.compare",
        "Specify sensitivity and test examples",
      ],
      "How would you sort numeric strings inside names?",
    ],
    compare: [
      "Code-unit order",
      "console.log(['z', 'ä', 'a'].sort().join(','));",
      "Default sorting follows code units and can place accented letters unexpectedly.",
    ],
    build: [
      "Localized contact sorter",
      "Sort a small contact list for a configured locale and case policy.",
      ["Create one reusable collator", "Sort a copy", "Document sensitivity"],
      "Enable numeric collation for names containing numbered rooms.",
    ],
  },
  {
    id: "regex-global-lastindex",
    title: "The hidden cursor in global regular expressions",
    level: "intermediate",
    lesson: "modern-javascript/regular-expressions",
    summary: "Account for lastIndex when repeatedly testing a global regex.",
    tags: ["regex", "lastIndex", "state"],
    principle:
      "A regular expression with g or y retains a lastIndex cursor. Repeated test calls start at that cursor; after a failed match, the cursor resets to zero, so identical inputs may alternate results.",
    pitfall:
      "A reusable validator usually should not have g, because validation asks whether the input matches rather than collecting successive matches. For iteration, use matchAll or manage lastIndex deliberately.",
    story:
      "A bookmark moves forward through a page, so a second search begins after the first hit.",
    mapping: ["lastIndex = bookmark", "test = search from bookmark"],
    boundary: "The cursor is state on the RegExp object, not a bookmark stored inside the string.",
    code: "const pattern = /a/g;\nconsole.log(pattern.test('a'));\nconsole.log(pattern.test('a'));\nconsole.log(pattern.test('a'));",
    output: "true\nfalse\ntrue",
    steps: [
      ["First test", "The match moves lastIndex to one."],
      ["Second test", "Searching at one fails and resets the cursor."],
      ["Third test", "Searching again from zero succeeds."],
    ],
    question: [
      "What state does a global regex update during test?",
      ["The source string", "lastIndex", "The console", "The pattern flags"],
      1,
      "Global test updates the RegExp object's lastIndex cursor.",
    ],
    bug: [
      "const valid = /a/g;\nconsole.log(valid.test('a'));\nconsole.log(valid.test('a'));",
      "Why can a repeated validation fail?",
      [
        "The regex carries lastIndex state",
        "Strings change after test",
        "g means case insensitive",
        "test runs asynchronously",
      ],
      0,
      "Remove g for a simple reusable validator, or intentionally reset the cursor.",
    ],
    recall: [
      "Which regex flags make test stateful through lastIndex?",
      "The global g and sticky y flags use the lastIndex cursor.",
    ],
    interview: [
      "How would you safely validate many separate strings?",
      [
        "Avoid g for boolean validation",
        "Anchor whole-input rules as needed",
        "Test repeated calls",
      ],
      "What API would you use to collect every match in one string?",
    ],
    compare: [
      "Stateless validation",
      "const pattern = /a/;\nconsole.log(pattern.test('a'));\nconsole.log(pattern.test('a'));",
      "Without g or y, repeated tests of the same text are stable.",
    ],
    build: [
      "Repeated-code validator",
      "Validate a list of text codes with one reusable regex object.",
      ["Avoid accidental g state", "Test repeated identical items", "Reject invalid input"],
      "Create a separate matchAll-based extractor for multiple codes in one string.",
    ],
  },
  {
    id: "capture-groups-structured-text",
    title: "Named captures for small text formats",
    level: "intermediate",
    lesson: "modern-javascript/regular-expressions",
    summary: "Extract clearly defined fields with named regex groups.",
    tags: ["regex", "capture groups", "parsing"],
    principle:
      "Named capture groups attach field names to matching spans, making small structured formats easier to read than positional indexes. A match can still fail, so handle null before using its groups.",
    pitfall:
      "Capturing text does not validate the full domain: a two-digit month can still be out of range. Anchor the format and perform numeric range checks separately when the data becomes a real date.",
    story:
      "A preprinted form has labeled boxes for year and month; the labels identify what each piece means.",
    mapping: ["Named group = labeled box", "Match = filled form"],
    boundary: "A regex recognizes textual shape, not all semantic rules of a calendar.",
    code: "const match = /^(?<year>\\d{4})-(?<month>\\d{2})$/.exec('2026-03');\nconsole.log(match.groups.year);\nconsole.log(match.groups.month);",
    output: "2026\n03",
    steps: [
      ["Anchor", "The pattern requires the complete year-month shape."],
      ["Capture", "Named groups retain both textual components."],
      ["Read", "The group names make the extracted meaning explicit."],
    ],
    question: [
      "What must be checked before reading match.groups?",
      [
        "Whether exec returned null",
        "Whether the regex is global",
        "Whether the year is odd",
        "Whether groups are sorted",
      ],
      0,
      "exec returns null when the input does not match.",
    ],
    bug: [
      "const match = /^(?<id>\\d+)$/.exec('oops');\nconsole.log(match.groups.id);",
      "Why does this throw?",
      [
        "exec returned null",
        "Named groups cannot contain digits",
        "The regex is async",
        "groups is an array",
      ],
      0,
      "Check the match before accessing groups on it.",
    ],
    recall: [
      "What does a named capture group provide?",
      "A field name for a captured span, accessible through match.groups after a successful match.",
    ],
    interview: [
      "How would you parse a documented YYYY-MM code?",
      ["Anchor the format", "Handle no match", "Validate month range separately"],
      "How would you report malformed input without throwing?",
    ],
    compare: [
      "Positional capture",
      "const match = /^(\\d{4})-(\\d{2})$/.exec('2026-03');\nconsole.log(match[1], match[2]);",
      "Positional indexes work but conceal which captured field each index represents.",
    ],
    build: [
      "Issue-code parser",
      "Parse codes with a named category and two-digit sequence.",
      ["Anchor the complete input", "Handle null matches", "Return named fields"],
      "Add a range check for the sequence after parsing.",
    ],
  },
  {
    id: "csv-quoting-boundary",
    title: "Why splitting on commas is not CSV parsing",
    level: "intermediate",
    lesson: "arrays-and-objects/json",
    summary: "Recognize quoted delimiters and escaped quotes in a CSV-style row.",
    tags: ["CSV", "parsing", "delimiters"],
    principle:
      "A delimiter has meaning only outside quoted fields in CSV. A quoted field may contain commas, and a doubled quote represents a literal quote under common CSV rules, so split(',') loses structure.",
    pitfall:
      "A small one-row parser can illustrate the state machine, but production CSV also needs documented handling for line endings, embedded newlines, malformed quotes, and dialect choices. Do not invent silent repairs for bad data.",
    story:
      "Commas between addresses separate cards, while commas written inside a quoted card belong to that card.",
    mapping: ["Outer comma = field boundary", "Quoted comma = field content"],
    boundary: "Real CSV formats have additional line and escaping rules beyond a single card row.",
    code: 'const row = \'Ada,"Lovelace, Countess",36\';\nconsole.log(row.split(\',\').length);\nconsole.log(row.match(/(?:"[^"]*"|[^,]+)(?=,|$)/g).length);',
    output: "4\n3",
    steps: [
      ["Naive split", "Every comma creates a piece, including the quoted comma."],
      ["Recognize quoting", "The quoted span is one field in this limited example."],
      ["Count fields", "The row has three logical fields."],
    ],
    question: [
      "When is a comma not a CSV field separator?",
      ["Inside a quoted field", "After a digit", "Before a space", "At the end of a row"],
      0,
      "Quoted field content may contain commas without ending the field.",
    ],
    bug: [
      "const row = 'Ada,\"Lovelace, Countess\",36';\nconsole.log(row.split(','));",
      "What is the parsing defect?",
      [
        "A quoted comma is treated as a separator",
        "split strips all quotes",
        "The age becomes NaN",
        "CSV cannot contain commas",
      ],
      0,
      "A CSV parser must track quoted versus unquoted state.",
    ],
    recall: [
      "Why is split(',') insufficient for CSV?",
      "It cannot distinguish field separators from commas inside quoted fields.",
    ],
    interview: [
      "What states would a one-row CSV parser need?",
      [
        "Track quoted and unquoted modes",
        "Handle doubled quotes",
        "Reject malformed closing quotes",
      ],
      "How would embedded newlines affect a multirow parser?",
    ],
    compare: [
      "Simple delimiter format",
      "console.log('red|blue|green'.split('|').length);",
      "Splitting is appropriate when the format forbids the delimiter inside fields.",
    ],
    build: [
      "Quoted-row parser",
      "Parse a single CSV row with quoted commas and doubled quotes.",
      ["Track quote state", "Preserve quoted commas", "Reject unclosed quotes"],
      "Extend the parser to records with newline characters inside quoted fields.",
    ],
  },
  {
    id: "trim-unicode-whitespace",
    title: "Whitespace cleanup at input boundaries",
    level: "intermediate",
    lesson: "first-steps/strings",
    summary: "Understand what trim removes and what it leaves intact.",
    tags: ["trim", "whitespace", "input"],
    principle:
      "String.trim removes whitespace and line terminators at both ends of a string. It leaves internal spacing untouched, so it is useful for boundary cleanup without rewriting the user's full text.",
    pitfall:
      "Trimming is not universal sanitation: it does not normalize Unicode, enforce length, escape HTML, or validate a domain format. Keep these separate decisions explicit in a text-processing pipeline.",
    story:
      "Cutting blank paper from the edges of a note leaves the spacing inside the note as written.",
    mapping: ["Leading/trailing whitespace = blank margin", "Internal spaces = note content"],
    boundary:
      "Whitespace categories are defined by JavaScript, which need not match every product's notion of invisible text.",
    code: "const input = '  Ada  Lovelace  ';\nconsole.log(input.trim());\nconsole.log(input.trim().includes('  '));",
    output: "Ada  Lovelace\ntrue",
    steps: [
      ["Receive text", "The input has outer and internal spaces."],
      ["Trim edges", "Only leading and trailing whitespace disappears."],
      ["Inspect middle", "The doubled internal space remains."],
    ],
    question: [
      "What does trim do to internal spaces?",
      [
        "Deletes all of them",
        "Changes them to tabs",
        "Leaves them unchanged",
        "Converts them to commas",
      ],
      2,
      "trim only removes whitespace from the beginning and end.",
    ],
    bug: [
      "const name = ' Ada  Lovelace '.trim();\nconsole.log(name === 'Ada Lovelace');",
      "Why is equality false?",
      [
        "The two internal spaces remain",
        "trim returns an array",
        "The name is lowercased",
        "Equality ignores whitespace",
      ],
      0,
      "If internal spacing has a domain rule, normalize it separately.",
    ],
    recall: [
      "What region of a string does trim change?",
      "It removes whitespace and line terminators from the two ends only.",
    ],
    interview: [
      "How would you prepare a name for matching?",
      [
        "Trim boundary whitespace",
        "Define internal-space policy",
        "Decide on Unicode and case normalization",
      ],
      "When might preserving the exact original text matter?",
    ],
    compare: [
      "Collapse internal whitespace",
      "console.log('Ada  Lovelace'.replace(/ +/g, ' '));",
      "Collapsing internal runs is a separate transformation from trimming edges.",
    ],
    build: [
      "Text-cleanup preview",
      "Show an original label beside its trimmed version and any validation errors.",
      ["Trim only at the boundary", "Preserve a copy of original text", "Test internal spacing"],
      "Add a configurable rule for collapsing internal ASCII spaces.",
    ],
  },
]);
