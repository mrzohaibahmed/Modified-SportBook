import { defineConfig } from "vitest/config";
import path from "path";
import { fileURLToPath } from "url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));

export default defineConfig({
  test: {
    environment: "node",
    setupFiles: ["./tests/setup.js"],
    testTimeout: 30000,
    hookTimeout: 60000,
    // All test files share one worker process AND one module registry so
    // they share a single in-memory MongoDB connection (started once in
    // tests/setup.js, cached via lib/mongodb.js's global.mongoose the same
    // way it is in production) instead of each file re-importing a fresh,
    // disconnected mongoose instance.
    fileParallelism: false,
    pool: "forks",
    isolate: false,
  },
  resolve: {
    alias: {
      "@": path.resolve(__dirname, "."),
    },
  },
});
