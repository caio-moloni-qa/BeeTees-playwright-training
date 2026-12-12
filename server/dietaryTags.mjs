// ADLC allergen-filter: dietary restrictions a product can declare (BR-1), in canonical order.
export const DIETARY_TAGS = ["vegetarian", "lactose_free", "gluten_free"];

/**
 * What the API exposes as `dietary`. Anything that is not a list becomes [] ("meets none",
 * BR-6 / H-1); unknown and duplicate values are dropped (H-2); the result is in canonical order.
 */
export function normalizeDietaryTags(raw) {
  if (!Array.isArray(raw)) return [];
  return DIETARY_TAGS.filter((tag) => raw.includes(tag));
}
