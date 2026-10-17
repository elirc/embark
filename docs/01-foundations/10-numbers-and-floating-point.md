# Numbers and floating point

> **Reading time:** 22 minutes
> **Prerequisites:** [Mental models of the JavaScript runtime](04-the-javascript-runtime.md), [TypeScript at scale](05-typescript-at-scale.md), [Time, dates and time zones](09-time-dates-and-time-zones.md)
> **Summary:** How IEEE 754 doubles behave, where JavaScript numbers lose precision, and how to compare, round, store money and serialise numbers correctly.

Every `number` in JavaScript is the same kind of thing: a 64-bit binary floating-point value. There is no separate integer type and no decimal type. The number `3`, the number `0.1` and the number `1e300` are all stored in one format, with one set of rules.

Those rules are not the rules of school arithmetic. Decimal fractions are rounded when stored, equality on computed values is unreliable, and very large integers quietly lose their last digits. These bugs look random until you know the model; then you can predict them.

This chapter builds that model, then uses Hoist's checker as the main case study. The checker decides whether a learner's answer equals the expected answer, so number equality is its whole job.

## What a double is

The format is defined by the IEEE 754 standard, and it is called **binary64**, or a **double** (short for double precision). A double is 64 bits split into three parts:

| Part | Bits | What it holds |
|---|---|---|
| Sign | 1 | 0 for positive, 1 for negative |
| Exponent | 11 | A power of two that sets the scale |
| Fraction | 52 | The significant binary digits after the leading 1 |

Think of it as scientific notation in base two. The value 6 is stored as 1.1 (binary) × 2². The value 0.75 is 1.1 (binary) × 2⁻¹. For ordinary numbers the leading digit is always 1, so it is not stored, which gives you 53 significant binary digits in total. That is roughly 15 to 17 significant decimal digits.

### Why 0.1 + 0.2 is not 0.3

A fraction can be written exactly in a base only if its denominator divides into a power of that base. In decimal, 1/4 is exactly 0.25, but 1/3 is 0.333... forever. In binary the only exact fractions are those whose denominator is a power of two: 1/2, 1/4, 3/8 and so on.

0.1 is 1/10. Ten has a factor of 5, so 0.1 in binary repeats forever, just as 1/3 does in decimal. The double stores the nearest value it can:

```js
(0.1).toFixed(20); // "0.10000000000000000555"
```

0.2 and 0.3 are also rounded. When you add the stored 0.1 to the stored 0.2, the exact sum lands between two doubles and is rounded again. The nearest double is not the same double that the literal `0.3` produces:

```js
0.1 + 0.2;          // 0.30000000000000004
0.1 + 0.2 === 0.3;  // false
```

Why does `0.1` print as `0.1` if it is not exactly 0.1? Because JavaScript prints the shortest decimal string that turns back into the same double. That keeps output tidy, but it also hides the error until arithmetic makes two values differ.

### The gap between doubles grows with size

Between any double and the next one there is a gap. This gap is called an **ulp**, short for "unit in the last place". The gap is relative to the size of the value: it doubles at each power of two. These figures were measured in Node by stepping to the next double:

| Value | Gap to the next double |
|---|---|
| 0.3 | about 5.6 × 10⁻¹⁷ |
| 1 | about 2.2 × 10⁻¹⁶ (this is `Number.EPSILON`) |
| 1,000,000 | about 1.2 × 10⁻¹⁰ |
| 8,388,608 (2²³) | about 1.9 × 10⁻⁹ |
| 1,000,000,000 | about 1.2 × 10⁻⁷ |
| 10¹⁵ | 0.125 |
| 2⁵³ | 2 |

Keep this table in mind. It is the key to the tolerance discussion later in the chapter.

### Integers are exact, up to a point

Every integer whose size fits in 53 binary digits is stored exactly. Adding, subtracting and multiplying such integers gives exact results, as long as the result also fits. This is why counting, indexing and summing whole numbers in JavaScript is safe in everyday code.

The limit is 2⁵³ = 9,007,199,254,740,992. Past it, the gap between doubles is 2, so odd numbers can no longer be stored:

