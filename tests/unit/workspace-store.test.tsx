import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { moveSeparator, parseSizes } from "@/components/workspace/PaneLayout";
import { codeLanguage, HighlightedCode, highlightNodes } from "@/lib/mdx/highlight";
import { looksLikeCode, renderInline } from "@/lib/mdx/inline";
import { remarkGlossaryLinks, termPattern } from "@/lib/mdx/remark-glossary";
import {
  getAssistantProvider,
  isAssistantEnabled,
  NoopAssistantProvider,
  setAssistantProvider,
} from "@/lib/workspace/assistant";
import { readBlanks, splitBlanks } from "@/components/exercises/BlanksExercise";

describe("assistant extension point", () => {
  it("is a no-op by default and can be swapped", async () => {
    expect(getAssistantProvider()).toBe(NoopAssistantProvider);
    expect(isAssistantEnabled()).toBe(false);
    expect(
      await NoopAssistantProvider.suggestHint({
        kind: "task",
        itemId: "p/t",
        instruction: "",
        files: {},
        hintsShown: [],
      }),
    ).toBeNull();
    const custom = { id: "test", suggestHint: async () => "Try a loop." };
    setAssistantProvider(custom);
    expect(isAssistantEnabled()).toBe(true);
    setAssistantProvider(NoopAssistantProvider);
    expect(isAssistantEnabled()).toBe(false);
  });
});

describe("pane sizes", () => {
  it("parses stored sizes and falls back on anything odd", () => {
    expect(parseSizes(null, [30, 40, 30], 15)).toEqual([30, 40, 30]);
    expect(parseSizes("[20,50,30]", [30, 40, 30], 15)).toEqual([20, 50, 30]);
    expect(parseSizes("[10,60,30]", [30, 40, 30], 15)).toEqual([30, 40, 30]);
    expect(parseSizes("[20,50]", [30, 40, 30], 15)).toEqual([30, 40, 30]);
    expect(parseSizes("[20,50,20]", [30, 40, 30], 15)).toEqual([30, 40, 30]);
    expect(parseSizes("nope", [30, 40, 30], 15)).toEqual([30, 40, 30]);
  });

  it("moves a separator within the two panes it divides", () => {
    expect(moveSeparator([30, 40, 30], 0, 40, 15)).toEqual([40, 30, 30]);
    expect(moveSeparator([30, 40, 30], 1, 80, 15)).toEqual([30, 50, 20]);
    expect(moveSeparator([30, 40, 30], 0, 0, 15)).toEqual([15, 55, 30]);
    expect(moveSeparator([30, 40, 30], 1, 100, 15)).toEqual([30, 55, 15]);
  });
});

describe("inline Markdown and hints", () => {
  it("renders code, emphasis and links, and leaves everything else as text", () => {
    render(
      <p data-testid="out">
        {renderInline(
          "Use `console.log` with **care**, *really*. See [return value](/reference/return-value) or <b>x</b>.",
        )}
      </p>,
    );
    const out = screen.getByTestId("out");
    expect(out.querySelector("code")?.textContent).toBe("console.log");
    expect(out.querySelector("strong")?.textContent).toBe("care");
    expect(out.querySelector("em")?.textContent).toBe("really");
    expect(screen.getByRole("link", { name: "return value" })).toHaveAttribute(
      "href",
      "/reference/return-value",
    );
    expect(out.textContent).toContain("<b>x</b>");
    expect(out.querySelector("b")).toBeNull();
  });

  it("tells code hints from prose hints", () => {
    expect(looksLikeCode('console.log("_____ for ______");')).toBe(true);
    expect(looksLikeCode("move(40);\nturn(___);")).toBe(true);
    expect(looksLikeCode("_\n_\n1_")).toBe(true);
    expect(looksLikeCode("Which function writes a line to the console?")).toBe(false);
    expect(
      looksLikeCode(
        "`Number(text)` returns a number. See [type conversion](/reference/type-conversion).",
      ),
    ).toBe(false);
  });
});

