import { describe, expect, it } from "vitest";
import { evaluatePromo } from "./promoCodes.mjs";

// Developer test plan: .adlc/promo-codes/implementation-plan.md, slice 1 (DT-01..DT-04).

const NOW = new Date("2026-12-06T12:00:00Z");

describe("evaluatePromo", () => {
  it("DT-01 codes are trimmed and case-insensitive", () => {
    const a = evaluatePromo(" welcome10 ", 20, NOW);
    const b = evaluatePromo("WELCOME10", 20, NOW);
    expect(a).toEqual(b);
    expect(a).toMatchObject({ ok: true, code: "WELCOME10" });
  });

  it("DT-02 a percentage discount is rounded to cents and depends only on the item subtotal", () => {
    expect(evaluatePromo("WELCOME10", 23.97, NOW)).toMatchObject({ ok: true, discountUsd: 2.4 });
    expect(evaluatePromo("WELCOME10", 3.49, NOW)).toMatchObject({ ok: true, discountUsd: 0.35 });
    // The signature takes no tip or donation: they can't be discounted (BR-2).
    expect(evaluatePromo.length).toBe(3);
  });

  it("DT-03 a fixed code needs its minimum and never discounts more than the subtotal", () => {
    expect(evaluatePromo("SAVE5", 14.99, NOW)).toEqual({ ok: false, error: "promoBelowMinimum", minOrderUsd: 15 });
    expect(evaluatePromo("SAVE5", 15, NOW)).toMatchObject({ ok: true, discountUsd: 5 });
    // BR-4 through the engine's clamp: the discount is capped at the subtotal.
    expect(evaluatePromo("SAVE5", 15, NOW, { SAVE5: { minOrderUsd: 0 } }).discountUsd).toBe(5);
    expect(evaluatePromo("SAVE5", 3, NOW, { SAVE5: { minOrderUsd: 0 } })).toMatchObject({ ok: true, discountUsd: 3 });
  });

  it("DT-04 unknown, empty and expired codes give distinct errors", () => {
    expect(evaluatePromo("NOPE123", 20, NOW)).toEqual({ ok: false, error: "promoInvalid" });
    expect(evaluatePromo("   ", 20, NOW)).toEqual({ ok: false, error: "promoInvalid" });
    expect(evaluatePromo("BEETEES2024", 20, NOW)).toEqual({ ok: false, error: "promoExpired" });
  });
});
