import { describe, expect, it } from "vitest";
import { clip, firstParagraph, markdownSummary } from "@/components/catalogue/summary";

describe("firstParagraph", () => {
  it("keeps inline code and drops the table that follows", () => {
    const statement = [
      "Finish the function `shout(words)` so it returns the same words in capital letters.",
      "",
      "| Call | Returns |",
      "| --- | --- |",
      '| `shout("hello")` | `"HELLO!"` |',
      "",
      "Return the text instead of printing it.",
    ].join("\n");
    expect(firstParagraph(statement)).toBe(
      "Finish the function shout(words) so it returns the same words in capital letters.",
    );
  });

  it("never loses operators or adds a space before punctuation", () => {
    expect(
      firstParagraph("Maths: `+` (add), `*` (multiply) and `**` (to the power of). Use `=>`."),
    ).toBe("Maths: + (add), * (multiply) and ** (to the power of). Use =>.");
    expect(firstParagraph("the last character of `text`, as a string")).toBe(
      "the last character of text, as a string",
    );
    expect(firstParagraph("letters with `*`. A `#` in front.")).toBe(
      "letters with *. A # in front.",
    );
  });

  it("quotes code whose spaces matter and unwraps double-backtick code", () => {
    expect(firstParagraph("the text `Hello, `, then the name")).toBe(
      'the text "Hello, ", then the name',
    );
    expect(firstParagraph("as in ``html`<li>${name}</li>` ``. Instead")).toBe(
      "as in html`<li>${name}</li>`. Instead",
    );
  });

  it("strips emphasis, links, headings and code blocks", () => {
    expect(
      firstParagraph(
        "## Task\n\nCompares **by content**, not _identity_, see [equality](/reference/equality).\n\n```js\nx\n```",
      ),
    ).toBe("Compares by content, not identity, see equality.");
    expect(firstParagraph("A list such as 1, 2, 4, 8, ... grows.")).toBe(
      "A list such as 1, 2, 4, 8, ... grows.",
    );
  });

  it("trails off when the paragraph introduces a list", () => {
    expect(firstParagraph("Write `f(tree)` that returns:\n\n- one\n- two")).toBe(
      "Write f(tree) that returns…",
    );
  });
});

describe("clip", () => {
  it("returns short text unchanged", () => {
    expect(clip("Short.", 20)).toBe("Short.");
  });

  it("prefers a whole sentence and then needs no ellipsis", () => {
    expect(clip("First sentence is here. Second one runs on and on and on.", 40)).toBe(
      "First sentence is here.",
    );
  });

  it("cuts on a word boundary, never mid-word, without a dangling comma", () => {
    const out = clip("A word that goes on, and neighbours keep going for a while", 21);
    expect(out).toBe("A word that goes on…");
  });

  it("does not treat code punctuation as a sentence end", () => {
    const out = clip("It is short for x = x ?? (x = value) and keeps going for longer", 30);
    expect(out.endsWith("…")).toBe(true);
    expect(out).not.toMatch(/\?\?$/);
  });

  it("never prints a period followed by an ellipsis", () => {
    expect(clip("Around <a>, <b> and <button>. More words follow here", 34)).toBe(
      "Around <a>, <b> and <button>.",
    );
  });
});

describe("markdownSummary", () => {
  it("makes a readable card blurb", () => {
    const text = markdownSummary(
      'Finish the function `greet(name)` so it returns a greeting for the name it is given: the text `Hello, `, then the name, then an exclamation mark.\n\n| Call | Returns |\n| --- | --- |\n| `greet("Ada")` | `"Hello, Ada!"` |',
      200,
    );
    expect(text).toBe(
      'Finish the function greet(name) so it returns a greeting for the name it is given: the text "Hello, ", then the name, then an exclamation mark.',
    );
    expect(text).not.toMatch(/Call|Returns|\|/);
  });
});
