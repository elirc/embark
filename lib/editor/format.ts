/**
 * Format on demand (SPEC 5.6) with Prettier's standalone build, loaded only when the learner
 * presses Format: babel + estree for JavaScript, html (+ babel/postcss for inline scripts and
 * styles) for HTML, postcss for CSS.
 */
import { languageOf } from "./language-of";

export class FormatError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "FormatError";
  }
}

/** Format `text` as the language of `path`. Throws `FormatError` when the code does not parse. */
export async function formatCode(path: string, text: string, tabWidth = 2): Promise<string> {
  const language = languageOf(path);
  if (language === "text") return text;
  const prettier = await import("prettier/standalone");
  const plugins =
    language === "javascript"
      ? [await import("prettier/plugins/babel"), await import("prettier/plugins/estree")]
      : language === "css"
        ? [await import("prettier/plugins/postcss")]
        : [
            await import("prettier/plugins/html"),
            await import("prettier/plugins/babel"),
            await import("prettier/plugins/estree"),
            await import("prettier/plugins/postcss"),
          ];
  const parser = language === "javascript" ? "babel" : language === "css" ? "css" : "html";
  try {
    return await prettier.format(text, {
      parser,
      plugins: plugins.map((p) => ("default" in p ? p.default : p)) as never,
      tabWidth,
      printWidth: 80,
    });
  } catch (error) {
    const message = error instanceof Error ? error.message.split("\n")[0]! : String(error);
    throw new FormatError(`The code could not be formatted because it does not parse: ${message}`);
  }
}
