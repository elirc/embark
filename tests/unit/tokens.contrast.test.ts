// @vitest-environment node
/**
 * WCAG 2.2 AA contrast for every text/background pair in both themes (SPEC section 8).
 * Parses the real token values from app/globals.css, so editing a colour re-runs the check.
 */
import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";

const css = fs.readFileSync(path.join(process.cwd(), "app/globals.css"), "utf8");

function block(selectorPattern: RegExp): Record<string, string> {
  const match = css.match(selectorPattern);
  if (!match?.[1]) throw new Error(`token block not found: ${selectorPattern}`);
  const vars: Record<string, string> = {};
  for (const [, name, value] of match[1].matchAll(/--hoist-([\w-]+):\s*([^;]+);/g)) {
    vars[name!] = value!.trim();
  }
  return vars;
}

const light = block(/(?:^|\n):root\s*\{([^}]*)\}/);
const darkMedia = block(/:root:not\(\[data-theme="light"\]\)\s*\{([^}]*)\}/);
const darkAttr = block(/:root\[data-theme="dark"\]\s*\{([^}]*)\}/);

function luminance(hex: string): number {
  const clean = hex.replace("#", "");
  const full = clean.length === 3 ? [...clean].map((c) => c + c).join("") : clean;
  const n = parseInt(full, 16);
  const channels = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((c) => {
    const s = c / 255;
    return s <= 0.03928 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * channels[0]! + 0.7152 * channels[1]! + 0.0722 * channels[2]!;
}

function contrast(a: string, b: string): number {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x) as [number, number];
  return (hi + 0.05) / (lo + 0.05);
}

const SYNTAX = [
  "keyword",
  "string",
  "number",
  "comment",
  "function",
  "variable",
  "operator",
  "punctuation",
] as const;

/** [foreground token, background token, minimum ratio] */
const PAIRS: [string, string, number][] = [
  // Body and secondary text.
  ["foreground", "background", 4.5],
  ["foreground", "surface", 4.5],
  ["muted", "background", 4.5],
  ["muted", "surface", 4.5],
  // Coloured text.
  ["accent-text", "background", 4.5],
  ["accent-text", "surface", 4.5],
  ["success-text", "background", 4.5],
  ["success-text", "surface", 4.5],
  ["error", "background", 4.5],
  ["error", "surface", 4.5],
  // Text on the accent fill (primary buttons).
  ["on-accent", "accent", 4.5],
  // Non-text UI: focus rings, control borders, success icons (3:1, WCAG 1.4.11).
  ["focus", "background", 3],
  ["focus", "surface", 3],
  ["control-border", "background", 3],
  ["control-border", "surface", 3],
  ["success", "background", 3],
  ["success", "surface", 3],
  // Syntax colours on code surfaces.
  ...SYNTAX.flatMap((s): [string, string, number][] => [
    [`syntax-${s}`, "surface", 4.5],
    [`syntax-${s}`, "background", 4.5],
  ]),
];

describe("design tokens", () => {
  it("defines the SPEC section 8 palette exactly", () => {
    expect(light).toMatchObject({
      background: "#faf7f2",
      surface: "#ffffff",
      foreground: "#17202e",
      muted: "#5b6675",
      accent: "#e0a800",
      success: "#1f8a5b",
      error: "#c4412f",
      border: "#e4ded4",
    });
    expect(darkAttr).toMatchObject({
      background: "#0f1b2d",
      surface: "#16263d",
      foreground: "#e8edf4",
      muted: "#9aa8bb",
      accent: "#f7c948",
      success: "#4cc38a",
      error: "#f0796a",
      border: "#243650",
    });
  });

  it("keeps the system-dark and explicit-dark blocks identical", () => {
    expect(darkMedia).toEqual(darkAttr);
  });

  it("gives every light colour token a dark value", () => {
    const colourTokens = Object.keys(light).filter((k) => light[k]!.startsWith("#"));
    expect(Object.keys(darkAttr).sort()).toEqual(colourTokens.sort());
  });

  for (const [theme, tokens] of [
    ["light", light],
    ["dark", darkAttr],
  ] as const) {
    describe(`${theme} theme`, () => {
      it.each(PAIRS)("%s on %s meets %s:1", (fg, bg, min) => {
        const a = tokens[fg];
        const b = tokens[bg];
        expect(a, `missing --hoist-${fg}`).toBeDefined();
        expect(b, `missing --hoist-${bg}`).toBeDefined();
        expect(contrast(a!, b!)).toBeGreaterThanOrEqual(min);
      });
    });
  }

  it("has a modal scrim that darkens the page in both themes", () => {
    // Composite the 8-digit hex scrim over the page background: it must come out darker (the
    // foreground colour at 40% used to lighten the dark theme's page to grey).
    const over = (scrim: string, page: string) => {
      const [r, g, b, a] = [0, 2, 4, 6].map((i) => parseInt(scrim.slice(1 + i, 3 + i), 16));
      const base = parseInt(page.slice(1), 16);
      const mix = (c: number, p: number) => Math.round(c * (a! / 255) + p * (1 - a! / 255));
      const out = [mix(r!, (base >> 16) & 255), mix(g!, (base >> 8) & 255), mix(b!, base & 255)];
      return `#${out.map((c) => c.toString(16).padStart(2, "0")).join("")}`;
    };
    for (const tokens of [light, darkAttr]) {
      expect(tokens.scrim).toMatch(/^#[0-9a-f]{8}$/);
      expect(luminance(over(tokens.scrim!, tokens.background!))).toBeLessThan(
        luminance(tokens.background!),
      );
    }
  });

  it("computes known reference ratios", () => {
    expect(contrast("#000000", "#ffffff")).toBeCloseTo(21, 5);
    expect(contrast("#ffffff", "#ffffff")).toBeCloseTo(1, 5);
  });
});
