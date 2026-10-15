import type { Metadata, Viewport } from "next";
import type { ReactNode } from "react";
// Self-hosted fonts (SPEC 4: no runtime calls to third-party hosts). Milestone 12 (performance):
// the Latin subset only (the 42 unicode-range faces of the default files made the first layout of
// every page markedly slower; characters outside Latin fall back to the system font). Round 2:
// declared with next/font/local so the two above-the-fold faces are preloaded and every face uses
// `font-display: optional` (app/fonts.ts).
import { FONT_CLASSES } from "./fonts";
import "./globals.css";
import { SiteFooter } from "@/components/layout/SiteFooter";
import { SiteHeader } from "@/components/layout/SiteHeader";
import { SkipLink } from "@/components/layout/SkipLink";
import { OfflineUi } from "@/components/offline/OfflineUi";
import { billingEnabled } from "@/lib/access/server";
import { THEME_INIT_SCRIPT } from "@/lib/theme/theme";

export const metadata: Metadata = {
  title: {
    default: "Hoist: learn JavaScript by building",
    template: "%s · Hoist",
  },
  description:
    "Learn JavaScript from your first line of code to job-ready, by building visible things in the browser, one small checked task at a time.",
  applicationName: "Hoist",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: [
    { media: "(prefers-color-scheme: light)", color: "#faf7f2" },
    { media: "(prefers-color-scheme: dark)", color: "#0f1b2d" },
  ],
};

export default async function RootLayout({ children }: { children: ReactNode }) {
  // Client islands outside the page tree (the search palette) read the billing flag here.
  const billing = await billingEnabled();
  return (
    // The head script may set data-theme before hydration, hence suppressHydrationWarning.
    <html lang="en" className={FONT_CLASSES} suppressHydrationWarning>
      <head>
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT_SCRIPT }} />
      </head>
      <body className="flex min-h-dvh flex-col" data-billing={billing ? "on" : undefined}>
        <SkipLink />
        <SiteHeader />
        {/* Milestone 12: service worker registration, offline banner, update notice. */}
        <OfflineUi />
        <main id="main" tabIndex={-1} className="flex-1 focus:outline-none">
          {children}
        </main>
        <SiteFooter />
      </body>
    </html>
  );
}
