import { defineConfig } from "vitest/config";

// Unit layer of the ADLC developer test plans (DT-xx). Client code in src/, server code in
// server/. Never collects the Playwright specs in playwright/.
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts", "server/**/*.test.mjs"],
    environment: "node",
  },
});
