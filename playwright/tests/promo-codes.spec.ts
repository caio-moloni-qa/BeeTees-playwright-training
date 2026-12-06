import { test, expect } from "../helpers/fixtures";
import { ZIPS } from "../data/testData";
import { adlcFixture } from "../helpers/adlcFixtures";
import { cents, money } from "../helpers/api";

// ADLC: .adlc/promo-codes/ — titles end with @layer @P# @PC-xx from promo-codes.feature.
// Prices come from the recipe fixture, never hardcoded.

const CHEESEBURGUER = "cheeseburguer";

test.describe("Promo codes at checkout", () => {
  let price: number;

  test.beforeEach(async ({ app }) => {
    price = adlcFixture<number>("promo-codes", "cheeseburguerPriceUsd");
    await app.gotoMenu();
    await app.saveLocation(ZIPS.newYork.zip, ZIPS.newYork.country);
    await app.addToCart(CHEESEBURGUER);
    await app.header.openCart();
    await app.goToCheckout();
    await expect(app.checkout.subtotal).toHaveText(new RegExp(price.toFixed(2).replace(".", "\\.")));
  });

  test("A valid percentage code recalculates the total and confirms the code @ui @P1 @PC-01", async ({ app }) => {
    const before = money(await app.checkout.total.textContent());

    await app.checkout.applyPromo("WELCOME10");

    await expect(app.checkout.promoApplied).toContainText("WELCOME10");
    const discount = cents(price * 0.1);
    await expect.poll(async () => money(await app.checkout.discountAmount.textContent())).toBe(discount);
    await expect.poll(async () => money(await app.checkout.total.textContent())).toBe(cents(before - discount));
  });

  test("A percentage code discounts the items only, not the tip or the donation @ui @P1 @PC-08", async ({ app }) => {
    await app.checkout.chooseTip(15);
    await app.checkout.chooseFixedDonation(2);
    const tipBefore = await app.checkout.tipAmount.textContent();
    const donationBefore = await app.checkout.donationAmount.textContent();

    await app.checkout.applyPromo("WELCOME10");

    await expect.poll(async () => money(await app.checkout.discountAmount.textContent())).toBe(cents(price * 0.1));
    await expect(app.checkout.tipAmount).toHaveText(tipBefore ?? "");
    await expect(app.checkout.donationAmount).toHaveText(donationBefore ?? "");
  });

  test("An unknown code shows a clear error and keeps the total @ui @P2 @PC-02", async ({ app }) => {
    const before = await app.checkout.total.textContent();

    await app.checkout.applyPromo("NOPE123");

    await expect(app.checkout.promoError).toHaveAttribute("data-error", "promoInvalid");
    await expect(app.checkout.promoError).not.toBeEmpty();
    await expect(app.checkout.total).toHaveText(before ?? "");
    await expect(app.checkout.promoApplied).toHaveCount(0);
  });

  test("An expired code gets its own message @ui @P2 @PC-03", async ({ app }) => {
    await app.checkout.applyPromo("NOPE123");
    const invalidText = await app.checkout.promoError.textContent();
    const before = await app.checkout.total.textContent();

    await app.checkout.applyPromo("BEETEES2024");

    await expect(app.checkout.promoError).toHaveAttribute("data-error", "promoExpired");
    await expect(app.checkout.promoError).not.toHaveText(invalidText ?? "");
    await expect(app.checkout.total).toHaveText(before ?? "");
  });

  test("A fixed-amount code below its minimum states the minimum @ui @P2 @PC-04", async ({ app }) => {
    const before = await app.checkout.total.textContent();

    await app.checkout.applyPromo("SAVE5");

    await expect(app.checkout.promoError).toHaveAttribute("data-error", "promoBelowMinimum");
    await expect(app.checkout.promoError).toContainText("15.00");
    await expect(app.checkout.total).toHaveText(before ?? "");
  });

  test("Removing an applied code restores the total and frees the field @ui @P2 @PC-05", async ({ app }) => {
    const before = await app.checkout.total.textContent();
    await app.checkout.applyPromo("WELCOME10");
    await expect(app.checkout.promoApplied).toBeVisible();

    await app.checkout.promoRemove.click();

    await expect(app.checkout.total).toHaveText(before ?? "");
    await expect(app.checkout.promoApplied).toHaveCount(0);
    await expect(app.checkout.promoInput).toBeEditable();
    await expect(app.checkout.promoInput).toHaveValue("");
  });

  test("Codes are not case-sensitive @ui @P2 @PC-07", async ({ app }) => {
    await app.checkout.applyPromo(" welcome10 ");

    await expect(app.checkout.promoApplied).toContainText("WELCOME10");
  });

  test("Only one code can be applied at a time @ui @P3 @PC-11", async ({ app }) => {
    await app.checkout.applyPromo("WELCOME10");
    await expect(app.checkout.promoApplied).toBeVisible();

    await expect(app.checkout.promoInput).toHaveCount(0);
    await expect(app.checkout.promoApply).toHaveCount(0);
  });

  test("The apply button is disabled while the field is empty @ui @P3 @PC-06", async ({ app }) => {
    await expect(app.checkout.promoApply).toBeDisabled();

    await app.checkout.promoInput.fill("   ");

    await expect(app.checkout.promoApply).toBeDisabled();
  });
});
