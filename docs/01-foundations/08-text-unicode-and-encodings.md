# Text, Unicode and encodings

> **Reading time:** 20 minutes
> **Prerequisites:** [Mental models of the JavaScript runtime](04-the-javascript-runtime.md), [Networking for application engineers](07-networking-for-application-engineers.md)
> **Summary:** Bytes, code units, code points and grapheme clusters, UTF-8 and UTF-16, normalisation and case, and the bugs they cause in lengths, limits, search and links.

Ask five engineers how long the string `"👍🏽"` is and you can get four different answers: 1, 2, 4 or 8. Each one is correct. They are counting different things.

A JavaScript string is not a list of characters. It is a list of **UTF-16 code units**, which are 16-bit numbers. Most text bugs come from mixing up four units that all get called "a character" in conversation: bytes, code units, code points and grapheme clusters. A length check counts one unit, a database column counts another, and the learner sees a third. The bug is in the difference.

This chapter defines the four units, shows how JavaScript strings use them, and then follows text out of the program: onto the wire, into a database, into a search index and into a URL. The Hoist examples were checked against the code, and several show real gaps.

## Four units of text

Start with some terms.

- **Unicode** is a catalogue that gives every character in every writing system a number. The Unicode Consortium maintains it.
- A **code point** is one of those numbers, written `U+` and then hexadecimal digits. `U+0065` is the Latin small letter e. `U+1F44D` is the thumbs-up sign. Code points run from `U+0000` to `U+10FFFF`.
- An **encoding** is a rule for turning code points into bytes and back. UTF-8 and UTF-16 are the two you will meet most.
- A **byte** is 8 bits. Files, network packets and database pages are made of bytes.
- A **code unit** is the fixed-size piece an encoding works in. UTF-8 works in 8-bit units, so its code unit is a byte. UTF-16 works in 16-bit units. When this chapter says "code unit" without saying which, it means UTF-16, because that is what JavaScript strings hold.
- A **grapheme cluster** is what a reader sees as one character: one symbol on the screen that the cursor moves over in one step. It can be made of several code points. Unicode Standard Annex #29 defines the rules for where one ends and the next begins.

Here are five pieces of text measured four ways. The numbers were measured on Node 24.

| Text | Code points | UTF-8 bytes | `.length` (UTF-16 code units) | `Array.from(s).length` (code points) | `Intl.Segmenter` graphemes |
|---|---|---|---|---|---|
| `e` | U+0065 | 1 | 1 | 1 | 1 |
| `é` (precomposed) | U+00E9 | 2 | 1 | 1 | 1 |
| `é` (decomposed) | U+0065 U+0301 | 3 | 2 | 2 | 1 |
| `👍🏽` (thumbs-up, medium skin tone) | U+1F44D U+1F3FD | 8 | 4 | 2 | 1 |
| `👨‍👩‍👧‍👦` (family) | U+1F468 U+200D U+1F469 U+200D U+1F467 U+200D U+1F466 | 25 | 11 | 7 | 1 |

For the plain `e`, every unit agrees, which is why code tested only on English text seems to work.

The two `é` rows look the same on screen but are different data. The first is one code point. The second is a plain `e` followed by `U+0301`, a **combining mark**: a code point that attaches to the one before it. Both are valid; a keyboard may produce the first and text pasted from a PDF the second. In JavaScript, `"\u00e9" === "e\u0301"` is `false`.

The thumbs-up has a **skin-tone modifier**, `U+1F3FD`, which changes how the emoji before it is drawn. Both code points are above `U+FFFF`, so each needs two UTF-16 code units.

The family is four people joined by `U+200D`, the **zero-width joiner** (ZWJ), which asks the font to draw its neighbours as one picture. A font without that picture shows four people, but by Unicode's rules it is still one grapheme cluster.

## How JavaScript strings work

### Indexing and surrogate pairs

One UTF-16 code unit can hold 65,536 different values, but Unicode has over a million code points. Code points from `U+10000` up are stored as a **surrogate pair**: two code units from a range reserved for this purpose. The first, the **high surrogate**, is between `0xD800` and `0xDBFF`. The second, the **low surrogate**, is between `0xDC00` and `0xDFFF`. Neither means anything alone.

Indexing works on code units, not code points:

