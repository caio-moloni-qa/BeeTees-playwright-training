import { readFileSync } from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import { DIETARY_TAGS } from "./dietary";

// Developer test plan for .adlc/allergen-filter/implementation-plan.md (DT-07): invariants of
// the seed's dietary table, so a wrong edit fails before it reaches a database (H-2, H-3).

type SeedProduct = { id: string; category: string; dietary?: unknown };

const seed = JSON.parse(
  readFileSync(path.resolve(process.cwd(), "database", "seeds", "products.json"), "utf8"),
) as SeedProduct[];

const tagged = (...tags: string[]) =>
  seed
    .filter((p) => Array.isArray(p.dietary) && tags.every((t) => (p.dietary as string[]).includes(t)))
    .map((p) => p.id)
    .sort();

describe("seed dietary table", () => {
  it("DT-07 known tags only, no gluten-free mains, the planned sets, and products without the key", () => {
    for (const p of seed) {
      if (!("dietary" in p)) continue;
      expect(Array.isArray(p.dietary), `${p.id}: dietary must be a list`).toBe(true);
      for (const tag of p.dietary as unknown[]) expect(DIETARY_TAGS, `${p.id}: ${String(tag)}`).toContain(tag);
    }

    const glutenFreeMains = seed.filter(
      (p) => ["burger", "tenders", "combo"].includes(p.category) && tagged("gluten_free").includes(p.id),
    );
    expect(glutenFreeMains.map((p) => p.id)).toEqual([]);

    expect(tagged("vegetarian")).toEqual(
      ["doctor-bt", "guarana", "fries-plain", "fries-lemon-pepper", "milkshake-chocolate", "milkshake-strawberry"].sort(),
    );
    expect(tagged("vegetarian", "lactose_free")).toEqual(["doctor-bt", "guarana", "fries-plain", "fries-lemon-pepper"].sort());
    expect(tagged("gluten_free")).toEqual(["doctor-bt", "guarana", "fries-plain", "fries-lemon-pepper"].sort());

    expect(seed.some((p) => !("dietary" in p))).toBe(true);
  });
});
