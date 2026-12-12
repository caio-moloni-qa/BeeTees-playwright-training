import { test, expect } from "@playwright/test";

// ADLC: .adlc/allergen-filter/ — API-layer acceptance scenario (@api).

const KNOWN = ["vegetarian", "lactose_free", "gluten_free"];

type ContentProduct = { id: string; category: string; dietary?: unknown };

test.describe("Dietary restriction filter · API", () => {
  test("The menu data declares the restrictions each product meets @api @P2 @AL-15", async ({ request }) => {
    const res = await request.get("/api/content");
    expect(res.ok()).toBeTruthy();
    const { products } = (await res.json()) as { products: ContentProduct[] };
    const byId = new Map(products.map((p) => [p.id, p]));

    for (const p of products) {
      expect(Array.isArray(p.dietary), `${p.id} has no dietary list`).toBe(true);
      for (const tag of p.dietary as string[]) expect(KNOWN, `${p.id}: unknown tag ${tag}`).toContain(tag);
    }

    expect(byId.get("cheeseburguer")?.dietary).toEqual([]);
    expect([...((byId.get("doctor-bt")?.dietary as string[]) ?? [])].sort()).toEqual([...KNOWN].sort());

    const glutenFreeMains = products.filter(
      (p) => ["burger", "tenders", "combo"].includes(p.category) && (p.dietary as string[]).includes("gluten_free"),
    );
    expect(glutenFreeMains.map((p) => p.id)).toEqual([]);
  });
});