```js
const t = "👍";                // U+1F44D
t.length;                      // 2
t[0];                          // "\ud83d", a high surrogate, not a character
t.charCodeAt(0).toString(16);  // "d83d"
t.codePointAt(0).toString(16); // "1f44d", the whole code point
t.codePointAt(1).toString(16); // "dc4d", the low surrogate on its own
```

`codePointAt(i)` reads the full code point if `i` is the start of a pair, and the low surrogate alone if `i` is its second half. It reads a code point when you already know where one starts; it does not walk the string for you.

Going the other way, `String.fromCodePoint(0x1F44D)` gives `"👍"`. The older `String.fromCharCode(0x1F44D)` does not throw: it keeps the low 16 bits and gives `U+F44D`, a different character.

A **lone surrogate** is half of a pair with no partner. A JavaScript string may contain one; UTF-8 cannot encode one at all. Current runtimes give you `s.isWellFormed()`, which is `false` when a string contains a lone surrogate, and `s.toWellFormed()`, which replaces each one with `U+FFFD`, the **replacement character** (usually drawn as a question mark in a diamond).

### Iterating by code point

`for...of` and the spread operator use the string's iterator, which steps by code point. `Array.from(s)` does the same:

```js
[..."a👍"];        // ["a", "👍"]
"a👍".split("");   // ["a", "\ud83d", "\udc4d"]
```

The classic bug follows from the second line. `s.split("").reverse().join("")` reverses code units, which swaps the two halves of every pair and leaves two lone surrogates. Reversing with `[...s]` fixes the emoji but still breaks the decomposed `é`: the combining mark ends up after the wrong letter.

### Iterating by grapheme

`Intl.Segmenter` splits text by the Unicode rules for grapheme clusters, words or sentences:

```js
const graphemes = new Intl.Segmenter("en", { granularity: "grapheme" });
[...graphemes.segment("e\u0301👍🏽")].map((s) => s.segment); // ["é", "👍🏽"]
```

Each item also carries `index`, the code unit offset where that grapheme starts, which is what you need to cut a string safely. With `granularity: "word"` it also splits languages that do not put spaces between words, such as Japanese.

Two cautions. Each runtime ships its own copy of the Unicode data, so an old browser may split a new emoji in two. And segmenting is much slower than reading `.length`, so use it where the reader's view matters (previews, cursor movement, a visible counter), not on every keystroke over a large file.

## Encodings on the wire and on disk

### UTF-8 and UTF-16

Inside JavaScript, strings are UTF-16. Outside, almost everything is UTF-8: files on disk, HTML pages, JSON over HTTP, and the text columns in most databases. The cost of each code point differs between the two:

| Code points | Examples | UTF-8 bytes | UTF-16 code units (bytes) |
|---|---|---|---|
| U+0000 to U+007F | ASCII letters, digits, `{`, `;` | 1 | 1 (2) |
| U+0080 to U+07FF | `é`, `ñ`, Greek, Cyrillic, Hebrew, Arabic | 2 | 1 (2) |
| U+0800 to U+FFFF | Most Chinese, Japanese and Korean, `€`, `’` | 3 | 1 (2) |
| U+10000 to U+10FFFF | Emoji, rarer CJK characters, historic scripts | 4 | 2 (4) |

Two facts from this table matter for limits later. A string's UTF-8 byte length is always at least its `.length`, and at most three times it.

UTF-8 is also safe for parsers: ASCII characters keep their single-byte values, and every byte of a longer sequence is 128 or above, so a search for `{` or `/` in UTF-8 bytes never matches part of another character.

### TextEncoder and TextDecoder

`TextEncoder` turns a string into UTF-8 bytes. It only does UTF-8. `TextDecoder` turns bytes back into a string and accepts other encodings by name:

```js
new TextEncoder().encode("a€😀").length; // 8 bytes for 4 code units
new TextDecoder().decode(new Uint8Array([0x63, 0x61, 0x66, 0xc3])); // "caf\ufffd"
new TextDecoder("utf-8", { fatal: true }).decode(new Uint8Array([0xc3])); // throws TypeError
```

By default, invalid bytes become `U+FFFD` and decoding goes on. For data you must not corrupt, pass `fatal: true`. Encoding has a matching rule: `TextEncoder` writes a lone surrogate as `U+FFFD` (bytes `EF BF BD`). The text changes and nothing tells you.

### The charset in Content-Type

Bytes do not say which encoding made them. HTTP says it in the `Content-Type` header, as in `text/html; charset=utf-8`. Hoist's service worker sends its offline fallback page with that header (`lib/offline/sw.ts`), and the page puts `<meta charset="utf-8">` right after its doctype. Browsers look for that tag only in the first 1,024 bytes, so put it first in `<head>`.

