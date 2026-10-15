import path from "node:path";
import react from "@vitejs/plugin-react";
import { defineConfig } from "vitest/config";

const root = import.meta.dirname;

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: {
      "@": root,
      // `server-only` throws outside React Server Components; tests import server modules directly.
      "server-only": path.join(root, "tests/stubs/server-only.ts"),
    },
  },
  test: {
    environment: "jsdom",
    setupFiles: ["./tests/setup.ts"],
    include: [
      "tests/unit/**/*.test.{ts,tsx}",
      "lib/**/*.test.{ts,tsx}",
      "components/**/*.test.{ts,tsx}",
    ],
    exclude: ["tests/e2e/**", "node_modules/**"],
    restoreMocks: true,
    // 20 s instead of Vitest's 5 s: argon2, the content tree and jsdom suites only flaked at 5 s
    // when the machine was saturated (DECISIONS.md, "Milestone 12 — handover").
    testTimeout: 20000,
    coverage: {
      provider: "v8",
      include: ["lib/**"],
      exclude: ["lib/**/*.test.{ts,tsx}", "lib/content/registry.generated.ts"],
      reporter: ["text", "html", "json-summary"],
    },
  },
});