```js
2 ** 53 + 1 === 2 ** 53; // true
Number.MAX_SAFE_INTEGER; // 9007199254740991, which is 2 ** 53 - 1
```

`Number.MAX_SAFE_INTEGER` is the largest integer `n` for which `n` and `n + 1` are both exact, so every integer from its negative up to it has its own distinct double. `Number.isSafeInteger(x)` tells you whether `x` is in that range.

Hoist relies on this without fuss. In `lib/progress/sync-schema.ts` the schema for a millisecond timestamp is `z.number().int().min(0).max(8.64e15)`. 8.64 × 10¹⁵ milliseconds is the largest time a JavaScript `Date` can hold, and it is below 2⁵³, so every valid timestamp is an exact integer. Time itself, and why instants and local dates differ, is covered in [Time, dates and time zones](09-time-dates-and-time-zones.md).

## Special values

A double has a few values that are not ordinary numbers. Each one has its own rules.

**NaN** means "not a number". It is the result of an operation with no sensible answer: `0 / 0`, `Math.sqrt(-1)`, `Number("abc")`, or `undefined + 1`. NaN spreads: any arithmetic with NaN gives NaN, so one bad input early in a calculation turns the final result into NaN, with no error to say where it started. And NaN is the only value that is not equal to itself: `NaN === NaN` is `false`.

**Infinity** and **-Infinity** come from overflow (a result larger than about 1.8 × 10³⁰⁸) and from dividing a non-zero number by zero: `1 / 0` is `Infinity`. Infinity behaves as you would expect in comparisons: it is larger than every finite number, and `Infinity === Infinity` is `true`.

**-0** (negative zero) is zero with the sign bit set. It comes from things like `-1 * 0`, `0 / -5` and `Math.round(-0.4)`. It is equal to `0` under `===`, so you rarely notice it. It shows itself in a few places: `1 / -0` is `-Infinity`, `Object.is(-0, 0)` is `false`, and `new Intl.NumberFormat("en-US").format(-0)` prints `"-0"`. `String(-0)`, on the other hand, prints `"0"`.

### Two ways to test for NaN

The global `isNaN` converts its argument to a number first, so it answers a different question: "would this become NaN if converted?" `Number.isNaN` does no conversion and answers "is this the NaN value?"

```js
isNaN("abc");        // true, because Number("abc") is NaN
Number.isNaN("abc"); // false, because "abc" is a string, not NaN
isNaN(undefined);    // true
```

Use `Number.isNaN`. The global version treats any unparseable string as NaN, which is almost never the question you meant to ask.

### Three kinds of equality

JavaScript has three equality rules for numbers, and different built-ins use different ones:

| Rule | `NaN` vs `NaN` | `0` vs `-0` | Used by |
|---|---|---|---|
| Strict equality (`===`) | not equal | equal | `===`, `indexOf`, `switch` |
| SameValueZero | equal | equal | `includes`, `Map` keys, `Set` members |
| SameValue (`Object.is`) | equal | not equal | `Object.is`, React's state comparison |

So `[NaN].indexOf(NaN)` is `-1` but `[NaN].includes(NaN)` is `true`, and a `Set` holds at most one NaN. When you write your own comparison, pick one of these rules on purpose.

## Comparing numbers

Because computed values pick up rounding error, comparing them with `===` fails on results that are correct in every way a person cares about. The fix is to compare with a **tolerance**: accept two values as equal when they are close enough. There are two common kinds.

An **absolute tolerance** accepts `a` and `b` when `|a - b| <= abs`. It says "within 0.000000001 of each other", whatever the size of the numbers. It works well when you know the scale of the values in advance.

A **relative tolerance** accepts them when `|a - b| <= rel × max(|a|, |b|)`. It says "within one part in a billion of each other". It works at every scale, because the allowed difference grows with the values. But it fails near zero. If the expected value is 0, any non-zero actual value is infinitely far away in relative terms, so `5.55e-17` (the error in `0.1 + 0.2 - 0.3`) would be rejected.

A **combined tolerance** uses whichever is larger: `|a - b| <= max(abs, rel × max(|a|, |b|))`. The absolute part handles values near zero; the relative part handles large values. Many numerical libraries use this shape, or a close variant that adds the two parts instead of taking the larger.

