import { test, expect } from "@playwright/test";
import { adlcFixture } from "../../helpers/adlcFixtures";
import { cents, signUpThrowaway } from "../../helpers/api";

// ADLC: .adlc/promo-codes/ — API-layer acceptance scenarios (@api).

test.describe("Promo codes · API", () => {
  test("An order posted with a tampered total is saved at the real total @api @P1 @PC-10", async ({ request }) => {
    const price = adlcFixture<number>("promo-codes", "cheeseburguerPriceUsd");
    await signUpThrowaway(request);

    const posted = await request.post("/api/orders", {
      data: {
        totalUsd: 0.01,
        promoCode: "WELCOME10",
        delivery: {},
        lines: [{ productId: "cheeseburguer", quantity: 1, unitPriceUsd: 0.01, customizationSummary: [] }],
      },
    });
    expect(posted.ok(), await posted.text()).toBeTruthy();
    const { id } = await posted.json();

    const { orders } = await (await request.get("/api/orders")).json();
    const saved = orders.find((o: { id: string }) => o.id === id);
    expect(saved.totalUsd).toBe(cents(price - cents(price * 0.1)));
    expect(saved.promoCode).toBe("WELCOME10");
  });
});
