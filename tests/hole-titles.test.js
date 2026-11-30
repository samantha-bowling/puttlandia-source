import { describe, expect, it } from "vitest";
import { LAYOUT_NAMES, SHAPE_NAMES } from "@/game/generator";
import { RETITLED, shownHole, shownName, shownTitle } from "@/lib/hole-titles";
import { bossNameOf } from "@/lib/world";

// The seasons' championships are named in world.js, and their holes in the book carry that name.
const CHAMPIONSHIPS = ["harvest", "frost", "blossom", "summer"].map((season) => bossNameOf(`${season}-fair-2026`));

describe("retitled holes", () => {
  it("rename only titles the generator can make", () => {
    const made = new Set([...Object.values(LAYOUT_NAMES).flat(), ...Object.values(SHAPE_NAMES).flat(), ...CHAMPIONSHIPS]);
    for (const old of Object.keys(RETITLED)) expect(made.has(old), old).toBe(true);
  });

  it("never rename a title to another title the generator makes, or to itself", () => {
    const made = new Set([...Object.values(LAYOUT_NAMES).flat(), ...Object.values(SHAPE_NAMES).flat(), ...CHAMPIONSHIPS]);
    for (const [old, shown] of Object.entries(RETITLED)) {
      expect(shown, old).not.toBe(old);
      expect(made.has(shown), shown).toBe(false);
    }
  });

  it("show the new title and keep the number on the name", () => {
    expect(shownTitle("Passport Control")).toBe("The Ticket Booth");
    expect(shownTitle("The Long Parade")).toBe("The Long Parade");
    expect(shownTitle(undefined)).toBe(undefined);
    expect(shownName("Passport Control #412")).toBe("The Ticket Booth #412");
    expect(shownName("Gnome Parliament Courtyard")).toBe("The Gnome Committee Rooms");
    expect(shownTitle("The Prize Marrow Judging")).toBe("The Prize Pumpkin Judging");
  });

  it("leave a hole with nothing to rename as the same object, and copy one that changes", () => {
    const plain = { seed: "A", title: "The Long Parade", name: "The Long Parade #410", par: 2 };
    expect(shownHole(plain)).toBe(plain);
    const old = { seed: "B", title: "Customs and Excise", name: "Customs and Excise #101", par: 3 };
    const shown = shownHole(old);
    expect(shown).toEqual({ seed: "B", title: "Lost and Found", name: "Lost and Found #101", par: 3 });
    expect(old.title).toBe("Customs and Excise");
    expect(shownHole([plain, old]).map((h) => h.title)).toEqual(["The Long Parade", "Lost and Found"]);
    expect(shownHole(null)).toBe(null);
  });
});

describe("a renamed championship", () => {
  it("shows its new name on the map, and makes its hole from the name the book was made with", async () => {
    const { findPoi } = await import("@/lib/world");
    const fair = findPoi("harvest-fair-2026:boss", { now: new Date(Date.UTC(2026, 9, 15)) });
    expect(fair.poi.name).toBe("The Prize Pumpkin Judging");
    expect(fair.poi.bookName).toBe("The Prize Marrow Judging");
  });
});
