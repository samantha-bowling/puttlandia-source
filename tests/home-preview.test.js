import { describe, expect, it } from "vitest";
import { homePreview } from "@/game/home-preview";
import { HOME_FIXED, HOME_SEASONS } from "@/economy/collections";
import { ACCESSORY_BASES } from "@/economy/home-garden";

// The counter shows every piece as a live 3D model in the look it sells in (owner, 2026-11-23).
describe("what the Home & Garden counter shows", () => {
  const pieces = [...Object.values(HOME_FIXED.seasons).flat(), ...HOME_FIXED.rack, ...HOME_FIXED.packets, ...HOME_SEASONS.flatMap((s) => s.items)];

  it("draws every furnishing and seed it sells as a Polyfork model, in its colourway or tint", () => {
    for (const p of pieces) {
      const view = homePreview(p);
      expect(view?.kind, p.id).toBe("model");
      expect(view.asset, p.id).toMatch(/^([a-z0-9-]+-[0-9a-f]{6}|own-[a-z0-9-]+)$/);
      if (p.colorway) expect(view.params.colorway, p.id).toBe(p.colorway);
      if (p.tint) expect(view.params[p.tint], p.id).toBe(p.color);
    }
  });

  it("draws a seed grown and ripe, and marks an Odd Seed with its festival's season", () => {
    expect(homePreview({ kind: "seed", base: "wheat", colorway: "red-chaff" }).params).toMatchObject({ colorway: "red-chaff", growth: "ripe" });
    expect(homePreview({ kind: "seed", base: "snowman", colorway: "fir-green" })).toMatchObject({ asset: "snowman-18c02d", odd: "frost", params: { build: "three", colorway: "fir-green" } });
    expect(homePreview({ kind: "seed", base: "fern", colorway: "deep-shade" }).odd).toBeUndefined();
  });

  it("seals a Surprise: its outcomes listed, the Odd Seeds among them marked to show as silhouettes", () => {
    for (const sp of [...Object.values(HOME_FIXED.surprises), ...HOME_SEASONS.map((s) => s.surprise)]) {
      const view = homePreview(sp);
      expect(view.kind).toBe("surprise");
      expect(view.outcomes).toHaveLength(sp.pool.length + sp.only.length);
      expect(view.outcomes.filter((o) => o.odd).length, sp.id).toBeGreaterThanOrEqual(1);
      expect(view.outcomes.filter((o) => o.only)).toHaveLength(sp.only.length);
    }
  });

  it("draws every accessory the counter sells from the owner's wear model", () => {
    for (const base of ACCESSORY_BASES) {
      const view = homePreview({ kind: "accessory", base: base.id, colors: ["#111111", "#EEEEEE"] });
      expect(view?.asset, base.id).toBe("own-companion-wear");
      expect(view?.params?.kind, base.id).toBeTruthy();
    }
  });

  it("draws an accessory, and nothing for what it does not sell", () => {
    expect(homePreview({ kind: "accessory", colors: ["#111111", "#EEEEEE"] })).toEqual({ kind: "accessory", colors: ["#111111", "#EEEEEE"] });
    // A sold one is the owner's wear model in the colours it sells in (owner, 2026-11-30).
    expect(homePreview({ kind: "accessory", base: "feathered", colors: ["#312E81", "#0369A1"] })).toEqual({
      kind: "accessory",
      colors: ["#312E81", "#0369A1"],
      asset: "own-companion-wear",
      params: { kind: "little-hat", main: "#312E81", detail: "#0369A1" },
    });
    expect(homePreview({ kind: "ball_skin" })).toBeNull();
    expect(homePreview(null)).toBeNull();
  });
});

describe("the seed packet a seed sells in", () => {
  it("is the owner's packet in the look of what it holds", async () => {
    const { packetPreview, SEED_PACKET } = await import("@/game/home-preview");
    expect(SEED_PACKET).toBe("own-seed-packet");
    expect(packetPreview({ kind: "seed", base: "fern", colorway: "deep-shade" }).params).toEqual({ style: "plain", colorway: "kraft" });
    expect(packetPreview({ kind: "seed", base: "snowman", colorway: "fir-green" }).params.style).toBe("odd");
    expect(packetPreview(HOME_FIXED.surprises.frost).params).toEqual({ style: "surprise", colorway: "night" });
    expect(packetPreview({ kind: "seed", base: "snowman" }, { band: "holo" })).toMatchObject({ params: { style: "champion" }, surface: "holo" });
    expect(packetPreview({ kind: "seed", base: "fern", surface: "glitter" }).surface).toBe("glitter");
    expect(packetPreview({ kind: "furnishing", base: "bench" })).toBeNull();
  });
});

describe("a Surprise's outcomes on the counter", () => {
  it("lists each plant once with its looks, the Surprise-only apart, each Odd Seed on its own", async () => {
    const { surpriseChoices } = await import("@/game/home-preview");
    for (const sp of Object.values(HOME_FIXED.surprises)) {
      const shown = surpriseChoices(sp);
      expect(shown.reduce((n, o) => n + o.looks, 0)).toBe(sp.pool.length + sp.only.length);
      const keys = shown.filter((o) => !o.odd).map((o) => `${o.plant}:${o.only}`);
      expect(new Set(keys).size).toBe(keys.length);
    }
  });
});