Not every reader honours the header. `Request.text()` and `Response.text()` always decode as UTF-8. Hoist's `readBody` in `lib/auth/api.ts` calls `request.text()`, so the API accepts only UTF-8. That suits JSON, whose standard (RFC 8259) requires UTF-8 between systems, but a client that sends Latin-1 gets mangled text, not an error.

### Recognising mojibake

**Mojibake** is text decoded with the wrong encoding. It has fingerprints you can learn to read:

| You see | It should be | What happened |
|---|---|---|
| `cafÃ©` | `café` | UTF-8 bytes decoded as Windows-1252 or Latin-1. Each 2-byte character becomes two symbols, often starting with `Ã` or `Â`. |
| `â€™` | `’` | The same mistake on a 3-byte character, here a curly apostrophe. Three bytes become three symbols starting with `â`. |
| `ÃƒÂ©` | `é` | The same mistake made twice. Each round makes the text longer. |
| `caf�` | `café` | Bytes that are not valid UTF-8 were decoded as UTF-8: Latin-1 bytes read as UTF-8, or a multi-byte sequence cut in half. |
| `caf?` | `café` | A system that could not represent the character replaced it with `?`. The original is gone. |
| `\u00e9` on screen | `é` | A JSON escape that was never parsed, often because the JSON was encoded twice. |

The first three can be reversed if you catch them early: encode back with the wrong encoding and decode with the right one. The last can be fixed by parsing the JSON once more. The `�` and `?` rows usually cannot be undone. Either way, find the step that guessed and make it explicit.

### Base64 and base64url

**Base64** turns any bytes into text using 64 safe ASCII characters: 3 bytes become 4 characters, a size increase of a third. It is a **byte encoding**, not a text encoding. It needs bytes as input.

That makes the browser's `btoa` dangerous. It takes a string and treats each code unit as one byte. `btoa("é")` gives `6Q==`, the base64 of the single Latin-1 byte `0xE9`, not of the UTF-8 bytes `C3 A9` (`w6k=`). `btoa("👍")` throws, because its code units are larger than 255. The rule is: encode the text to bytes first, then base64 the bytes.

**Base64url** swaps `+` for `-` and `/` for `_` and usually drops the `=` padding, so the result can sit in a URL or a file name without escaping.

Hoist's playground share links in `lib/share/encode.ts` do these steps in the right order. `encodeShare` turns the payload into JSON, encodes the JSON to UTF-8 bytes with `TextEncoder`, compresses them with raw DEFLATE, and base64url-encodes the result into the link fragment, `/playground#v1.…`. `toBase64Url` builds its input for `btoa` from bytes with `String.fromCharCode`, so `btoa` only ever sees values from 0 to 255. On the way back, `fromBase64Url` rejects any character outside `[A-Za-z0-9_-]`, and `decodeShare` decodes with `TextDecoder` and validates the result with a Zod schema.

Because the fragment is pure ASCII, all four units agree on it, so the check in `decodeShare`, `fragment.length > MAX_SHARE_LENGTH` with `MAX_SHARE_LENGTH = 1_000_000`, measures bytes too. A rough estimate of what that allows: 1,000,000 base64url characters carry 750,000 compressed bytes, and source code often compresses to a quarter or a third of its size, so a link holds a few megabytes of code (much less with the uncompressed fallback in `lib/share/inflate.ts`, used where `CompressionStream` is missing). And since `JSON.stringify` writes a lone surrogate as the ASCII escape `\ud83d`, even a half-typed emoji in a learner's code survives the trip.

## Normalisation

The two forms of `é` are **canonically equivalent**: Unicode says they mean the same thing. **Normalisation** rewrites text into one chosen form so that equivalent strings become equal strings. Unicode Standard Annex #15 defines four forms:

- **NFC** (canonical composition) combines letters and marks into precomposed code points where one exists.
- **NFD** (canonical decomposition) splits them apart.
- **NFKC** and **NFKD** do the same, and also apply **compatibility** mappings, which replace characters that are only visual variants with plain ones. This can change meaning, as the table shows.

