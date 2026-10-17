# Multimodal inputs and document understanding

> **Reading time:** 18 minutes
> **Prerequisites:** [Retrieval-augmented generation](04-retrieval-augmented-generation.md), [Evals: testing components that do not give the same answer twice](08-evals.md), [Accessibility as engineering](../04-systems/04-accessibility-as-engineering.md)
> **Summary:** Images, screenshots, PDFs and scanned documents as model inputs: how they are encoded and billed, extraction versus native input, tables and layout, page citations, evaluation, and when deterministic checks beat a vision model.

A **multimodal** model accepts more than one kind of input: text plus images, and on some platforms documents or audio. That opens features that text alone cannot reach. A learner can paste a screenshot of an error from their own laptop. A teacher can photograph a worksheet. A support assistant can read a diagram someone drew on a whiteboard.

Those features are real, and so are the costs. Pixels are expensive: one screenshot can cost as many input tokens as several pages of text. Pixels are ambiguous: a blurry `l` and a `1` look the same, and a model will guess without telling you. And pixels are hard to evaluate: there is no `===` for "read this table correctly".

So the argument of this chapter is narrow. Use a vision model where the information exists only as pixels. Where a structured representation already exists, or can be produced cheaply, use that instead. Hoist is a good example of both sides. It grades canvas drawings without looking at a single pixel, and it has a plausible feature, explaining a screenshot of an error, where pixels are the only thing the learner has.

Claude-specific parameters for images, PDFs and citations are covered in [Building with the Claude API and the Agent SDK](17-building-with-the-claude-api-and-agent-sdk.md). This chapter stays generic.

## What multimodal means in practice

From your code's point of view, a multimodal request is still one request. The image, document or audio clip travels as a content block next to the text, usually base64-encoded or as a reference to an uploaded file. The model reads all of it as one context.

| Input | What the model actually receives | Common alternative you control |
|---|---|---|
| Photo or screenshot | The image, resized and cut into patches that become tokens | Text you extracted yourself (OCR, a copy button, an export) |
| PDF with a text layer | Depending on the API: extracted text, page images, or both | Your own text extraction with page numbers |
| Scanned PDF (pages are pictures) | Page images | OCR, then text |
| Audio | A transcript or audio tokens, depending on the model | Speech-to-text first, then text |
| A drawing your own app made | Whatever you send: pixels, or the data behind them | The data behind them |

The last row is the one people miss. If your application drew the picture, it already has something better than the picture.

### Images become many tokens

A model does not read an image the way you read a file. The API usually scales the image so it fits within a maximum size, splits it into small square patches, and turns each patch into one or more tokens. The exact formula differs between vendors and models, but the shape is the same everywhere: **token count grows with the image's area, up to a cap.**

That has two consequences you can plan around.

- **Cost.** A full-screen screenshot can cost somewhere around a thousand to a few thousand input tokens. The error message inside it, as text, is about 15 to 25 tokens. Treat those numbers as orders of magnitude, not facts; use your vendor's token-counting endpoint on your own images before you build a budget.
- **Legibility.** If the API shrinks a large image to fit its cap, small text gets smaller. Text that was readable at full size may become a few blurry pixels tall.

### Resolution and cropping

Cropping fixes both problems at once. Here is the arithmetic for a typical error screenshot.

- The screen is 1,920 × 1,080 pixels: 2,073,600 pixels in total.
- The error message occupies a strip about 600 × 80 pixels: 48,000 pixels.
- 48,000 ÷ 2,073,600 ≈ 0.023. The part you care about is about 2% of the image.

If the learner sends the whole screen, about 98% of the tokens you pay for describe browser tabs, a desktop wallpaper and a chat window. If the API scales the screen down by half on each side to fit its cap, the error text shrinks to half its height. Cropping to the strip instead keeps the text at full size and sends about one fortieth of the pixels.

The trade-off is context. A crop that is too tight cuts off the error name on the line above, or the file and line number on the line below. A sensible rule for screenshots of errors: crop to the error plus one line above and two lines below, and let the person adjust the box before anything is sent.

## Grading a drawing without looking at it

Hoist's canvas lessons ask learners to draw with the `hoist/pen` helper: a closed star, an outline, a pattern in several colours. A natural first design is to screenshot the canvas and ask a vision model "is this a closed five-pointed star?". Hoist does something else, and it is worth seeing exactly what.

