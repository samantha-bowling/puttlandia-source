import { describe, expect, it } from "vitest";
import { WARDROBE, shuffledLooks } from "@/components/game/passport/Wardrobe";
import { STRAIGHT_IN_ON_ARRIVAL, walksStraightIn } from "@/lib/town-express";

const catalogue = [
  { id: "ball-a", category: "ball_skin", name: "A" },
  { id: "ball-b", category: "ball_skin", name: "B" },
  { id: "ball-c", category: "ball_skin", name: "C" },
  { id: "trail-a", category: "trail", name: "TA" },
  { id: "cheer-a", category: "celebration", name: "CA" },
  { id: "cheer-b", category: "celebration", name: "CB" },
];
const worn = { ball_skin: "ball-a", trail: "trail-a", celebration: "cheer-a", ace_party: "" };

// Shuffling the wardrobe (owner 2026-11-22): another held piece in each section, never the worn one, never one not held.
describe("a shuffled look", () => {
  it("changes every section with a second piece held, and leaves the rest", () => {
    const changes = shuffledLooks({ sections: WARDROBE, catalogue, owned: ["ball-a", "ball-b", "trail-a", "cheer-a", "cheer-b"], worn: (s) => worn[s.category], rng: () => 0.99 });
    expect(changes.map(({ section, item }) => [section.category, item.id])).toEqual([
      ["ball_skin", "ball-b"],
      ["celebration", "cheer-b"],
    ]);
  });

  it("never picks a piece the player does not hold", () => {
    for (let i = 0; i < 20; i++) {
      const changes = shuffledLooks({ sections: WARDROBE, catalogue, owned: ["ball-a", "ball-c"], worn: (s) => worn[s.category], rng: () => i / 20 });
      expect(changes.map(({ item }) => item.id)).toEqual(["ball-c"]);
    }
  });

  it("has nothing to shuffle with one piece a section", () => {
    expect(shuffledLooks({ sections: WARDROBE, catalogue, owned: ["ball-a", "trail-a", "cheer-a"], worn: (s) => worn[s.category] })).toEqual([]);
  });
});

describe("walking up to the Pro Shop or the Garage", () => {
  it("goes straight in (their dialogs were only doors)", () => {
    expect(walksStraightIn("proshop")).toBe(true);
    expect(walksStraightIn("garage")).toBe(true);
    expect(walksStraightIn("post")).toBe(false);
    expect(STRAIGHT_IN_ON_ARRIVAL).toEqual(["proshop", "garage"]);
  });
});
