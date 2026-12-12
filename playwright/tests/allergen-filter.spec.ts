import type { Page } from "@playwright/test";
import { test, expect } from "../helpers/fixtures";
import { adlcFixture } from "../helpers/adlcFixtures";
import { ZIPS } from "../data/testData";
import type { App } from "../pages/app";
import { DIETARY_TAGS, type DietaryTag } from "../pages/menuPage";

// ADLC: .adlc/allergen-filter/ — each title ends with its layer, @P# and scenario id (@AL-xx)
// from allergen-filter.feature. `npm run adlc -- check allergen-filter` verifies the mapping.
//
// Product ids for the names used in the feature. The dietary table is the one approved in
// implementation-plan.md (seed); "every product in the catalog" is the recipe's totalProducts.
const P = {
  doctorBt: "doctor-bt", // Doctor BT
  guarana: "guarana", // Guaraná
  friesPlain: "fries-plain", // Plain BT French Fries
  friesLemon: "fries-lemon-pepper", // BT Fries — Lemon Pepper
  shakeChoc: "milkshake-chocolate", // Chocolate Milkshake
  shakeStraw: "milkshake-strawberry", // Strawberry Milkshake
  cheeseburguer: "cheeseburguer", // Cheeseburguer
  packTenders: "pack-tenders", // Pack of tenders
  comboTendersDrink: "combo-tenders-drink", // Tenders + Drink
  comboBaconFries: "combo-bacon-fries", // Cheeseburguer Bacon + Plain Fries
  comboSpicyShake: "combo-spicy-milkshake", // Spicy Tenders + Chocolate Milkshake
} as const;

const ALL_THREE = [P.doctorBt, P.guarana, P.friesPlain, P.friesLemon];
const VEGETARIAN = [...ALL_THREE, P.shakeChoc, P.shakeStraw];
const NO_INFO = [P.cheeseburguer, P.packTenders, P.comboTendersDrink];
const COMBOS = ["combo-tenders-cheeseburguer", P.comboBaconFries, P.comboSpicyShake, P.comboTendersDrink];

const EN = {
  label: { vegetarian: "Vegetarian", lactose_free: "Lactose free", gluten_free: "Gluten free" } as Record<DietaryTag, string>,
  empty: "No products match the filters.",
  oldEmpty: "No items in this category yet.",
  clear: "Clear filters",
};
const PT = {
  label: { vegetarian: "Vegetariano", lactose_free: "Sem lactose", gluten_free: "Sem glúten" } as Record<DietaryTag, string>,
  empty: "Nenhum produto atende aos filtros.",
  clear: "Limpar filtros",
};

const totalProducts = () => adlcFixture<number>("allergen-filter", "totalProducts");

/** The grid shows exactly these products: same count, each one visible. */
async function expectExactly(app: App, ids: readonly string[]) {
  await expect(app.menu.productCards).toHaveCount(ids.length);
  for (const id of ids) await expect(app.menu.productCard(id)).toBeVisible();
}

async function expectNoneShown(app: App, ids: readonly string[]) {
  for (const id of ids) await expect(app.menu.productCard(id)).toHaveCount(0);
}

async function expectBadges(app: App, id: string, tags: readonly DietaryTag[], labels = EN.label) {
  await expect(app.menu.dietaryBadges(id)).toHaveCount(tags.length);
  for (const tag of tags) await expect(app.menu.dietaryBadge(id, tag)).toHaveText(labels[tag]);
}

/** Serves /api/content with some products' `dietary` replaced (undefined = key removed). */
async function interceptCatalog(page: Page, changes: Record<string, unknown>) {
  await page.route("**/api/content", async (route) => {
    const response = await route.fetch();
    const body = await response.json();
    for (const product of body.products) {
      if (!(product.id in changes)) continue;
      const value = changes[product.id];
      if (value === undefined) delete product.dietary;
      else product.dietary = value;
    }
    await route.fulfill({ response, json: body });
  });
}

