import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { describe, expect, it, vi } from "vitest";
import { EDGE_REACH, inDrawnWater, lagoonOutline } from "@/game/district/lagoon-shape";
import { generateDistrict } from "@/game/district-generate";
import { allDistricts, districtFor, gatePathPoints, inWater, lagoonBank, previewDistrict, shoreCircles, shorePath, standable } from "@/game/district-layout";
import { LAKE_SPOT, WATERS_FROM, hasWaters, lakeProvinceName } from "@/game/district-waters";
import { allProvinces } from "@/lib/world";
import { spotsFor } from "@/lib/story-places";
import { dealInputs } from "@/lib/chapters/district";
import { cleanPack, dealChapter } from "@/lib/chapters/deal";
import { FISH_POSITIONS, FISH_WHENS, GEN_TIMES, dealSix, fishFromPositions, fishPositions, fishPositionsOk } from "@/lib/fish-gen";
import { fishOf, fishById, noHours } from "@/rpg/pastimes/fishing";
import { TRANSLATIONS } from "@/lib/strings";
import { lineProblems } from "@/dialogue/voice";

// Water in about one generated province in three (docs/design/m5-pastimes.md 9.2; the Hazard's Waters handoff,
// 2026-11-20): only provinces approved from WATERS_FROM on, by their id; a lake clear of everything; six fish dealt
// into the pack at approval as positions (milestone 7 R10).

const line = (n, releases = "2027-01") => ({ assetId: `pond-test-terrain-${n}`, kit: "", title: `Pond Test ${n} terrain`, name: `Pond Test ${n}`, deal: { theme: "meadow", championship: [1, 2], ball: [3, 4, 0] }, releases });
const watered = Array.from({ length: 240 }, (_, n) => line(n)).filter((l) => hasWaters({ id: `x-${l.assetId}`, arrival: l }));

describe("which provinces have water", () => {
  it("is about one in three of the approved provinces, by id alone, and none out before WATERS_FROM", () => {
    expect(watered.length).toBeGreaterThan(60);
    expect(watered.length).toBeLessThan(100);
    for (const l of watered.slice(0, 10)) {
      expect(hasWaters({ id: `x-${l.assetId}`, arrival: { ...l, releases: "2026-11" } })).toBe(false);
      expect(hasWaters({ id: `x-${l.assetId}`, arrival: { ...l, releases: WATERS_FROM } })).toBe(true);
    }
    expect(hasWaters({ id: "tumbleweed-territory" })).toBe(false);
  });

  it("changes no province that is out already", () => {
    for (const province of allProvinces({ now: new Date("2026-11-20T12:00:00Z") })) expect(hasWaters(province), province.id).toBe(false);
    for (const district of allDistricts({ now: new Date("2026-11-20T12:00:00Z") })) {
      if (!district?.generated) continue;
      expect(district.lagoon.lobes, district.id).toEqual([]);
      expect(district.spots, district.id).toBeUndefined();
      expect(district.shorePath, district.id).toEqual(generateDistrict(allProvinces().find((p) => p.id === district.id)).shorePath);
    }
  });
});