The runner records every call the learner's code makes into a helper. `lib/runner/README.md` lists what a run reports: console output, errors, helper calls, exports, top-level bindings, the page "and a canvas description". The recorded calls are plain data, typed as `HelperCall` in `lib/runner/types.ts`: a helper name, a function name, serialized arguments and a time.

The checker then replays those calls through a pen simulation. `simulatePen` in `lib/checker/predicates/pen-sim.ts` feeds each call through the pen helper's own geometry (`lib/helpers/pen-model.ts`), so checks and the canvas always agree. It produces segments, circles, the colours used, every move, and continuous drawn paths. Named predicates reason about that geometry:

- `drawsClosedShape` (`draws-closed-shape.ts`) passes when some continuous path returns to a point it already passed, with at least `minLines` lines in between.
- `usesAtLeastNColors` (`uses-at-least-n-colors.ts`) passes when lines, circles and fills use at least N different colours, counting a colour only once something is drawn with it.
- `linesConnect` (`lines-connect.ts`) passes when a drawn line joins each consecutive pair of listed points, in either direction.

Two points count as the same point when they differ by at most `POINT_TOLERANCE`, which is 0.5, on each axis. A real project uses these predicates like this: the constellation project in `content/tracks/first-steps/projects/constellation-map/project.ts` checks `drawsClosedShape` with `args: [5]` and the message "The five lines should join up, ending exactly where the first line started."

When a predicate fails, it says why in exact terms. `drawsClosedShape` reports, for example, "5 connected lines starting at (0, 0) and ending 12.4 steps away from that start". The learner knows what to fix, and so does the person reading a support ticket.

### What a vision grader would cost

Compare the two designs with a rough estimate. All inputs here are assumptions for the arithmetic; replace them with measurements.

- Assume 1,000 active learners a day, each running 30 canvas checks: 30,000 checks a day.
- Assume a canvas screenshot costs about 1,500 input tokens, plus about 500 tokens of instructions and criteria, so about 2,000 input tokens per check.
- 30,000 × 2,000 = 60,000,000 input tokens a day, before any output tokens, retries or a second opinion.
- Assume a hosted call takes 1 to 3 seconds. Every Check button now waits that long.

The predicate design costs nothing per check beyond the learner's own browser. Recorded helper calls are capped at 10,000 per run (the limits section of the runner README), and replaying them is arithmetic on an array.

Cost is not the main loss. Here is everything you would give up.