| Input | NFC | NFD | NFKC |
|---|---|---|---|
| `é` (U+00E9) | U+00E9 | U+0065 U+0301 | U+00E9 |
| `e` + U+0301 | U+00E9 | unchanged | U+00E9 |
| `ﬁ` ligature (U+FB01) | unchanged | unchanged | `fi` (two letters) |
| `ｈｅｌｌｏ` (full-width) | unchanged | unchanged | `hello` |
| `x²` | unchanged | unchanged | `x2` |
| `K` Kelvin sign (U+212A) | `K` (U+004B) | `K` (U+004B) | `K` (U+004B) |

In JavaScript, `s.normalize("NFC")` and the other three forms are built in.

### When to normalise

Normalise text that you **compare** or **look up**, where two inputs that look the same must find the same thing.

**Identifiers and email addresses.** Hoist's `EmailSchema` in `lib/auth/schemas.ts` trims and lower-cases the address before validating it, and `findUserByEmail`, `createUser` and `setPlan` in `lib/auth/accounts.ts` apply the same `email.trim().toLowerCase()`. With the unique constraint on the column (`lib/db/schema.ts`), sign-ups that differ only in case or spaces become one account.

Should Hoist add NFC? Test first. The email check is Zod's `z.email()`, which in the installed version rejects non-ASCII addresses: `josé@example.com` fails. For ASCII, NFC changes nothing, so today the question does not arise. It arises the day someone allows internationalised addresses, and that is the day to decide, before the first one is stored.

The order matters because stored rows hold the result of the rule in force when they were written. Suppose Hoist allowed such addresses with lower-casing only, then added NFC. A learner who signed up with a decomposed `é` can no longer log in: the lookup now searches for the precomposed form. Fixing that needs a **data migration** that rewrites every stored value with the new rule. Before it runs, find rows that become identical under the new rule, because the unique constraint will reject the second, and someone must decide which account wins. [Data modelling and schema design](../02-design/02-data-modelling-and-schema-design.md) covers running such a migration in steps. A rule chosen at the start costs one line; a rule changed later costs a migration.

**Search keys.** Hoist has two search paths, and they normalise differently. The site search in `lib/search/options.ts` runs `processSearchTerm` on both documents and queries; it lower-cases the term and drops stop words, and nothing more. The challenge list filter in `lib/challenges/filters.ts` goes further:

```ts
const normalize = (text: string) => text.toLowerCase().normalize("NFKD").replace(/[̀-ͯ]/g, "");
```

The character class is `U+0300` to `U+036F`, the combining accents, typed literally. NFKD splits `é` into `e` plus an accent, and the replacement removes the accent. So `café` matches `cafe` in the challenge filter but not in the site search, where even a decomposed `é` will not match a precomposed one. Hoist's content is almost all ASCII, so this rarely shows. Translated content would need accent folding in the site search, applied identically by the build script and the client, since `lib/search/options.ts` notes that both must share their options exactly. [Search systems](../08-system-design/18-search-systems.md) covers this step in a search pipeline. (`letterOf` in `components/reference/GlossaryIndex.tsx` uses the same NFKD trick to file a term starting with `É` under E.)

### When never to normalise

Never normalise text whose exact code points are the data. In Hoist, that is a learner's source code. NFKC turns `x²` into `x2`, which changes a string literal the learner wrote, and even NFC breaks a test that compares a string with `"e\u0301"`. Hoist stores code as typed: the file schema in `lib/progress/sync-schema.ts` checks lengths only, and nothing normalises file contents. Keep it that way. (`readText` in `lib/content/core.ts` does turn `\r\n` into `\n`, but only for Hoist's own content files.)

Passwords are a middle case. Hoist hashes the password exactly as received (`hashPassword` in `lib/auth/password.ts`), so a password containing `é`, set on one device and typed later on a device that produces the other form, is refused. The *Digital Identity Guidelines* from the US National Institute of Standards and Technology recommend normalising passwords before hashing. Adding that later is harder than for emails: hashes cannot be rewritten, so each account can only move to the new rule when its owner next logs in.

## Case and comparison

### Lower case is not one rule

`toLowerCase()` and `toUpperCase()` use Unicode's default case mappings, which do not depend on the user's language. They hold some surprises:

- `"ß".toUpperCase()` is `"SS"`. The string gets longer.
- `"İ".toLowerCase()` (capital I with a dot, used in Turkish) is `"i"` followed by `U+0307`, a combining dot. One code unit becomes two.
- `"ﬁ".toUpperCase()` is `"FI"`.

