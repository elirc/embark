import type { MetadataRoute } from "next";

/** Web app manifest at /manifest.webmanifest (installable basics; SPEC 5.18 offline). */
export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Hoist: learn JavaScript by building",
    short_name: "Hoist",
    description:
      "Learn JavaScript from your first line of code to job-ready, by building visible things in the browser.",
    start_url: "/",
    scope: "/",
    display: "standalone",
    background_color: "#faf7f2",
    theme_color: "#faf7f2",
    icons: [{ src: "/favicon.ico", sizes: "48x48 32x32 16x16", type: "image/x-icon" }],
  };
}
