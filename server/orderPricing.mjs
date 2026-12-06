import { evaluatePromo } from "./promoCodes.mjs";

/**
 * Prices an order from catalog prices only (ADLC promo-codes, threats T-1..T-4).
 * Client-supplied totals and unit prices are ignored; malformed lines are rejected.
 */
export const MAX_LINES = 50;
export const MAX_QUANTITY = 99;

const cents = (n) => Math.round(n * 100) / 100;

/**
 * @param {unknown} rawLines client lines; only productId, quantity and customizationSummary are read
 * @param {Map<string, number>} priceById catalog prices
 * @param {string | undefined} promoCode
 * @param {Date} now
 */
export function priceOrder(rawLines, priceById, promoCode, now) {
  if (!Array.isArray(rawLines) || rawLines.length === 0 || rawLines.length > MAX_LINES) {
    return { ok: false, error: `An order needs 1 to ${MAX_LINES} lines` };
  }
  const lines = [];
  for (const raw of rawLines) {
    const productId = typeof raw?.productId === "string" ? raw.productId : "";
    const quantity = raw?.quantity;
    if (!priceById.has(productId)) {
      return { ok: false, error: "Unknown product" };
    }
    if (!Number.isInteger(quantity) || quantity < 1 || quantity > MAX_QUANTITY) {
      return { ok: false, error: `Quantity must be a whole number from 1 to ${MAX_QUANTITY}` };
    }
    const summary = Array.isArray(raw.customizationSummary)
      ? raw.customizationSummary.filter((s) => typeof s === "string").slice(0, 20)
      : [];
    lines.push({ productId, quantity, unitPriceUsd: priceById.get(productId), customizationSummary: summary });
  }

  const subtotalUsd = cents(lines.reduce((sum, l) => sum + l.unitPriceUsd * l.quantity, 0));
  let discountUsd = 0;
  let code = null;
  if (typeof promoCode === "string" && promoCode.trim()) {
    const promo = evaluatePromo(promoCode, subtotalUsd, now);
    if (!promo.ok) {
      return { ok: false, error: promo.error, minOrderUsd: promo.minOrderUsd };
    }
    discountUsd = promo.discountUsd;
    code = promo.code;
  }
  return { ok: true, lines, subtotalUsd, discountUsd, promoCode: code, totalUsd: cents(subtotalUsd - discountUsd) };
}