So never compute an index in a lower-cased copy and use it on the original. The `countLetter` challenge in `content/tracks/first-steps/challenges/count-letter.ts` gets this right: its solution lower-cases the text once and measures both lengths on the lower-cased copy.

Turkish has a dotted and a dotless i, as separate letters in both cases: `i` pairs with `İ`, and `ı` pairs with `I`. So `"I".toLocaleLowerCase("tr")` is `"ı"`, and `"istanbul".toLocaleUpperCase("tr")` is `"İSTANBUL"`. Use the language-aware form for text a person reads, and the default form for identifiers and keys. Never call `toLocaleLowerCase()` without an argument on a key: on a phone set to Turkish, the same email address would normalise differently.

### Sorting and comparing

`Array.prototype.sort()` with no comparison function compares UTF-16 code units. That puts every capital letter before every lower-case one, and every accented letter after `z`:

```js
["b", "a", "Z", "é", "e", "z"].sort();
// ["Z", "a", "b", "e", "z", "é"]
["b", "a", "Z", "é", "e", "z"].sort(new Intl.Collator("en").compare);
// ["a", "b", "e", "é", "z", "Z"]
```

`Intl.Collator` and `localeCompare` implement the Unicode Collation Algorithm, with rules that differ by language. Swedish sorts `ä` after `z`; German sorts it with `a`. Estonian puts `z` between `s` and `t`. Options control the details: `sensitivity: "base"` treats `a`, `A` and `á` as equal, and `numeric: true` sorts `lesson 2` before `lesson 10`. For a large list, reuse one `Intl.Collator`.

In Hoist, `groupByLetter` in `components/reference/GlossaryIndex.tsx` sorts terms with `localeCompare(b.title, "en", { sensitivity: "base" })`, naming the language, and `lib/content/execution.ts` passes `{ numeric: true }`, though with `undefined` as the language. The file and glossary sorts in `lib/content/core.ts` pass no language at all. Without a language, a sort follows the default language of the machine. For ASCII on an English machine that changes nothing, yet a build's output should not depend on where it runs. Pass a fixed language, or compare code units with `a < b ? -1 : a > b ? 1 : 0` when no person reads the order.

For equality, decide what equal means first. For identifiers, normalise with a fixed rule and compare with `===`. For text a person matches by eye, a collator with `sensitivity: "base"` is closer to what they expect.

### When a learner types an emoji

Hoist's first-steps challenges test ASCII only, which is right for beginners. Here is what the solutions do with other input.

`countLetter(text, letter)` promises `letter` is one character. The reference solution returns 4 for `countLetter("👍👍", "👍")`, not 2, because each removal shortens the text by two code units. The challenge's alternative solution divides by `target.length` and returns 2; its note gives another reason for the division (counting whole words), but the same step fixes emoji.

`firstWord(sentence)` in `first-word.ts` trims, then cuts at `indexOf(" ")`. `trim()` removes every Unicode white-space character, including the no-break space `U+00A0`, but `indexOf(" ")` finds only `U+0020`. So `"Ready\u00a0set"`, common in text pasted from a word processor, comes back whole.

Neither is a bug in a beginner's exercise. Both ship in production code written the same way.

## Limits and truncation

### Which unit does the limit count?

Every length limit counts some unit, and the message almost always says "characters". Find out which.

Hoist's sync limits live in `lib/progress/limits.ts`. `MAX_FILE_CHARS` is `200_000`, and `codeFitsSync` checks `code.files[p]!.length <= MAX_FILE_CHARS`: UTF-16 code units. The server side, `lib/progress/sync-schema.ts`, imports the same constants and validates each file with `z.string().max(MAX_FILE_CHARS)`. The comment in `limits.ts` gives the design: one set of numbers, so the device keeps oversized code out of sync instead of sending a request the server will reject.

The constants are shared, but the units are not. The installed Zod (4.6.5, per `node_modules/zod/package.json`) measures strings in code points for `max`, `min` and `length`, as a comment in `node_modules/zod/v4/core/checks.js` says, and `z.string().max(1).safeParse("👍").success` is `true`. So the client counts code units and the server counts code points. Since the client's count is never the smaller one, nothing it approves is rejected for length; at worst a file full of emoji stays on the device when the server would have taken it. When two sides cannot share a unit, this is the safe direction: make the sender stricter. But write it down and pin it in a test, because a library upgrade can change the unit without any change to your code.

