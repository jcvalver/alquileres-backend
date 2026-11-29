/**
 * Setup file — runs in EACH test worker before test files are imported.
 *
 * Critical ordering guarantee (Vitest):
 *   setupFiles run → test file imports are resolved → app.ts is imported
 *
 * Therefore, setting DATABASE_URL here ensures that when app.ts calls
 * dotenv.config() (which does NOT override already-set variables), the
 * test database URL is preserved throughout the entire test run.
 */
import path from "path";
import dotenv from "dotenv";

// Load .env.test — must happen before any src/ module is imported
dotenv.config({ path: path.resolve(process.cwd(), ".env.test") });

const testUrl = process.env.DATABASE_URL_TEST;
if (!testUrl) {
  throw new Error(
    "[test setup-env] DATABASE_URL_TEST is not set.\n" +
      "Copy .env.test.example to .env.test and fill in your test database URL."
  );
}

// Redirect DATABASE_URL to the test database BEFORE app.ts or prisma.ts are imported
process.env.DATABASE_URL = testUrl;
process.env.NODE_ENV = "test";
process.env.STORAGE_PROVIDER = "local";

// BigInt serialization — mirrors app.ts so responses are consistent in tests
declare global {
  interface BigInt {
    toJSON(): string;
  }
}
// eslint-disable-next-line no-extend-native
BigInt.prototype.toJSON = function () {
  return this.toString();
};
