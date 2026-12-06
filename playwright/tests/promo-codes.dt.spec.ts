import { test, expect } from "../helpers/fixtures";
import { ZIPS } from "../data/testData";

// Developer test plan: .adlc/promo-codes/implementation-plan.md, slice 3 (DT-08).
// The acceptance suite (promo-codes.spec.ts, @PC-xx) covers each rule on its own; this one
// walks the whole widget lifecycle in one pass, as the developer's guard for the component.

test("DT-08 the promo widget goes empty → applied → removed, one code at a time", async ({ app }) => {
  await app.gotoMenu();
  await app.saveLocation(ZIPS.newYork.zip, ZIPS.newYork.country);
  await app.addToCart("cheeseburguer");
  await app.header.openCart();
  await app.goToCheckout();
  const original = await app.checkout.total.textContent();

  await expect(app.checkout.promoApply).toBeDisabled();
  await app.checkout.promoInput.press("Enter"); // submitting an empty form does nothing
  await expect(app.checkout.promoError).toHaveCount(0);

  await app.checkout.promoInput.fill("welcome10");
  await app.checkout.promoInput.press("Enter");
  await expect(app.checkout.promoApplied).toContainText("WELCOME10");
  await expect(app.checkout.promoInput).toHaveCount(0);
  await expect(app.checkout.total).not.toHaveText(original ?? "");

  await app.checkout.promoRemove.click();
  await expect(app.checkout.total).toHaveText(original ?? "");
  await expect(app.checkout.promoInput).toHaveValue("");
});
