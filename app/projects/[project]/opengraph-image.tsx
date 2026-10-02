/**
 * Open Graph image for a project overview (SPEC 5.5), drawn with the light-theme design tokens.
 * Fonts: Space Grotesk 700 (headings) and IBM Plex Sans 400 (body) are read from the
 * `@fontsource` packages' `.woff` files at build time (satori reads woff, not woff2). If a file
 * is missing, the image falls back to next/og's built-in font and says so once on the server.
 */
import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { getContent, getProject, getTrack } from "@/lib/content/loader";
import { formatMinutes, plural, projectStepCount, projectTaskCount } from "@/lib/content/queries";

export const alt = "A Hoist guided JavaScript project";
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

const TOKENS = {
  background: "#faf7f2",
  surface: "#ffffff",
  foreground: "#17202e",
  muted: "#5b6675",
  accent: "#e0a800",
  accentText: "#8a5a00",
  border: "#e4ded4",
  success: "#1f8a5b",
};

const FONT_FILES = [
  {
    name: "Space Grotesk",
    weight: 700 as const,
    file: "node_modules/@fontsource/space-grotesk/files/space-grotesk-latin-700-normal.woff",
  },
  {
    name: "IBM Plex Sans",
    weight: 400 as const,
    file: "node_modules/@fontsource/ibm-plex-sans/files/ibm-plex-sans-latin-400-normal.woff",
  },
];

let fontsPromise: Promise<
  { name: string; data: Buffer; weight: 700 | 400; style: "normal" }[]
> | null = null;

function loadFonts() {
  fontsPromise ??= Promise.all(
    FONT_FILES.map(async (f) => ({
      name: f.name,
      data: await readFile(path.join(process.cwd(), f.file)),
      weight: f.weight,
      style: "normal" as const,
    })),
  ).catch((error: unknown) => {
    console.warn(
      `[og-image] design fonts not found (${error instanceof Error ? error.message : String(error)}); using the built-in font`,
    );
    return [];
  });
  return fontsPromise;
}

export function generateStaticParams() {
  return getContent().projects.map((p) => ({ project: p.slug }));
}

function firstSentence(text: string): string {
  const m = /^(.+?[.!?])(\s|$)/.exec(text);
  return m ? m[1]! : text;
}

export default async function Image({ params }: { params: Promise<{ project: string }> }) {
  const { project: slug } = await params;
  const project = getProject(slug);
  const track = project ? getTrack(project.track) : undefined;
  const fonts = await loadFonts();
  const heading = fonts.length > 0 ? "Space Grotesk" : undefined;
  const body = fonts.length > 0 ? "IBM Plex Sans" : undefined;

  const title = project?.title ?? "Hoist project";
  const label = track ? `Track ${track.order} · ${track.title}` : "Guided project";
  const pitch = project ? firstSentence(project.pitch) : "Learn JavaScript by building.";
  const stats = project
    ? `${formatMinutes(project.minutes)}  ·  ${plural(projectStepCount(project), "step")}  ·  ${plural(projectTaskCount(project), "task")}`
    : "";

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        background: TOKENS.background,
        color: TOKENS.foreground,
        fontFamily: body,
      }}
    >
      <div style={{ width: 24, height: "100%", background: TOKENS.accent, display: "flex" }} />
      <div
        style={{
          flex: 1,
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          padding: "64px 72px",
        }}
      >
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div
            style={{
              display: "flex",
              fontFamily: heading,
              fontWeight: 700,
              fontSize: 40,
              letterSpacing: -1,
            }}
          >
            Hoist
          </div>
          <div style={{ display: "flex", fontSize: 26, color: TOKENS.accentText }}>{label}</div>
        </div>
        <div style={{ display: "flex", flexDirection: "column", gap: 20 }}>
          <div
            style={{
              display: "flex",
              fontFamily: heading,
              fontWeight: 700,
              fontSize: title.length > 24 ? 72 : 88,
              lineHeight: 1.05,
              letterSpacing: -2,
            }}
          >
            {title}
          </div>
          <div
            style={{
              display: "flex",
              fontSize: 30,
              color: TOKENS.muted,
              maxWidth: 900,
              lineHeight: 1.35,
            }}
          >
            {pitch}
          </div>
        </div>
        <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between" }}>
          <div style={{ display: "flex", fontSize: 26 }}>{stats}</div>
          <svg width="220" height="70" viewBox="0 0 220 70">
            <polyline
              points="10,50 60,20 110,45 160,15 210,40"
              fill="none"
              stroke={TOKENS.success}
              strokeWidth="4"
              strokeLinecap="round"
              strokeLinejoin="round"
            />
            {[
              [10, 50],
              [60, 20],
              [110, 45],
              [160, 15],
              [210, 40],
            ].map(([x, y]) => (
              <circle key={`${x}-${y}`} cx={x} cy={y} r="8" fill={TOKENS.accent} />
            ))}
          </svg>
        </div>
      </div>
    </div>,
    { ...size, fonts },
  );
}
