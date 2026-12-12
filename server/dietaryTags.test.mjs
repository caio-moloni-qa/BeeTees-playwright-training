import { describe, expect, it } from "vitest";
import { normalizeDietaryTags } from "./dietaryTags.mjs";

// Developer test plan for .adlc/allergen-filter/implementation-plan.md (DT-06).

describe("normalizeDietaryTags", () => {
  it("DT-06 anything that is not a list becomes [], unknown and duplicate values are dropped, order is canonical", () => {
    for (const raw of [null, undefined, "gluten_free", "vegetarian,gluten_free", { vegetarian: true }, 1, true]) {
      expect(normalizeDietaryTags(raw), JSON.stringify(raw)).toEqual([]);
    }
    expect(normalizeDietaryTags([])).toEqual([]);
    expect(normalizeDietaryTags(["gluten-free", "GLUTEN_FREE", "vegan", null, 3])).toEqual([]);
    expect(normalizeDietaryTags(["gluten_free", "vegetarian", "gluten_free", "lactose_free"])).toEqual([
      "vegetarian",
      "lactose_free",
      "gluten_free",
    ]);
    expect(normalizeDietaryTags(["lactose_free", "gluten-free"])).toEqual(["lactose_free"]);
  });
});
