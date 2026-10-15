/**
 * Self-hosted fonts (SPEC 4: no runtime calls to third-party hosts), Latin subset only, declared
 * through `next/font/local` from the `@fontsource` packages' files.
 *
 * Milestone 12, performance round 2 (DECISIONS.md): the two faces every page shows above the fold,
 * IBM Plex Sans 400 (body text) and Space Grotesk 700 (headings), are preloaded, so they are
 * usually there before the first layout; every face uses `font-display: optional`, so the page is
 * laid out once with its final fonts instead of once with system fallbacks and again when the
 * fonts arrive (the first layout with fallbacks cost about 0.5 s at 4x CPU in system-font loading
 * alone, and the re-layout another 0.1-0.2 s). The other faces load when the page first uses
 * them; on a slow first visit a face that is not there within about 100 ms renders in the
 * fallback for that page view, and the next page uses it from the cache.
 *
 * The family names are the ones the design tokens use (`--hoist-font-*` in app/globals.css), set
 * with `declarations`, so every face of a family shares one name whichever call declares it. No
 * metric-adjusted fallback face is generated (`adjustFontFallback: false`): it would load a system
 * font (Arial) by name, the very cost this avoids. The `variable` classes only carry the
 * declarations into the root layout.
 */
import localFont from "next/font/local";

const plexSansPreloaded = localFont({
  src: [
    {
      path: "../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
  ],
  declarations: [{ prop: "font-family", value: "'IBM Plex Sans'" }],
  display: "optional",
  preload: true,
  adjustFontFallback: false,
  variable: "--hoist-face-body",
});

const plexSans = localFont({
  src: [
    {
      path: "../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-italic.woff2",
      weight: "400",
      style: "italic",
    },
    {
      path: "../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-500-normal.woff2",
      weight: "500",
      style: "normal",
    },
    {
      path: "../node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-600-normal.woff2",
      weight: "600",
      style: "normal",
    },
  ],
  declarations: [{ prop: "font-family", value: "'IBM Plex Sans'" }],
  display: "optional",
  preload: false,
  adjustFontFallback: false,
  variable: "--hoist-face-body-more",
});

const spaceGroteskPreloaded = localFont({
  src: [
    {
      path: "../node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  declarations: [{ prop: "font-family", value: "'Space Grotesk'" }],
  display: "optional",
  preload: true,
  adjustFontFallback: false,
  variable: "--hoist-face-heading",
});

const spaceGrotesk = localFont({
  src: [
    {
      path: "../node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-500-normal.woff2",
      weight: "500",
      style: "normal",
    },
  ],
  declarations: [{ prop: "font-family", value: "'Space Grotesk'" }],
  display: "optional",
  preload: false,
  adjustFontFallback: false,
  variable: "--hoist-face-heading-more",
});

const jetBrainsMono = localFont({
  src: [
    {
      path: "../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-400-normal.woff2",
      weight: "400",
      style: "normal",
    },
    {
      path: "../node_modules/@fontsource/jetbrains-mono/files/jetbrains-mono-latin-700-normal.woff2",
      weight: "700",
      style: "normal",
    },
  ],
  declarations: [{ prop: "font-family", value: "'JetBrains Mono'" }],
  display: "optional",
  preload: false,
  adjustFontFallback: false,
  variable: "--hoist-face-code",
});

/** Class names for `<html>`: they carry the @font-face rules (and define unused variables). */
export const FONT_CLASSES = [
  plexSansPreloaded,
  plexSans,
  spaceGroteskPreloaded,
  spaceGrotesk,
  jetBrainsMono,
]
  .map((font) => font.variable)
  .join(" ");