describe("static highlighting", () => {
  it("colours JavaScript with the syntax tokens", () => {
    render(<HighlightedCode code={'const x = "hi"; // note\n'} label="Program" />);
    const pre = screen.getByLabelText("Program");
    expect(pre.querySelector(".text-syntax-keyword")?.textContent).toBe("const");
    expect(pre.querySelector(".text-syntax-string")?.textContent).toBe('"hi"');
    expect(pre.querySelector(".text-syntax-comment")?.textContent).toBe("// note");
    expect(pre.textContent).toBe('const x = "hi"; // note');
  });

  it("maps languages and leaves plain text alone", () => {
    expect(codeLanguage("language-js")).toBe("javascript");
    expect(codeLanguage("index.html")).toBe("html");
    expect(codeLanguage("css")).toBe("css");
    expect(codeLanguage(undefined)).toBe("text");
    expect(highlightNodes("plain <text>", "text")).toEqual(["plain <text>"]);
  });
});

describe("glossary auto-linking", () => {
  type Node = { type: string; value?: string; url?: string; name?: string; children?: Node[] };
  const tree = (...children: Node[]): Node => ({ type: "root", children });
  const para = (...children: Node[]): Node => ({ type: "paragraph", children });
  const text = (value: string): Node => ({ type: "text", value });

  it("wraps the first mention of each term once per page, longest title first", () => {
    const used = new Set<string>();
    const plugin = remarkGlossaryLinks({
      terms: [
        { slug: "console", title: "console" },
        { slug: "console-log", title: "console.log" },
      ],
      used,
    })();
    const doc = tree(para(text("Use console.log to write to the console. The console again.")));
    plugin(doc as never);
    const children = doc.children![0]!.children!;
    expect(children.map((c) => c.type)).toEqual([
      "text",
      "mdxJsxTextElement",
      "text",
      "mdxJsxTextElement",
      "text",
    ]);
    expect(children[1]).toMatchObject({ name: "Term", children: [{ value: "console.log" }] });
    expect(children[3]).toMatchObject({ children: [{ value: "console" }] });
    expect(used).toEqual(new Set(["console", "console-log"]));
    const second = tree(para(text("console once more")));
    plugin(second as never);
    expect(second.children![0]!.children).toHaveLength(1);
  });

  it("skips code, headings and links, and counts linked terms as used", () => {
    const used = new Set<string>();
    const plugin = remarkGlossaryLinks({
      terms: [{ slug: "argument", title: "argument" }],
      used,
    })();
    const doc = tree(
      { type: "heading", children: [text("An argument")] },
      para({ type: "inlineCode", value: "argument" }),
      para({ type: "link", url: "/reference/argument", children: [text("arguments")] }),
      para(text("Each argument counts.")),
    );
    plugin(doc as never);
    expect(used.has("argument")).toBe(true);
    expect(doc.children![3]!.children).toHaveLength(1);
  });

  it("matches whole words only", () => {
    const re = termPattern("function");
    expect(re.test("a function here")).toBe(true);
    expect(re.test("functions")).toBe(false);
    expect(re.test("myfunction")).toBe(false);
    expect(termPattern("console").test("console.log")).toBe(false);
    expect(termPattern("console").test("the console.")).toBe(true);
  });
});

describe("blanks helpers", () => {
  it("splits a starter at its markers and reads values back from saved code", () => {
    expect(splitBlanks('console.{{m}}("x", {{n}});')).toEqual([
      { kind: "code", text: "console." },
      { kind: "blank", id: "m" },
      { kind: "code", text: '("x", ' },
      { kind: "blank", id: "n" },
      { kind: "code", text: ");" },
    ]);
    expect(readBlanks('console.{{m}}("x", {{n}});', 'console.log("x", 2);')).toEqual({
      m: "log",
      n: "2",
    });
    expect(readBlanks('console.{{m}}("x");', "something else")).toBeNull();
  });
});