A second mismatch is in `readBody` in `lib/auth/api.ts`. It compares the `Content-Length` header, in bytes, with `maxBytes`, then compares `text.length`, in code units, with the same number. The second check is the looser one. When a request has no `Content-Length`, a body of Chinese text can be up to three times `maxBytes` in bytes and pass. Count bytes instead, with `new TextEncoder().encode(text).length`, or better, stop reading once the stream passes the limit.

Now put the per-field limits next to the per-request limits. The sync route caps bodies at 8 MiB (`MAX_SYNC_BYTES` in `app/api/progress/sync/route.ts`) and the code route at 4 MiB (`app/api/code/[scope]/[id]/route.ts`). Here is the arithmetic for one saved file set at the per-field limits:

- One file at the limit is 200,000 code units. In UTF-8 that is 200,000 bytes if it is ASCII, 400,000 bytes if it is all emoji (4 bytes per 2 units), and up to 600,000 bytes if it is Chinese or Japanese (3 bytes per unit).
- `MAX_FILES` is 50, so a set at the limit is at least 50 × 200,000 = 10,000,000 bytes, even in ASCII.
- 8 MiB is 8,388,608 bytes and 4 MiB is 4,194,304 bytes. Both are smaller.

So `codeFitsSync` promises that each field is within its limit, not that the request will be accepted: 50 files that each pass would be refused by both routes with a 413. No learner is near this, but the gap is real, and its cause is the unit. A byte budget measured with `TextEncoder` on the client would close it.

What does a "character" limit promise the person typing? The display name rule in `lib/auth/schemas.ts` says "Use at most 60 characters", and Zod counts code points, so nine ZWJ family emoji (63 code points) are refused while nine symbols show on screen. `passwordProblem` in `lib/auth/password.ts` counts code units, so five emoji meet the 10-character minimum. The honest unit for "characters" is grapheme clusters, and storage only cares about bytes. A common pattern is a grapheme count in the interface and a generous byte limit at the server as the real safety check.

### Cutting inside a pair or a grapheme

`slice` cuts at code unit positions. If the cut lands between the two halves of a surrogate pair, you get a lone surrogate:

```js
const s = "Nice work 👍🏽";
s.slice(0, 11); // "Nice work \ud83d", which renders as "Nice work �"
s.slice(0, 12); // "Nice work 👍", the skin tone is gone
```

The second cut is valid UTF-16 and still wrong: the reader's one symbol was cut in half.

Hoist has two cuts of this kind. `serialize` in `lib/runner/serialize.ts` shortens long console values with `s.slice(0, opts.maxString)` plus `…`, with `maxString` defaulting to 10,000. `excerpt` in `lib/search/build.ts` cuts search excerpts to `EXCERPT_LENGTH` (90), backing up to the last space when that space is past 60% of the limit. When there is no such space, as in a long URL or a run of emoji, it cuts at a code unit position.

The harm depends on where the text goes next. On screen, a lone surrogate shows as `�`. Through `TextEncoder` or most database drivers, it becomes `U+FFFD` for good. Through `encodeURIComponent`, it throws a `URIError`. Here is a small fix that never splits a pair:

```js
// Illustrative sketch: cut to at most `max` code units without splitting a surrogate pair.
function cutCodeUnits(s, max) {
  if (s.length <= max) return s;
  let end = max;
  const last = s.charCodeAt(end - 1);
  if (last >= 0xd800 && last <= 0xdbff) end -= 1; // a high surrogate whose partner is past the cut
  return s.slice(0, end);
}
```

That protects the encoding. It does not protect the reader: it still cuts `👍🏽` down to `👍` and a family down to one person. For previews, cut on grapheme boundaries with `Intl.Segmenter`, at the `index` of the first grapheme that does not fit. That is the exercise at the end of this chapter.

## Text inside URLs, HTML and JSON

Every text format has characters with special meaning and a way to write them as plain data, called **escaping**. The rule is the same everywhere: escape for the format you are writing into, when you write into it, exactly once.

**URLs.** A URL may contain only a limited set of ASCII characters. Anything else is **percent-encoded**: the text becomes UTF-8 bytes, and each byte becomes `%` and two hex digits, so `encodeURIComponent("hi👍")` is `"hi%F0%9F%91%8D"`. Use `encodeURIComponent` for one value, such as a path segment or query value; it escapes `/`, `?`, `&`, `=` and `#`. `encodeURI` expects a whole URL and leaves those alone, so a value containing `&` would start a new parameter. `URLSearchParams` writes a space as `+` rather than `%20`; mixing the two styles turns spaces into plus signs.

