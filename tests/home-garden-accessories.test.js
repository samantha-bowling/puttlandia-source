import { describe, expect, it, vi } from "vitest";

// The counter's monthly accessories are dealt from February 2027 (phase 4 approves them), so none is in the Catalogue
// yet: one stands in here.
vi.mock("@/economy/catalogue", () => ({
  catalogueItem: (id) => (id === "shop-home-2027-02-3" ? { id, kind: "accessory", base: "bandana", colors: ["#123456", "#ABCDEF"], name: "Picnic Bandana" } : null),
}));

const { boughtAccessories } = await import("@/rpg/home-shop");
const { wear, wornOf } = await import("@/rpg/companions/accessories");

describe("an accessory bought at the Home & Garden counter", () => {
  it("joins the companion's page under the name it sold as, until it is undone", () => {
    const save = { purchases: [{ key: "shop-home-2027-02-3", at: 5, price: 300 }], refunds: [] };
    const held = boughtAccessories(save);
    expect(held).toEqual([{ id: "bandana:shop-home-2027-02-3", accessory: "bandana", colours: ["#123456", "#ABCDEF"], name: "Picnic Bandana", look: "shop-home-2027-02-3" }]);
    expect(boughtAccessories({ ...save, refunds: ["shop-home-2027-02-3@5"] })).toEqual([]);
    const entry = { id: "c1", kind: "dog", worn: { neck: "bandana:shop-home-2027-02-3", head: "", at: 1 } };
    expect(wornOf(entry, held)).toEqual([{ slot: "neck", accessory: "bandana", colours: ["#123456", "#ABCDEF"] }]);
    expect(typeof wear).toBe("function");
  });
});