### Why Number.EPSILON is usually the wrong tolerance

You will often see `Math.abs(a - b) < Number.EPSILON` offered as the way to compare floats. `Number.EPSILON` is the gap between 1 and the next double, about 2.2 × 10⁻¹⁶. It is the right absolute tolerance only for values near 1, after a single operation. Look at the gap table again:

- At 1,000,000 the gap between doubles is about 1.2 × 10⁻¹⁰, roughly half a million times `Number.EPSILON`, so the test behaves exactly like `===`.
- At 10⁻²⁰, `Number.EPSILON` is enormous compared with the values. Any two tiny numbers pass, even if one is a thousand times the other.
- Error builds up. After a hundred additions, even values near 1 can be several gaps apart.

`Number.EPSILON` is a fact about the format, not a tolerance for your problem. Choose a tolerance from what the numbers mean: a pixel position is fine to half a pixel, a currency amount should be exact in cents, a physics result might need a relative tolerance of one part in a million.

## Case study: Hoist's checker

Hoist checks learner code by running it in the sandbox, capturing values, and comparing them with the values the content author expected. The comparison lives in `lib/checker/equal.ts`, in `serializedEqual`. Its header comment states the number rules, and the code that applies them is short enough to quote in full:

```ts
// lib/checker/equal.ts, inside serializedEqual
case "number": {
  const x = numberOf(a)!;
  const y = numberOf(e)!;
  if (Number.isNaN(x) || Number.isNaN(y)) return Number.isNaN(x) && Number.isNaN(y);
  if (e.value === "-0") return Object.is(x, -0);
  if (!Number.isFinite(x) || !Number.isFinite(y)) return x === y;
  return tolerance > 0 ? Math.abs(x - y) <= tolerance : x === y;
}
```

Here `a` is the actual value, `e` is the expected value, and `numberOf` turns the serialised form back into a number. Read the four rules in order.

**NaN equals NaN.** A challenge may ask "return NaN when the input is not a number". A learner who does that must pass, so the checker uses `Number.isNaN` on both sides instead of `===`. NaN never equals anything else.

**0 equals -0, unless the expected value is exactly -0.** The rule is deliberately one-sided. If the author wrote `0`, a learner's `Math.round(-0.4)` returns -0 and should still pass, because no reader of a lesson would call that answer wrong. If the author wrote `-0`, they are testing sign handling on purpose, so only -0 passes. `tests/unit/checker-equal.test.ts` pins both directions: actual -0 against expected 0 passes, and actual 0 against expected -0 fails.

**Infinities must match exactly.** This branch looks redundant, but it is needed. With a tolerance, `Infinity` against `Infinity` would compute `Math.abs(Infinity - Infinity)`, which is `Math.abs(NaN)`, which is NaN, and `NaN <= tolerance` is `false`. Without the branch, a correct answer of `Infinity` would fail every check that uses a tolerance.

**Finite values use an absolute tolerance when one is given, and `===` when not.** The `tolerance` option is documented in `EqualOptions` as "Absolute tolerance for numbers", and it defaults to 0.

### Where the tolerance is set

| Call site | Tolerance | Comparing |
|---|---|---|
| `lib/checker/challenge.ts` | `CHALLENGE_TOLERANCE = 1e-9` | Return values for challenge test cases |
| `lib/checker/checks/dom.ts` (the `prop` check) | `1e-9` | A DOM property such as an input's value |
| `lib/checker/checks/storage.ts` (`equals` and partial matching) | `1e-9` | Data a learner saved to `localStorage` |
| `lib/checker/checks/helper-calls.ts` | `ARG_TOLERANCE = 1e-9` | Arguments passed to Hoist helpers |
| `lib/checker/predicates/chart.ts` and `card.ts` | `TOLERANCE = 1e-9` | Data handed to chart and card helpers |
| `lib/checker/checks/value.ts` and `call.ts` | `check.tolerance` from content | Authored checks; exact unless the author sets one |
| `lib/checker/predicates/pen-sim.ts` | `POINT_TOLERANCE = 0.5` | Pen drawing coordinates, in pixels |

