import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";
import prettier from "eslint-config-prettier/flat";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    rules: {
      "@typescript-eslint/no-unused-vars": [
        "error",
        { argsIgnorePattern: "^_", varsIgnorePattern: "^_", caughtErrorsIgnorePattern: "^_" },
      ],
      "@typescript-eslint/consistent-type-imports": ["error", { fixStyle: "inline-type-imports" }],
    },
  },
  // Must stay last: turns off stylistic rules that Prettier owns.
  prettier,
  globalIgnores([
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    "coverage/**",
    "playwright-report/**",
    "test-results/**",
    "data/**",
    "drizzle/**",
    "docs/**",
    "lib/content/registry.generated.ts",
    // Generated service worker bundle (scripts/build-sw.ts from lib/offline/sw.ts).
    "public/sw.js",
    // Learner-facing files (starters, solutions, broken examples) are not app code.
    "content/**/*.{js,mjs,cjs,jsx,html,css}",
    "tests/fixtures/content/**/*.{js,mjs,cjs,jsx,html,css}",
  ]),
]);

export default eslintConfig;
