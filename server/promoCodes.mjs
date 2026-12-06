/**
 * Promo codes — server-side source of truth (ADLC promo-codes, plan Q-1 = b).
 * The client keeps no copy: it asks /api/promo/validate, and /api/orders re-runs this.
 * Codes are fixed in the application (managing them is out of scope).
 */
export const PROMO_CODES = Object.freeze([
  { code: "WELCOME10", type: "percent", value: 10 },
  { code: "SAVE5", type: "fixed", value: 5, minOrderUsd: 15 },
  { code: "BEETEES2024", type: "percent", value: 20, expiresAt: "2025-01-01T00:00:00Z" },
]);

const cents = (n) => Math.round(n * 100) / 100;

/**
 * Evaluates `rawCode` against an item subtotal. Tip and donation are deliberately not
 * parameters: they are never discounted (BR-2).
 *
 * @returns {{ ok: true, code: string, discountUsd: number }
 *         | { ok: false, error: "promoInvalid" | "promoExpired" }
 *         | { ok: false, error: "promoBelowMinimum", minOrderUsd: number }}
 */
export function evaluatePromo(rawCode, subtotalUsd, now, overrides = {}) {
  const code = typeof rawCode === "string" ? rawCode.trim().toUpperCase() : "";
  const base = code ? PROMO_CODES.find((p) => p.code === code) : undefined;
  if (!base) {
    return { ok: false, error: "promoInvalid" };
  }
  const promo = { ...base, ...(overrides[code] ?? {}) };

  if (promo.expiresAt && new Date(promo.expiresAt) <= now) {
    return { ok: false, error: "promoExpired" };
  }
  if (promo.minOrderUsd && subtotalUsd < promo.minOrderUsd) {
    return { ok: false, error: "promoBelowMinimum", minOrderUsd: promo.minOrderUsd };
  }

  const raw = promo.type === "percent" ? (subtotalUsd * promo.value) / 100 : promo.value;
  // Never more than the subtotal, so the total can't go negative (BR-4).
  const discountUsd = cents(Math.min(raw, subtotalUsd));
  return { ok: true, code: promo.code, discountUsd };
}
