import { defineConfig } from "vitest/config";

// Set here so both the global setup and the test workers see the test database, never the development one.
process.env.DATABASE_URL = process.env.TEST_DATABASE_URL ?? "postgres://localhost:5432/vacation_test";
process.env.JWT_SECRET = "test-only-secret-never-used-outside-the-test-suite";

export default defineConfig({
  test: {
    include: ["tests/**/*.test.ts"],
    globalSetup: "tests/support/globalSetup.ts",
    // Every file shares one database.
    fileParallelism: false,
  },
});
