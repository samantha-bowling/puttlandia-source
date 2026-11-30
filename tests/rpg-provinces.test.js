import { describe, expect, it } from "vitest";
import { worldState } from "@/lib/world";
import { emptyProgress } from "@/lib/world-progress";
import { personByKey } from "@/people/registry";
import { TRANSLATIONS } from "@/lib/strings";
import { FOUNDING_PACKS, packOf, provincesOf } from "@/rpg/provinces/index";

// Milestone 3 step 3.6 (docs/design/m3a-ground.md 4.1): the founding four's packs and the provinces as the layer reads
// them. The almanac page, the crest, the flavour permits and the papers come after.

const FOUNDING = ["fondant-hills", "windmill-canton", "pink-beak-atoll", "lunar-dairy"];

describe("the founding packs", () => {
  it("are one per founding province, read by id; every other province has none yet", () => {
    expect(Object.keys(FOUNDING_PACKS).sort()).toEqual([...FOUNDING].sort());
    for (const id of FOUNDING) expect(packOf(id).province).toBe(id);
    for (const id of ["not-a-province", "", undefined, "constructor", "__proto__"]) expect(packOf(id)).toBeNull();
  });

  it("name a delegate who is a real person: the province's greeter", () => {
    for (const id of FOUNDING) {
      const person = personByKey(packOf(id).delegate);
      expect(person, packOf(id).delegate).toBeTruthy();
      expect(packOf(id).delegate.startsWith(`local:${id}:`)).toBe(true);
    }
  });

  it("have every almanac entry in the words", () => {
    for (const id of FOUNDING) for (const key of Object.values(packOf(id).almanac)) expect(TRANSLATIONS.en[key], key).toBeTruthy();
  });

  it("name the Provincial companions chosen so far, and keep the rest for later", () => {
    // The Provincial kinds on main (milestone 6, step 6.10): the lamb (#119), the canton's pigeon (#137) and the atoll's
    // gull (#132). Pink-Beak's arms keep the flamingo: heraldry, not the companion.
    expect(FOUNDING.map((id) => packOf(id).companion)).toEqual(["lamb", "canton-pigeon", "atoll-gull", "moon-cow"]);
    for (const id of FOUNDING) expect(packOf(id)).toMatchObject({ champion: null, photos: null, fish: null });
    expect(new Set(FOUNDING.map((id) => packOf(id).flavour)).size).toBe(4);
  });
});

describe("the provinces, as the layer reads them", () => {
  it("are every province of worldState, with its name, colours and own stars", () => {
    const world = worldState(emptyProgress(), { now: new Date("2026-12-01T12:00:00Z") });
    const read = provincesOf(world);
    expect(read.length).toBe(world.all.length);
    for (const id of FOUNDING) {
      const one = read.find((p) => p.id === id);
      expect(one).toMatchObject({ provinceStars: 0 });
      expect(one.name.length).toBeGreaterThan(0);
      expect(one.colors.accent).toMatch(/^#[0-9A-Fa-f]{6}$/);
      expect(one.colors.wall).toMatch(/^#[0-9A-Fa-f]{6}$/);
    }
    expect(provincesOf(null)).toEqual([]);
    expect(provincesOf({ provinces: [{ id: "x", name: "X", provinceStars: 2.7 }] })).toEqual([{ id: "x", name: "X", colors: { accent: null, wall: null }, provinceStars: 2 }]);
  });
});

describe("the crests", () => {
  it("are each founding province's own tincture and charge, and a star in the province's colour for the rest", async () => {
    const { crestOf, CHARGES } = await import("@/rpg/provinces/index");
    expect(FOUNDING.map((id) => crestOf(id).charge)).toEqual(["cake", "sail", "flamingo", "crescent"]);
    for (const id of FOUNDING) expect(crestOf(id).tincture).toMatch(/^#[0-9A-F]{6}$/i);
    // A province with no pack: every built-in has one since 2026-11-23.
    expect(crestOf("not-a-province", { accent: "#123456" })).toEqual({ tincture: "#123456", charge: "star" });
    expect(crestOf("not-a-province", { accent: "red;}" })).toEqual({ tincture: "#6B4A2B", charge: "star" });
    for (const id of FOUNDING) expect(CHARGES).toContain(crestOf(id).charge);
  });

  it("say their step in words for screen readers", async () => {
    const { crestLabel } = await import("@/rpg/ui/Crest");
    expect(crestLabel("Fondant Hills", 2, "en")).toBe("Fondant Hills crest: Local, 2 of four quarters");
    expect(crestLabel("Fondant Hills", 4, "en")).toBe("Fondant Hills crest: Freedom of the Province, 4 of four quarters");
  });
});
