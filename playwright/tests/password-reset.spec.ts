import { test, expect } from "../helpers/fixtures";
import { canSignIn, outboxToken, requestReset, signUpThrowaway } from "../helpers/api";

// ADLC: .adlc/password-reset/. UI tests. Accounts are created on the separate `request`
// context, so the browser stays signed out, as a user who forgot their password would be.

const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

test.describe("Password reset", () => {
  test.beforeEach(async ({ app }) => {
    await app.gotoMenu();
  });

  test("A registered user requests a reset and gets the confirmation @ui @P0 @PW-01", async ({ app, request }) => {
    const { email } = await signUpThrowaway(request);

    await app.auth.requestReset(email);

    await expect(app.auth.forgotConfirmation).toBeVisible();
    await expect(app.auth.forgotConfirmation).not.toBeEmpty();
  });

  test("The reset screens never show the token @ui @P1 @PW-12", async ({ app, page, request }) => {
    const { email } = await signUpThrowaway(request);

    await app.auth.requestReset(email);
    await expect(app.auth.forgotConfirmation).toBeVisible();
    expect(await page.locator("body").innerText()).not.toMatch(UUID);
    await app.auth.haveTokenLink.click();
    await expect(app.auth.resetPage).toBeVisible();
    expect(await page.locator("body").innerText()).not.toMatch(UUID);
  });

  test("DT-10 A valid token sets a new password that works, and the old one stops working @ui @P0 @PW-03", async ({ app, request }) => {
    const { email, password } = await signUpThrowaway(request);
    await requestReset(request, email);
    const token = await outboxToken(request, email);

    await app.auth.openResetForm();
    await app.auth.submitReset(token, "BrandNew-pass9");

    await expect(app.auth.resetSuccess).toBeVisible();
    expect(await canSignIn(request, email, "BrandNew-pass9")).toBe(true);
    expect(await canSignIn(request, email, password)).toBe(false);
  });

  test("DT-09 An empty token is caught before any request @ui @P2 @PW-06", async ({ app, page }) => {
    let calls = 0;
    await page.route("**/api/auth/reset-password", (route) => {
      calls++;
      return route.continue();
    });
    await app.auth.openResetForm();

    await app.auth.submitReset("", "BrandNew-pass9");

    await expect(app.auth.resetError).toHaveAttribute("data-error", "resetTokenRequired");
    expect(calls).toBe(0);
  });

  test("DT-09 Mismatched password confirmation is caught before any request @ui @P2 @PW-07", async ({ app, page }) => {
    let calls = 0;
    await page.route("**/api/auth/reset-password", (route) => {
      calls++;
      return route.continue();
    });
    await app.auth.openResetForm();

    await app.auth.submitReset("some-token", "BrandNew-pass9", "Different-pass9");

    await expect(app.auth.resetError).toHaveAttribute("data-error", "resetPasswordsDontMatch");
    expect(calls).toBe(0);
  });
});