The comment on `CHALLENGE_TOLERANCE` gives the reason in one line: "Floating-point noise allowed when comparing numbers (0.1 + 0.2 equals 0.3)." The pen tolerance is a useful contrast. Half a pixel is chosen from what the number means, not from the format.

### Is an absolute tolerance of 1e-9 right?

Test it against the gap table.

For values below 2²³ (about 8.4 million), one gap is smaller than 10⁻⁹, so the tolerance absorbs at least one rounding step, and many more for smaller values. A learner who computes an average as `(a + b + c) / 3` while the author used `a / 3 + b / 3 + c / 3` passes. That covers prices, scores, temperatures and percentages, which is nearly everything in a beginner curriculum.

From 2²³ upward, one gap is larger than 10⁻⁹. Two values that differ by a single rounding step are farther apart than the tolerance, so the check becomes exact equality. At 10¹⁵ the gap is 0.125. A challenge that sums large values in a different order from the author's solution could fail a correct learner.

Near zero, the tolerance is very loose in relative terms. An expected value of `1e-12` accepts an actual value of `5e-10`, which is 500 times too large. A challenge about tiny probabilities or physical constants would pass wrong answers.

So an absolute 1e-9 is right for the values Hoist's content uses today, and wrong at both ends of the range. A reasonable choice for Hoist: keep the absolute default, which is simple to explain to authors, and add an optional relative tolerance to `EqualOptions` using the combined rule, for the day a challenge needs it. A content check that warns when an expected number is above 2²³ or below 10⁻⁶ under the default tolerance would catch risky cases before a learner does. Both are suggestions, not existing code.

### Printing -0

`lib/checker/feedback.ts` has a helper that rounds a number to one decimal place "for readable coordinates", in its own words. Nothing calls it today, but its -0 rule is worth reading:

```ts
// lib/checker/feedback.ts
export function round1(n: number): string {
  const r = Math.round(n * 10) / 10;
  return Object.is(r, -0) ? "0" : String(r);
}
```

`Math.round(-0.04 * 10)` is -0, and a learner who reads "-0" in feedback will wonder what they did wrong. Strictly, `String(-0)` already returns `"0"`, so today the guard changes nothing. It protects against a likely change: switch to `Intl.NumberFormat` for locale-aware output and -0 would print as `"-0"`. When you read a guard like this, ask whether it is needed now or protects against a future change, and say which in a comment.

## Serialising numbers

JSON has no way to write NaN, Infinity or -0, and no BigInt at all. `JSON.stringify` does not fail on the first three. It quietly changes them:

```js
JSON.stringify([-0, NaN, Infinity]); // "[0,null,null]"
JSON.stringify({ n: 10n });          // throws TypeError: Do not know how to serialize a BigInt
```

Now think about the checker. Learner values cross from the sandbox to the host as `postMessage` messages. Structured clone, which `postMessage` uses (see [Mental models of the JavaScript runtime](04-the-javascript-runtime.md)), does carry NaN, ±Infinity, -0 and BigInt, but the same values also travel and get stored in places where JSON is the format. `lib/content/transport.ts` moves values between the validator in Node and a browser harness page; its header names values "that JSON cannot carry (`undefined`, `NaN`, `-0`, `Map`, `Set`, `Date`, ...)".

If NaN became `null` on the way, and the expected value went through plain JSON too, both sides would be `null`. A learner who returned `null` would pass a test that asked for NaN, and nobody would see an error.

`lib/runner/serialize.ts` avoids this by turning every value into a tagged, JSON-safe description before it travels:

```ts
// lib/runner/serialize.ts, inside serialize() (excerpt; other cases omitted)
case "bigint":
  return { type: "bigint", value: value.toString() };
// ...
case "number":
  if (Number.isNaN(value)) return { type: "number", value: "NaN" };
  if (value === Infinity) return { type: "number", value: "Infinity" };
  if (value === -Infinity) return { type: "number", value: "-Infinity" };
  if (Object.is(value, -0)) return { type: "number", value: "-0" };
  return { type: "number", value };
```

The special values become strings, which JSON carries without loss. A BigInt becomes its decimal digits as a string. `deserialize` in the same file reverses each tag, and `numberOf` in `lib/checker/equal.ts` reads the tags for comparison. The type in `lib/runner/types.ts` spells out the allowed shapes: `value: number | "NaN" | "Infinity" | "-Infinity" | "-0"`.

