import { describe, expect, it } from "vitest";
import type { Product } from "../types/product";
import { HUNGER_LEVEL_COUNT, clampHungerLevel, pickForHungerLevel } from "./hunger";

// Developer test plan for .adlc/hunger-meter/implementation-plan.md (DT-01..DT-03).
// Each `it` title starts with its DT id so plan-compliance can find it.

function catalog(size: number): Product[] {
  // Deliberately shuffled calories so the function has to sort.
  return Array.from({ length: size }, (_, i) => {
    const kcal = 100 + ((i * 7) % size) * 50;
    return {
      id: `p${i}`,
      name: `Product ${i}`,
      shortName: `P${i}`,
      description: "",
      imageSrc: "",
      priceUsd: 1,
      caloriesKcal: kcal,
      category: "burger",
      spicy: false,
    };
  });
}

const levels = Array.from({ length: HUNGER_LEVEL_COUNT }, (_, i) => i);
const kcal = (ps: Product[]) => ps.map((p) => p.caloriesKcal);

describe("pickForHungerLevel", () => {
  it("DT-01 returns calorie quartiles in ascending order for levels 0-3", () => {
    const products = catalog(16);
    const buckets = levels.map((l) => pickForHungerLevel(products, l));

    for (const b of buckets) expect(b).toHaveLength(4);
    const flat = buckets.flatMap(kcal);
    expect(flat).toEqual([...flat].sort((a, b) => a - b));
    expect(Math.max(...kcal(buckets[0]))).toBeLessThan(Math.min(...kcal(buckets[3])));
  });

  it.each([15, 17])(
    "DT-02 a %i-product catalog splits into 4 non-overlapping buckets covering every product",
    (size) => {
      const products = catalog(size);
      const ids = levels.flatMap((l) => pickForHungerLevel(products, l).map((p) => p.id));

      expect(new Set(ids).size).toBe(ids.length); // no overlap
      expect(new Set(ids)).toEqual(new Set(products.map((p) => p.id))); // full coverage
    }
  );

  it("DT-03 out-of-range levels clamp and an empty catalog yields no picks", () => {
    expect(clampHungerLevel(-1)).toBe(0);
    expect(clampHungerLevel(4)).toBe(3);
    expect(clampHungerLevel(1.6)).toBe(2);

    const products = catalog(16);
    expect(pickForHungerLevel(products, -1)).toEqual(pickForHungerLevel(products, 0));
    expect(pickForHungerLevel(products, 99)).toEqual(pickForHungerLevel(products, 3));
    for (const l of levels) expect(pickForHungerLevel([], l)).toEqual([]);
  });

  it("DT-06 every level is non-empty and bucket sizes differ by at most 1, for catalogs of 4 to 40", () => {
    for (let size = 4; size <= 40; size++) {
      const products = catalog(size);
      const sizes = levels.map((l) => pickForHungerLevel(products, l).length);

      expect(sizes.every((n) => n > 0), `size ${size}: ${sizes.join("/")}`).toBe(true);
      expect(Math.max(...sizes) - Math.min(...sizes), `size ${size}: ${sizes.join("/")}`).toBeLessThanOrEqual(1);
      expect(sizes.reduce((a, b) => a + b, 0)).toBe(size);
    }
  });

  it("does not mutate the catalog it is given", () => {
    const products = catalog(16);
    const before = products.map((p) => p.id);
    pickForHungerLevel(products, 2);
    expect(products.map((p) => p.id)).toEqual(before);
  });
});
