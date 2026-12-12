import { test, expect } from "@playwright/test";

// Developer test plan for .adlc/allergen-filter/implementation-plan.md (DT-08), API layer.

const KNOWN = ["vegetarian", "lactose_free", "gluten_free"];

test("DT-08 every product in /api/content carries a dietary list of known values @api", async ({ request }) => {
  const res = await request.get("/api/content");
  expect(res.ok()).toBeTruthy();
  const { products } = (await res.json()) as { products: { id: string; dietary?: unknown }[] };

  for (const p of products) {
    expect(Array.isArray(p.dietary), `${p.id}: dietary is not a list`).toBe(true);
    for (const tag of p.dietary as unknown[]) expect(KNOWN, `${p.id}: ${String(tag)}`).toContain(tag);
  }
  const byId = new Map(products.map((p) => [p.id, p.dietary]));
  expect(byId.get("cheeseburguer")).toEqual([]);
  expect(byId.get("doctor-bt")).toEqual(KNOWN);
});