Hoist uses `encodeURIComponent` for the variable parts of its URLs: the scope and id in `lib/progress/latest-code.ts`, the snippet id in `lib/playground/snippets.ts`, the reset token in `app/api/auth/reset-request/route.ts`, and the `redirect` value in `components/auth/AuthForms.tsx`. Since it throws on a lone surrogate, a value cut with a bare `slice` can crash the code that builds a link.

**HTML.** In HTML text and attribute values, `&`, `<`, `>`, `"` and `'` must be written as **character references** such as `&amp;` and `&lt;`. Any character can also be written by number, as in `&#233;` or `&#x1F44D;`. HTML references use code points, so an emoji is one reference, not two. React escapes text for you. Where that stops, and how missing escaping becomes cross-site scripting, is in [Security fundamentals for web engineers](../04-systems/02-web-security-fundamentals.md).

**JSON.** JSON strings must escape `"`, `\` and control characters below `U+0020`. Anything else may appear as itself or as a `\u` escape with four hex digits. Those four digits are a UTF-16 code unit, not a code point, so an emoji written as escapes is a pair: `"\ud83d\udc4d"`. `JSON.stringify` writes ordinary non-ASCII characters as themselves and escapes lone surrogates, which keeps its output valid when encoded as UTF-8. When a log line or a screen shows `\u00e9` where `é` should be, the JSON was encoded twice or never decoded.

## Further reading

- *The Unicode Standard*, by the Unicode Consortium, especially the chapters on encoding forms and conformance.
- *Unicode Standard Annex #15: Unicode Normalization Forms* and *Unicode Standard Annex #29: Unicode Text Segmentation*, by the Unicode Consortium.
- "The Absolute Minimum Every Software Developer Absolutely, Positively Must Know About Unicode and Character Sets (No Excuses!)", by Joel Spolsky.
- *RFC 3629: UTF-8, a transformation format of ISO 10646*, by F. Yergeau, and *RFC 4648: The Base16, Base32, and Base64 Data Encodings*, by S. Josefsson.
- *Digital Identity Guidelines: Authentication and Lifecycle Management* (NIST Special Publication 800-63B), by the US National Institute of Standards and Technology.

## Key takeaways

- A JavaScript string is a list of UTF-16 code units; bytes, code units, code points and grapheme clusters are four different counts, and they agree only for ASCII.
- Text crosses boundaries as UTF-8 bytes: encode text to bytes before base64, decode with the right encoding, and learn the shapes of mojibake so you can name the step that guessed wrong.
- Normalise what you compare or look up (identifiers, emails, search keys), never what is data in its own right (a learner's source code), and choose the rule before the first value is stored, because changing it later means a data migration.
- Use `toLowerCase` for keys, `toLocaleLowerCase` with an explicit language for display, and `Intl.Collator` for any order a person reads.
- Every limit counts a unit: find out which, measure it the same way at both ends or make the sender the stricter side, and cut previews on grapheme boundaries, never inside a surrogate pair.

## Try it

Write `truncateGraphemes(text, n)` for a preview: return `text` unchanged if it has at most `n` grapheme clusters, otherwise the first `n - 1` clusters followed by `…`. Use `Intl.Segmenter` and cut at the `index` of the first cluster that does not fit, rather than joining segments back together. Then write tests with Vitest (Hoist's unit test runner) for: plain ASCII; a decomposed `é` at the cut point; the thumbs-up with a skin-tone modifier at the cut point; the ZWJ family at the cut point; an empty string; and `n` equal to the exact grapheme count. Record `.length`, `Array.from(text).length` and the grapheme count of each input in a comment, then run the same tests against versions that cut with `slice` and with `Array.from` to show which inputs each breaks. Finally, read `excerpt` in `lib/search/build.ts` and write two sentences on whether it should use your function, and what that would cost when the search index is built. Allow about 50 minutes.

## Senior signals

- When they review a length check, they ask which unit it counts, and whether the client, the server and the database column count the same one.
- They choose a normalisation and case rule for identifiers before the first row is stored, record it in the decision log, and know that changing it later is a data migration with a plan for collisions.
- When they see `Ã©`, `�` or `\u00e9` in a bug report, they can say which step decoded with the wrong encoding, cut a character in half, or encoded twice.

---

Next: [Time, dates and time zones](09-time-dates-and-time-zones.md)