| Property | Predicates over recorded calls | Vision model over a screenshot |
|---|---|---|
| Exactness | Closed within 0.5 units on each axis, by definition | "Looks closed"; a 2-pixel gap may or may not be seen |
| Determinism | Same code, same verdict, every time | The same image can be judged differently on two runs |
| Explanation | Exact: line counts, coordinates, colour names | A plausible sentence that may not match the real cause |
| Cost per check | Zero tokens | Thousands of tokens |
| Latency | Milliseconds, in the browser | Seconds, over the network |
| Privacy | Grading runs in the browser and uploads nothing; no image of the drawing is ever sent (signed-in learners' saved code syncs to their account, but it is never run or graded on the server) | Every attempt goes to a vendor |
| Testing | Unit tests with recorded-call fixtures | An eval set with a pass rate and noise |
| Author control | Authors pick a predicate and arguments, and the content validator rejects unknown names (`lib/checker/predicates/index.ts`) | Authors write prose criteria and hope the model reads them the same way |

Vision would gain one thing: judgment on open questions with no geometric definition, such as "does this look like a house?". Hoist's content avoids those checks on purpose. If you ever need one, treat it as feedback, not as a pass or fail.

The general lesson: **if your app produced the picture, grade the data that produced it.** The same applies to charts your code rendered, pages your code laid out, and diagrams generated from a model of the system.

## Documents: extract or send whole

A document is a harder case than a screenshot, because its meaning depends on structure: reading order, tables, headings, page breaks. You have two broad choices.

**Extract, then send text.** You turn the document into text yourself, with a PDF text-layer extractor for digital documents or **OCR** (optical character recognition: software that turns images of text into characters) for scans. Then you send text to the model, or to no model at all.

**Send the document natively.** Many hosted model APIs accept a PDF directly. Depending on the API, the model may see the extracted text, an image of each page, or both.

| | Extract first | Native document input |
|---|---|---|
| Cost | Text only: cheap, and you can drop pages | Often text plus a page image for every page: much more |
| Layout | Lost unless your extractor keeps it | The model can see columns, tables and figures |
| Control | You see exactly what the model saw | You trust the vendor's conversion |
| Debugging | Diff the extracted text against the page | Hard to tell a reading error from a reasoning error |
| Reuse | The text feeds search, retrieval and checks too | Paid for again on every request, unless cached |
| Privacy | You can redact the text before it leaves | The whole document leaves |

### Where layout breaks extraction

Plain text extraction fails in predictable places. Learn to recognise them, because they decide which option you need.

- **Tables.** A table extracted row by row loses its columns. "Track | Lessons | Projects" over "Async | 9 | 2" becomes a run of words where you cannot tell which number belongs to which header. Merged cells, and tables that continue onto the next page, are worse.
- **Columns.** A two-column page may be read straight across, mixing the first line of the left column with the first line of the right one.
- **Headers and footers.** Running headers, page numbers and footnotes get inserted into the middle of a sentence that spans a page break. A retrieval chunk with "Chapter 4 · Page 37" halfway through a paragraph is a common symptom.
- **Figures.** A chart or diagram is either dropped or replaced by its caption alone.
- **Handwriting and stamps.** Most OCR handles print well and handwriting poorly.

Layout matters when the answer depends on position: which cell, which column, which box on a form, which side of a diagram. It does not matter when you only need the prose. A policy document of continuous paragraphs extracts cleanly; a price table or a filled-in form does not.

A good middle path is to extract first and send a page image only for the pages your extractor flags as hard, such as pages with tables or with very little extracted text. Few documents are tables on every page.

### A Hoist example: the printed study sheet

Hoist's Studio can print a study sheet (`app/studio/worksheet/page.tsx`). The question sheet holds one to six concepts. For each one it prints a recall prompt with an empty box for a written answer, a code snippet with a box to "predict the output", and an "apply it" brief. A separate reference sheet prints the authored answers.

Imagine a feature where a learner photographs a completed sheet and Hoist marks the predictions. This is document understanding, but notice how much structure Hoist already has. It generated the sheet, so it knows which concepts are on it (the `ids` in the URL), in what order, and what each correct output is. The only unknown is the handwriting in at most a dozen boxes: six concepts with two boxes each.

So the design is not "send the photo and ask a model to mark it". It is: find the boxes, read the handwriting in each box, then compare each reading with the authored output, in code. The model does the one thing only a model can do, reading handwriting, and nothing else. That also makes it easy to evaluate, as the next sections show.

## Citations to pages and regions

When a model answers from a document, the reader needs to check the answer. [Retrieval-augmented generation](04-retrieval-augmented-generation.md) showed citations as stable ids for text chunks. Documents add two kinds of location.

- **Page citations** point at a page number. Decide which numbering you mean. Page 1 of the file is often printed as "i" or as a cover, and a reader looking at a printed "page 12" will not find it if you cite the file's page 14. Store both when the document has printed page labels.
- **Region citations** point at an area on a page, usually a **bounding box**: the coordinates of a rectangle. Store coordinates as fractions of the page width and height (0 to 1) rather than pixels, so they survive rendering at a different size.

Verify citations the same way as in the retrieval chapter: in code, after the model answers. A page citation is checkable when you have your own extracted text per page. If the model quotes a passage and cites page 7, search page 7's extracted text for the quote, allowing for whitespace differences. If it is not there, treat the citation as wrong. A region citation is checkable when your OCR returns word boxes: the quoted words should fall inside the cited rectangle.

This is one more argument for extracting first. Without your own text layer you have nothing to check the citation against, and you are back to trusting the model about the model.

## Evaluating extraction

Extraction is the easiest part of a multimodal feature to evaluate well, because it has right answers. Do not grade it with a general "how good was it" score. Grade it field by field.

### A labelled document set

Start with a labelled set, as in [Evals](08-evals.md): real inputs with the correct output written down by a person. For the error-screenshot feature described below, a labelled item is a screenshot plus the exact error name, message, file and line it shows. For the study sheet, it is a photo plus the exact text in each box.

Make the set represent the real inputs, not the clean ones. Include phone photos of a monitor, dark themes, small fonts, cropped edges, and errors in the wordings of different browsers. Hoist's error matcher already accepts the V8 (Chrome, Edge, Node), SpiderMonkey (Firefox) and JavaScriptCore (Safari) wordings, as the header of `lib/checker/explain-error.ts` says, so the set should contain all three.

### Field-level accuracy

**Field-level accuracy** is the share of individual fields extracted exactly right. Suppose your set has 40 screenshots and you label three fields in each: error name, message and line number.

- Fields: 40 × 3 = 120.
- Exactly right: 104.
- Field-level accuracy: 104 ÷ 120 ≈ 87%.

That number alone hides what matters. Compute it per field, because 98% accuracy on names and 70% on line numbers call for different fixes. And compute the **end-to-end** number too: in how many of the 40 did the downstream code then do the right thing? A misread in a stack frame may not change the outcome at all; a misread in the message can change everything.

### An error taxonomy

Sort every wrong field into a category. Each category has a different cause and a different fix.

| Error type | What happened | Example from an error screenshot | Usual fix |
|---|---|---|---|
| Misread | The right field, wrong characters | `'length'` read with curly quotes; `1` read as `l` | Higher resolution, tighter crop, character normalisation |
| Missed | The field was there and nothing was returned | The line number below the message was cropped off | Crop rule, layout hints, ask the person |
| Hallucinated | A value that is not in the image | The model "corrects" `lenght` to `length` | Use OCR rather than a generative model for transcription; tell the model to copy, not fix |
| Wrong cell | A real value assigned to the wrong field | The line number of a different stack frame | Field-specific rules, such as "take the first frame in the learner's file" |

The hallucinated row deserves attention. A generative model tends to repair text into what it expects. For most documents that is a small risk. For error messages it is a serious one, because the typo is the bug. If the screenshot says `recipe.titel is undefined` and the model returns `recipe.title`, the explanation will be about the wrong thing.

The misread row has a subtle Hoist case. The `read-property-of-undefined` pattern in `explain-error.ts` matches V8's "Cannot read properties of undefined (reading 'x')" and takes the property name from between straight quotes. If OCR returns curly quotes, the pattern still matches, but the property name is lost, so the explanation becomes vaguer. You might normalise curly quotes to straight ones before matching. But the same file has a `curly-quotes` pattern, for errors caused by curly quotes pasted into the learner's code, and some engines name the offending character in the message. Normalising blindly could hide the real cause. Whatever rule you choose, add both cases to the labelled set and test it.

## A Hoist feature: explain a screenshot of an error

Hoist explains errors from its own runner with `explainError(err, files)` in `lib/checker/explain-error.ts`. It matches an error by kind, name and message against an ordered list of hand-written patterns (more than 40 at the time of writing; a unit test in `tests/unit/checker-explain-error.test.ts` requires at least 25). Each match returns an `ErrorExplanation` with a stable `id`, a `title`, an `explanation`, a `likelyCause` and a `fixHint`. Anything unmatched gets a fallback explanation by error name, with the id `generic`.

Learners also hit errors outside Hoist: in Node on their own machine, in a browser console, in a school computer lab. They often cannot copy the text, so they take a screenshot or a phone photo. A plausible feature: paste the screenshot, get the same plain-language explanation the workspace would give.

The tempting design sends the image to a vision model and asks it to explain the error. The better design splits the work.

1. **Crop.** In the browser, the learner draws a box around the error. Nothing has left the device yet.
2. **Extract.** Turn the crop into text. On-device OCR keeps the image local; a hosted model is the fallback for poor photos. Either way, the output is text.
3. **Confirm.** Show the extracted text in an editable field: "Is this what your screen says?" The learner fixes any misread. This one step removes most extraction errors from the pipeline, and it costs a few seconds.
4. **Parse.** Pull the error name and message out of the text, building the `RuntimeError` shape from `lib/runner/types.ts`.
5. **Match.** Call `explainError`. The answer is deterministic, free, and written by the people who wrote the patterns.
6. **Fall back.** Only when the result is `generic` is a model worth asking, and then with the confirmed text, not the image.

*Illustrative sketch, not code from the repository. The OCR or model call that produces the text is left out on purpose.*

```ts
import { explainError, type ErrorExplanation } from "@/lib/checker/explain-error";
import type { RuntimeError } from "@/lib/runner/types";

// Step 4: find a line like "TypeError: Cannot read properties of undefined (reading 'x')".
const ERROR_LINE = /\b([A-Z][A-Za-z]*Error|Error):\s*(.+)/;

export function parseErrorText(text: string): RuntimeError | null {
  for (const line of text.split(/\r?\n/)) {
    const m = ERROR_LINE.exec(line.trim());
    if (!m) continue;
    const name = m[1]!;
    return { kind: name === "SyntaxError" ? "syntax" : "runtime", name, message: m[2]!.trim() };
  }
  return null;
}

// Step 5: the text has already been confirmed by the learner.
export function explainConfirmedText(confirmed: string): ErrorExplanation | null {
  const err = parseErrorText(confirmed);
  return err ? explainError(err) : null; // no files: the learner's code is not in Hoist
}
```

Two limits are worth writing down. First, `explainError` takes the learner's files as a second argument and uses them for suggestions such as "Did you mean `total`?". From a screenshot there are no files, so name suggestions can only come from the known globals. Second, the runner normally supplies the error's `kind`, and some patterns test it directly (for example `loop-timeout` and `unhandled-rejection`). A screenshot gives you only text, so those patterns will not fire. Both limits are acceptable, but they belong in the feature's design notes.

### The estimate for this feature

Again with assumed numbers:

- Whole screen to a vision model for an explanation: about 1,500 input tokens for the image, plus instructions, plus about 300 output tokens. Call it 1,800 tokens before instructions.
- Cropped strip to a hosted model for transcription only: the crop is about 2% of the screen, so a small fraction of the image cost, plus a short transcript as output.
- On-device OCR plus the deterministic matcher: zero tokens, and the image never leaves the device.

At 2,000 screenshots a month, the first design costs roughly 2,000 × 1,800 = 3,600,000 tokens a month, and every answer is a model-written explanation nobody reviewed. The last design costs nothing and returns an explanation a person wrote and a test covers. Choose on-device extraction with a confirm step, use a hosted model only when local OCR returns nothing readable, and ask a model to explain only the errors the patterns do not cover.

## Privacy of images

A screenshot contains more than the person meant to share. Someone who wants help with an error also sends whatever else was on the screen.

- Browser tabs, with the titles of other sites and documents.
- Notifications: a message preview, a calendar invite, a bank alert.
- Names: the learner's, in a terminal prompt or a file path such as `C:\Users\<name>\...`, and other people's, in a chat window.
- Secrets: an environment variable printed in a terminal, an API key in a config file open in another pane.

Photos add metadata. A phone photo of a worksheet usually carries **EXIF** data (metadata stored inside the image file), which can include the time, the device and the GPS location where it was taken.

The defences follow from [Privacy and data governance for AI features](14-privacy-and-data-governance-for-ai.md): send the minimum.

- **Crop on the device** before anything is uploaded, and show the person exactly what will be sent.
- **Strip metadata** by re-encoding the image in the browser; drawing it to a canvas and exporting the canvas drops EXIF.
- **Prefer extraction on the device**, so that only text leaves, and only after the person has confirmed it.
- **Redact the text** before sending it anywhere: replace user names in file paths, and anything shaped like a key or token, with placeholders.
- **Do not keep images.** Store the confirmed text the feature needs, and keep images out of logs, traces and eval sets unless the person agreed to it. An eval set built from real screenshots needs the same consent and redaction as any other learner data.

Hoist is aimed at students as well as professionals, so the default should be the strict one: no image upload at all unless the person chooses it each time.

## Accessibility

Vision models can write **alt text**, the text alternative a screen reader reads in place of an image. That is useful as a draft and risky as a final answer.

Generated alt text has known limits:

- It describes what is visible, not why the image is there. "A bar chart with five bars" is accurate and useless; the author meant "lessons completed per week, rising from 2 to 9".
- It is confident about details it cannot see clearly, such as the exact values in a chart or the text in a small label.
- It does not know the reader's task. The right alternative for a screenshot of code is the code, as text, not a description of the screenshot.

So a person must check it. In an authoring tool, a generated description should arrive marked as a draft, and the content should not publish until an author has edited or approved it.

Hoist shows the better pattern where it can. [Accessibility as engineering](../04-systems/04-accessibility-as-engineering.md) explains the rule from SPEC 5.18: canvas previews carry a text description generated from the recorded helper calls. `describeCanvas` in `lib/runner/describe.ts` builds it from the same pen model the checker uses, with sentences like "Pen drew 4 lines forming a square, 100 px per side, in blue." The host stores it as `canvasDescription` on the run result (`lib/runner/host.ts`), and `components/workspace/Preview.tsx` links it to the preview frame with `aria-describedby`. That description is exact, free and always in step with the drawing, because it comes from the data rather than the pixels. A vision model could only approximate it.

## When not to use vision

Before you add an image input, ask whether the information exists in a better form. Most of the time, it does.

| Situation | Better than a vision model |
|---|---|
| Your app drew it (canvas, chart, diagram) | The data or calls behind it, checked in code |
| The text can be copied | A paste box, with pixels only as a fallback |
| A digital PDF with a text layer | Text extraction with page numbers |
| A form you designed | Structured fields, or known box positions plus targeted reading |
| Comparing two renders of a page | A DOM snapshot or a pixel diff, both deterministic |
| A pass or fail grade a learner may dispute | A deterministic check with an exact explanation |
| Alt text for content you authored | A description written by the author |

Use vision when the information exists only as pixels and a person cannot easily turn it into text: a photo of a screen, handwriting, a scan without a text layer, a whiteboard. Even then, give the model the smallest job (read this box) and let deterministic code do the rest.

## What I would choose for Hoist

Keep canvas grading exactly as it is: predicates over recorded helper calls, never pixels. It is exact, free, private and explainable, and nothing a vision model adds is worth losing those.

If Hoist builds the error-screenshot feature, build it text first. Offer a paste box as the main path and a screenshot as the second. Crop and extract on the device, have the learner confirm the text, and run the existing `explainError`. Use a hosted model for transcription only when local OCR fails, and for explanation only when the patterns return `generic`.

- **Why:** the reviewed patterns stay the source of truth, the cost per use is close to zero, and in the common path no image leaves the learner's device.
- **What it gives up:** some convenience (a crop and a confirm step), and coverage of photos that local OCR cannot read at all.
- **When to revisit:** when the labelled set shows that local OCR's end-to-end match rate is well below a hosted model's on real learner screenshots, and the gap is worth the cost and the privacy work.

Do not build worksheet-photo marking yet. The reference sheet already lets a learner check their own predictions, and reading handwriting is the least reliable step in the whole pipeline.

## Key takeaways

- An image is billed by its area, up to a cap, and a full screenshot can cost a hundred times more tokens than the text inside it; crop to what matters and measure with your vendor's token counter.
- If your app produced the picture, grade the data that produced it: Hoist checks drawings with `drawsClosedShape`, `usesAtLeastNColors` and `linesConnect` over a pen simulation, never with pixels.
- For documents, extract text first and send page images only where layout matters (tables, columns, forms); your own text layer is also what lets you verify page and region citations.
- Evaluate extraction field by field against a labelled set, sort errors into misread, missed, hallucinated and wrong cell, and also measure the end-to-end result the user sees.
- Screenshots leak tabs, notifications, names and secrets; crop and extract on the device, strip metadata, have the person confirm the text, and keep images out of logs.

## Try it

Measure how well "extract, then match" works, in under an hour.

1. Produce five real JavaScript errors and take a screenshot of each. Use more than one engine if you can (Chrome or Node, Firefox, Safari), and make at least one a phone photo of a screen. Good candidates: an undefined variable, reading a property of `undefined`, calling something that is not a function, a `JSON.parse` failure and a syntax error.
2. For each, write down by hand the exact error name and message. This is your labelled set.
3. Extract the text from each screenshot with any OCR tool or model you have. Record the raw output without fixing it.
4. Score the extraction: for each screenshot, are the name and the message exactly right? Label each wrong field as misread, missed, hallucinated or wrong cell.
5. Write a throwaway Vitest test (delete it afterwards) that builds a `RuntimeError` from each extracted text, in the style of the sketch above, calls `explainError` from `lib/checker/explain-error.ts`, and prints the returned `id`. Do the same with your hand-labelled text.
6. Count how often the id from the extracted text equals the id from the labelled text.

Write three sentences on what you found: which error type caused the most mismatches, and one change (a crop rule, a normalisation, a confirm step) that would have fixed it.

## Senior signals

- They ask "does a structured version of this already exist?" before adding an image input, and they can name what a vision model would cost and lose compared with checking the data directly.
- They split multimodal features into a narrow perception step and deterministic code, put a human confirm step between them where errors matter, and evaluate the perception step field by field with an error taxonomy.
- They treat every image as more data than the user meant to share, and design cropping, metadata stripping, on-device extraction and retention before the first upload.

---

Next: [Model operations for app teams](19-model-operations-for-app-teams.md)
