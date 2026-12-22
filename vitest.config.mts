import { fileURLToPath } from "url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  // tsconfig.json sets jsx:"preserve" for Next.js, but vitest/vite need an
  // explicit transform. The oxc option overrides the tsconfig value so JSX in
  // source files and test files is compiled to React.createElement calls.
  // runtime:"automatic" matches Next.js's own JSX transform (no React import needed).
  oxc: {
    jsx: { runtime: "automatic" },
  },
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./", import.meta.url)),
    },
  },
  test: {
    // Unit tests cover lib/, components/, hooks/, app/, scripts/, and the root
    // middleware. Playwright owns e2e/.
    include: [
      "lib/**/*.test.ts",
      "components/**/*.test.ts",
      "components/**/*.test.tsx",
      "hooks/**/*.test.ts",
      "hooks/**/*.test.tsx",
      "app/**/*.test.ts",
      "app/**/*.test.tsx",
      "scripts/**/*.test.ts",
      "middleware.test.ts",
    ],
    environment: "node",
    setupFiles: ["./vitest.setup.ts"],
    env: {
      NEXT_PUBLIC_CONTRACT_ID: "CAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAAD2KM",
    },
    coverage: {
      provider: "v8",
      reporter: ["text", "html", "lcov", "json-summary"],
      reportsDirectory: "./coverage",
      // Deliberately low starting floor; raise it as untested files get covered.
      thresholds: { lines: 20, functions: 20, branches: 20, statements: 20 },
      include: ["lib/**/*.ts", "lib/**/*.tsx", "components/**/*.ts", "components/**/*.tsx", "hooks/**/*.ts", "hooks/**/*.tsx", "app/**/*.ts", "app/**/*.tsx", "scripts/**/*.{js,mjs,ts}", "middleware.ts"],
      exclude: ["**/*.test.ts", "**/*.test.tsx", "**/*.d.ts"],
    },
  },
});
