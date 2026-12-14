import { defineConfig } from "vitest/config";
import { fileURLToPath } from "node:url";

/**
 * Feature-local test config. The root vitest config only includes tests/**,
 * and feature branches must not edit shared config, so run the Feature 2
 * suite with:
 *   npx vitest run --config features/feature-2/vitest.config.mts
 */
export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("../..", import.meta.url)),
    },
  },
  test: {
    environment: "node",
    include: ["features/feature-2/tests/**/*.test.ts"],
    testTimeout: 20_000,
  },
});
