import { describe, expect, it } from "vitest";
import { HOUSE_VELVET, VELVETS, cushionFor, hsl } from "@/lib/cushion";
import { STAND_ASSET, STAND_LOOK, ballColors, liesFlat, pieceColors, standParams } from "@/game/prize-stand";
import { FIXED, HOME_FIXED, HOME_MONTHS, HOME_SEASONS, MONTHS } from "@/economy/collections";

// Every item anywhere in a collection's tree.
const everyItem = (tree, out = []) => {
  if (Array.isArray(tree)) for (const v of tree) everyItem(v, out);
  else if (tree && typeof tree === "object") {
    if (typeof tree.kind === "string" && typeof tree.id === "string") out.push(tree);
    for (const v of Object.values(tree)) if (v && typeof v === "object") everyItem(v, out);
  }
  return out;
};

const apart = (a, b) => {
  const d = Math.abs(a - b) % 360;
  return Math.min(d, 360 - d);
};

// The pedestal's cushion, chosen for the prize on it (owner, 2026-12-01).
describe("the cushion under a prize", () => {
  it("sits opposite the prize's strongest colour", () => {
    expect(cushionFor(["#5B8A4A", "#F4ECD8"]).id).toBe("plum"); // a green hat
    expect(cushionFor(["#C0392B", "#F4ECD8"]).id).toBe("teal"); // a red bandana
    expect(cushionFor(["#FFC533", "#CC2A5C"]).id).toBe("royal"); // gold and pink: neither pink nor near it
  });

  it("gives a prize with no strong colour the house pink", () => {
    expect(cushionFor([])).toBe(HOUSE_VELVET);
    expect(cushionFor(["#F2E3B3", "#F4ECD8"])).toBe(HOUSE_VELVET); // cream reads as neutral
    expect(cushionFor(["#FFFFFF", "#202020"])).toBe(HOUSE_VELVET);
    expect(cushionFor(["nonsense", null])).toBe(HOUSE_VELVET);
  });

  it("never picks mustard, which ran into the gold trim", () => {
    expect(VELVETS.map((v) => v.id)).not.toContain("mustard");
    expect(cushionFor(["#312E81", "#0369A1"]).id).not.toBe("mustard");
  });

  it("is never close in hue to one of the prize's strong colours, when a velvet clear of them exists", () => {
    for (let h = 0; h < 360; h += 7) {
      const colour = `#${new Array(3).fill(0).map((_, i) => {
        const k = (i === 0 ? 0 : i === 1 ? 8 : 4) + h / 30;
        const v = 0.5 - 0.35 * Math.max(-1, Math.min(k % 12 - 3, 9 - (k % 12), 1));
        return Math.round(v * 255).toString(16).padStart(2, "0");
      }).join("")}`;
      const pick = cushionFor([colour]);
      expect(apart(hsl(pick.hex).h, hsl(colour).h), colour).toBeGreaterThanOrEqual(40);
    }
  });

  it("is the same every time for the same prize", () => {
    expect(cushionFor(["#1FA39A"])).toBe(cushionFor(["#1FA39A"]));
  });
});

describe("the shop's 3D pedestal", () => {
  it("is Polyfork's pedestal in lilac marble and gold trim, with the prize's cushion", () => {
    expect(STAND_ASSET).toBe("golden-apple-on-a-4d77f1");
    expect(standParams(["#C0392B"])).toEqual({ ...STAND_LOOK, cushion: "#14807D" });
    expect(STAND_LOOK).toMatchObject({ marble: "#E5DCFF", moulding: "#E5B93A" });
  });

  it("finds colours for every ball and every Home & Garden piece the shop sells", () => {
    const balls = everyItem([FIXED, MONTHS]).filter((p) => p.kind === "ball_skin");
    expect(balls.length).toBeGreaterThan(10);
    for (const b of balls) expect(ballColors(b).length, b.id).toBeGreaterThan(0);
    const pieces = everyItem([HOME_FIXED, HOME_MONTHS, HOME_SEASONS]).filter((p) => !p.surprise && ["furnishing", "seed", "accessory"].includes(p.kind));
    expect(pieces.length).toBeGreaterThan(10);
    for (const p of pieces) expect(pieceColors(p).length, p.id).toBeGreaterThan(0);
  });

  it("lays a neck piece down and stands a hat up", () => {
    expect(liesFlat({ kind: "bandana" })).toBe(true);
    expect(liesFlat({ kind: "bell-collar" })).toBe(true);
    expect(liesFlat({ kind: "little-hat" })).toBe(false);
    expect(liesFlat(null)).toBe(false);
  });
});