describe("the lake", () => {
  const districts = watered.slice(0, 24).map((l) => previewDistrict(l, []));

  it("is two to four pools with a shore path round them, and a spot to fish from", () => {
    for (const d of districts) {
      expect(d.lagoon.lobes.length, d.id).toBeGreaterThanOrEqual(2);
      expect(d.lagoon.lobes.length, d.id).toBeLessThanOrEqual(4);
      expect(d.shorePath.length, d.id).toBe(16);
      expect(spotsFor(d).filter((s) => s.kind === "water"), d.id).toEqual([LAKE_SPOT]);
      const bank = lagoonBank(d);
      expect(bank, d.id).not.toBeNull();
      expect(inWater(d, bank.cast), d.id).toBe(true);
      expect(standable(d, bank.stand), d.id).toBe(true);
    }
  });

  it("keeps clear of the buildings, the props, the landmark, the green, the cast and the gate paths", () => {
    for (const d of districts) {
      const wet = shoreCircles(d);
      for (const resident of d.residents) expect(wet.every((c) => Math.hypot(resident.x - c.x, resident.z - c.z) > c.r), `${d.id} ${resident.id}`).toBe(true);
      expect(d.residents.map((r) => r.id), d.id).toContain("local-3");
      for (const thing of [...d.props, ...d.buildings, d.landmark, ...d.features]) {
        expect(wet.every((c) => Math.hypot(thing.x - c.x, thing.z - c.z) > c.r + 0.5), `${d.id} ${thing.id || thing.kind}`).toBe(true);
      }
      for (const gate of d.gates) {
        const [from, to] = gatePathPoints(d, gate);
        for (let k = 0; k <= 20; k += 1) {
          const p = { x: from.x + ((to.x - from.x) * k) / 20, z: from.z + ((to.z - from.z) * k) / 20 };
          expect(inWater(d, p), `${d.id} ${gate.side}`).toBe(false);
        }
      }
      for (const p of shorePath(d)) expect(inWater(d, p), d.id).toBe(false);
    }
  });

  it("is the same in the desk's preview and once its line is in the code", async () => {
    const l = watered[0];
    // Previewed with no approved line in the code yet (the live list grows with every approval), then shipped as the only one.
    vi.resetModules();
    vi.doMock("@/lib/approved-terrain", () => ({ APPROVED_TERRAIN: [] }));
    const previewed = (await import("@/game/district-layout")).previewDistrict(l, []);
    vi.resetModules();
    vi.doMock("@/lib/approved-terrain", () => ({ APPROVED_TERRAIN: [l] }));
    const after = await import("@/game/district-layout");
    const shipped = after.districtFor(`x-${l.assetId}`, { now: new Date("2027-01-02T00:00:00Z") });
    expect(JSON.parse(JSON.stringify(shipped))).toEqual(JSON.parse(JSON.stringify(previewed)));
    vi.doUnmock("@/lib/approved-terrain");
    vi.resetModules();
  });
});

describe("the fish", () => {
  const l = watered[1];
  const district = previewDistrict(l, []);
  const province = `x-${l.assetId}`;
  const deal = (d) => {
    const { district: inputs, temperaments } = dealInputs(d);
    return dealChapter({ province: d.id, theme: d.theme, district: inputs, temperaments, built: ["deliveries"] }).pack;
  };

  it("are dealt at approval as positions where a generated district has water, and kept by cleanPack", () => {
    const pack = deal(district);
    expect(pack.fish).toHaveLength(FISH_POSITIONS);
    expect(fishPositionsOk(pack.fish)).toBe(true);
    expect(cleanPack(pack).fish).toEqual(pack.fish);
    expect(cleanPack({ ...pack, fish: [1, 2, 3] }).fish).toBeNull();
    expect(cleanPack({ ...pack, fish: pack.fish.map((n, i) => (i === 0 ? 999 : n)) }).fish).toBeNull();
  });

  it("are none for a dry province, and none for a hand-made lake (its six are written down)", () => {
    const dryLine = Array.from({ length: 30 }, (_, n) => line(n)).find((l) => !hasWaters({ id: `x-${l.assetId}`, arrival: l }));
    const dry = previewDistrict(dryLine, []);
    expect(dry.lagoon.lobes).toEqual([]);
    expect(deal(dry).fish).toBeNull();
    expect(deal(districtFor("marshmallow-lakes")).fish).toBeNull();
    expect(deal(districtFor("soggy-bottom")).fish).toBeNull();
    expect(deal(districtFor("far-shore")).fish).toBeNull();
  });

  it("read back from the pack as milestone 5 dealt them, at the lake, by id", () => {
    const pack = deal(district);
    const water = `${province}:lake`;
    const six = fishOf(water, { pack });
    expect(six).toHaveLength(6);
    expect(six.every((f) => f.water === water)).toBe(true);
    const strip = ({ water: _w, tint: _t, ...f }) => f;
    const dealt = dealSix(province, { weather: [six[5].when[0].replace("weather:", "")] });
    // Read back without any hour it was dealt (the owner, 2026-11-27: no fish waits for a time of day).
    expect(six.map(strip)).toEqual(dealt.map(noHours).map(strip));
    expect(fishFromPositions(province, fishPositions(dealt)).map(strip)).toEqual(dealt.map(strip));
    expect(fishById(`${province}:3`, { pack })).toEqual(six[2]);
    expect(fishOf(water)).toEqual([]);
  });
});

