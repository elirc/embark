/**
 * Host-side preparation of a run: decide the entry modules for the mode, process index.html in
 * dom mode, and link everything (`linker.ts`).
 */
import { linkProgram, type LinkOptions, type SourceModule } from "./linker";
import { processHtml } from "./html";
import type { PreparedProgram, ProgramIssue } from "./program";
import type { RunRequest } from "./types";
import { instrumentModule } from "@/lib/tracer/instrument";

export interface PreparedRun {
  program: PreparedProgram;
  /** dom mode: the page markup, scripts removed and stylesheets inlined. */
  html?: string;
}

const isHtml = (path: string) => /\.html?$/i.test(path);

export function prepareRun(
  request: Pick<RunRequest, "mode" | "files" | "entry"> & Pick<Partial<RunRequest>, "trace">,
): PreparedRun {
  const { files, entry } = request;
  // Milestone 7 (additive): traced runs are instrumented for the step-through visualizer.
  const link: LinkOptions = request.trace
    ? { transform: (ast, editor, file) => instrumentModule(ast, editor, file) }
    : {};
  const issue = (message: string, file?: string, line?: number): ProgramIssue => ({
    kind: "syntax",
    name: "ImportError",
    message,
    file,
    line,
  });
  const failed = (errors: ProgramIssue[], html?: string): PreparedRun => ({
    program: { modules: [], entries: [], errors, warnings: [] },
    html,
  });

  if (!Object.prototype.hasOwnProperty.call(files, entry)) {
    return failed([issue(`The file "${entry}" does not exist, so there is nothing to run.`)]);
  }

  if (request.mode === "dom" && isHtml(entry)) {
    const page = processHtml(files[entry]!, entry, files);
    const warnings = page.warnings.map((w) => ({ message: w.message, file: entry, line: w.line }));
    if (page.errors.length > 0) {
      return {
        ...failed(
          page.errors.map((e) => issue(e.message, entry, e.line)),
          page.html,
        ),
      };
    }
    const seen = new Set<string>();
    const sources: SourceModule[] = [];
    for (const script of page.scripts) {
      const source: SourceModule =
        script.kind === "file"
          ? { id: script.path, file: script.path, code: files[script.path]! }
          : { id: `${entry}#${script.index}`, file: entry, code: script.code };
      if (seen.has(source.id)) continue;
      seen.add(source.id);
      sources.push(source);
    }
    const program = linkProgram(sources, files, link);
    program.warnings.push(...warnings);
    return { program, html: page.html };
  }

  if (isHtml(entry)) {
    return failed([
      issue(
        `"${entry}" is a web page. Run it in page (dom) mode, or pick a .js entry file.`,
        entry,
      ),
    ]);
  }
  const program = linkProgram([{ id: entry, file: entry, code: files[entry]! }], files, link);
  return {
    program,
    html: request.mode === "dom" ? "<!DOCTYPE html><html><body></body></html>" : undefined,
  };
}
