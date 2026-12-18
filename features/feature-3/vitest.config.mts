import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

/**
 * Feature-local test config (Feature 3 must not edit the root vitest config).
 * Run with:
 *   npx vitest run --config features/feature-3/vitest.config.mts
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("../..", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["features/feature-3/tests/**/*.test.ts"],
    testTimeout: 20_000,
  },
});
