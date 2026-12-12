import type { Locale } from "../i18n/locale";

export type ProductCategory = "burger" | "tenders" | "combo" | "drink" | "side";

/** Dietary restrictions a product can declare (ADLC allergen-filter, BR-1). */
export type DietaryTag = "vegetarian" | "lactose_free" | "gluten_free";

export type ProductTranslation = {
  name: string;
  shortName: string;
  description: string;
};

export type Product = {
  id: string;
  name: string;
  shortName: string;
  description: string;
  /** Public URL path (Vite `public/`), e.g. `/images/products/cheeseburguer.png`. */
  imageSrc: string;
  /** Price in USD for display (training app — not a billing engine). */
  priceUsd: number;
  /** Estimated calories for the default product, before customizations. */
  caloriesKcal: number;
  category: ProductCategory;
  spicy: boolean;
  /**
   * Restrictions this product meets. Optional on purpose: absent, null or malformed data
   * means "meets none" (BR-6), and the code must handle that.
   */
  dietary?: DietaryTag[] | null;
  translations?: Partial<Record<Locale, ProductTranslation>>;
};
