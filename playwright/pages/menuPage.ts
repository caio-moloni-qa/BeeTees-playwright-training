import { expect, type Locator, type Page } from "@playwright/test";
import type { MenuFilter } from "../../src/stores/uiStore";
import { Header } from "./header";

export const DIETARY_TAGS = ["vegetarian", "lactose_free", "gluten_free"] as const;
export type DietaryTag = (typeof DIETARY_TAGS)[number];

export class MenuPage {
  readonly header: Header;
  readonly productGrid: Locator;
  readonly productCards: Locator;
  readonly productImages: Locator;
  readonly categoryFilter: Locator;
  readonly promoBanner: Locator;
  readonly searchToggle: Locator;
  readonly searchInput: Locator;
  readonly searchClose: Locator;
  readonly hungerButton: Locator;

  constructor(private readonly page: Page) {
    this.header = new Header(page);
    this.productGrid = page.getByTestId("product-grid");
    this.productCards = this.productGrid.locator(".product-card");
    this.productImages = this.productGrid.getByTestId("product-image");
    this.categoryFilter = page.getByTestId("menu-category-filter");
    this.promoBanner = page.getByTestId("promo-banner");
    this.searchToggle = page.getByTestId("menu-search-toggle");
    this.searchInput = page.getByTestId("menu-search");
    this.searchClose = page.getByTestId("menu-search-close");
    this.hungerButton = page.getByTestId("hunger-button");
  }

  async goto(): Promise<void> {
    await this.page.goto("/");
  }

  filterButton(filter: MenuFilter): Locator {
    return this.page.getByTestId(`menu-category-filter-${filter}`);
  }

  async filterBy(filter: MenuFilter): Promise<void> {
    await this.filterButton(filter).click();
  }

  productCard(productId: string): Locator {
    return this.productGrid.locator(`[data-product-id="${productId}"]`);
  }

  productName(card: Locator): Locator {
    return card.locator(".product-card__name");
  }

  productDescription(card: Locator): Locator {
    return card.locator(".product-card__desc");
  }

  productPrice(card: Locator): Locator {
    return card.locator(".product-card__price");
  }

  productPrices(): Locator {
    return this.productGrid.locator(".product-card__price");
  }

  productImage(card: Locator): Locator {
    return card.getByTestId("product-image");
  }

  productBadge(productId: string): Locator {
    return this.productCard(productId).locator(".product-card__badge");
  }

  /**
   * The card element only. `productCard(id)` also matches the card's add-to-cart button (it
   * carries the same data-product-id), which breaks strict-mode assertions like toBeVisible.
   */
  cardFor(productId: string): Locator {
    return this.productGrid.locator(`.product-card[data-product-id="${productId}"]`);
  }

  // ADLC allergen-filter: test ids and classes fixed in .adlc/allergen-filter/implementation-plan.md
  get dietaryFilter(): Locator {
    return this.page.getByTestId("menu-dietary-filter");
  }

  dietaryFilterButton(tag: DietaryTag): Locator {
    return this.page.getByTestId(`menu-dietary-filter-${tag}`);
  }

  /** Turns the restriction on or off, whatever its current state. */
  async setDietary(tag: DietaryTag, on: boolean): Promise<void> {
    const button = this.dietaryFilterButton(tag);
    await expect(button, `restriction option "${tag}" is not on the menu`).toBeVisible();
    if (((await button.getAttribute("aria-pressed")) === "true") !== on) await button.click();
  }

  /** Leaves exactly the given restrictions selected (none for an empty list). */
  async selectOnlyDietary(...tags: DietaryTag[]): Promise<void> {
    for (const tag of DIETARY_TAGS) await this.setDietary(tag, tags.includes(tag));
  }

  /** Restriction badges on one card. Not `.product-card__badge`, which is the spicy badge. */
  dietaryBadges(productId: string): Locator {
    return this.productCard(productId).locator(".product-card__dietary-badge");
  }

  dietaryBadge(productId: string, tag: DietaryTag): Locator {
    return this.productCard(productId).getByTestId(`dietary-badge-${tag}`);
  }

  get allDietaryBadges(): Locator {
    return this.productGrid.locator(".product-card__dietary-badge");
  }

  get clearFiltersButton(): Locator {
    return this.page.getByTestId("menu-clear-filters");
  }

  promoSlide(promoId: string): Locator {
    return this.page.getByTestId(`promo-slide-${promoId}`);
  }

  async allProductPricesText(): Promise<string[]> {
    return this.productPrices().allTextContents();
  }

  async addProduct(productId: string): Promise<void> {
    await this.productCard(productId).getByTestId("add-to-cart").click();
  }

  async addProductWithDefaultCustomization(productId: string): Promise<void> {
    await this.addProduct(productId);
    await this.page.getByTestId("customizer-add-to-cart").click();
  }

  async openSearch(): Promise<void> {
    await this.searchToggle.click();
  }

  async searchFor(query: string): Promise<void> {
    await this.openSearch();
    await this.searchInput.fill(query);
  }

  async openHungerMeter(): Promise<void> {
    await this.hungerButton.click();
  }
}
