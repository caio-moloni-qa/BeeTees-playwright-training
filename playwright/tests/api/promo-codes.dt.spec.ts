import { test, expect, type APIRequestContext } from "@playwright/test";
import { adlcFixture } from "../../helpers/adlcFixtures";
import { cents, signUpThrowaway } from "../../helpers/api";

// Developer test plan: .adlc/promo-codes/implementation-plan.md, slice 2 (DT-05..DT-07).

const line = (quantity: number, extra: Record<string, unknown> = {}) => ({
  productId: "cheeseburguer",
  quantity,
  unitPriceUsd: 0.01,
  customizationSummary: [],
  ...extra,
});

async function orderCount(request: APIRequestContext): Promise<number> {
  const { orders } = await (await request.get("/api/orders")).json();
  return orders.length;
}

test.describe("Promo codes · server enforcement (developer tests)", () => {
  let price: number;
  test.beforeEach(() => {
    price = adlcFixture<number>("promo-codes", "cheeseburguerPriceUsd");
  });

  test("DT-05 /api/promo/validate returns the engine's result for each kind of code", async ({ request }) => {
    const validate = async (code: string, quantity = 1) =>
      (await request.post("/api/promo/validate", { data: { code, lines: [line(quantity)] } })).json();

    expect(await validate("welcome10")).toMatchObject({ ok: true, code: "WELCOME10", discountUsd: cents(price * 0.1) });
    expect(await validate("NOPE123")).toEqual({ ok: false, error: "promoInvalid" });
    expect(await validate("BEETEES2024")).toEqual({ ok: false, error: "promoExpired" });
    expect(await validate("SAVE5")).toEqual({ ok: false, error: "promoBelowMinimum", minOrderUsd: 15 });
    const enough = Math.ceil(15 / price);
    expect(await validate("SAVE5", enough)).toMatchObject({ ok: true, discountUsd: 5 });
  });

  test("DT-06 orders ignore the client's total and unit prices", async ({ request }) => {
    await signUpThrowaway(request);

    const plain = await request.post("/api/orders", { data: { totalUsd: 0.01, delivery: {}, lines: [line(2)] } });
    expect(plain.ok(), await plain.text()).toBeTruthy();
    const withCode = await request.post("/api/orders", {
      data: { totalUsd: 0.01, promoCode: "welcome10", delivery: {}, lines: [line(2)] },
    });
    expect(withCode.ok(), await withCode.text()).toBeTruthy();

    const { orders } = await (await request.get("/api/orders")).json();
    const byId = (id: string) => orders.find((o: { id: string }) => o.id === id);
    const p = byId((await plain.json()).id);
    const c = byId((await withCode.json()).id);
    const subtotal = cents(price * 2);
    expect(p).toMatchObject({ totalUsd: subtotal, promoCode: null, discountUsd: 0 });
    expect(c).toMatchObject({ totalUsd: cents(subtotal - cents(subtotal * 0.1)), promoCode: "WELCOME10" });
    expect(c.lines[0].unitPriceUsd).toBe(price);
  });

  test("DT-07 invalid codes and malformed lines are rejected and nothing is stored", async ({ request }) => {
    await signUpThrowaway(request);
    const before = await orderCount(request);

    const bodies: Array<[string, Record<string, unknown>]> = [
      ["expired code", { promoCode: "BEETEES2024", lines: [line(1)] }],
      ["below-minimum code", { promoCode: "SAVE5", lines: [line(1)] }],
      ["unknown code", { promoCode: "NOPE123", lines: [line(1)] }],
      ["unknown product", { lines: [line(1, { productId: "no-such-product" })] }],
      ["quantity 0", { lines: [line(0)] }],
      ["negative quantity", { lines: [line(-1)] }],
      ["fractional quantity", { lines: [line(1.5)] }],
      ["quantity 100", { lines: [line(100)] }],
      ["no lines", { lines: [] }],
      ["51 lines", { lines: Array.from({ length: 51 }, () => line(1)) }],
    ];
    for (const [label, body] of bodies) {
      const res = await request.post("/api/orders", { data: { totalUsd: 1, delivery: {}, ...body } });
      expect(res.status(), label).toBe(400);
    }
    expect(await orderCount(request)).toBe(before);
  });
});