test.describe("Dietary restriction filter", () => {
  test("The three restrictions are offered as options I can turn on and off @ui @P2 @AL-01", async ({ app }) => {
    await app.gotoMenu();

    await expect(app.menu.dietaryFilter).toBeVisible();
    for (const tag of DIETARY_TAGS) {
      await expect(app.menu.dietaryFilterButton(tag)).toHaveText(EN.label[tag]);
      await expect(app.menu.dietaryFilterButton(tag)).toHaveAttribute("aria-pressed", "false");
    }

    await app.menu.dietaryFilterButton("vegetarian").click();
    await expect(app.menu.dietaryFilterButton("vegetarian")).toHaveAttribute("aria-pressed", "true");

    await app.menu.dietaryFilterButton("vegetarian").click();
    await expect(app.menu.dietaryFilterButton("vegetarian")).toHaveAttribute("aria-pressed", "false");
    await expect(app.menu.productCards).toHaveCount(totalProducts());
  });

  test("Vegetarian shows exactly the products marked vegetarian and no others @ui @P1 @AL-02", async ({ app }) => {
    await app.gotoMenu();

    await app.menu.setDietary("vegetarian", true);

    await expectExactly(app, VEGETARIAN);
    await expectNoneShown(app, [P.cheeseburguer, P.packTenders, ...COMBOS]);
  });

  test("Two restrictions show only the products that meet both @ui @P1 @AL-03", async ({ app }) => {
    await app.gotoMenu();

    await app.menu.setDietary("vegetarian", true);
    await app.menu.setDietary("lactose_free", true);
    await expectExactly(app, ALL_THREE);
    await expectNoneShown(app, [P.shakeChoc, P.shakeStraw]);

    await app.menu.setDietary("lactose_free", false);
    await expectExactly(app, VEGETARIAN);
  });

  test("Burgers plus Gluten free finds nothing and offers to clear the filters @ui @P1 @AL-04", async ({ app, page }) => {
    await app.gotoMenu();

    await app.menu.filterBy("burger");
    await app.menu.setDietary("gluten_free", true);

    await expect(app.menu.productCards).toHaveCount(0);
    await expect(page.getByText(EN.empty, { exact: true })).toBeVisible();
    await expect(page.getByText(EN.oldEmpty, { exact: true })).toHaveCount(0);
    await expect(app.menu.clearFiltersButton).toHaveText(EN.clear);
  });

  test("Clear filters turns off every restriction and removes the empty state @ui @P2 @AL-05", async ({ app, page }) => {
    await app.gotoMenu();
    await app.menu.filterBy("burger");
    await app.menu.setDietary("gluten_free", true);

    await app.menu.clearFiltersButton.click();

    for (const tag of DIETARY_TAGS) {
      await expect(app.menu.dietaryFilterButton(tag)).toHaveAttribute("aria-pressed", "false");
    }
    await expect(page.getByText(EN.empty, { exact: true })).toHaveCount(0);

    await app.menu.filterBy("all");
    await expect(app.menu.productCards).toHaveCount(totalProducts());
  });

  test("Turning off every restriction restores the full menu, including products without dietary info @ui @P2 @AL-06", async ({
    app,
  }) => {
    await app.gotoMenu();
    await app.menu.setDietary("vegetarian", true);
    await app.menu.setDietary("gluten_free", true);

    await app.menu.setDietary("vegetarian", false);
    await app.menu.setDietary("gluten_free", false);

    await expect(app.menu.productCards).toHaveCount(totalProducts());
    for (const id of [P.cheeseburguer, P.packTenders]) {
      await expect(app.menu.productCard(id)).toBeVisible();
      await expect(app.menu.dietaryBadges(id)).toHaveCount(0);
    }
  });

  test("Each card shows one badge per restriction the product meets @ui @P1 @AL-07", async ({ app }) => {
    await app.gotoMenu();
    await expect(app.menu.productCards).toHaveCount(totalProducts());

    await expectBadges(app, P.doctorBt, DIETARY_TAGS);
    await expectBadges(app, P.friesPlain, DIETARY_TAGS);
    await expectBadges(app, P.shakeChoc, ["vegetarian"]);
    await expectBadges(app, P.cheeseburguer, []);
  });

  test("Each restriction alone shows its exact set and none of the products without dietary info @ui @P1 @AL-08", async ({
    app,
  }) => {
    await app.gotoMenu();

    await app.menu.selectOnlyDietary("vegetarian");
    await expectExactly(app, VEGETARIAN);
    await expectNoneShown(app, NO_INFO);

    await app.menu.selectOnlyDietary("lactose_free");
    await expectExactly(app, ALL_THREE);
    await expectNoneShown(app, NO_INFO);

    await app.menu.selectOnlyDietary("gluten_free");
    await expectExactly(app, ALL_THREE);
    await expectNoneShown(app, NO_INFO);
  });

  test("Filter results and badges both match the restrictions declared in the menu data @ui @P1 @AL-09", async ({
    app,
    request,
  }) => {
    // The oracle is the menu data itself (critic round 1), not the screen.
    const res = await request.get("/api/content");
    expect(res.ok()).toBeTruthy();
    const { products } = (await res.json()) as { products: { id: string; dietary?: unknown }[] };
    const declaring = (tag: DietaryTag) =>
      products.filter((p) => Array.isArray(p.dietary) && p.dietary.includes(tag)).map((p) => p.id);

    await app.gotoMenu();
    await expect(app.menu.productCards).toHaveCount(totalProducts());

    for (const tag of DIETARY_TAGS) {
      const expected = declaring(tag);
      expect(expected.length, `no product declares ${tag} in /api/content`).toBeGreaterThan(0);
      const badged = app.menu.productGrid.getByTestId(`dietary-badge-${tag}`);
      await expect(badged).toHaveCount(expected.length);
      for (const id of expected) await expect(app.menu.dietaryBadge(id, tag)).toBeVisible();
    }

    for (const tag of DIETARY_TAGS) {
      await app.menu.selectOnlyDietary(tag);
      await expectExactly(app, declaring(tag));
    }
  });

  test("A combo does not inherit restrictions from the items it contains @ui @P1 @AL-10", async ({ app }) => {
    await app.gotoMenu();

    await app.menu.setDietary("gluten_free", true);
    await expectExactly(app, ALL_THREE);
    await expectNoneShown(app, [P.comboBaconFries, P.comboTendersDrink]);

    await app.menu.selectOnlyDietary("vegetarian");
    await expect(app.menu.productCards).toHaveCount(VEGETARIAN.length);
    await expectNoneShown(app, [P.comboSpicyShake]);

    await app.menu.selectOnlyDietary();
    await expect(app.menu.productCards).toHaveCount(totalProducts());
    for (const id of COMBOS) await expect(app.menu.dietaryBadges(id)).toHaveCount(0);
  });

  test("Restrictions combine with the category and the search @ui @P2 @AL-11", async ({ app }) => {
    await app.gotoMenu();

    await app.menu.filterBy("side");
    await app.menu.setDietary("vegetarian", true);
    await expectExactly(app, [P.friesPlain, P.friesLemon, P.shakeChoc, P.shakeStraw]);

    await app.menu.setDietary("lactose_free", true);
    await expectExactly(app, [P.friesPlain, P.friesLemon]);

    await app.menu.searchFor("lemon");
    await expectExactly(app, [P.friesLemon]);
  });

  test("A search that no restricted product matches shows the empty state @ui @P3 @AL-12", async ({ app, page }) => {
    await app.gotoMenu();

    await app.menu.setDietary("vegetarian", true);
    await app.menu.searchFor("burger");

    await expect(app.menu.productCards).toHaveCount(0);
    await expect(page.getByText(EN.empty, { exact: true })).toBeVisible();
    await expect(page.getByText(EN.oldEmpty, { exact: true })).toHaveCount(0);
    await expect(app.menu.clearFiltersButton).toHaveText(EN.clear);
  });

  test("The restriction choice is not remembered after a reload @ui @P2 @AL-13", async ({ app }) => {
    await app.gotoMenu();
    await app.menu.setDietary("vegetarian", true);
    await expect(app.menu.productCards).toHaveCount(VEGETARIAN.length);

    await app.reloadToMenu();

    await expect(app.menu.productCards).toHaveCount(totalProducts());
    for (const tag of DIETARY_TAGS) {
      await expect(app.menu.dietaryFilterButton(tag)).toHaveAttribute("aria-pressed", "false");
    }
  });

  test("Restriction labels, badges and empty state follow the Brazilian locale @ui @P3 @AL-14", async ({ app, page }) => {
    // The locale is set on mount from the session's delivery, so the delivery is stored first.
    // page.request shares the browser context's session cookie.
    const saved = await page.request.post("/api/delivery", {
      data: { zipCode: ZIPS.saoPaulo.zip, countryCode: ZIPS.saoPaulo.country },
    });
    expect(saved.ok(), await saved.text()).toBeTruthy();
    await app.gotoMenu();

    for (const tag of DIETARY_TAGS) {
      await expect(app.menu.dietaryFilterButton(tag)).toHaveText(PT.label[tag]);
    }
    await expectBadges(app, P.doctorBt, DIETARY_TAGS, PT.label);

    await app.menu.filterBy("burger");
    await app.menu.setDietary("gluten_free", true);
    await expect(page.getByText(PT.empty, { exact: true })).toBeVisible();
    await expect(app.menu.clearFiltersButton).toHaveText(PT.clear);
  });

  test("The filter and badges follow the menu data, not values fixed on screen @ui @P2 @AL-16", async ({ app, page }) => {
    await interceptCatalog(page, { [P.cheeseburguer]: ["gluten_free"] });
    await app.gotoMenu();

    await app.menu.setDietary("gluten_free", true);

    await expect(app.menu.productCard(P.cheeseburguer)).toBeVisible();
    await expectBadges(app, P.cheeseburguer, ["gluten_free"]);
  });

  // blocked: 2026-12-12 awaiting PO decision on scope of "Clear filters" (implementation-plan.md, Riscos)
  test.fixme("Clear filters also resets the category to All and empties the search @ui @P2 @AL-17", async ({ app }) => {
    await app.gotoMenu();
    await app.menu.filterBy("burger");
    await app.menu.searchFor("cheese");
    await app.menu.setDietary("gluten_free", true);

    await app.menu.clearFiltersButton.click();

    await expect(app.menu.filterButton("all")).toHaveAttribute("aria-pressed", "true");
    // The plan lets the search field close when it is emptied from outside; either way it holds no text.
    if (await app.menu.searchInput.isVisible()) await expect(app.menu.searchInput).toHaveValue("");
    await expect(app.menu.productCards).toHaveCount(totalProducts());
  });

  test("Missing or malformed dietary data never counts as meeting a restriction, while a combo's own declaration does @ui @P1 @AL-18", async ({
    app,
    page,
  }) => {
    // The Guaraná row (the text "gluten_free", not a list) guards against a substring `includes`
    // on a string, which would wrongly accept it as gluten free.
    await interceptCatalog(page, {
      [P.doctorBt]: null,
      [P.guarana]: "gluten_free",
      [P.friesPlain]: ["gluten-free", "GLUTEN_FREE"],
      [P.packTenders]: undefined,
      [P.comboTendersDrink]: ["lactose_free"],
    });
    await app.gotoMenu();
    const malformed = [P.doctorBt, P.guarana, P.friesPlain, P.packTenders];

    for (const id of malformed) await expect(app.menu.dietaryBadges(id)).toHaveCount(0);

    await app.menu.selectOnlyDietary("vegetarian");
    await expectExactly(app, [P.friesLemon, P.shakeChoc, P.shakeStraw]);
    await expectNoneShown(app, [P.comboTendersDrink]);

    await app.menu.selectOnlyDietary("lactose_free");
    await expectExactly(app, [P.friesLemon, P.comboTendersDrink]);
    await expectBadges(app, P.comboTendersDrink, ["lactose_free"]);

    await app.menu.selectOnlyDietary("gluten_free");
    await expectExactly(app, [P.friesLemon]);
    await expectNoneShown(app, [P.comboTendersDrink]);

    await app.menu.selectOnlyDietary();
    for (const id of malformed) await expect(app.menu.productCard(id)).toBeVisible();
  });
});