There is a second reason for the tags. Every message is validated with zod on receipt, and the number schema in `lib/runner/types.ts` uses `z.number()` for ordinary values. In the zod version Hoist uses, `z.number()` rejects NaN and Infinity, so an untagged NaN would fail validation. The tags make special values part of the protocol on purpose. [API design and versioned protocols](../02-design/03-api-design-and-versioned-protocols.md) covers the message design around this.

The general lesson: whenever a number crosses a boundary (a message, a file, an HTTP body, a database column), ask which of NaN, ±Infinity, -0 and integers above 2⁵³ the format can carry. For each one it cannot, decide whether to reject it, tag it or accept the change, and write that down.

## Rounding

Rounding turns a precise value into one a person can read. JavaScript gives you several ways to do it, and they disagree at the edges.

`Math.round` rounds halves upward, toward positive infinity. That is "round half up" for positive numbers, but for negative numbers it surprises people:

```js
Math.round(2.5);  // 3
Math.round(-2.5); // -2, not -3
Math.round(-0.4); // -0
```

`toFixed` rounds the exact stored value, not the decimal you typed. Since 1.005 is stored as 1.00499999999999989..., it rounds down:

```js
(1.005).toFixed(2);            // "1.00"
(1.45).toFixed(1);             // "1.4"
Math.round(1.005 * 100) / 100; // 1, because 1.005 * 100 is 100.49999999999999
(-2.5).toFixed(0);             // "-3", which is not what Math.round gives
```

Neither function is broken. Both do exactly what they are defined to do on the binary value. The bug is in expecting decimal behaviour from binary numbers.

### Choosing a rounding rule

| Rule | 2.5 | 3.5 | -2.5 | Where you meet it |
|---|---|---|---|---|
| Half toward +∞ | 3 | 4 | -2 | `Math.round` |
| Half away from zero | 3 | 4 | -3 | `toFixed` on exact halves, most school maths |
| Half to even | 2 | 4 | -2 | Banker's rounding; `Intl.NumberFormat` with `roundingMode: "halfEven"` |
| Toward zero | 2 | 3 | -2 | `Math.trunc` |
| Down | 2 | 3 | -3 | `Math.floor` |

**Banker's rounding** (round half to even) sends each exact half to the nearest even digit. When you round many values and then add them, half-up rounding pushes the total upward, because every half goes the same way. Half-to-even sends half of them up and half down, so the bias cancels out. Accounting and statistics often require it. `Intl.NumberFormat` accepts a `roundingMode` option in modern browsers and in Node, so you can format with it directly.

### Round once, at the edge

The most useful rule is about where you round, not how. Keep full precision through every calculation, and round once, where a person reads the value. Rounding in the middle throws away information, and the errors add up.

Hoist follows this. `levelFor` in `lib/progress/levels.ts` returns `progress` as an unrounded fraction from 0 to 1. The dashboard in `components/dashboard/Widgets.tsx` turns a ratio into a percentage with `Math.round((value / max) * 100)` only when it renders the text. A test or a later calculation can still use the precise value.

The first-steps challenge `cents-to-price` (`content/tracks/first-steps/challenges/cents-to-price.ts`) teaches learners the same idea. Its solution, `(cents / 100).toFixed(2)`, is safe, and it is worth knowing why. The input is whole cents, so `cents / 100` is the double closest to the true price, with an error far below the half cent needed to change the rounded result. The 1.005 problem needs a value that sits on a half at the rounding position; whole cents rounded to two places never do.

## Money

Do not store money as a binary float. Store it as an integer number of the currency's **minor unit**: the smallest unit the currency uses, such as cents for US dollars.

The reason is the earlier sections in one example. `19.99 * 100` is `1998.9999999999998`. If you store 19.99 as a double, every conversion to cents needs a `Math.round`, and every sum of prices picks up error. If you store 1999 as an integer, sums are exact (up to 2⁵³ cents, which is about 90 trillion dollars), and rounding happens only where a rule says it should: at tax, at discounts, at splitting.

