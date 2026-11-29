import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    environment: "node",
    globals: false,
    globalSetup: ["./tests/setup/global-setup.ts"],
    setupFiles: ["./tests/setup/setup-env.ts"],
    testTimeout: 30_000,
    hookTimeout: 30_000,
    // Run all test files sequentially in a single forked process.
    // This avoids Prisma connection pool issues and DB state conflicts.
    pool: "forks",
    reporters: ["verbose"],
    coverage: {
      provider: "v8",
      reporter: ["text", "html"],
      include: ["src/**/*.ts"],
      exclude: ["src/server.ts", "src/prisma.ts", "src/**/*.d.ts"],
    },
  },
});
