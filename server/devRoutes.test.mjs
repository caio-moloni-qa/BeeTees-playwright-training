import { describe, expect, it } from "vitest";
import { devRoutesEnabled } from "./devRoutes.mjs";

// Developer test plan: .adlc/password-reset/implementation-plan.md (DT-07, threat T-6).

describe("devRoutesEnabled", () => {
  it("DT-07 is on only for ADLC_DEV_ROUTES exactly '1'", () => {
    expect(devRoutesEnabled({ ADLC_DEV_ROUTES: "1" })).toBe(true);
    for (const value of [undefined, "", "0", "true", "yes", "1 ", "on"]) {
      expect(devRoutesEnabled({ ADLC_DEV_ROUTES: value }), String(value)).toBe(false);
    }
    expect(devRoutesEnabled({})).toBe(false);
  });
});