Splitting shows the difference clearly. Divide 100.00 dollars among three people. With floats, each share is 33.333..., and rounding each one gives 33.33 three times, which loses a cent. With integers, you divide 10,000 cents by 3, give each person 3,333, and assign the remaining 1 cent to one of them by a stated rule. The parts always add up to the whole.

Currencies differ in their minor unit. US dollars and euros use two decimal places, Japanese yen uses none, and a few currencies, such as the Kuwaiti dinar, use three. The number of places is part of the currency, so an amount without its currency code is not a complete value. Payment providers usually expect the amount as an integer in the currency's minor unit, alongside a three-letter ISO 4217 currency code, and they reject or misread a decimal.

### How Hoist stores its price

`config/pricing.json` holds the plan price:

```json
"price": { "amount": 199, "currency": "USD", "interval": "year" }
```

The `amount` here is in **major units**: 199 means 199 dollars, not 199 cents. You can tell from `formatPrice` in `lib/billing/config.ts`, whose comment gives the outputs as `"$199"` and `"$9.50"`, and which passes `amount` straight to `Intl.NumberFormat`. The schema in the same file allows fractions: `amount: z.number().positive()`, with no `.int()`.

`formatPrice` uses `Intl.NumberFormat` with `style: "currency"`, which picks the symbol and its placement for the currency and locale. It sets `minimumFractionDigits` to 0 for whole amounts, so the page shows "$199" rather than "$199.00", and to 2 otherwise.

Today this is fine, because Hoist only displays the price; `lib/billing/provider.ts` describes the extension point for a payment provider, and none exists yet. A provider will need minor units, and a conversion such as `Math.round(amount * 100)` would be the first place a float error could reach a charge. It also hard-codes two decimal places, which is wrong for yen. Relatedly, for a currency with no minor unit `formatPrice` would print a fraction such as `¥199.5`, because its maximum of two fraction digits overrides the currency's default.

A change worth making before billing ships is to store an integer `amountMinor` with the currency (for example `"amountMinor": 19900, "currency": "USD"`), validate it with `z.number().int().positive()`, and derive the display value using the currency's own number of fraction digits. That puts the exact value in the file and makes display the only place that divides. [Data modelling and schema design](../02-design/02-data-modelling-and-schema-design.md) explains why a value and its unit belong together in the schema, and [Design a billing ledger](../07-practice/31-design-a-billing-ledger.md) takes the idea further.

Hoist's curriculum already teaches this. `DECISIONS.md` records "amounts in cents" for the track 8 expense tracker, and the track 9 notes pick a sample price of 19.99 because "19.99 × 10% = 1.999 separates rounding from truncation". Choosing test data that separates correct from incorrect rounding is a skill in itself.

## Integers beyond 2⁵³

Many systems use 64-bit integer ids, for example ids built from a timestamp, a machine number and a counter. These easily exceed 2⁵³. When such an id reaches JavaScript as a JSON number, `JSON.parse` rounds it to the nearest double without any warning:

```js
JSON.parse('{"id":12345678901234567890}').id;   // 12345678901234567000
JSON.parse('{"id":"12345678901234567890"}').id; // "12345678901234567890"
```

The first id now points at a different record, or at none, and nothing throws. Keep such ids as strings at every step: ask the producer to send strings, store text, compare text. An id is a name, not a quantity; you never add two ids, so a number type gives you only risk. Hoist follows this for its own data: item ids in `lib/progress/sync-schema.ts` are strings with a length limit.

When you do need arithmetic on integers above 2⁵³, use **BigInt**, JavaScript's arbitrary-precision integer type, written with an `n` suffix:

```js
2n ** 64n;                            // 18446744073709551616n
BigInt(Number.MAX_SAFE_INTEGER) + 2n; // 9007199254740993n, exact
```

BigInt has firm limits, and each one is a deliberate design decision rather than an oversight:

| Operation | Result |
|---|---|
| `1n + 1` | TypeError: you cannot mix BigInt and number |
| `5n / 2n` | `2n`: division truncates toward zero |
| `Math.sqrt(4n)` | TypeError: `Math` works only on numbers |
| `BigInt(1.5)` | RangeError: only integers convert |
| `Number(2n ** 60n)` | `1152921504606847000`: precision lost silently |
| `JSON.stringify({ a: 1n })` | TypeError: JSON has no BigInt |

