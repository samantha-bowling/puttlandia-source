import { describe, expect, it } from "vitest";
import { TONICS, TONIC_IDS } from "@/game/tonic-list";
import { TONIC_SHELF, TONIC_SHELF_FROM, tonicOfPiece, tonicPieceId, tonicPieces, tonicShelf, tonicsBought } from "@/economy/home-tonics";
import { homeOnSale, isCopyKind, priceFor } from "@/economy/counter";
import { stockOn } from "@/economy/shop";
import { tonicsHeld } from "@/rpg/tonics";
import { homePreview } from "@/game/home-preview";
import { t } from "@/lib/i18n";

describe("the counter's garden tonics", () => {
  it("turns through every tonic it sells, never an earned one", () => {
    const sold = TONIC_IDS.filter((id) => !TONICS[id].earned && !TONICS[id].season);
    expect([...TONIC_SHELF].sort()).toEqual(sold.sort());
    expect(new Set(TONIC_SHELF).size).toBe(TONIC_SHELF.length);
  });

  it("puts three on the shelf a month, different from the month before, and Frost Powder in Frost", () => {
    expect(tonicShelf("2026-10")).toEqual([]);
    let last = [];
    for (let m = 0; m < 24; m += 1) {
      const y = 2026 + Math.floor((10 + m) / 12);
      const month = `${y}-${String(((10 + m) % 12) + 1).padStart(2, "0")}`;
      const shelf = tonicShelf(month);
      expect(shelf.length, month).toBeGreaterThanOrEqual(3);
      expect(shelf.some((id) => TONICS[id].earned)).toBe(false);
      expect(shelf.filter((id) => last.includes(id) && id !== "frosted")).toEqual([]);
      const frost = ["12", "01", "02"].includes(month.slice(5));
      expect(shelf.includes("frosted")).toBe(frost);
      last = shelf;
    }
    expect(tonicShelf(TONIC_SHELF_FROM)).toEqual(TONIC_SHELF.slice(0, 3));
  });

  it("sells them at the counter as copies, priced, pictured and named", () => {
    const day = "2027-03-10";
    const sale = homeOnSale(stockOn(day)).filter((p) => p.kind === "tonic");
    expect(sale.map((p) => p.base)).toEqual(tonicShelf("2027-03"));
    for (const piece of sale) {
      expect(isCopyKind(piece.kind)).toBe(true);
      expect(priceFor(piece)).toBe(75);
      expect(homePreview(piece)?.crop?.tonics || homePreview(piece)?.crop?.treat).toBeTruthy();
      expect(t(`tonic_${piece.base}`)).not.toBe(`tonic_${piece.base}`);
    }
    expect(tonicPieces("2027-03").map((p) => p.id)).toEqual(sale.map((p) => p.id));
  });

  it("counts a bought tonic as held in the garden", () => {
    expect(tonicOfPiece(tonicPieceId("polka"))).toBe("polka");
    expect(tonicOfPiece("shop-tonic-giant")).toBeNull();
    expect(tonicOfPiece("shop-seed-carrot")).toBeNull();
    const copies = { [tonicPieceId("polka")]: 2, [tonicPieceId("face")]: 1, "shop-other": 4 };
    expect(tonicsBought(copies)).toEqual({ polka: 2, face: 1 });
    const plain = tonicsHeld("2026-11-20");
    const held = tonicsHeld("2026-11-20", null, copies);
    expect(held.polka).toBe((plain.polka || 0) + 2);
    expect(held.face).toBe((plain.face || 0) + 1);
  });
});
