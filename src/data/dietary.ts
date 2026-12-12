import type { DietaryTag, Product } from "../types/product";
import type { MenuFilter } from "../stores/uiStore";
import type { TranslationKey } from "../i18n/locale";

// ADLC allergen-filter: the single source for both the filter (BR-2, BR-3) and the badges
// (BR-4), so the two can never disagree (hazard H-4).

/** Canonical order: badges are always shown vegetarian → lactose free → gluten free. */
export const DIETARY_TAGS: readonly DietaryTag[] = ["vegetarian", "lactose_free", "gluten_free"];

/** Label shared by the filter toggle and the card badge of each restriction. */
export const DIETARY_LABEL_KEY: Record<DietaryTag, TranslationKey> = {
  vegetarian: "dietaryVegetarian",
  lactose_free: "dietaryLactoseFree",
  gluten_free: "dietaryGlutenFree",
};

export type MenuFilters = { category: MenuFilter; search: string; dietary: readonly DietaryTag[] };

/**
 * BR-6: only an explicit entry in a real list counts. Absent, null, a string (where
 * `includes` would match a substring), an object or a misspelled value never meets anything.
 */
function declaredTags(product: Product): readonly unknown[] {
  const raw: unknown = product.dietary;
  return Array.isArray(raw) ? raw : [];
}

export function meetsDietary(product: Product, tags: readonly DietaryTag[]): boolean {
  const declared = declaredTags(product);
  return tags.every((tag) => declared.includes(tag));
}

export function dietaryBadges(product: Product): DietaryTag[] {
  return DIETARY_TAGS.filter((tag) => meetsDietary(product, [tag]));
}

/**
 * Category ∩ search ∩ restrictions (BR-3), keeping the input order. `searchText` returns the
 * already-lowercased text to search in (localized name + description), injected by the page so
 * this function stays pure. `search` is expected lowercased, as the ui store keeps it.
 */
export function filterMenu(
  products: readonly Product[],
  filters: MenuFilters,
  searchText: (p: Product) => string,
): Product[] {
  return products.filter(
    (p) =>
      (filters.category === "all" || p.category === filters.category) &&
      (!filters.search || searchText(p).includes(filters.search)) &&
      meetsDietary(p, filters.dietary),
  );
}
