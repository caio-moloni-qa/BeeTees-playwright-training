import { test, expect } from "../helpers/fixtures";
import { ZIPS } from "../data/testData";

// Developer test plan: .adlc/allergen-filter/implementation-plan.md, slices 3-4 (DT-09..DT-11).
// The acceptance suite (allergen-filter.spec.ts, @AL-xx) covers each rule; these are the
// developer's guards for the components.

test("DT-09 the three toggles switch aria-pressed and narrow the menu 6 → 4 → 6", async ({ app }) => {
  await app.gotoMenu();
  const veg = app.menu.dietaryFilterButton("vegetarian");
  const lf = app.menu.dietaryFilterButton("lactose_free");

  for (const tag of ["vegetarian", "lactose_free", "gluten_free"] as const) {
    await expect(app.menu.dietaryFilterButton(tag)).toHaveAttribute("aria-pressed", "false");
  }

  await veg.click();
  await expect(veg).toHaveAttribute("aria-pressed", "true");
  await expect(app.menu.productCards).toHaveCount(6);

  await lf.click();
  await expect(lf).toHaveAttribute("aria-pressed", "true");
  await expect(app.menu.productCards).toHaveCount(4);

  await lf.click();
  await expect(lf).toHaveAttribute("aria-pressed", "false");
  await expect(app.menu.productCards).toHaveCount(6);
});

test("DT-10 empty state with Clear filters resets everything, and a reload forgets the restrictions", async ({
  app,
  page,
}) => {
  await app.gotoMenu();
  await app.menu.filterBy("burger");
  await app.menu.setDietary("gluten_free", true);

  await expect(app.menu.productCards).toHaveCount(0);
  await expect(page.getByText("No products match the filters.", { exact: true })).toBeVisible();
  await expect(page.getByText("No items in this category yet.", { exact: true })).toHaveCount(0);

  await app.menu.clearFiltersButton.click();
  await expect(app.menu.productCards).toHaveCount(16);
  await expect(app.menu.filterButton("all")).toHaveAttribute("aria-pressed", "true");
  for (const tag of ["vegetarian", "lactose_free", "gluten_free"] as const) {
    await expect(app.menu.dietaryFilterButton(tag)).toHaveAttribute("aria-pressed", "false");
  }

  await app.menu.setDietary("vegetarian", true);
  await expect(app.menu.productCards).toHaveCount(6);
  await app.reloadToMenu();
  await expect(app.menu.productCards).toHaveCount(16);
  await expect(app.menu.dietaryFilterButton("vegetarian")).toHaveAttribute("aria-pressed", "false");
});

test("DT-11 cards show one badge per declared restriction, in Portuguese for a BR session, and the spicy badge is untouched", async ({
  app,
  page,
}) => {
  const saved = await page.request.post("/api/delivery", {
    data: { zipCode: ZIPS.saoPaulo.zip, countryCode: ZIPS.saoPaulo.country },
  });
  expect(saved.ok()).toBeTruthy();
  await app.gotoMenu();

  await expect(app.menu.dietaryBadges("doctor-bt")).toHaveText(["Vegetariano", "Sem lactose", "Sem glúten"]);
  await expect(app.menu.dietaryBadges("fries-plain")).toHaveCount(3);
  await expect(app.menu.dietaryBadges("milkshake-chocolate")).toHaveText(["Vegetariano"]);
  await expect(app.menu.dietaryBadges("cheeseburguer")).toHaveCount(0);
  await expect(app.menu.productBadge("cheeseburguer")).toHaveCount(0);
  await expect(app.menu.productBadge("doctor-bt")).toHaveCount(0);
});