describe("the words", () => {
  it("name a generated lake for its province", () => {
    expect(TRANSLATIONS.en.fishWaterGeneratedLake).toBe("The {name} Pond");
    expect(lineProblems(TRANSLATIONS.en.fishWaterGeneratedLake.replace("{name}", "Brass Band Bay"))).toEqual([]);
    expect(lakeProvinceName("fondant-hills")).toBeNull();
    expect(lakeProvinceName("x-nowhere-at-all")).toBeNull();
  });
});

// The lakes of a fixed set of lines, pinned (tests/fixtures/waters-golden.json): a released province's lake is worked
// out afresh on every visit, so any change to how lakes are placed must fail here. Written once with
// `PIN_WATERS=1 npx vitest run tests/district-waters.test.js` when the file is missing; never rewritten to pass.
describe("the pinned lakes", () => {
  const FIXTURE = "tests/fixtures/waters-golden.json";
  const pinned = Object.fromEntries(watered.slice(0, 16).map((l) => {
    const d = previewDistrict(l, []);
    return [d.id, { lobes: d.lagoon.lobes, shorePath: d.shorePath, bank: lagoonBank(d) }];
  }));
  if (process.env.PIN_WATERS && !existsSync(FIXTURE)) writeFileSync(FIXTURE, `${JSON.stringify(pinned, null, 1)}\n`);

  it("are where they were pinned", () => {
    expect(pinned).toEqual(JSON.parse(readFileSync(FIXTURE, "utf8")));
  });

  it("do not move when a stand is appended to the cast", async () => {
    vi.resetModules();
    vi.doMock("@/game/district-cast", async (orig) => {
      const real = await orig();
      const STANDS = [...real.STANDS, { id: "local-9", role: "local", x: -13, z: -13, ry: 0, extra: true, addedOn: "2027-06-01" }, { id: "local-10", role: "local", x: 13, z: 13, ry: 0, extra: true, addedOn: "2027-06-01" }];
      return { ...real, STANDS, castStands: (plan) => [...real.castStands(plan), ...STANDS.slice(real.STANDS.length).map((s) => ({ ...s }))] };
    });
    const later = await import("@/game/district-layout");
    for (const l of watered.slice(0, 8)) {
      const d = later.previewDistrict(l, []);
      expect({ lobes: d.lagoon.lobes, shorePath: d.shorePath }, d.id).toEqual({ lobes: pinned[d.id].lobes, shorePath: pinned[d.id].shorePath });
    }
    vi.doUnmock("@/game/district-cast");
    vi.resetModules();
  });

  it("draw their water within EDGE_REACH of the pools, and keep the shore path dry", () => {
    for (const l of watered) {
      const d = previewDistrict(l, []);
      const pools = (x, z) => Math.min(...d.lagoon.lobes.map((lobe) => Math.hypot(x - lobe.x, z - lobe.z) - lobe.r));
      for (const shape of lagoonOutline(d, 0)) for (const p of shape.outer) expect(pools(p.x, p.z), d.id).toBeLessThanOrEqual(EDGE_REACH);
      for (const p of shorePath(d)) expect(inDrawnWater(d, p.x, p.z, 0.45), d.id).toBe(false);
    }
  });
});

describe("the fish positions' lists", () => {
  it("never shift: FISH_WHENS is written out, the times first, then every weather", () => {
    expect(FISH_WHENS.slice(0, GEN_TIMES.length)).toEqual(GEN_TIMES);
    expect(FISH_WHENS.map((w) => w.join())).toEqual(["", "", "time:morning", "time:afternoon", "time:evening", "time:night", "weather:fair", "weather:overcast", "weather:showers", "weather:downpour", "weather:fog", "weather:breezy", "weather:snow", "weather:heat"]);
  });
});
