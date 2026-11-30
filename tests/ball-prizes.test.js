import { describe, expect, it } from "vitest";
import { BALL_PRIZES, ballPrizesAt, nextBallPrize } from "@/economy/prizes";
import { finishLook, lookKey } from "@/economy/finish";
import { decalById, trimById } from "@/lib/cosmetics";
import { emptySave, playerView } from "@/lib/save";
import { reservedFor } from "@/economy/desk-shop";
import { allShopPieces } from "@/economy/shop";

// The lost and found (owner, 2026-11-22): pieces for lost balls returned, so balls keep their worth after the van.
describe("the lost and found", () => {
  it("holds each piece from its milestone, in order, with a look the car can draw", () => {
    const at = BALL_PRIZES.map((piece) => piece.balls);
    expect([...at].sort((a, b) => a - b)).toEqual(at);
    expect(new Set(BALL_PRIZES.map((piece) => piece.id)).size).toBe(BALL_PRIZES.length);
    for (const piece of BALL_PRIZES) {
      expect(finishLook(piece), piece.id).toBeTruthy();
      expect(piece.kind === "decal" ? decalById(piece.id) : trimById(piece.id)).toBe(piece);
    }
    expect(ballPrizesAt(99)).toEqual([]);
    expect(ballPrizesAt(100).map((piece) => piece.id)).toEqual(["found-100"]);
    expect(nextBallPrize(89)?.balls).toBe(100);
    expect(nextBallPrize(1e6)).toBe(null);
  });

  it("is held by the player view once the total reaches it, and can be put on the car", () => {
    const save = { ...emptySave("d1"), equip: { ...emptySave("d1").equip, car_decal: "found-100" } };
    expect(playerView(save, "2026-11-25", {}, 50).won).not.toContain("found-100");
    expect(playerView(save, "2026-11-25", {}, 50).equipped_car_decal).toBe("");
    const view = playerView(save, "2026-11-25", {}, 120);
    expect(view.won).toContain("found-100");
    expect(view.equipped_car_decal).toBe("found-100");
  });

  it("is never sold: the shop keeps clear of its names and looks", () => {
    const shop = allShopPieces();
    for (const piece of BALL_PRIZES) {
      expect(shop.some((other) => other.name === piece.name), piece.name).toBe(false);
      expect(shop.some((other) => other.kind === piece.kind && finishLook(other) && lookKey(finishLook(other)) === lookKey(finishLook(piece))), piece.id).toBe(false);
    }
    const reserved = reservedFor();
    for (const piece of BALL_PRIZES) expect(reserved.names).toContain(piece.name);
  });
});
