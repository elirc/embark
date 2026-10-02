/**
 * Lezer highlight tags grouped by Hoist syntax role. Shared by the editor theme
 * (lib/editor/theme.ts) and the static highlighter for prose code blocks (lib/mdx/highlight.tsx),
 * so code looks the same everywhere. Isomorphic: no DOM access.
 */
import { tags as t } from "@lezer/highlight";

export const SYNTAX_TAGS = {
  keyword: [
    t.keyword,
    t.controlKeyword,
    t.definitionKeyword,
    t.moduleKeyword,
    t.operatorKeyword,
    t.modifier,
    t.self,
    t.bool,
    t.null,
    t.atom,
  ],
  string: [t.string, t.special(t.string), t.regexp, t.escape, t.attributeValue],
  number: [t.number, t.integer, t.float, t.color, t.unit],
  comment: [t.comment, t.lineComment, t.blockComment, t.docComment, t.meta],
  function: [
    t.function(t.variableName),
    t.function(t.propertyName),
    t.function(t.definition(t.variableName)),
    t.className,
    t.typeName,
    t.tagName,
    t.labelName,
  ],
  variable: [
    t.variableName,
    t.definition(t.variableName),
    t.propertyName,
    t.attributeName,
    t.name,
    t.special(t.variableName),
  ],
  operator: [t.operator, t.compareOperator, t.arithmeticOperator, t.logicOperator, t.derefOperator],
  punctuation: [t.punctuation, t.bracket, t.separator, t.angleBracket, t.squareBracket, t.paren],
} as const;

export type SyntaxRole = keyof typeof SYNTAX_TAGS;

/** Tailwind classes per role (written out so Tailwind sees them). */
export const SYNTAX_CLASSES: Record<SyntaxRole, string> = {
  keyword: "text-syntax-keyword",
  string: "text-syntax-string",
  number: "text-syntax-number",
  comment: "text-syntax-comment italic",
  function: "text-syntax-function",
  variable: "text-syntax-variable",
  operator: "text-syntax-operator",
  punctuation: "text-syntax-punctuation",
};
