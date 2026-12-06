import { defineConfig } from "vitest/config";

// Unit layer of the ADLC developer test plans (DT-xx). Kept to src/ so Vitest never
// collects the Playwright specs in playwright/.
export default defineConfig({
  test: {
    include: ["src/**/*.test.ts"],
    environment: "node",
  },
});