BigInt arithmetic is also slower than number arithmetic, so use it where exactness above 2⁵³ matters, not as a general replacement. Hoist's serializer handles BigInt by sending its digits as a string (`{ type: "bigint", value: "10" }`), and the checker compares BigInts by that string, exactly, with no tolerance.

## Accumulating error

One rounding step is tiny. Many steps add up:

```js
let s = 0;
for (let i = 0; i < 10; i++) s += 0.1;
s; // 0.9999999999999999

let t = 0;
for (let i = 0; i < 1_000_000; i++) t += 0.1;
t; // 100000.00000133288
```

The order of operations matters too, because each partial sum is rounded to the gap at its own size. Adding `1` to `1e16` does nothing, since the gap at 10¹⁶ is 2:

```js
[1e16, 1, -1e16].reduce((s, x) => s + x, 0); // 0, not 1
```

You have four options, from simplest to most involved:

1. **Use integers.** If the quantity is countable (points, cents, milliseconds), store an integer and the problem goes away.
2. **Add small values first.** Sorting by size before summing keeps small values from vanishing into large ones.
3. **Use compensated summation.** Kahan summation keeps a second variable holding the rounding error lost at each step and adds it back on the next, for a few extra operations per item.
4. **Do not accumulate.** Recompute from source data instead of updating a running total for the life of the app.

### Do Hoist's XP and levels stay in integers?

Yes, by design. Every XP value in `lib/progress/xp.ts` is an integer: 10 for a task, 50 for a lesson, 200 for a project, and so on. `taskXp` halves a task's XP when the solution was revealed using `Math.floor(base / 2)`, so even an odd base stays whole. The sync schema enforces it at the boundary: `xp: z.number().int().min(0).max(10_000)` for a completion in `lib/progress/sync-schema.ts`. The totals in `lib/progress/dashboard.ts` and `lib/progress/store.ts` are `reduce` sums of those integers, which are exact.

`lib/progress/levels.ts` is the more interesting file. The level curve is `50 · n · (n − 1)` total XP, which is integer arithmetic. To find the level for a total, `levelFor` solves the quadratic with `Math.sqrt`, which is floating point and could land a fraction below a whole number. So the code uses the square root only as a first guess and then corrects it with exact integer checks:

```ts
// lib/progress/levels.ts, inside levelFor
// Solve 50·n·(n−1) <= total for n, then correct any floating-point rounding.
let level = Math.max(1, Math.floor((1 + Math.sqrt(1 + (8 * total) / LEVEL_STEP_XP)) / 2));
while (xpForLevel(level + 1) <= total) level++;
while (level > 1 && xpForLevel(level) > total) level--;
```

This is a pattern worth reusing: let floating point give a fast estimate, then confirm the answer with exact arithmetic. The function also guards its input, turning a non-finite XP value into 0 before any of this runs.

## Parsing input

Text from a form, a URL or a file has to become a number somewhere. JavaScript offers three common ways, and they disagree on many inputs. These results were checked in Node:

| Input | `Number(x)` | `parseInt(x, 10)` | `parseFloat(x)` |
|---|---|---|---|
| `"42"` | 42 | 42 | 42 |
| `"  42\n"` | 42 | 42 | 42 |
| `""` | **0** | NaN | NaN |
| `"12px"` | NaN | 12 | 12 |
| `"1e3"` | 1000 | 1 | 1000 |
| `"1_000"` | NaN | 1 | 1 |
| `"0x10"` | 16 | 0 | 0 |
| `null` | 0 | NaN | NaN |

`Number` reads the whole string or fails, which is usually what validation wants. Its trap is that an empty or all-space string becomes 0, so an empty form field reads as zero. `parseInt` and `parseFloat` read as far as they can and ignore the rest: convenient for `"12px"`, dangerous for `"1e3"`. Always pass the radix (`10`) to `parseInt`; without it, a `"0x"` prefix switches to hexadecimal.

A safe pattern for user input is short. *Illustrative sketch, not code from the repository.*

