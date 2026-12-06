import { test, expect } from "@playwright/test";
import { canSignIn, outboxToken, requestReset, resetPassword, signUpThrowaway } from "../../helpers/api";

// ADLC: .adlc/password-reset/. API-layer tests. A title starting with DT-xx is also the
// developer-plan test; @PW-xx ties it to the acceptance suite. One test, both ids.

const INVALID = /invalid or has expired/i;
const UUID = /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/i;

test.describe("Password reset · API", () => {
  test("DT-01 An unknown email gets exactly the same response as a registered one @api @P0 @PW-02", async ({ request }) => {
    const { email } = await signUpThrowaway(request);

    const known = await requestReset(request, email);
    const unknown = await requestReset(request, `nobody+${Date.now()}@example.test`);

    expect(known.status()).toBe(unknown.status());
    const [kb, ub] = [await known.json(), await unknown.json()];
    expect(Object.keys(kb).sort()).toEqual(Object.keys(ub).sort());
    expect(kb.message).toBe(ub.message);
    expect(JSON.stringify(kb)).not.toMatch(UUID);
    expect(JSON.stringify(ub)).not.toMatch(UUID);
  });

  test("DT-02 A token that was already used is rejected @api @P1 @PW-04", async ({ request }) => {
    const { email } = await signUpThrowaway(request);
    await requestReset(request, email);
    const token = await outboxToken(request, email);

    expect((await resetPassword(request, token, "NewPassw0rd-1")).ok()).toBeTruthy();
    const again = await resetPassword(request, token, "NewPassw0rd-2");

    expect(again.status()).toBe(400);
    expect((await again.json()).error).toMatch(INVALID);
  });

  test("DT-03 two parallel resets with the same token: exactly one succeeds", async ({ request }) => {
    const { email } = await signUpThrowaway(request);
    await requestReset(request, email);
    const token = await outboxToken(request, email);

    const results = await Promise.all(
      Array.from({ length: 5 }, (_, i) => resetPassword(request, token, `Parallel-${i}-pw`))
    );

    expect(results.filter((r) => r.ok())).toHaveLength(1);
  });

  test("DT-04 Requesting a new link invalidates the previous one @api @P1 @PW-10", async ({ request }) => {
    const { email } = await signUpThrowaway(request);
    await requestReset(request, email);
    const first = await outboxToken(request, email);
    await requestReset(request, email);
    const second = await outboxToken(request, email);
    expect(second).not.toBe(first);

    expect((await resetPassword(request, first, "NewPassw0rd-1")).status()).toBe(400);
    expect((await resetPassword(request, second, "NewPassw0rd-1")).ok()).toBeTruthy();
  });

  test("DT-05 An expired token is rejected @api @P1 @PW-05", async ({ request }) => {
    const { email } = await signUpThrowaway(request);
    await requestReset(request, email);
    const token = await outboxToken(request, email);

    const expire = await request.post(`/api/dev/reset-tokens/expire?email=${encodeURIComponent(email)}`);
    expect(expire.ok()).toBeTruthy();
    const res = await resetPassword(request, token, "NewPassw0rd-1");

    expect(res.status()).toBe(400);
    expect((await res.json()).error).toMatch(INVALID);
  });

  test("DT-06 A reset signs the user out of sessions opened before it @api @P1 @PW-09", async ({ request, playwright, baseURL }) => {
    const { email, password } = await signUpThrowaway(request); // `request` = the "other device", signed in
    expect((await (await request.get("/api/auth/me")).json()).user).not.toBeNull();

    const me = await playwright.request.newContext({ baseURL });
    await requestReset(me, email);
    const token = await outboxToken(me, email);
    expect((await resetPassword(me, token, "NewPassw0rd-1")).ok()).toBeTruthy();

    expect((await (await request.get("/api/auth/me")).json()).user).toBeNull();
    expect(await canSignIn(me, email, "NewPassw0rd-1")).toBe(true);
    expect(await canSignIn(me, email, password)).toBe(false);
    await me.dispose();
  });

  test("DT-08 A new password shorter than 8 characters is rejected @api @P1 @PW-08", async ({ request }) => {
    const { email } = await signUpThrowaway(request);
    await requestReset(request, email);
    const token = await outboxToken(request, email);

    const short = await resetPassword(request, token, "Short-7");
    expect(short.status()).toBe(400);
    expect((await short.json()).error).toMatch(/at least 8/i);

    expect((await resetPassword(request, token, "Long-enough-8")).ok()).toBeTruthy();
  });
});
