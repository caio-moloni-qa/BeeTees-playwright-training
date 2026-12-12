import { describe, expect, it } from "vitest";
import type { DietaryTag, Product, ProductCategory } from "../types/product";
import { DIETARY_TAGS, dietaryBadges, filterMenu, meetsDietary } from "./dietary";

// Developer test plan for .adlc/allergen-filter/implementation-plan.md (DT-01..DT-05).
// Each `it` title starts with its DT id so plan-compliance can find it.

function product(id: string, category: ProductCategory, dietary?: unknown, name = id): Product {
  const p: Product = {
    id,
    name,
    shortName: name,
    description: "",
    imageSrc: "",
    priceUsd: 1,
    caloriesKcal: 100,
    category,
    spicy: false,
  };
  if (dietary !== undefined) (p as { dietary?: unknown }).dietary = dietary;
  return p;
}

const byName = (p: Product) => p.name.toLowerCase();
const ids = (ps: Product[]) => ps.map((p) => p.id);
const none = { category: "all" as const, search: "", dietary: [] as DietaryTag[] };

describe("meetsDietary", () => {
  it("DT-01 only an explicit list entry meets a restriction; an empty selection lets everything through", () => {
    expect(meetsDietary(product("a", "drink", ["vegetarian", "gluten_free"]), ["vegetarian"])).toBe(true);
    expect(meetsDietary(product("a", "drink", ["vegetarian", "gluten_free"]), ["vegetarian", "gluten_free"])).toBe(true);

    const noInfo = [
      product("missing", "burger"),
      product("undef", "burger", undefined),
      product("null", "burger", null),
      product("string", "burger", "vegetarian"),
      product("string-gf", "burger", "gluten_free"),
      product("object", "burger", { vegetarian: true }),
      product("empty", "burger", []),
      product("misspelled", "burger", ["gluten-free", "GLUTEN_FREE"]),
    ];
    for (const p of noInfo) {
      for (const tag of DIETARY_TAGS) expect(meetsDietary(p, [tag]), `${p.id} / ${tag}`).toBe(false);
      expect(meetsDietary(p, []), `${p.id} with no selection`).toBe(true);
    }
  });
});

describe("filterMenu", () => {
  const catalog = [
    product("veg-only", "side", ["vegetarian"]),
    product("burger", "burger"),
    product("all-three", "drink", ["vegetarian", "lactose_free", "gluten_free"]),
    product("lf-only", "drink", ["lactose_free"]),
    product("veg-lf", "side", ["lactose_free", "vegetarian"]),
  ];

  it("DT-02 one restriction returns exactly the marked products; several return only the intersection, in input order", () => {
    expect(ids(filterMenu(catalog, { ...none, dietary: ["vegetarian"] }, byName))).toEqual([
      "veg-only",
      "all-three",
      "veg-lf",
    ]);
    expect(ids(filterMenu(catalog, { ...none, dietary: ["vegetarian", "lactose_free"] }, byName))).toEqual([
      "all-three",
      "veg-lf",
    ]);
    expect(ids(filterMenu(catalog, none, byName))).toEqual(ids(catalog));
  });

  it("DT-03 category, search and restrictions intersect, and Burgers + gluten free can be empty", () => {
    const five = [
      product("side-veg-fries", "side", ["vegetarian"], "Lemon fries"),
      product("side-veg-shake", "side", ["vegetarian"], "Shake"), // removed by search
      product("drink-veg-lemon", "drink", ["vegetarian"], "Lemon soda"), // removed by category
      product("side-lemon-noinfo", "side", undefined, "Lemon wedges"), // removed by restriction
      product("burger", "burger", undefined, "Burger"),
    ];
    expect(ids(filterMenu(five, { category: "side", search: "lemon", dietary: ["vegetarian"] }, byName))).toEqual([
      "side-veg-fries",
    ]);
    expect(filterMenu(five, { category: "burger", search: "", dietary: ["gluten_free"] }, byName)).toEqual([]);
  });

  it("DT-04 a combo is judged only by its own declaration, never by the items inside it", () => {
    const items = [product("fries", "side", ["lactose_free", "gluten_free"]), product("soda", "drink", ["lactose_free", "gluten_free"])];
    const declared = product("combo-declared", "combo", ["lactose_free"]);
    const undeclared = product("combo-undeclared", "combo");
    const menu = [...items, declared, undeclared];

    expect(ids(filterMenu(menu, { ...none, dietary: ["lactose_free"] }, byName))).toEqual(["fries", "soda", "combo-declared"]);
    expect(ids(filterMenu(menu, { ...none, dietary: ["gluten_free"] }, byName))).toEqual(["fries", "soda"]);
  });
});

describe("dietaryBadges", () => {
  it("DT-05 badges come in a fixed order, only for declared tags, and always agree with the filter", () => {
    const shuffled = product("shuffled", "drink", ["gluten_free", "vegetarian", "lactose_free"]);
    expect(dietaryBadges(shuffled)).toEqual(["vegetarian", "lactose_free", "gluten_free"]);
    expect(dietaryBadges(product("gf", "side", ["gluten_free"]))).toEqual(["gluten_free"]);

    const fixture = [
      shuffled,
      product("missing", "burger"),
      product("null", "burger", null),
      product("string", "drink", "gluten_free"),
      product("misspelled", "side", ["gluten-free"]),
      product("dupes", "side", ["vegetarian", "vegetarian"]),
    ];
    for (const p of fixture.slice(1, 5)) expect(dietaryBadges(p), p.id).toEqual([]);
    expect(dietaryBadges(fixture[5])).toEqual(["vegetarian"]);
    for (const p of fixture) {
      for (const tag of DIETARY_TAGS) {
        expect(dietaryBadges(p).includes(tag), `${p.id} / ${tag}`).toBe(meetsDietary(p, [tag]));
      }
    }
  });
});