```ts
function parseAmount(text: string): number | null {
  const trimmed = text.trim();
  if (trimmed === "") return null;      // empty means "no value", not 0
  const n = Number(trimmed);
  return Number.isFinite(n) ? n : null; // rejects NaN and ±Infinity
}
```

Watch for the same trap in validation libraries. In zod, `z.coerce.number()` calls `Number` on the input, so it also turns `""` into 0. Check for empty input before coercing.

When learners hit these bugs, Hoist tries to point at them. `explainOutputHints` in `lib/checker/explain-error.ts` looks at console output. When a printed value is NaN, it shows a hint that explains NaN means "not a number" and that it usually comes from doing maths with text or with `undefined`, such as a misspelled variable or `Number("abc")`. It does the same for Infinity, suggesting a division by zero. Both hints begin "This might be a mistake", because printing NaN can be deliberate. How Hoist words its error explanations is covered in [Error handling as design](../02-design/05-error-handling-as-design.md).

## Further reading

- "What Every Computer Scientist Should Know About Floating-Point Arithmetic", by David Goldberg.
- *Handbook of Floating-Point Arithmetic*, by Jean-Michel Muller and co-authors.
- *Accuracy and Stability of Numerical Algorithms*, by Nicholas J. Higham, for summation error and compensated summation.
- *IEEE Standard for Floating-Point Arithmetic* (IEEE 754), by the IEEE Computer Society.
- *ECMAScript Language Specification*, by Ecma International TC39, the sections on the Number type, `Number.prototype.toFixed` and `JSON.stringify`.

## Key takeaways

- Every JavaScript number is a 64-bit binary double with 53 significant bits, so most decimal fractions are rounded when stored, and integers are exact only up to `Number.MAX_SAFE_INTEGER`.
- NaN, ±Infinity and -0 have their own rules; use `Number.isNaN`, know which equality rule each built-in uses, and choose one on purpose in your own comparisons.
- Compare computed numbers with a tolerance chosen from what the numbers mean; an absolute tolerance fails at large and tiny values, a relative one fails near zero, and `Number.EPSILON` is rarely right.
- Store money as integer minor units with a currency code, keep 64-bit ids as strings, and round once, where a person reads the value.
- Whenever a number crosses a boundary, check which special values the format can carry; Hoist's serializer tags NaN, ±Infinity, -0 and BigInt so the checker compares what the learner actually returned.

## Try it

Write property tests for the number rules of `serializedEqual`. fast-check is not a dependency of Hoist today (check `package.json`); [TDD and property-based thinking](../03-quality/02-tdd-and-property-thinking.md) and [Exercise 8](../07-practice/08-guest-merge-property-tests.md) use it in a scratch project, so do the same: copy `lib/checker/equal.ts` and `lib/runner/serialize.ts` into it, plus only the `SerializedValue` type from `lib/runner/types.ts` (both files import it as a type, and the rest of that file pulls in zod and other modules), and adjust the `@/` import paths. Use `fc.double()` to generate values, including NaN, ±Infinity and -0. State and test four properties: any value equals itself; with tolerance 0, equality matches `Object.is` except that actual -0 equals expected 0; with tolerance `t` and an expected value other than -0, two finite values pass exactly when `Math.abs(x - y) <= t`; and an infinity never equals a finite number at any tolerance. Then write `closeEnough(a, b, abs, rel)` using the combined rule and test it with a table of pairs: `0` against `5.55e-17`, `1e15` against `1e15 + 0.125`, `1e-12` against `5e-10`, `0.1 + 0.2` against `0.3`, NaN against NaN, and `Infinity` against `Infinity`. For each pair, write down whether `serializedEqual` with 1e-9 and your function agree, and in one sentence say which answer is right. Allow about an hour.

## Senior signals

- When a test fails on `0.30000000000000004`, they explain the cause in binary terms and choose a tolerance from the meaning of the value, rather than reaching for `Number.EPSILON` or loosening the test until it passes.
- They ask, for every number that crosses a boundary, which of NaN, ±Infinity, -0 and large integers the format can carry, and they make the answer explicit in the schema.
- They insist that money is stored in integer minor units with its currency and that external 64-bit ids stay strings, and they catch both in code review before they reach a database.

---

Next: [Designing for change](../02-design/01-designing-for-change.md)
