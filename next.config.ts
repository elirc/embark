import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  reactStrictMode: true,
  // Native modules stay out of the server bundle and load from node_modules at runtime.
  serverExternalPackages: ["better-sqlite3", "argon2"],
  poweredByHeader: false,
  // Content prose and files are read from disk at runtime (lib/content/core.ts).
  outputFileTracingIncludes: { "/**/*": ["./content/**/*"] },
};

export default nextConfig;
