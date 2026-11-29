/**
 * Global setup — runs ONCE before all test workers start (in a separate process).
 *
 * Responsibilities:
 *  1. Load .env.test so DATABASE_URL_TEST is available.
 *  2. Run Prisma migrations against the test database.
 *
 * This file must NOT import src/ modules directly because it runs before
 * the test-worker environment (setupFiles) is configured.
 */
import { execSync } from "child_process";
import path from "path";
import dotenv from "dotenv";

export async function setup(): Promise<void> {
  // Load .env.test explicitly (this process does not go through setupFiles)
  dotenv.config({ path: path.resolve(process.cwd(), ".env.test") });

  const testUrl = process.env.DATABASE_URL_TEST;
  if (!testUrl) {
    throw new Error(
      "[test global-setup] DATABASE_URL_TEST is not set.\n" +
        "Copy .env.test.example to .env.test and fill in your test database URL."
    );
  }

  console.log("[test global-setup] Syncing test database schema with prisma db push...");
  try {
    execSync("npx prisma db push --force-reset --skip-generate --accept-data-loss", {
      stdio: "inherit",
      env: { ...process.env, DATABASE_URL: testUrl },
    });
    console.log("[test global-setup] Schema sync complete.");
  } catch (err) {
    throw new Error(`[test global-setup] Schema sync failed: ${err}`);
  }
}
